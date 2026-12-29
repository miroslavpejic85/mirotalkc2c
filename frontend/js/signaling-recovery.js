'use strict';

/**
 * Signaling recovery: the media flows directly between the peers, so the call outlives the signaling connection
 * (e.g. server restart or update). Socket.IO reconnects by itself, then joining again resumes the peer connection.
 * Shares its state with client.js.
 */

const signalingReconnection = {
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000, // doubled at each attempt...
    reconnectionDelayMax: 10000, // ...up to this
    randomizationFactor: 0.5, // clients don't come back all together after a server restart
};
const ABSENT_PEER_TIMEOUT_MS = 120000; // time a peer has to come back to the signaling server
const FAILED_PEER_TIMEOUT_MS = 15000; // same, when its media is lost too
const REJOIN_MAX_ATTEMPTS = 10;
const ICE_RESTART_MAX_ATTEMPTS = 8;
const SIGNALING_CHECK_TIMEOUT_MS = 3000;
const BACK_ONLINE_NOTICE_MS = 3000;
const FIRST_CONNECTION_NOTICE_MS = 5000; // waiting longer than this for the server is worth a notice

const signalingSessionKey = createSessionKey(); // secret: the server derives from it the same peer id at each connection
const absentPeers = new Map(); // peerId -> removal timer (null while I am offline too), peers kept without signaling
const iceRestarts = new Map(); // peerId -> { attempts, timer }
let isJoinRequested = false; // the media is set up and I joined the room
let isRoomJoined = false; // the server confirmed it at least once
let isRejoining = false; // joining again after a signaling interruption
let rejoinAttempts = 0;
let signalingConnections = 0;
let isCheckingSignaling = false;
let networkChangeTimer = null;
let connectionNotice = null; // 'offline' | 'online'
let connectionNoticeTimer = null;
let firstConnectionTimer = null;

function createSessionKey() {
    const bytes = window.crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// The media of at least one peer is flowing
function hasLivePeers() {
    return Object.values(peerConnections).some((pc) => pc.connectionState === 'connected');
}

// Negotiation messages can reach the peer
function canSignalPeer(peerId) {
    return signalingSocket.connected && !absentPeers.has(peerId);
}

// The peer connection was established and can still be used, at most with an ICE restart
function isPeerConnectionAlive(peerId) {
    // Closed by the other side: the peer left
    if (['closing', 'closed'].includes(dataChannels[peerId]?.readyState)) return false;
    return ['connected', 'disconnected', 'failed'].includes(peerConnections[peerId]?.connectionState);
}

// Each peer connection has its own certificate: another one means that the peer created a new connection
function isSameRemoteConnection(pc, sdp) {
    const getFingerprint = (value) =>
        /^a=fingerprint:(.+)$/im
            .exec(value || '')?.[1]
            .trim()
            .toLowerCase();
    const current = getFingerprint(pc.remoteDescription?.sdp);
    const received = getFingerprint(sdp);
    return !current || !received || current === received;
}

// =====================================================
// Peers without signaling
// =====================================================

// The peer can't be reached through the signaling server (it or I lost the connection): keep its media as it is
function setPeerAbsent(peerId) {
    forgetPeerRecovery(peerId);
    absentPeers.set(peerId, null);
    rollbackLocalOffer(peerConnections[peerId]);
    // The peer left while the connection was being lost
    if (dataChannels[peerId]?.readyState === 'closed') handleRemovePeer({ peerId });
}

// I am in the room and these peers are not: they have some time to come back
function expireAbsentPeers() {
    for (const [peerId, timer] of absentPeers) {
        if (!timer) startAbsentPeerTimer(peerId);
    }
}

function startAbsentPeerTimer(peerId) {
    const isFailed = peerConnections[peerId]?.connectionState === 'failed';
    const timer = setTimeout(
        () => {
            // Never end a call that is still running
            if (peerConnections[peerId]?.connectionState === 'connected') return startAbsentPeerTimer(peerId);
            handleRemovePeer({ peerId });
        },
        isFailed ? FAILED_PEER_TIMEOUT_MS : ABSENT_PEER_TIMEOUT_MS
    );
    absentPeers.set(peerId, timer);
}

function forgetPeerRecovery(peerId) {
    clearTimeout(absentPeers.get(peerId));
    absentPeers.delete(peerId);
    clearIceRestart(peerId);
}

function forgetAllPeersRecovery() {
    [...absentPeers.keys(), ...iceRestarts.keys()].forEach(forgetPeerRecovery);
}

// A room is for two: who joins takes the place of a peer that is no longer in the room
function removeAbsentPeers(peers) {
    [...absentPeers.keys()].filter((peerId) => !peers[peerId]).forEach((peerId) => handleRemovePeer({ peerId }));
}

// If the peer only lost the signaling connection, as I would do, keep its media while it comes back
function handlePeerLeft(config) {
    const { peerId, connectionLost } = config;
    if (!connectionLost || !isPeerConnectionAlive(peerId)) return handleRemovePeer(config);
    console.log('Peer lost the signaling connection, keep the peer connection', peerId);
    setPeerAbsent(peerId);
    expireAbsentPeers();
}

// The peer closed the connection: it left, but the server can't tell me
function handleDataChannelClose(peerId, channel) {
    if (dataChannels[peerId] === channel && absentPeers.has(peerId)) handleRemovePeer({ peerId });
}

/**
 * The peer is back in the room and our peer connection survived.
 * Who joined again sends an offer, with what changed on both sides while the signaling was down.
 * @param {string} peerId
 * @param {boolean} shouldCreateOffer
 */
async function resumePeer(peerId, shouldCreateOffer) {
    const pc = peerConnections[peerId];
    console.log('Resume peer', { peerId, connectionState: pc.connectionState });

    forgetPeerRecovery(peerId);
    syncPeerStatus(peerId);

    await rollbackLocalOffer(pc);
    if (shouldCreateOffer) {
        const iceRestart = pc.isPathStale === true || pc.connectionState !== 'connected';
        pc.isPathStale = false;
        await sendRtcOffer(peerId, { iceRestart });
    }
    if (pc.connectionState !== 'connected') scheduleIceRestart(peerId);
}

// Status changes missed while the signaling was down
function syncPeerStatus(peerId) {
    const { peerAudio, peerScreen, peerVideo } = peersInfo[peerId] || {};
    setPeerAudioStatus(peerId, !!peerAudio);
    setPeerScreenStatus(peerId, !!peerScreen);
    setPeerVideoStatus(peerId, !!peerVideo);
}

// The answer to my pending offer is lost with the signaling connection
async function rollbackLocalOffer(pc) {
    if (pc?.signalingState !== 'have-local-offer') return;
    try {
        await pc.setLocalDescription({ type: 'rollback' });
    } catch (err) {
        console.warn('Offer rollback failed', err);
    }
}

function recreatePeer(peerId, shouldCreateOffer) {
    const { iceServers } = peerConnections[peerId].getConfiguration();
    handleRemovePeer({ peerId });
    handleAddPeer({ peerId, shouldCreateOffer, iceServers, peers: peersInfo });
}

/**
 * The server refused to let me in again while my call is still running (e.g. it restarted and who can open the room
 * is not back yet): try later before giving up
 * @returns {boolean} false if there is nothing to save or it was refused too many times
 */
function retryRejoin() {
    if (!isRejoining || !hasLivePeers() || rejoinAttempts >= REJOIN_MAX_ATTEMPTS) return false;
    const connection = signalingConnections;
    const delay = Math.min(1000 * 2 ** rejoinAttempts, 10000) * (0.5 + Math.random() * 0.5);
    rejoinAttempts++;
    setTimeout(() => {
        if (connection !== signalingConnections) return;
        signalingSocket.connected ? joinToChannel() : signalingSocket.connect();
    }, delay);
    return true;
}

// =====================================================
// Media path (ICE)
// =====================================================

/**
 * The media path of a peer changed. It has nothing to do with the signaling connection:
 * a broken path is renegotiated (ICE restart), without touching the video elements and the tracks.
 * @param {string} peerId
 * @param {string} connectionState of the RTCPeerConnection
 */
function handleIceState(peerId, connectionState) {
    renderConnectionStatus();
    if (connectionState === 'connected') return clearIceRestart(peerId);
    if (connectionState === 'disconnected') {
        // Don't wait for the failure, it takes long. If my network changed the signaling connection is dead too
        checkSignaling();
        if (!absentPeers.has(peerId)) scheduleIceRestart(peerId);
        return;
    }
    if (connectionState !== 'failed') return;
    if (!absentPeers.has(peerId)) return scheduleIceRestart(peerId);
    // Neither media nor signaling. While I am offline too wait: it can be my network
    if (absentPeers.get(peerId)) handleRemovePeer({ peerId });
}

// Restart ICE until the peer is connected again, with an increasing delay
function scheduleIceRestart(peerId) {
    const pc = peerConnections[peerId];
    const restart = iceRestarts.get(peerId) || { attempts: 0, timer: null };
    if (!pc || restart.timer || restart.attempts >= ICE_RESTART_MAX_ATTEMPTS) return;
    // Both sides see the failure: the second one steps in only if the first doesn't make it
    const turnDelay = thisPeerId < peerId ? 0 : 3000;
    const delay = turnDelay + Math.min(1000 * 2 ** restart.attempts, 15000) * (1 + Math.random() * 0.5);
    restart.timer = setTimeout(() => {
        restart.timer = null;
        if (peerConnections[peerId] !== pc || !canSignalPeer(peerId)) return;
        if (!['disconnected', 'failed'].includes(pc.connectionState)) return;
        restart.attempts++;
        console.log('ICE restart', { peerId, attempt: restart.attempts });
        sendRtcOffer(peerId, { iceRestart: true });
        scheduleIceRestart(peerId);
    }, delay);
    iceRestarts.set(peerId, restart);
}

function clearIceRestart(peerId) {
    clearTimeout(iceRestarts.get(peerId)?.timer);
    iceRestarts.delete(peerId);
}

// =====================================================
// Signaling connection
// =====================================================

/**
 * A dead connection (e.g. the device changed network) is noticed only after the ping timeout: ask the server for an
 * answer now, and reconnect without it.
 * @returns {Promise<boolean>} the signaling server answered
 */
async function checkSignaling() {
    if (!signalingSocket.connected || isCheckingSignaling) return false;
    isCheckingSignaling = true;
    const connection = signalingConnections;
    const isAlive = await new Promise((resolve) =>
        signalingSocket.timeout(SIGNALING_CHECK_TIMEOUT_MS).emit('signalingCheck', (err) => resolve(!err))
    );
    isCheckingSignaling = false;
    if (connection !== signalingConnections) return false;
    if (!isAlive && signalingSocket.connected) {
        console.warn('Signaling server not answering, reconnect');
        signalingSocket.io.engine.close();
    }
    return isAlive;
}

// Reconnect without waiting for the next attempt
function reconnectSignalingNow() {
    signalingSocket.disconnect().connect();
}

/**
 * The device moved to another network (e.g. Wi-Fi to mobile): the media paths in use are gone, even if the browser
 * still shows them as connected for some seconds. Find new ones.
 */
async function handleNetworkChange() {
    // Not active: I left
    if (!signalingSocket.active) return;
    console.log('Network changed');
    Object.values(peerConnections).forEach((pc) => (pc.isPathStale = true));
    // The peer is resumed after joining again
    if (!signalingSocket.connected) return reconnectSignalingNow();
    if (!(await checkSignaling())) return;
    for (const [peerId, pc] of Object.entries(peerConnections)) {
        if (!pc.isPathStale || !canSignalPeer(peerId)) continue;
        pc.isPathStale = false;
        sendRtcOffer(peerId, { iceRestart: true });
    }
}

// Browsers that don't notify the network changes rely on the media state (see handleIceState)
function handleNetworkEvents() {
    // Many events come together for the same change
    const onChange = () => {
        clearTimeout(networkChangeTimer);
        networkChangeTimer = setTimeout(handleNetworkChange, 300);
    };
    window.addEventListener('online', onChange);

    // Its other properties (speed, latency) change all the time on the same network
    const connection = navigator.connection;
    let networkType = connection?.type;
    connection?.addEventListener?.('change', () => {
        if (connection.type === networkType) return;
        networkType = connection.type;
        if (networkType !== 'none') onChange();
    });

    // Back from the background, where the page may have been suspended
    document.addEventListener('visibilitychange', () => {
        if (document.hidden || !signalingSocket.active) return;
        signalingSocket.connected ? checkSignaling() : reconnectSignalingNow();
    });
}

// =====================================================
// Connection notice
// =====================================================

// Before the first connection only the loading screen is visible: say why it takes so long
function watchFirstConnection() {
    firstConnectionTimer = setTimeout(() => renderLoading(false), FIRST_CONNECTION_NOTICE_MS);
}

function endFirstConnection() {
    clearTimeout(firstConnectionTimer);
    renderLoading(true);
}

function renderLoading(isServerReachable) {
    document.getElementById('loadingTitle').textContent = isServerReachable
        ? 'Preparing your call'
        : "Can't reach the server";
    document.getElementById('loadingMessage').textContent = isServerReachable
        ? 'Allow camera and microphone access when prompted.'
        : 'Check your internet connection. Still trying to connect…';
}

function showOfflineNotice() {
    clearTimeout(connectionNoticeTimer);
    connectionNotice = 'offline';
    renderConnectionStatus();
}

function hideOfflineNotice() {
    if (connectionNotice !== 'offline') return;
    connectionNotice = 'online';
    renderConnectionStatus();
    connectionNoticeTimer = setTimeout(clearConnectionNotice, BACK_ONLINE_NOTICE_MS);
}

function clearConnectionNotice() {
    clearTimeout(connectionNoticeTimer);
    connectionNotice = null;
    renderConnectionStatus();
}

function renderConnectionStatus() {
    const status = document.getElementById('connectionStatus');
    status.hidden = !connectionNotice;
    if (!connectionNotice) return;
    const isOnline = connectionNotice === 'online';
    const offlineText = hasLivePeers()
        ? 'Reconnecting to the server. Your call continues.'
        : 'Connection lost. Reconnecting…';
    const text = isOnline ? 'Back online' : offlineText;
    const statusText = document.getElementById('connectionStatusText');
    // Announced by the screen readers at each change
    if (statusText.textContent !== text) statusText.textContent = text;
    status.classList.toggle('is-online', isOnline);
    status.classList.toggle('is-waiting', !thereIsPeerConnections());
}
