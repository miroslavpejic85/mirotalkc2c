'use strict';

/**
 * MiroTalk C2C - Client component
 *
 * @link    GitHub: https://github.com/miroslavpejic85/mirotalkc2c
 * @link    Live demo: https://c2c.mirotalk.com
 * @license Open source: AGPLv3 | Commercial/closed source (official channel): https://docs.mirotalk.com/sites/c2c/
 * @author  Miroslav Pejic - miroslav.pejic.85@gmail.com
 * @version 1.6.13
 */

const savedTheme = window.localStorage.getItem('home-theme');
const preferredTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = ['light', 'dark'].includes(savedTheme) ? savedTheme : preferredTheme;

const roomId = new URLSearchParams(window.location.search).get('room');
const peerName = new URLSearchParams(window.location.search).get('name');

// Optional query params to control the initial audio/video state on join.
// Usage: audio=1|0 (true|false|yes|no|on|off) and video=1|0. When omitted, the local storage config is used.
function getBoolParam(name) {
    const value = new URLSearchParams(window.location.search).get(name);
    if (value === null) return null;
    const v = value.trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(v)) return true;
    if (['0', 'false', 'no', 'off'].includes(v)) return false;
    return null;
}
const audioParam = getBoolParam('audio');
const videoParam = getBoolParam('video');

const loadingDivContainer = document.getElementById('loadingDivContainer');
const waitingDivContainer = document.getElementById('waitingDivContainer');
const inviteBtn = document.getElementById('inviteBtn');
const initHideMeBtn = document.getElementById('initHideMeBtn');
const initAudioBtn = document.getElementById('initAudioBtn');
const initVideoBtn = document.getElementById('initVideoBtn');
const initScreenShareBtn = document.getElementById('initScreenShareBtn');
const initChatOpenBtn = document.getElementById('initChatOpenBtn');
const initSettingsBtn = document.getElementById('initSettingsBtn');
const initLeaveBtn = document.getElementById('initLeaveBtn');
const buttonsBar = document.getElementById('buttonsBar');
const hideMeBtn = document.getElementById('hideMeBtn');
const audioBtn = document.getElementById('audioBtn');
const videoBtn = document.getElementById('videoBtn');
const swapCameraBtn = createSwapCameraBtn();
const settingsBtn = document.getElementById('settingsBtn');
const screenShareBtn = document.getElementById('screenShareBtn');
const leaveBtn = document.getElementById('leaveBtn');
const settings = document.getElementById('settings');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const settingsCloseBtn = document.getElementById('settingsCloseBtn');
const settingsVideoPreview = document.getElementById('settingsVideoPreview');
const settingsVideoPreviewVideo = document.getElementById('settingsVideoPreviewVideo');
const settingsFullScreenQuery = window.matchMedia('(max-width: 768px)');
const audioSource = document.getElementById('audioSource');
const audioOutputDiv = document.getElementById('audioOutputDiv');
const audioOutputSource = document.getElementById('audioOutputSource');
const testSpeakerBtn = document.getElementById('testSpeakerBtn');
const videoSource = document.getElementById('videoSource');
const backgroundEffectsSection = document.getElementById('backgroundEffectsSection');
const backgroundEffectSelect = createRadioSelect(document.getElementById('backgroundEffectSelect'));
const backgroundEffectLoading = document.getElementById('backgroundEffectLoading');
const backgroundImageInput = document.getElementById('backgroundImageInput');
const backgroundImageGrid = document.getElementById('backgroundImageGrid');
const screenCameraDiv = document.getElementById('screenCameraDiv');
const screenCameraSelect = document.getElementById('screenCameraSelect');
const fileStreamInput = document.getElementById('fileStreamInput');
const fileStreamBar = document.getElementById('fileStreamBar');
const fileStreamIcon = document.getElementById('fileStreamIcon');
const fileStreamName = document.getElementById('fileStreamName');
const fileStreamPlayBtn = document.getElementById('fileStreamPlayBtn');
const fileStreamTime = document.getElementById('fileStreamTime');
const fileStreamSeek = document.getElementById('fileStreamSeek');
const fileStreamDuration = document.getElementById('fileStreamDuration');
const fileStreamLoopBtn = document.getElementById('fileStreamLoopBtn');
const fileStreamMonitorBtn = document.getElementById('fileStreamMonitorBtn');
const fileStreamVolume = document.getElementById('fileStreamVolume');
const fileStreamStopBtn = document.getElementById('fileStreamStopBtn');
const videoQualitySelect = document.getElementById('videoQualitySelect');
const videoFpsDiv = document.getElementById('videoFpsDiv');
const videoFpsSelect = document.getElementById('videoFpsSelect');
const maxVideoQualityDiv = document.getElementById('maxVideoQualityDiv');
const pushToTalkDiv = document.getElementById('pushToTalkDiv');
const noiseSuppressionDiv = document.getElementById('noiseSuppressionDiv');
const switchNoiseSuppression = document.getElementById('switchNoiseSuppression');
const switchMaxVideoQuality = document.getElementById('switchMaxVideoQuality');
const switchPushToTalk = document.getElementById('switchPushToTalk');
const callStatus = document.getElementById('callStatus');
const sessionTime = document.getElementById('sessionTime');
const chat = document.getElementById('chat');
const chatOpenBtn = document.getElementById('chatOpenBtn');
const chatBody = document.getElementById('chatBody');
const chatEmptyNotice = document.getElementById('chatEmptyNotice');
const chatSaveBtn = document.getElementById('chatSaveBtn');
const chatCleanBtn = document.getElementById('chatCleanBtn');
const chatCloseBtn = document.getElementById('chatCloseBtn');
const chatInput = document.getElementById('chatInput');
const chatEmojiBtn = document.getElementById('chatEmojiBtn');
const chatSendBtn = document.getElementById('chatSendBtn');
const chatFileBtn = document.getElementById('chatFileBtn');
const chatFileInput = document.getElementById('chatFileInput');
const chatEmoji = document.getElementById('chatEmoji');
const recordingStatus = document.getElementById('recordingStatus');
const recordingBtn = document.getElementById('recordingBtn');
const recordingTime = document.getElementById('recordingTime');

let chatMessages = []; // collect chat messages to save it later

const roomURL = window.location.origin + '/?room=' + encodeURIComponent(roomId || '');

const LS = new LocalStorage();

const localStorageConfig = LS.getConfig();

console.log('Local Storage Config', localStorageConfig);

const image = {
    feedback: '../images/feedback.png',
    forbidden: '../images/forbidden.png',
};

const className = {
    user: 'fas fa-user',
    userOff: 'fas fa-user-slash',
    clock: 'fas fa-clock',
    audioOn: 'fas fa-microphone',
    audioOff: 'fas fa-microphone-slash',
    volumeOn: 'fas fa-volume-high',
    volumeOff: 'fas fa-volume-xmark',
    videoOn: 'fas fa-video',
    videoOff: 'fas fa-video-slash',
    screenOn: 'fas fa-desktop',
    screenOff: 'fas fa-stop-circle orange',
    draggable: 'fas fa-up-down-left-right',
    fullScreenOn: 'fas fa-expand',
    fullScreenOff: 'fas fa-compress',
    pip: 'fas fa-images',
    focus: 'fas fa-eye',
    rotate: 'fas fa-rotate-right',
    more: 'videoMenuBtn fas fa-ellipsis-vertical',
};

const swal = {
    background: '#202123',
    textColor: '#ffffff',
};

const isVideoPIPSupported = document.pictureInPictureEnabled;
const isWebRTCSupported = checkWebRTCSupported();
const userAgent = navigator.userAgent;
const parser = new UAParser(userAgent);
const result = parser.getResult();
const deviceType = result.device.type || 'desktop';
const isMobileDevice = deviceType === 'mobile';
const isTabletDevice = deviceType === 'tablet';
const isIPadDevice = result.device.model?.toLowerCase() === 'ipad';
const isDesktopDevice = deviceType === 'desktop';
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches; // same query as client.css
const osName = result.os.name;
const osVersion = result.os.version;
const browserName = result.browser.name;
const browserVersion = result.browser.version;
const isFirefox = browserName.toLowerCase().includes('firefox');
const isSafari = browserName.toLowerCase().includes('safari');

let isVideoStreaming = false;
let isAudioStreaming = false;
let isScreenStreaming = false;
let isPushToTalkActive = false;
let isSpaceDown = false;
let pushToTalkAudioContext = null;
let isMyAudioActiveBefore = false;
let isMyVideoActiveBefore = false;
let noiseProcessor = null;
let noiseSuppressionRequest = 0;
let noiseSuppressionConstraints = Promise.resolve();
let microphoneRequest = 0;
let cameraEffects = null;
let screenComposer = null; // draws the camera over the shared screen, when enabled
let fileStreamer = null; // plays the shared video/audio file, when sharing one
let fileStreamStarting = false;
// Devices actually in use, to restore the selects when a swap fails or a fallback device was opened
let activeVideoDeviceId = null;
let activeAudioDeviceId = null;
let cameraAvailable = true;
let microphoneAvailable = true;
let mediaErrors = { audio: null, video: null }; // last getUserMedia error name per device type
let isRetryingMedia = false;
let backgroundImage = null;
let backgroundImageSource = null; // { type: 'preset' | 'custom', url }
let backgroundCustomImageUrl = null;
let backgroundEffectsBusy = false;
const backgroundImagePresets = [
    'forest',
    'beach',
    'mountains',
    'lake',
    'aurora',
    'abstract',
    'white-room',
    'living-room',
    'bookshelf',
    'lounge',
    'loft',
    'space-office',
    'savanna',
    'autumn',
    'cabin',
    'pier',
    'gradient',
    'mirotalk',
].map((name) => ({
    name,
    url: `../images/backgrounds/${name}.webp`,
}));
const cameraBackgroundDB = typeof indexedDB !== 'undefined' ? new ImageStore('c2cCameraBackground') : null;
const CAMERA_BG_CUSTOM_KEY = 'custom';
let backgroundRestored = false;
let localMediaStream = null;
let remoteMediaStream = null;
let camera = 'user';
let thisPeerId;
let signalingSocket;
let isSettingUpMedia = false;
let recording = null;
let audioRecorder = null;
let recordingTimer = null;
let sessionTimer = null;
let roomPeersCount = 0;
let peersInfo = {};
let peerDevice = {};
let peerConnections = {};
let peerMediaElements = {};
let activeVideoMenu = null; // open options menu of a video: { button, menu }
let peerVolumes = {}; // local playback preferences per remote peer: { volume, muted }
let dataChannels = {};
const blockedMediaElements = new Set(); // remote <video>/<audio> blocked by the browser autoplay policy (e.g. Safari)
let mediaUnlockPrompt = null;
let mediaUnlockListening = false;

let incomingFileMeta = null;
let incomingFileMessage = null; // its chat message, see createFileMessage
let incomingFileBuffer = [];
let incomingFileReceived = 0;

let chatUnread = 0; // messages received while the settings are open
let chatMessageCount = 0; // my messages, see createMessageId
const pendingMessageDeletions = []; // ids of my deleted messages, until the peer can be told

let myVideo;
let myVideoWrap;
let myVideoAvatarImage;
let myAudioStatusIcon;

let videoQualitySelectedIndex = 0;
let videoFpsSelectedIndex = 0;

let surveyURL = false;
let redirectURL = false;

// The tooltip text is the button aria-label, see client.html
const tooltips = [
    {
        position: 'top',
        elements: [
            inviteBtn,
            initHideMeBtn,
            initVideoBtn,
            initAudioBtn,
            initScreenShareBtn,
            initChatOpenBtn,
            initSettingsBtn,
            initLeaveBtn,
            hideMeBtn,
            videoBtn,
            audioBtn,
            screenShareBtn,
            recordingBtn,
            chatOpenBtn,
            settingsBtn,
            leaveBtn,
            chatEmojiBtn,
            chatFileBtn,
            chatSendBtn,
        ],
    },
    {
        position: 'bottom',
        elements: [
            themeToggleBtn,
            settingsCloseBtn,
            chatSaveBtn,
            chatCleanBtn,
            chatCloseBtn,
            fileStreamPlayBtn,
            fileStreamLoopBtn,
            fileStreamMonitorBtn,
            fileStreamStopBtn,
        ],
    },
];

function thereIsPeerConnections() {
    if (Object.keys(peerConnections).length === 0) return false;
    return true;
}

document.addEventListener('DOMContentLoaded', function () {
    initClient();
    handleChatEmojiPicker();
    handleChatFileSharing();
    observeSidePanels();
    observeButtonsBarReserve();
    new TileControls({ canHover, isMenuOpen: () => !!activeVideoMenu?.menu.isConnected });
});

// Keep the video above the buttons bar (in room and while waiting) instead of under it
function syncButtonsBarReserve() {
    const waitingBar = document.getElementById('waitingOverlayBottom');
    const bars = [
        {
            el: buttonsBar,
            prop: '--buttons-bar-reserve',
            className: 'buttons-bar-reserved',
            offset: (el) => parseFloat(getComputedStyle(el).bottom) || 0,
        },
        {
            el: waitingBar,
            prop: '--waiting-bar-reserve',
            className: 'waiting-bar-reserved',
            offset: (el) => -(parseFloat(getComputedStyle(el).paddingTop) || 0),
        },
    ].filter(({ el }) => el);
    bars.forEach(({ el, prop, className, offset }) => {
        const barHeight = el.offsetHeight; // 0 while hidden
        const next = barHeight ? Math.ceil(barHeight + offset(el) + 6) : 0;
        const value = `${next}px`;
        if (document.documentElement.style.getPropertyValue(prop) !== value) {
            document.documentElement.style.setProperty(prop, value);
        }
        document.body.classList.toggle(className, next > 0);
    });
}

function observeButtonsBarReserve() {
    const waitingBar = document.getElementById('waitingOverlayBottom');
    const bars = [buttonsBar, waitingBar].filter((el) => el);
    if (window.ResizeObserver) {
        const observer = new ResizeObserver(syncButtonsBarReserve);
        bars.forEach((el) => observer.observe(el));
    }
    window.addEventListener('resize', syncButtonsBarReserve);
    syncButtonsBarReserve();
}

// Mirror chat/settings visibility to toggle buttons (aria-expanded) and <body> (layout), whatever code path opens them
function observeSidePanels() {
    const panels = [
        { panel: chat, buttons: [chatOpenBtn, initChatOpenBtn], name: 'chat' },
        { panel: settings, buttons: [settingsBtn, initSettingsBtn], name: 'settings' },
    ];
    const isOpen = (panel) => panel.style.display !== 'none' && panel.style.display !== '';
    const sync = () => {
        if (isOpen(chat)) setChatUnread(0);
        panels.forEach(({ panel, buttons, name }) => {
            const open = isOpen(panel);
            const unread = panel === chat && chatUnread ? ` (${chatUnread} unread)` : '';
            buttons.forEach((btn) => {
                if (!btn) return;
                btn.setAttribute('aria-expanded', String(open));
                setButtonLabel(btn, `${open ? 'Close' : 'Open'} ${name}${unread}`);
            });
        });
        document.body.classList.toggle(
            'side-panel-open',
            panels.some(({ panel }) => isOpen(panel))
        );
    };
    const observer = new MutationObserver(sync);
    panels.forEach(({ panel }) => panel && observer.observe(panel, { attributes: true, attributeFilter: ['style'] }));
    sync();
}

/**
 * A link on another site could open a room and send my camera and microphone right away, if I always allow them here.
 * Not needed if the browser asks for them, if I come from the home page or reload, or in an iframe (its site decides).
 * @returns {Promise<boolean>}
 */
async function needsJoinConfirmation() {
    if (window.self !== window.top) return false;
    if (window.sessionStorage.getItem('joinConfirmed') === roomId) return false;
    try {
        const permissions = await Promise.all(
            ['camera', 'microphone'].map((name) => navigator.permissions.query({ name }))
        );
        return permissions.some(({ state }) => state === 'granted');
    } catch {
        return true; // Permissions API not supported
    }
}

async function confirmJoin() {
    if (!(await needsJoinConfirmation())) return true;
    const { isConfirmed } = await Swal.fire({
        allowOutsideClick: false,
        allowEscapeKey: false,
        position: 'center',
        icon: 'question',
        title: 'Join the meeting?',
        text: `Room: ${roomId}. Your camera and microphone may be turned on.`,
        showDenyButton: true,
        confirmButtonText: `Join`,
        denyButtonText: `Cancel`,
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    });
    if (isConfirmed) window.sessionStorage.setItem('joinConfirmed', roomId);
    return isConfirmed;
}

async function initClient() {
    console.log('RoomURL', roomURL);
    console.log('Location', window.location);

    if (!isWebRTCSupported) {
        return popupMessage('warning', 'WebRTC', 'This browser does not support WebRTC');
    }

    tooltips.forEach(({ elements, position }) => {
        elements.forEach((element) => setTippy(element, element.getAttribute('aria-label'), position));
    });

    if (!(await confirmJoin())) return openURL('/');

    console.log('Connecting to signaling server');
    signalingSocket = io({
        transports: ['websocket'],
        auth: { sessionKey: signalingSessionKey },
        ...signalingReconnection,
    });
    watchFirstConnection();

    signalingSocket.on('connect', handleConnect);
    signalingSocket.on('error', handleError);
    signalingSocket.on('connect_error', handleConnectError);
    signalingSocket.on('unauthorized', handleUnauthorized);
    signalingSocket.on('nameTaken', handleNameTaken);
    signalingSocket.on('roomIsBusy', handleRoomIsBusy);
    signalingSocket.on('serverInfo', handleServerInfo);
    signalingSocket.on('addPeer', handleAddPeer);
    signalingSocket.on('sessionDescription', handleSessionDescription);
    signalingSocket.on('iceCandidate', handleIceCandidate);
    signalingSocket.on('peerStatus', handlePeerStatus);
    signalingSocket.on('disconnect', handleDisconnect);
    signalingSocket.on('removePeer', handlePeerLeft);

    handleNetworkEvents();
}

// Nothing is queued while offline: it would be delivered before joining the room again, joining sends my current state
async function sendToServer(msg, config = {}) {
    if (!signalingSocket.connected) return console.warn('Signaling server not connected, message dropped', msg);
    await signalingSocket.emit(msg, config);
}

// Priority: URL param (?noiseSuppression=0|1), then the user's own choice, then the server default
async function applyNoiseSuppressionDefault() {
    const settings = localStorageConfig.audio.settings;
    const queryValue = getBoolParam('noiseSuppression');
    if (queryValue !== null) {
        settings.noise_suppression = queryValue;
    } else if (!settings.noise_suppression_user_set) {
        try {
            const res = await fetch('/client-config');
            const { noiseSuppressionDefault } = await res.json();
            settings.noise_suppression = noiseSuppressionDefault === true;
        } catch (error) {
            console.warn('Unable to get the noise suppression default', error);
            return;
        }
    } else {
        return;
    }
    console.log('Noise suppression default', { enabled: settings.noise_suppression });
}

async function handleConnect() {
    console.log('Connected to signaling server');
    endFirstConnection();
    signalingConnections++;
    // The other peer knows me by another id: start over with a new peer connection
    if (thisPeerId && thisPeerId !== signalingSocket.id) {
        Object.keys(peerConnections).forEach((peerId) => handleRemovePeer({ peerId }));
    }
    thisPeerId = signalingSocket.id;
    console.log('This peer id: ' + thisPeerId);
    // Reconnected: join again to sync with the other peer, the notice is hidden once the server confirms it
    if (isJoinRequested) return joinToChannel();

    hideOfflineNotice();
    if (isSettingUpMedia) return;
    isSettingUpMedia = true;
    await applyNoiseSuppressionDefault();
    setupLocalMedia(
        async () => {
            await enumerateDevices();
            handleVideoWrapSize();
            handleCameraMirror(window.myVideo, camera);
            handleEvents();
            loadLocalStorageConfig();
            syncDeviceSelects();
            await initNoiseProcessor();
            showWaitingUser();
            joinToChannel();
        },
        () => (isSettingUpMedia = false)
    );
}

function handleError(error) {
    console.error('WebSocket connection error:', error);
}

function handleConnectError(error) {
    console.error('Signaling connection error:', error);
    if (error && error.message === 'Unauthorized') handleUnauthorized();
}

function handleUnauthorized() {
    if (retryRejoin()) return;
    endFirstConnection();
    signalingSocket.disconnect();
    popupMessage('warning', 'Authentication', 'Authentication required to access this room.');
    setTimeout(() => (window.location.href = '/'), 3000);
}

// Back to the home page, which shows the error and lets me choose another name for the same room
function handleNameTaken() {
    window.sessionStorage.setItem('nameTaken', peerName);
    signalingSocket.disconnect();
    openURL('/?room=' + encodeURIComponent(roomId));
}

function handleRoomIsBusy() {
    // Someone took my place while I was reconnecting: my call can still be alive
    if (retryRejoin()) return;
    roomIsBusy();
}

function joinToChannel() {
    console.log('Join to channel', roomId);
    isJoinRequested = true;
    sendToServer('join', {
        channel: roomId,
        isRejoin: isRoomJoined,
        peerInfo: {
            peerName: peerName,
            peerVideo: isVideoStreaming,
            peerAudio: isAudioStreaming,
            peerScreen: isScreenStreaming,
            osName: osName,
            osVersion: osVersion,
            browserName: browserName,
            browserVersion: browserVersion,
        },
        peerDevice: {
            userAgent: userAgent,
            isWebRTCSupported: isWebRTCSupported,
            isMobileDevice: isMobileDevice,
            isTabletDevice: isTabletDevice,
            isIPadDevice: isIPadDevice,
            isDesktopDevice: isDesktopDevice,
        },
    });
    if (!isRoomJoined) playSound('join');
}

function handleServerInfo(config) {
    console.log('Server info', config);
    roomPeersCount = config.roomPeersCount;
    redirectURL = config.redirectURL;
    surveyURL = config.surveyURL;
    isRoomJoined = true;
    isRejoining = false;
    rejoinAttempts = 0;
    hideOfflineNotice();
    expireAbsentPeers();
}

function handleAddPeer(config) {
    if (roomPeersCount > 2) {
        return roomIsBusy();
    }
    const { peers, peerId, shouldCreateOffer, iceServers } = config;

    peersInfo = peers;

    console.log('Add peer', peers);

    if (peerId in peerConnections) {
        if (!absentPeers.has(peerId)) return console.warn('Peer already connected', peerId);
        // Back after a signaling interruption: keep the peer connection if it survived
        if (isPeerConnectionAlive(peerId)) return resumePeer(peerId, shouldCreateOffer);
        handleRemovePeer({ peerId });
    }
    removeAbsentPeers(peers);

    elemDisplay(buttonsBar, true, 'flex');
    animateCSS(buttonsBar, 'fadeInUp');

    const peerConnection = new RTCPeerConnection({ iceServers: iceServers });
    peerConnections[peerId] = peerConnection;

    handlePeersConnectionStatus(peerId);
    handleOnIceCandidate(peerId);
    handleRTCDataChannels(peerId);
    handleOnTrack(peerId);
    handleAddTracks(peerId);

    if (shouldCreateOffer) {
        handleRtcOffer(peerId);
    }

    if (thereIsPeerConnections()) {
        elemDisplay(waitingDivContainer, false);
        callStatus.classList.remove('is-waiting');
        if (window.myVideoWrap) window.myVideoWrap.classList.remove('waitingFullScreen');
    }
    if (chatInput.value !== '') {
        setTimeout(() => {
            sendMessage();
            toggleChat();
        }, 2000);
    }

    startSessionTime();
    playSound('join');
}

function roomIsBusy() {
    signalingSocket.disconnect();
    Swal.fire({
        allowOutsideClick: false,
        allowEscapeKey: false,
        position: 'center',
        icon: 'info',
        title: 'Room is busy',
        text: 'Please try with another one',
        showDenyButton: false,
        confirmButtonText: `OK`,
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    }).then((result) => {
        if (result.isConfirmed) {
            openURL('/');
        }
    });
}

function handlePeersConnectionStatus(peerId) {
    peerConnections[peerId].onconnectionstatechange = function (event) {
        const connectionStatus = event.currentTarget.connectionState;
        console.log('Connection', { peerId: peerId, connectionStatus: connectionStatus });
        if (event.currentTarget === peerConnections[peerId]) handleIceState(peerId, connectionStatus);
    };
}

function handleOnIceCandidate(peerId) {
    peerConnections[peerId].onicecandidate = (event) => {
        if (!event.candidate) return;
        sendToServer('relayICE', {
            peerId: peerId,
            iceCandidate: {
                sdpMLineIndex: event.candidate.sdpMLineIndex,
                candidate: event.candidate.candidate,
            },
        });
    };
}

async function handleRTCDataChannels(peerId) {
    // Handle incoming datachannels (created by remote peer)
    peerConnections[peerId].ondatachannel = (event) => {
        console.log('Datachannel event peerId: ' + peerId, event);
        const channel = event.channel;
        channel.binaryType = 'arraybuffer'; // some browsers default to Blob
        channel.onmessage = (msg) => {
            if (typeof msg.data === 'string') {
                try {
                    handleIncomingDataChannelMessage(msg.data);
                } catch (err) {
                    console.log('Datachannel error', err);
                }
            } else if (msg.data instanceof ArrayBuffer) {
                handleIncomingDataChannelMessage(msg.data);
            }
        };
        channel.onopen = (event) => {
            console.log('Remote DataChannel open for peerId: ' + peerId, event);
            sendMessageDeletions();
        };
        channel.onclose = () => handleDataChannelClose(peerId, channel);
        dataChannels[peerId] = channel;
    };

    // Create our own datachannel for sending
    const dc = peerConnections[peerId].createDataChannel('mt_c2c_dc');
    dc.binaryType = 'arraybuffer';

    dc.onmessage = (msg) => {
        if (typeof msg.data === 'string') {
            try {
                handleIncomingDataChannelMessage(msg.data);
            } catch (err) {
                console.log('Datachannel error', err);
            }
        } else if (msg.data instanceof ArrayBuffer) {
            handleIncomingDataChannelMessage(msg.data);
        }
    };
    dc.onopen = (event) => {
        console.log('DataChannels created for peerId: ' + peerId, event);
        sendMessageDeletions();
    };
    dc.onclose = () => handleDataChannelClose(peerId, dc);
    dataChannels[peerId] = dc;
}

function handleOnTrack(peerId) {
    peerConnections[peerId].ontrack = (event) => {
        console.log('Handle on track event', event);
        setRemoteMedia(event.streams[0], peersInfo, peerId);
    };
}

function getSilentAudioTrack() {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const dst = oscillator.connect(ctx.createMediaStreamDestination());
    oscillator.start();
    const track = dst.stream.getAudioTracks()[0];
    track.enabled = false;
    return track;
}

function getBlackVideoTrack({ width = 640, height = 480 } = {}) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    canvas.getContext('2d').fillRect(0, 0, width, height);
    const stream = canvas.captureStream();
    const track = stream.getVideoTracks()[0];
    track.enabled = false;
    return track;
}

function handleAddTracks(peerId) {
    if (!localMediaStream) return;

    const pc = peerConnections[peerId];

    // Always add video track (real or dummy) if not already added
    let videoTrack = localMediaStream.getVideoTracks()[0];
    const hasVideoSender = pc.getSenders().some((s) => s.track && s.track.kind === 'video');
    if (!hasVideoSender) {
        if (!videoTrack) {
            videoTrack = getBlackVideoTrack();
        }
        pc.addTrack(videoTrack, localMediaStream);
    }

    // Always add audio track (real or dummy) if not already added
    let audioTrack = localMediaStream.getAudioTracks()[0];
    const hasAudioSender = pc.getSenders().some((s) => s.track && s.track.kind === 'audio');
    if (!hasAudioSender) {
        if (!audioTrack) {
            audioTrack = getSilentAudioTrack();
        }
        pc.addTrack(audioTrack, localMediaStream);
    }
}

function handleRtcOffer(peerId) {
    peerConnections[peerId].onnegotiationneeded = () => sendRtcOffer(peerId);
}

async function sendRtcOffer(peerId, options) {
    const pc = peerConnections[peerId];
    // Without signaling there is no answer: resumePeer negotiates again once the peer is back
    if (!pc || !canSignalPeer(peerId)) return;
    try {
        const offer = await pc.createOffer(options);
        if (!canSignalPeer(peerId)) return;
        await pc.setLocalDescription(offer);
        sendToServer('relaySDP', {
            peerId: peerId,
            sessionDescription: offer,
        });
    } catch (err) {
        console.error('Offer creation error:', err);
    }
}

function handleSessionDescription(config) {
    const { peerId, sessionDescription } = config;
    const pc = peerConnections[peerId];
    if (!pc) return console.warn('[SDP] Peer connection missing, ignoring', peerId);

    const isOffer = sessionDescription.type === 'offer';

    // The peer started over with a new peer connection, mine can't talk to it: do the same
    if (!isSameRemoteConnection(pc, sessionDescription.sdp)) {
        console.warn('[SDP] The peer has a new peer connection, recreate mine', peerId);
        recreatePeer(peerId, !isOffer);
        if (isOffer) handleSessionDescription(config);
        return;
    }

    const remoteDescription = new RTCSessionDescription(sessionDescription);
    // Both sent an offer at the same time: one side waits for its answer, the other rolls back its own offer (implicit).
    // While the answer to mine is being applied there is no collision, even if the state is not updated yet.
    const canTakeOffer =
        pc.signalingState === 'stable' ||
        (pc.signalingState === 'have-local-offer' && (pc.isApplyingAnswer || thisPeerId < peerId));

    // Only set remote description if in correct state
    if (isOffer ? canTakeOffer : pc.signalingState === 'have-local-offer') {
        if (!isOffer) pc.isApplyingAnswer = true;
        pc.setRemoteDescription(remoteDescription)
            .finally(() => {
                if (!isOffer) pc.isApplyingAnswer = false;
            })
            .then(() => {
                if (sessionDescription.type == 'offer') {
                    pc.createAnswer().then((localDescription) => {
                        pc.setLocalDescription(localDescription).then(() => {
                            sendToServer('relaySDP', {
                                peerId: peerId,
                                sessionDescription: localDescription,
                            });
                        });
                    });
                }
            })
            .catch((err) => {
                console.error('[Error] setRemoteDescription', err);
            });
    } else {
        console.warn(`[SDP] Ignoring remote ${sessionDescription.type} in state ${pc.signalingState}`);
    }
}

function handleIceCandidate(config) {
    const { peerId, iceCandidate } = config;
    peerConnections[peerId]?.addIceCandidate(new RTCIceCandidate(iceCandidate)).catch((err) => {
        console.error('[Error] addIceCandidate', err);
    });
}

function handleDisconnect(reason) {
    console.log('Disconnected from signaling server', reason);

    // Not an interruption: I left
    if (reason === 'io client disconnect') return closeCall();

    // The media does not need the server: keep the call running and join again once reconnected
    isRejoining = isJoinRequested;
    Object.keys(peerConnections).forEach(setPeerAbsent);
    showOfflineNotice();

    // Socket.IO does not reconnect by itself when the server closes the connection
    if (reason === 'io server disconnect') signalingSocket.connect();
}

function closeCall() {
    forgetAllPeersRecovery();
    clearConnectionNotice();
    stopCameraEffects();
    closeFileStreamer(true);
    stopMediaStream(localMediaStream);
    localMediaStream = null;
    cleanupPeerConnections();
    cleanupPeerMediaElements();
    updateMediaUnlockPrompt();
    syncRecordingAudio();
    saveLocalStorageConfig();
}

function handleRemovePeer(config) {
    const { peerId } = config;
    forgetPeerRecovery(peerId);
    interruptFileTransfers();
    removeElement(peerMediaElements[peerId]?.parentNode);
    if (peerConnections[peerId]) peerConnections[peerId].close();
    delete dataChannels[peerId];
    delete peerConnections[peerId];
    delete peerMediaElements[peerId];
    delete peerVolumes[peerId];
    updateMediaUnlockPrompt();
    syncRecordingAudio();

    if (!thereIsPeerConnections()) {
        elemDisplay(waitingDivContainer, true);
        callStatus.classList.add('is-waiting');
        elemDisplay(buttonsBar, false);
        elemDisplay(settings, false);
        elemDisplay(chat, false);
        syncSettingsVideoPreview();
        if (window.myVideoWrap) window.myVideoWrap.classList.add('waitingFullScreen');
    }
    renderConnectionStatus();
    playSound('leave');
}

async function setupLocalMedia(callback, errorBack) {
    localMediaStream = null;

    console.log('Requesting access to local audio/video inputs');

    const audioDeviceId = localStorageConfig.audio.devices.select.id || (audioSource && audioSource.value);
    const videoDeviceId = localStorageConfig.video.devices.select.id || (videoSource && videoSource.value);

    const audioConstraints = getAudioConstraints(audioDeviceId);
    const videoConstraints = getVideoConstraints(videoDeviceId);
    const constraints = { audio: audioConstraints, video: videoConstraints };

    try {
        let stream = await getBestUserMedia(constraints);
        activeVideoDeviceId = getStreamDeviceId(stream, 'video') || null;
        activeAudioDeviceId = getStreamDeviceId(stream, 'audio') || null;
        cameraAvailable = hasVideoTrack(stream);
        microphoneAvailable = hasAudioTrack(stream);

        // Apply noise suppression to the stream if enabled
        const originalStream = stream;
        stream = await applyNoiseSuppressionToLocalStream(stream);
        if (hasVideoTrack(stream)) camera = detectCameraFacingMode(stream);
        await restoreCameraBackground();
        stream = await prepareCameraBackground(stream);

        // Check if noise suppression was applied and if we have peer connections
        const noiseSuppressionWasApplied = stream !== originalStream;
        const hasPeerConnections = thereIsPeerConnections();

        setLocalMedia(stream);

        // If noise suppression was applied and we have peer connections, refresh stream to peers
        if (noiseSuppressionWasApplied && hasPeerConnections) {
            refreshMyAudioStreamToPeers(stream);
            console.log('Noise suppression applied during setup and stream updated to peers');
        }

        if (callback) callback();
    } catch (err) {
        console.error('[Error] setting up local media', err);
        if (errorBack) errorBack();
    }
}

async function enumerateDevices() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        // Without permission the browser lists devices with an empty id: they cannot be used
        const usable = (kind) =>
            devices.filter((device) => device.kind === kind && device.deviceId && device.deviceId !== 'default');
        const videoDevices = usable('videoinput');
        const audioDevices = usable('audioinput');
        const speakerDevices = usable('audiooutput');
        removeAllChildren(audioSource);
        removeAllChildren(videoSource);
        removeAllChildren(audioOutputSource);
        audioOutputSource.disabled = false;
        LS.DEVICES_COUNT.audio = 0;
        LS.DEVICES_COUNT.video = 0;
        LS.DEVICES_COUNT.speaker = 0;
        for (const device of audioDevices) {
            await addChild(audioSource, device);
            LS.DEVICES_COUNT.audio++;
        }
        for (const device of videoDevices) {
            await addChild(videoSource, device);
            LS.DEVICES_COUNT.video++;
        }
        // Speaker selection is only available where setSinkId is supported
        if (isAudioOutputSupported()) {
            for (const device of speakerDevices) {
                await addChild(audioOutputSource, device);
                LS.DEVICES_COUNT.speaker++;
            }
            elemDisplay(audioOutputDiv, true);
            elemDisable(testSpeakerBtn, false);
            if (LS.DEVICES_COUNT.speaker === 0) {
                showNoDevice(audioOutputSource, 'No speaker');
                elemDisable(testSpeakerBtn, true);
            }
        } else {
            elemDisplay(audioOutputDiv, false);
        }
    } catch (err) {
        playSound('error');
        console.error('[Error] enumerate devices audio/video', err);
        popupMessage('error', 'Enumerate Devices', 'Unable to enumerate devices ' + err);
    }
}

async function addChild(source, device) {
    const option = document.createElement('option');
    option.value = device.deviceId;
    option.text = device.label;
    source.appendChild(option);
}

function createVideoElement(id, stream, muted = false) {
    const video = document.createElement('video');
    video.id = id;
    video.playsInline = true;
    video.autoplay = true;
    video.controls = false;
    video.muted = muted;
    video.volume = muted ? 0 : 1;
    attachMediaStream(video, stream);
    if (!muted) applySinkId(video, getSelectedSpeakerId());
    video.play().catch(() => {});
    return video;
}

function createVideoSpinner() {
    const spinner = document.createElement('div');
    spinner.className = 'video-spinner';
    spinner.innerHTML =
        '<div class="loading-spinner"><div class="spinner-ring"></div><img class="spinner-logo" src="../images/logo.svg" alt="logo" /></div>';
    return spinner;
}

function createAudioElement(id, stream, muted = false) {
    const audio = document.createElement('audio');
    audio.id = id;
    audio.autoplay = true;
    audio.controls = false;
    audio.muted = muted;
    audio.volume = muted ? 0 : 1;
    attachMediaStream(audio, stream);
    if (!muted) applySinkId(audio, getSelectedSpeakerId());
    audio.play().catch(() => {});
    return audio;
}

/**
 * Play a remote media element, tracking it when blocked by the browser autoplay policy (e.g. Safari)
 * @param {HTMLMediaElement} elem
 * @returns {Promise<boolean>} true if playback started
 */
function playRemoteMedia(elem) {
    if (!elem || !elem.isConnected) return Promise.resolve(false);
    let playPromise;
    try {
        playPromise = elem.play();
    } catch (err) {
        playPromise = Promise.reject(err);
    }
    return Promise.resolve(playPromise)
        .then(() => {
            if (blockedMediaElements.delete(elem)) updateMediaUnlockPrompt();
            return true;
        })
        .catch((err) => {
            if (err?.name === 'NotAllowedError') {
                console.warn('[MEDIA] Remote playback blocked by the browser autoplay policy', elem._peerName);
                if (elem.isConnected) {
                    blockedMediaElements.add(elem);
                    updateMediaUnlockPrompt();
                }
            } else if (err?.name !== 'AbortError') {
                console.warn('[MEDIA] Remote playback error', err);
            }
            return false;
        });
}

/**
 * Start a remote media element and resume it if the browser interrupts it (e.g. iOS call/Siri)
 * @param {HTMLMediaElement} elem
 * @param {string} peerName
 */
function startRemoteMedia(elem, peerName) {
    if (!elem) return;
    elem._peerName = peerName;
    // Remote media is never paused on purpose, so a pause means the browser interrupted it.
    // Detaching the element also pauses it: skip that case.
    elem.addEventListener('pause', () => {
        if (!elem.isConnected || document.hidden || blockedMediaElements.has(elem)) return;
        playRemoteMedia(elem);
    });
    // autoplay alone fails silently when blocked (e.g. Safari with no active capture)
    playRemoteMedia(elem);
}

/**
 * Retry the blocked remote media elements, must run inside a user gesture handler
 */
function unlockBlockedMedia() {
    // play() must be invoked synchronously inside the user gesture handler
    for (const elem of [...blockedMediaElements]) {
        if (!elem.isConnected) {
            blockedMediaElements.delete(elem);
            continue;
        }
        playRemoteMedia(elem);
    }
    updateMediaUnlockPrompt();
}

/**
 * Resume remote media elements paused by the browser (e.g. iOS call/Siri, app in background)
 */
function resumeInterruptedMedia() {
    const medias = document.querySelectorAll('.remoteVideoWrap video, .remoteVideoWrap audio');
    for (const elem of medias) {
        if (elem.paused && elem.srcObject && !blockedMediaElements.has(elem)) {
            playRemoteMedia(elem);
        }
    }
}

/**
 * Add or remove the user gesture listeners used to unlock the blocked remote media
 * @param {boolean} enabled
 */
function setMediaUnlockListeners(enabled) {
    if (mediaUnlockListening === enabled) return;
    mediaUnlockListening = enabled;
    const method = enabled ? 'addEventListener' : 'removeEventListener';
    // Events that grant user activation on desktop and touch devices (touchstart/pointerdown don't on iOS)
    for (const type of ['click', 'touchend', 'pointerup', 'keydown']) {
        window[method](type, unlockBlockedMedia, true);
    }
}

/**
 * Show, update or hide the prompt asking the user to enable the blocked remote media
 */
function updateMediaUnlockPrompt() {
    for (const elem of [...blockedMediaElements]) {
        if (!elem.isConnected) blockedMediaElements.delete(elem);
    }

    const blocked = blockedMediaElements.size > 0;
    setMediaUnlockListeners(blocked);

    if (!blocked) {
        mediaUnlockPrompt?.classList.remove('is-visible');
        return;
    }

    if (!mediaUnlockPrompt) {
        const btn = document.createElement('button');
        btn.id = 'mediaUnlockPrompt';
        btn.type = 'button';
        btn.className = 'media-unlock-prompt';
        btn.setAttribute('aria-live', 'polite');
        const icon = document.createElement('i');
        icon.className = 'fas fa-volume-high';
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        btn.append(icon, text);
        // The click is also caught by the capture-phase gesture listener; this keeps the button self-contained
        btn.addEventListener('click', unlockBlockedMedia);
        document.body.appendChild(btn);
        mediaUnlockPrompt = btn;
    }

    const names = [...new Set([...blockedMediaElements].map((elem) => elem._peerName).filter(Boolean))];
    const label = names.length === 1 ? `Enable audio to hear ${names[0]}` : 'Enable audio to hear participants';

    mediaUnlockPrompt.lastChild.textContent = label;
    mediaUnlockPrompt.setAttribute('aria-label', label);
    mediaUnlockPrompt.classList.add('is-visible');
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resumeInterruptedMedia();
});

function setLocalMedia(stream) {
    localMediaStream = stream;

    const hasVideo = hasVideoTrack(stream);
    const hasAudio = hasAudioTrack(stream);

    // Remove previous local video wrap if exists
    const oldWrap = document.getElementById('myVideoWrap');
    if (oldWrap && oldWrap.parentNode) {
        oldWrap.parentNode.removeChild(oldWrap);
    }

    // Create elements
    const myVideoWrap = document.createElement('div');
    const myVideoHeader = document.createElement('div');
    const myVideoFooter = document.createElement('div');
    const myVideoPeerName = document.createElement('h4');
    const myVideoDraggableBtn = document.createElement('button');
    const myVideoFocusBtn = createVideoMenuItem('myVideoFocus', className.focus, 'Focus mode', { checkable: true });
    const myFullScreenBtn = createVideoMenuItem('myFullScreen', className.fullScreenOn, 'Full screen');
    const myVideoPiPBtn = createVideoMenuItem('myVideoPIP', className.pip, 'Picture in picture', { checkable: true });
    const myVideoRotateBtn = createVideoMenuItem('myVideoRotate', className.rotate, 'Rotate video', { keepOpen: true });
    const myVideoMenu = createVideoMenu('myVideoMenu', [
        myVideoFocusBtn,
        myFullScreenBtn,
        myVideoPiPBtn,
        myVideoRotateBtn,
    ]);
    const myAudioStatusIcon = document.createElement('span');
    const myVideoAvatarImage = document.createElement('img');

    // Set attributes/classes
    myVideoWrap.id = 'myVideoWrap';
    myVideoWrap.className = 'myVideoWrap';
    myVideoHeader.id = 'myVideoHeader';
    myVideoHeader.className = 'videoHeader';
    myVideoFooter.id = 'myVideoFooter';
    myVideoFooter.className = 'videoFooter';
    myVideoPeerName.id = 'myVideoPeerName';
    myVideoPeerName.innerText = getPeerLabel(peerName);
    myVideoDraggableBtn.id = 'myVideoDraggable';
    myVideoDraggableBtn.className = className.draggable;
    myVideoDraggableBtn.style.cursor = 'move';
    myVideoDraggableBtn.setAttribute('aria-label', 'Drag to move my video');
    myAudioStatusIcon.id = 'myAudioStatusIcon';
    setAudioStatusIcon(myAudioStatusIcon, hasAudio);
    myVideoAvatarImage.id = 'myVideoAvatarImage';
    myVideoAvatarImage.className = 'videoAvatarImage';

    // Header buttons
    if (!isMobileDevice) myVideoHeader.appendChild(myVideoDraggableBtn);
    if (hasVideo) myVideoHeader.append(swapCameraBtn, myVideoMenu.button);
    myVideoFooter.appendChild(myVideoPeerName);

    // Media element
    let myLocalMedia;
    if (hasVideo) {
        myLocalMedia = createVideoElement('myVideo', stream, true);
        myLocalMedia.className = isScreenStreaming ? '' : 'mirror';
        myLocalMedia.style.objectFit = isScreenStreaming ? 'contain' : '';
        myLocalMedia.style.display = 'block';
        myVideoAvatarImage.style.display = 'none';
        const myVideoSpinner = createVideoSpinner();
        myVideoWrap.appendChild(myVideoSpinner);
        myLocalMedia.addEventListener('playing', () => myVideoSpinner.remove(), { once: true });
    } else if (hasAudio) {
        myLocalMedia = createAudioElement('myAudio', stream, true);
        myLocalMedia.style.display = 'block';
        myVideoAvatarImage.style.display = 'block';
    } else {
        myLocalMedia = document.createElement('div');
        myLocalMedia.style.display = 'none';
        myVideoAvatarImage.style.display = 'block';
    }

    // Assemble
    myVideoWrap.appendChild(myVideoHeader);
    myVideoWrap.appendChild(myAudioStatusIcon);
    myVideoWrap.appendChild(myVideoFooter);
    myVideoWrap.appendChild(myVideoAvatarImage);
    myVideoWrap.appendChild(myLocalMedia);
    if (hasVideo) myVideoWrap.appendChild(myVideoMenu.menu);
    document.body.appendChild(myVideoWrap);

    // Update references for later use
    window.myVideo = myLocalMedia;
    window.myVideoWrap = myVideoWrap;
    window.myVideoAvatarImage = myVideoAvatarImage;
    window.myAudioStatusIcon = myAudioStatusIcon;

    // Re-apply full-screen waiting state if still in waiting room
    if (waitingDivContainer.style.display !== 'none' && waitingDivContainer.style.display !== '') {
        myVideoWrap.classList.add('waitingFullScreen');
    }

    logStreamSettingsInfo('localMediaStream', localMediaStream);

    // Feature handlers
    if (hasVideo) {
        handleVideoFocusMode(myVideoFocusBtn, myVideoWrap, myLocalMedia);
        handlePictureInPicture(myVideoPiPBtn, myLocalMedia);
        handleVideoRotate(myVideoRotateBtn, myLocalMedia);
        handleFullScreen(myFullScreenBtn, myVideoWrap, myLocalMedia);
        watchSettingsVideoPreview(myLocalMedia);
    }
    syncSettingsVideoPreview();
    setAvatarImage(myVideoAvatarImage, peerName);

    // Tooltips
    setTippy(myVideoPeerName, 'Your name', 'top');

    if (!isMobileDevice) {
        makeDraggable(myVideoWrap, myVideoDraggableBtn);
        myVideoDraggableBtn.addEventListener('mousedown', () => closeVideoMenu());
    }

    const audioInitActive = audioParam !== null ? audioParam : localStorageConfig.audio.init.active;
    const videoInitActive = videoParam !== null ? videoParam : localStorageConfig.video.init.active;

    setLocalAudioStatus(hasAudio && audioInitActive ? stream.getAudioTracks()[0].enabled : false);
    setLocalVideoStatus(hasVideo && videoInitActive ? stream.getVideoTracks()[0].enabled : false);
    syncRecordingAudio();
}

function setRemoteMedia(stream, peers, peerId) {
    remoteMediaStream = stream;

    console.log('Remote media stream tracks', remoteMediaStream.getTracks());
    console.log('Remote peer ID', peerId);
    console.log('Remote peers', peers);

    // Remove previous remote video wrap if exists
    const oldWrap = document.getElementById(peerId + '_remoteVideoWrap');
    if (oldWrap && oldWrap.parentNode) {
        oldWrap.parentNode.removeChild(oldWrap);
    }

    const peerName = peers[peerId]['peerName'];
    const peerVideo = peers[peerId]['peerVideo'];
    const peerAudio = peers[peerId]['peerAudio'];
    const peerScreen = peers[peerId]['peerScreen'];

    // Check for actual tracks
    const videoTrack = stream.getVideoTracks().find((track) => track.enabled);
    const audioTrack = stream.getAudioTracks().find((track) => track.enabled);

    const hasVideo = !!videoTrack || !!peerVideo || !!peerScreen;
    const hasAudio = !!audioTrack || !!peerAudio;

    // UI elements
    const remoteVideoWrap = document.createElement('div');
    const remoteVideoHeader = document.createElement('div');
    const remoteVideoFooter = document.createElement('div');
    const remoteVideoPeerName = document.createElement('h4');
    const remoteFullScreenBtn = document.createElement('button');
    const remoteVideoFocusBtn = createVideoMenuItem(peerId + '_remoteVideoFocus', className.focus, 'Focus mode', {
        checkable: true,
    });
    const remoteVideoPiPBtn = createVideoMenuItem(peerId + '_remoteVideoPIP', className.pip, 'Picture in picture', {
        checkable: true,
    });
    const remoteVideoRotateBtn = createVideoMenuItem(peerId + '_remoteVideoRotate', className.rotate, 'Rotate video', {
        keepOpen: true,
    });
    const remoteVideoMenu = createVideoMenu(peerId + '_remoteVideoMenu', [
        remoteVideoFocusBtn,
        remoteVideoPiPBtn,
        remoteVideoRotateBtn,
    ]);
    const remoteAudioStatusIcon = document.createElement('span');
    const remoteVolumeControl = document.createElement('span');
    const remoteVolumeSlider = document.createElement('input');
    const remoteVolumeBtn = document.createElement('button');
    const remoteVideoAvatarImage = document.createElement('img');

    remoteVideoWrap.id = peerId + '_remoteVideoWrap';
    remoteVideoWrap.className = 'remoteVideoWrap';
    remoteVideoWrap.classList.toggle('screenShare', !!peerScreen);
    remoteVideoHeader.id = peerId + '_remoteVideoHeader';
    remoteVideoHeader.className = 'videoHeader';
    remoteVideoFooter.id = peerId + '_remoteVideoFooter';
    remoteVideoFooter.className = 'remoteVideoFooter';
    remoteVideoPeerName.id = peerId + '_remotePeerName';
    remoteVideoPeerName.innerText = peerName;
    remoteFullScreenBtn.id = peerId + '_remoteFullScreen';
    remoteFullScreenBtn.className = className.fullScreenOn;
    remoteAudioStatusIcon.id = peerId + '_remoteAudioStatus';
    setAudioStatusIcon(remoteAudioStatusIcon, hasAudio);
    remoteVolumeControl.id = peerId + '_remoteVolumeControl';
    remoteVolumeControl.className = 'peerVolumeControl';
    remoteVolumeSlider.id = peerId + '_remoteVolume';
    remoteVolumeSlider.className = 'peerVolumeSlider';
    remoteVolumeSlider.type = 'range';
    remoteVolumeSlider.min = '0';
    remoteVolumeSlider.max = '100';
    remoteVolumeSlider.step = '1';
    remoteVolumeSlider.setAttribute('aria-label', 'Volume of ' + peerName);
    remoteVolumeBtn.id = peerId + '_remoteVolumeBtn';
    remoteVolumeBtn.className = className.volumeOn;
    remoteVolumeControl.append(remoteVolumeSlider, remoteVolumeBtn);
    remoteVideoAvatarImage.id = peerId + '_remoteVideoAvatar';
    remoteVideoAvatarImage.className = 'videoAvatarImage';

    // Header buttons
    if (hasVideo || hasAudio) remoteVideoHeader.appendChild(remoteVolumeControl);
    if (hasVideo) remoteVideoHeader.appendChild(remoteFullScreenBtn);
    if (hasVideo) remoteVideoHeader.appendChild(remoteVideoMenu.button);
    remoteVideoFooter.appendChild(remoteVideoPeerName);

    // Media element
    let remoteVideoElem = null;
    let remoteAudioElem = null;

    // Video element (if video track or screen sharing)
    if (hasVideo) {
        remoteVideoElem = createVideoElement(peerId + '_remoteVideo', stream, false);
        remoteVideoElem.style.display = 'block';
        remoteVideoAvatarImage.style.display = 'none';
        // A peer without an active camera sends a disabled placeholder track: nothing to wait for
        if (peerVideo || peerScreen) {
            const remoteVideoSpinner = createVideoSpinner();
            remoteVideoWrap.appendChild(remoteVideoSpinner);
            remoteVideoElem.addEventListener('playing', () => remoteVideoSpinner.remove(), { once: true });
        }
    }

    // Audio element (audio only): with video, the video element already plays the audio track.
    // A second element would keep playing when the video is muted (e.g. via the browser controls).
    if (hasAudio && !hasVideo) {
        remoteAudioElem = createAudioElement(peerId + '_remoteAudio', stream, false);
        remoteAudioElem.style.display = 'block';
    }

    // If neither, show avatar only
    if (!hasVideo && !hasAudio) {
        remoteVideoAvatarImage.style.display = 'block';
    }

    // Assemble
    remoteVideoWrap.appendChild(remoteVideoHeader);
    remoteVideoWrap.appendChild(remoteAudioStatusIcon);
    remoteVideoWrap.appendChild(remoteVideoFooter);
    remoteVideoWrap.appendChild(remoteVideoAvatarImage);
    if (remoteVideoElem) remoteVideoWrap.appendChild(remoteVideoElem);
    if (remoteAudioElem) remoteVideoWrap.appendChild(remoteAudioElem);
    if (hasVideo) remoteVideoWrap.appendChild(remoteVideoMenu.menu);
    document.body.appendChild(remoteVideoWrap);

    startRemoteMedia(remoteVideoElem, peerName);
    startRemoteMedia(remoteAudioElem, peerName);
    updateMediaUnlockPrompt(); // drop elements of a replaced wrap
    syncRecordingAudio();

    peerMediaElements[peerId] = hasVideo ? remoteVideoElem : hasAudio ? remoteAudioElem : remoteVideoAvatarImage;

    handlePeerVolume(peerId, remoteVolumeBtn, remoteVolumeSlider, remoteVideoElem || remoteAudioElem);

    // Feature handlers
    if (hasVideo && remoteVideoElem) {
        handleVideoFocusMode(remoteVideoFocusBtn, remoteVideoWrap, remoteVideoElem);
        handleFullScreen(remoteFullScreenBtn, remoteVideoWrap, remoteVideoElem);
        handlePictureInPicture(remoteVideoPiPBtn, remoteVideoElem);
        handleVideoRotate(remoteVideoRotateBtn, remoteVideoElem);
        handleVideoZoom(remoteVideoElem, remoteVideoWrap, remoteVideoAvatarImage);
    }

    setAvatarImage(remoteVideoAvatarImage, peerName);
    setPeerVideoStatus(peerId, peerVideo);
    setPeerAudioStatus(peerId, peerAudio);

    if (hasVideo) {
        setTippy(remoteFullScreenBtn, 'Full screen', 'top');
    }
    setTippy(remoteVolumeBtn, remoteVolumeBtn.getAttribute('aria-label') || 'Mute participant', 'top');
    setTippy(remoteVideoPeerName, 'Participant name', 'top');
}

/**
 * Local volume and mute of a remote peer (only affects what this user hears)
 * @param {string} peerId
 * @param {HTMLButtonElement} volumeBtn
 * @param {HTMLInputElement} volumeSlider
 * @param {HTMLMediaElement|null} mediaElem
 */
function handlePeerVolume(peerId, volumeBtn, volumeSlider, mediaElem) {
    if (!mediaElem) return;

    // Kept per peer so it survives the media wrap being rebuilt on new tracks
    const state = (peerVolumes[peerId] ??= { volume: 1, muted: false });
    mediaElem.volume = state.volume;
    mediaElem.muted = state.muted;

    const render = () => {
        const silent = mediaElem.muted || mediaElem.volume === 0;
        volumeBtn.className = silent ? className.volumeOff : className.volumeOn;
        setButtonLabel(volumeBtn, silent ? 'Unmute participant' : 'Mute participant');
        volumeSlider.value = String(Math.round((mediaElem.muted ? 0 : mediaElem.volume) * 100));
    };

    volumeBtn.addEventListener('click', () => {
        if (mediaElem.muted || mediaElem.volume === 0) {
            if (mediaElem.volume === 0) mediaElem.volume = 1;
            mediaElem.muted = false;
        } else {
            mediaElem.muted = true;
        }
    });

    volumeSlider.addEventListener('input', () => {
        mediaElem.volume = Number(volumeSlider.value) / 100;
        mediaElem.muted = false;
    });

    // Also mirrors changes made through the browser's own media controls (e.g. picture-in-picture)
    mediaElem.addEventListener('volumechange', () => {
        state.volume = mediaElem.volume;
        state.muted = mediaElem.muted;
        render();
    });

    render();
}

function handleIncomingDataChannelMessage(config) {
    // If receiving file meta (JSON string)
    if (typeof config === 'string') {
        try {
            const meta = JSON.parse(config);
            if (meta.type === 'file') {
                startIncomingFile(meta);
                return;
            }
            if (meta.type === 'fileCancel') {
                failIncomingFile('Canceled by the sender');
                return;
            }
            // If it's a chat message
            if (meta.type === 'chat') {
                handleMessage(meta);
                return;
            }
            if (meta.type === 'chatDelete') {
                handleMessageDeletion(meta);
                return;
            }
        } catch (e) {
            // Not JSON, ignore
        }
    }

    // If receiving file data (ArrayBuffer or Blob)
    if (incomingFileMeta && (config instanceof ArrayBuffer || config instanceof Blob)) {
        // Convert Blob to ArrayBuffer
        if (config instanceof Blob) {
            if (config.size === 0) return;
            blobToArrayBuffer(config)
                .then((arrayBuffer) => {
                    handleFileChunk(arrayBuffer);
                })
                .catch((error) => {
                    console.error('Error converting Blob to ArrayBuffer', error);
                });
            return;
        } else if (config instanceof ArrayBuffer) {
            if (config.byteLength === 0) return;
            handleFileChunk(config);
            return;
        }
    }
}

// Assemble file chunks and display when complete
function handleFileChunk(arrayBuffer) {
    incomingFileBuffer.push(arrayBuffer);
    incomingFileReceived += arrayBuffer.byteLength;
    incomingFileMessage.setProgress(incomingFileReceived);
    if (incomingFileReceived >= incomingFileMeta.fileSize) {
        // Never the type sent by the peer: opened in a new tab, an HTML file would run its scripts on this origin
        const blob = new Blob(incomingFileBuffer, { type: 'application/octet-stream' });
        incomingFileMessage.complete(blob);
        resetIncomingFile();
        playSound('download');
    }
}

function blobToArrayBuffer(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const arrayBuffer = reader.result;
            resolve(arrayBuffer);
        };
        reader.onerror = () => {
            reject(new Error('Error reading Blob as ArrayBuffer'));
        };
        reader.readAsArrayBuffer(blob);
    });
}

function updatePushToTalkIcon() {
    if (!audioBtn) return;
    const audioControl = document.getElementById('audioControl');
    const pushToTalkStatus = document.getElementById('pushToTalkStatus');
    audioControl.classList.toggle('ptt-enabled', isPushToTalkActive);
    audioControl.classList.toggle('ptt-transmitting', isPushToTalkActive && isSpaceDown);
    pushToTalkStatus.classList.toggle('hidden', !isPushToTalkActive || !isSpaceDown);
    audioBtn.className =
        'action-btn ' +
        (isPushToTalkActive ? 'fas fa-microphone-lines' : isAudioStreaming ? className.audioOn : className.audioOff);
    updateMediaButtonsUI();
}

function setPushToTalkPressed(pressed) {
    if (!isPushToTalkActive || pressed === isSpaceDown) return;
    isSpaceDown = pressed;
    setLocalAudioStatus(pressed, audioBtn.event);
    playPushToTalkBlip(pressed);
    updatePushToTalkIcon();
    console.log(`Push-to-talk: audio ${pressed ? 'ON' : 'OFF'}`);
}

async function playPushToTalkBlip(pressed) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    try {
        if (!pushToTalkAudioContext || pushToTalkAudioContext.state === 'closed') {
            pushToTalkAudioContext = new AudioContextClass();
        }
        if (pushToTalkAudioContext.state === 'suspended') {
            await pushToTalkAudioContext.resume();
        }

        const oscillator = pushToTalkAudioContext.createOscillator();
        const gain = pushToTalkAudioContext.createGain();
        const now = pushToTalkAudioContext.currentTime;
        const duration = 0.08;

        oscillator.connect(gain);
        gain.connect(pushToTalkAudioContext.destination);
        oscillator.frequency.setValueAtTime(pressed ? 880 : 800, now);
        oscillator.frequency.linearRampToValueAtTime(pressed ? 1200 : 500, now + duration);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        oscillator.start(now);
        oscillator.stop(now + duration);
    } catch (err) {
        console.warn('Unable to play push-to-talk blip', err);
    }
}

function handleEvents() {
    document.querySelectorAll('#settings .toggle').forEach((toggle) => {
        toggle.addEventListener('pointerup', (e) => e.currentTarget.blur());
    });
    initLeaveBtn.onclick = () => {
        endCall();
    };
    inviteBtn.onclick = () => {
        toggleShareCard();
    };
    initShareCard();
    initHideMeBtn.onclick = () => {
        toggleHideMe();
    };
    initAudioBtn.onclick = (e) => {
        if (!microphoneAvailable) return showMediaUnavailable('audio');
        const micTrack = getLocalMicTrack();
        if (micTrack) setLocalAudioStatus(!micTrack.enabled, e);
    };
    initVideoBtn.onclick = (e) => {
        if (!cameraAvailable) return showMediaUnavailable('video');
        if (hasVideoTrack(localMediaStream)) setLocalVideoStatus(!localMediaStream.getVideoTracks()[0].enabled, e);
    };
    initChatOpenBtn.onclick = () => {
        toggleChat();
    };
    initSettingsBtn.onclick = () => {
        settingsBtn.click();
    };
    hideMeBtn.onclick = () => {
        toggleHideMe();
    };
    audioBtn.onclick = (e) => {
        if (!microphoneAvailable) return showMediaUnavailable('audio');
        if (isPushToTalkActive) return;
        const micTrack = getLocalMicTrack();
        if (micTrack) setLocalAudioStatus(!micTrack.enabled, e);
    };
    videoBtn.onclick = (e) => {
        if (!cameraAvailable) return showMediaUnavailable('video');
        if (hasVideoTrack(localMediaStream)) setLocalVideoStatus(!localMediaStream.getVideoTracks()[0].enabled, e);
    };
    if (canShareScreen() || canShareFile()) {
        initScreenShareBtn.onclick = async () => {
            await handleShareBtnClick();
        };
        screenShareBtn.onclick = async () => {
            await handleShareBtnClick();
        };
        screenCameraDiv.hidden = !canShareScreen() || !ScreenCameraComposer.supported();
        screenCameraSelect.onchange = () => {
            setScreenCameraPosition(screenCameraSelect.value);
        };
        if (canShareFile()) handleFileStreamEvents();
    } else {
        elemDisplay(initScreenShareBtn, false);
        elemDisplay(screenShareBtn, false);
    }
    setupSwapCameraBtn();
    recordingBtn.onclick = () => {
        toggleRecording();
    };
    settingsBtn.onclick = () => {
        toggleSettings();
    };
    settingsCloseBtn.onclick = () => {
        toggleSettings();
    };
    settingsFullScreenQuery.addEventListener('change', syncSettingsVideoPreview);
    audioSource.onchange = (e) => {
        setLocalStorageAudioConfig(e.target);
        saveLocalStorageConfig();
        changeMicrophone(e.target.value);
    };
    audioOutputSource.onchange = (e) => {
        setLocalStorageSpeakerConfig(e.target);
        saveLocalStorageConfig();
        changeSpeaker(e.target.value);
    };
    testSpeakerBtn.onclick = () => {
        playTestSound();
    };
    videoSource.onchange = (e) => {
        resetVideoConstraints();
        setLocalStorageCameraConfig(e.target);
        saveLocalStorageConfig();
        changeCamera(e.target.value);
    };
    backgroundEffectsSection.hidden = !BackgroundEffects.supported();
    backgroundEffectSelect.onchange = async () => {
        updateBackgroundControls();
        await applyCameraBackground();
        // The options are disabled while the effect loads, which drops the keyboard focus
        if (document.activeElement === document.body) backgroundEffectSelect.focus();
    };
    backgroundImageInput.onchange = () => {
        const [file] = backgroundImageInput.files || [];
        // Reset so picking the same file again still fires "change"
        backgroundImageInput.value = '';
        loadBackgroundImage(file);
    };
    createBackgroundImageGrid();
    updateBackgroundControls();
    videoQualitySelect.onchange = (e) => {
        refreshVideoConstraints();
    };
    if (isFirefox) {
        elemDisplay(videoFpsDiv, false);
    }
    videoFpsSelect.onchange = (e) => {
        refreshVideoConstraints();
    };
    updateThemeToggle();
    themeToggleBtn.onclick = () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem('home-theme', theme);
        updateThemeToggle();
        playSound('switch');
    };
    //switchMaxVideoQuality.checked = localStorageConfig.video.settings.best_quality;
    switchMaxVideoQuality.onchange = (e) => {
        localStorageConfig.video.settings.best_quality = e.currentTarget.checked;
        saveLocalStorageConfig();
        refreshVideoConstraints();
        if (localStorageConfig.video.settings.best_quality) {
            popupMessage(
                'toast',
                'Max video quality and fps',
                'If Active, The video resolution will be forced up to 8k and 60fps! (Very High bandwidth is required)',
                'top',
                6000
            );
        }
        playSound('switch');
    };
    if (isMobileDevice) {
        elemDisplay(maxVideoQualityDiv, false);
        elemDisplay(pushToTalkDiv, false);
    } else {
        switchPushToTalk.onchange = (e) => {
            isPushToTalkActive = e.currentTarget.checked;
            isSpaceDown = false;
            setLocalAudioStatus(!isPushToTalkActive, audioBtn.event);
            updatePushToTalkIcon();
            playPushToTalkBlip(isPushToTalkActive);
            if (isPushToTalkActive) {
                popupMessage(
                    'toast',
                    'Push to talk',
                    'If Active, When SpaceBar keydown the microphone will be activated, otherwise will be deactivated, like a walkie-talkie.',
                    'top',
                    6000
                );
            }
            playSound('switch');
        };
        audioBtn.addEventListener('pointerdown', (e) => {
            if (!isPushToTalkActive) return;
            e.preventDefault();
            setPushToTalkPressed(true);
        });
        audioBtn.addEventListener('pointerup', () => setPushToTalkPressed(false));
        audioBtn.addEventListener('pointerleave', () => setPushToTalkPressed(false));
        audioBtn.addEventListener('pointercancel', () => setPushToTalkPressed(false));
        document.onkeydown = (e) => {
            if (!isPushToTalkActive) return;
            if (e.code === 'Space') {
                e.preventDefault();
                setPushToTalkPressed(true);
            }
        };
        document.onkeyup = (e) => {
            if (!isPushToTalkActive) return;
            if (e.code === 'Space') {
                e.preventDefault();
                setPushToTalkPressed(false);
            }
        };
    }
    chatOpenBtn.onclick = () => {
        toggleChat();
    };
    chatSaveBtn.onclick = () => {
        saveChat();
    };
    chatCleanBtn.onclick = () => {
        cleanChat();
    };
    chatCloseBtn.onclick = () => {
        toggleChat();
    };
    chatEmojiBtn.onclick = () => {
        toggleChatEmoji();
    };
    chatSendBtn.onclick = () => {
        sendMessage();
    };
    chatInput.onkeydown = (e) => {
        if (e.code === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatSendBtn.click();
        }
    };
    chatInput.oninput = function () {
        checkLineBreaks();
    };
    leaveBtn.onclick = () => {
        endCall();
    };
}

function showWaitingUser() {
    elemDisplay(loadingDivContainer, false);
    elemDisplay(waitingDivContainer, true);
    if (window.myVideoWrap) window.myVideoWrap.classList.add('waitingFullScreen');
    showShareCard();
}

function toggleHideMe() {
    const isVideoWrapHidden = window.myVideoWrap.style.display == 'none';
    hideMeBtn.className = 'action-btn ' + (isVideoWrapHidden ? className.user : className.userOff);
    initHideMeBtn.className = 'action-btn ' + (isVideoWrapHidden ? className.user : className.userOff);
    [hideMeBtn, initHideMeBtn].forEach((btn) => {
        setButtonLabel(btn, isVideoWrapHidden ? 'Hide self-view' : 'Show self-view');
    });
    if (isVideoWrapHidden) {
        elemDisplay(window.myVideoWrap, true);
        animateCSS(window.myVideoWrap, 'fadeInLeft');
    } else {
        animateCSS(window.myVideoWrap, 'fadeOutLeft').then((msg) => {
            elemDisplay(window.myVideoWrap, false);
        });
    }
    localStorageConfig.video.init.hide = !isVideoWrapHidden;
    saveLocalStorageConfig();
}

function isSidePanelOpen(panel) {
    return panel.style.display !== 'none' && panel.style.display !== '';
}

// Chat and settings share the same side area: only one is open at a time
function openSidePanel(panel, mode = 'block') {
    // Clear leftovers when a close animation was cancelled by hiding the panel directly
    delete panel.dataset.animating;
    panel.classList.remove('animate__animated', 'animate__fadeOutRight');
    const other = panel === chat ? settings : chat;
    if (isSidePanelOpen(other)) elemDisplay(other, false);
    elemDisplay(panel, true, mode);
    animateCSS(panel, 'fadeInRight');
    syncSettingsVideoPreview();
}

function closeSidePanel(panel) {
    if (panel.dataset.animating) return;
    panel.dataset.animating = 'closing';
    // Release the layout now so the video stage grows while the panel slides out
    document.body.classList.remove('side-panel-open');
    animateCSS(panel, 'fadeOutRight').then(() => {
        delete panel.dataset.animating;
        elemDisplay(panel, false);
        syncSettingsVideoPreview();
    });
}

function toggleSidePanel(panel, mode = 'block') {
    isSidePanelOpen(panel) ? closeSidePanel(panel) : openSidePanel(panel, mode);
}

function toggleSettings() {
    toggleSidePanel(settings);
}

// Like on the home page, the icon and label show the theme the button switches to
function updateThemeToggle() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    themeToggleBtn.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    setButtonLabel(themeToggleBtn, isDark ? 'Switch to light theme' : 'Switch to dark theme');
}

// Mirror my own video (with background effects) above the camera select when settings covers the screen
function syncSettingsVideoPreview() {
    const source = window.myVideo;
    const stream = source instanceof HTMLVideoElement ? source.srcObject : null;
    const videoTrack = stream?.getVideoTracks?.()[0];
    const show = !!videoTrack && settingsFullScreenQuery.matches && isSidePanelOpen(settings);
    settingsVideoPreview.hidden = !show;
    if (!show) {
        if (settingsVideoPreviewVideo.srcObject) settingsVideoPreviewVideo.srcObject = null;
        return;
    }
    if (settingsVideoPreviewVideo.srcObject !== stream) {
        settingsVideoPreviewVideo.srcObject = stream;
        settingsVideoPreviewVideo.play().catch(() => {});
    }
    settingsVideoPreviewVideo.classList.toggle('mirror', source.classList.contains('mirror'));
    settingsVideoPreviewVideo.style.objectFit = isScreenStreaming ? 'contain' : 'cover';
    settingsVideoPreview.classList.toggle('is-off', !videoTrack.enabled);
}

function watchSettingsVideoPreview(video) {
    // Assigning srcObject (camera swap, background effect) fires loadstart; mirroring toggles the class
    video.addEventListener('loadstart', syncSettingsVideoPreview);
    new MutationObserver(syncSettingsVideoPreview).observe(video, { attributes: true, attributeFilter: ['class'] });
}

function updateBackgroundControls() {
    const disabled = backgroundEffectsBusy || isScreenStreaming || !cameraAvailable;
    backgroundEffectSelect.disabled = disabled;
    updateBackgroundImageGrid(disabled);
    backgroundEffectLoading.hidden = !backgroundEffectsBusy;
    backgroundEffectsSection.setAttribute('aria-busy', String(backgroundEffectsBusy));
    videoSource.disabled = backgroundEffectsBusy || isScreenStreaming || !cameraAvailable;
    swapCameraBtn.disabled = backgroundEffectsBusy || isScreenStreaming || !cameraAvailable;
    screenShareBtn.disabled = backgroundEffectsBusy;
    initScreenShareBtn.disabled = backgroundEffectsBusy;
}

// Image mode shows Upload, the last uploaded image (if any) and the bundled presets
function createBackgroundImageGrid() {
    backgroundImageGrid.replaceChildren();
    const createCard = (type, label, url) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'camera-bg-card';
        card.dataset.bgType = type;
        if (url) card.dataset.bgValue = url;
        card.title = label;
        card.setAttribute('aria-label', label);
        card.setAttribute('aria-pressed', 'false');
        backgroundImageGrid.appendChild(card);
        return card;
    };
    const appendImage = (card, url) => {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        if (url) img.src = url;
        card.appendChild(img);
    };

    const uploadCard = createCard('upload', 'Upload image');
    uploadCard.innerHTML = '<i class="fas fa-upload" aria-hidden="true"></i><span>Upload</span>';
    uploadCard.onclick = () => backgroundImageInput.click();

    const customCard = createCard('custom', 'Uploaded image');
    customCard.hidden = true;
    appendImage(customCard);
    customCard.onclick = () => {
        if (backgroundCustomImageUrl) selectBackgroundImage({ type: 'custom', url: backgroundCustomImageUrl });
    };

    for (const { name, url } of backgroundImagePresets) {
        const label = name.replace(/-/g, ' ');
        const card = createCard('preset', `${label.charAt(0).toUpperCase()}${label.slice(1)} background`, url);
        appendImage(card, url);
        card.onclick = () => selectBackgroundImage({ type: 'preset', url });
    }

    backgroundImageGrid.ondragover = (event) => {
        event.preventDefault();
        backgroundImageGrid.classList.add('drag-over');
    };
    backgroundImageGrid.ondragleave = () => backgroundImageGrid.classList.remove('drag-over');
    backgroundImageGrid.ondrop = (event) => {
        event.preventDefault();
        backgroundImageGrid.classList.remove('drag-over');
        const [file] = event.dataTransfer?.files || [];
        if (file && !backgroundEffectSelect.disabled) loadBackgroundImage(file);
    };
}

function updateBackgroundImageGrid(disabled) {
    const imageMode = backgroundEffectSelect.value === 'image';
    backgroundImageGrid.hidden = !imageMode;
    for (const card of backgroundImageGrid.querySelectorAll('.camera-bg-card')) {
        const type = card.dataset.bgType;
        if (type === 'custom') {
            card.hidden = !backgroundCustomImageUrl;
            const img = card.querySelector('img');
            if (img && backgroundCustomImageUrl && img.getAttribute('src') !== backgroundCustomImageUrl) {
                img.src = backgroundCustomImageUrl;
            }
        }
        const source = backgroundImageSource;
        const active =
            imageMode &&
            !!backgroundImage &&
            source?.type === type &&
            (type === 'custom' || card.dataset.bgValue === source.url);
        card.classList.toggle('active', active);
        card.setAttribute('aria-pressed', String(active));
        card.disabled = disabled;
    }
}

// Image mode without a picked image is effectively Off
function getBackgroundMode() {
    const mode = backgroundEffectSelect.value;
    return mode === 'image' && !backgroundImage ? 'off' : mode;
}

function isBackgroundLockedByRecording() {
    if (!recording || !recording.isStreamRecording()) return false;
    popupMessage('toast', 'Recording', 'Cannot change camera background while recording', 'top', null, 'warning');
    return true;
}

function stopCameraEffects(stopCamera = true) {
    const processor = cameraEffects;
    cameraEffects = null;
    processor?.stop(stopCamera);
}

function attachCameraBackgroundTrack(track) {
    if (!localMediaStream || isScreenStreaming) return;
    track.enabled = localMediaStream.getVideoTracks()[0]?.enabled ?? isVideoStreaming;
    localMediaStream = new MediaStream([track, ...localMediaStream.getAudioTracks()]);
    if (window.myVideo) window.myVideo.srcObject = localMediaStream;
    refreshMyVideoStreamToPeers(localMediaStream);
}

function handleBackgroundError(processor, error) {
    if (cameraEffects !== processor) return;
    console.error('Camera background effect', error);
    const track = processor.cameraTrack;
    backgroundEffectSelect.value = 'off';
    if (localMediaStream?.getVideoTracks()[0] === processor.outputTrack) attachCameraBackgroundTrack(track);
    if (screenComposer?.cameraTrack === processor.outputTrack) screenComposer.setCameraTrack(track);
    stopCameraEffects(false);
    updateBackgroundControls();
    popupMessage('warning', 'Camera background', 'Background effects unavailable. Continuing without effects.');
}

async function prepareCameraBackground(stream) {
    const track = stream.getVideoTracks()[0];
    if (track) limitVideoQualityToCamera(track);
    const mode = getBackgroundMode();
    if (!track || mode === 'off' || !BackgroundEffects.supported()) return stream;
    backgroundEffectsBusy = true;
    updateBackgroundControls();
    const processor = new BackgroundEffects((error) => handleBackgroundError(processor, error));
    processor.cameraTrack = track;
    cameraEffects = processor;
    try {
        // Start first: the worker engine passes frames through until it receives the background
        const processed = await processor.start(stream);
        await processor.setMode(mode, backgroundImage);
        if (processor.stopped) throw new Error('Camera processing stopped');
        if (cameraEffects !== processor) return stream;
        processor.outputTrack.enabled = track.enabled;
        return processed;
    } catch (error) {
        handleBackgroundError(processor, error);
        return stream;
    } finally {
        backgroundEffectsBusy = false;
        updateBackgroundControls();
    }
}

async function applyCameraBackground() {
    if (backgroundEffectsBusy || isScreenStreaming || !hasVideoTrack(localMediaStream)) return;
    if (isBackgroundLockedByRecording()) {
        backgroundEffectSelect.value = cameraEffects?.mode || 'off';
        updateBackgroundControls();
        return;
    }
    const stream = localMediaStream;
    const processor = cameraEffects;
    const mode = getBackgroundMode();
    // Remember the requested choice, not a later failure fallback, so a flaky network keeps the preference
    saveCameraBackground();
    backgroundEffectsBusy = true;
    updateBackgroundControls();
    try {
        if (mode === 'off') {
            if (processor) {
                attachCameraBackgroundTrack(processor.cameraTrack);
                stopCameraEffects(false);
            }
        } else if (processor) {
            await processor.setMode(mode, backgroundImage);
        } else {
            const processed = await prepareCameraBackground(stream);
            if (localMediaStream === stream && !isScreenStreaming) {
                attachCameraBackgroundTrack(processed.getVideoTracks()[0]);
            }
        }
    } catch (error) {
        handleBackgroundError(processor, error);
    } finally {
        backgroundEffectsBusy = false;
        updateBackgroundControls();
    }
}

function loadBackgroundImageElement(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Unable to load background image'));
        image.src = url;
    });
}

// Load and apply a background image ({ type: 'preset' | 'custom', url }), false keeps the current one
async function selectBackgroundImage(source) {
    if (backgroundEffectsBusy || isScreenStreaming || isBackgroundLockedByRecording()) return false;
    backgroundEffectsBusy = true;
    updateBackgroundControls();
    try {
        backgroundImage = await loadBackgroundImageElement(source.url);
        backgroundImageSource = { type: source.type, url: source.url };
        backgroundEffectSelect.value = 'image';
    } catch (error) {
        console.error('Camera background image', error);
        popupMessage('warning', 'Camera background', 'Unable to load background image.');
        return false;
    } finally {
        backgroundEffectsBusy = false;
        updateBackgroundControls();
    }
    await applyCameraBackground();
    return true;
}

async function loadBackgroundImage(file) {
    if (!file || backgroundEffectsBusy || isScreenStreaming) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        return popupMessage('warning', 'Camera background', 'Choose a PNG, JPEG or WebP image up to 10 MB.');
    }
    const url = URL.createObjectURL(file);
    if (!(await selectBackgroundImage({ type: 'custom', url }))) return URL.revokeObjectURL(url);
    // Keep the last upload as a tile, so it can be picked again after a preset
    if (backgroundCustomImageUrl && backgroundCustomImageUrl !== url) URL.revokeObjectURL(backgroundCustomImageUrl);
    backgroundCustomImageUrl = url;
    updateBackgroundControls();
    try {
        await cameraBackgroundDB?.put(CAMERA_BG_CUSTOM_KEY, file);
        localStorageConfig.video.settings.background.custom = true;
        saveLocalStorageConfig();
    } catch (error) {
        console.warn('Camera background: unable to save the image in this browser', error);
    }
}

function saveCameraBackground() {
    const source = backgroundImageSource;
    const saved = localStorageConfig.video.settings.background;
    saved.mode = getBackgroundMode();
    if (source?.type === 'preset') saved.image = { type: 'preset', url: source.url };
    else if (source?.type === 'custom') saved.image = { type: 'custom' };
    saveLocalStorageConfig();
}

// Restore the remembered background before the first camera starts, so it comes up with it
async function restoreCameraBackground() {
    if (backgroundRestored) return;
    backgroundRestored = true;
    const saved = localStorageConfig.video.settings.background;
    if (!saved || !BackgroundEffects.supported()) return;

    if (saved.custom) {
        try {
            const blob = await cameraBackgroundDB?.get(CAMERA_BG_CUSTOM_KEY);
            if (blob && typeof blob.type === 'string' && blob.type.startsWith('image/')) {
                backgroundCustomImageUrl = URL.createObjectURL(blob);
            }
        } catch (error) {
            console.warn('Camera background: unable to read the saved image', error);
        }
    }

    const { image } = saved;
    let source = null;
    if (image?.type === 'preset' && backgroundImagePresets.some((preset) => preset.url === image.url)) {
        source = { type: 'preset', url: image.url };
    } else if (image?.type === 'custom' && backgroundCustomImageUrl) {
        source = { type: 'custom', url: backgroundCustomImageUrl };
    }

    let mode = ['blur', 'image'].includes(saved.mode) ? saved.mode : 'off';
    if (source) {
        try {
            backgroundImage = await loadBackgroundImageElement(source.url);
            backgroundImageSource = source;
        } catch (error) {
            console.warn('Camera background: unable to restore the saved image', error);
        }
    }
    if (mode === 'image' && !backgroundImage) mode = 'off';
    backgroundEffectSelect.value = mode;
}

function swapCamera() {
    if (backgroundEffectsBusy || isScreenStreaming) return;
    if (recording && recording.isStreamRecording()) {
        return popupMessage('toast', 'Recording', 'Cannot swap camera while recording', 'top', null, 'warning');
    }
    swapCameraBtn.disabled = true;
    getSwapCameraStream(camera === 'user' ? 'environment' : 'user')
        .then(async (camStream) => {
            const wasVideoActive = isVideoStreaming;
            // A new track starts enabled: keep the camera off if it was off
            camStream.getVideoTracks()[0].enabled = wasVideoActive;
            activeVideoDeviceId = getStreamDeviceId(camStream, 'video') || activeVideoDeviceId;
            restoreDeviceSelect(videoSource, activeVideoDeviceId, setLocalStorageCameraConfig);
            camera = detectCameraFacingMode(camStream);
            stopCameraEffects();
            if (hasVideoTrack(localMediaStream)) {
                localMediaStream.getVideoTracks()[0].stop();
            }
            camStream = await prepareCameraBackground(camStream);
            camStream = new MediaStream([...camStream.getVideoTracks(), ...localMediaStream.getAudioTracks()]);
            refreshMyLocalVideoStream(camStream);
            refreshMyVideoStreamToPeers(camStream);
            setLocalVideoStatus(wasVideoActive);
            handleCameraMirror(window.myVideo, camera);
        })
        .catch((err) => {
            console.error('[Error] swapCamera', err);
            popupMessage('error', 'Switch camera', 'Error while switching camera: ' + err);
        })
        .finally(() => updateBackgroundControls());
}

/**
 * Open the front ('user') or back ('environment') camera with the selected video quality
 * @param {string} facingMode
 * @returns {Promise<MediaStream>}
 */
async function getSwapCameraStream(facingMode) {
    try {
        return await navigator.mediaDevices.getUserMedia({
            video: { ...getVideoConstraints(), facingMode: { exact: facingMode } },
        });
    } catch (err) {
        if (err.name !== 'OverconstrainedError') throw err;
        // The other camera may not support the selected quality, and some front cameras do not report a facing mode
        const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facingMode === 'user' ? facingMode : { exact: facingMode } },
        });
        resetVideoConstraints();
        return camStream;
    }
}

async function toggleScreenSharing() {
    if (backgroundEffectsBusy) return;
    if (recording && recording.isStreamRecording()) {
        return popupMessage(
            'toast',
            'Recording',
            'Cannot toggle screen sharing while recording',
            'top',
            null,
            'warning'
        );
    }
    const constraints = { audio: true, video: true };
    try {
        let newStream;
        if (!isScreenStreaming) {
            isMyAudioActiveBefore = localMediaStream?.getAudioTracks()[0]?.enabled ?? false;
            isMyVideoActiveBefore = localMediaStream?.getVideoTracks()[0]?.enabled ?? false;
            newStream = await getScreenWithMic(constraints, getAudioConstraints(getPreferredAudioDeviceId()));
            newStream = await applyNoiseSuppressionWithLogging(
                newStream,
                '✅ Noise suppression applied to screen sharing audio'
            );
            handleScreenTrackEnded(newStream.getVideoTracks()[0]);
            newStream = await composeScreenWithCamera(newStream);
        } else {
            if (fileStreamer) {
                // The microphone is opened again below, like after screen sharing
                isMyAudioActiveBefore = fileStreamer.micTrack?.enabled ?? isMyAudioActiveBefore;
                closeFileStreamer(true);
            }
            if (screenComposer) {
                // Release the camera shown over the screen before opening it again
                stopScreenComposer();
                stopCameraEffects();
            }
            // Go back to the camera/microphone used before sharing, not the browser defaults
            newStream = await getBestUserMedia({
                audio: getAudioConstraints(getPreferredAudioDeviceId()),
                video: getVideoConstraints(getPreferredVideoDeviceId()),
            });
            activeVideoDeviceId = getStreamDeviceId(newStream, 'video') || activeVideoDeviceId;
            activeAudioDeviceId = getStreamDeviceId(newStream, 'audio') || activeAudioDeviceId;
            selectDevice(videoSource, activeVideoDeviceId);
            selectDevice(audioSource, activeAudioDeviceId);
            newStream = await applyNoiseSuppressionWithLogging(
                newStream,
                '✅ Noise suppression restored after screen sharing'
            );
        }

        if (newStream) {
            // The camera keeps running while it is drawn over the screen
            if (!screenComposer) {
                stopCameraEffects();
                localMediaStream?.getVideoTracks().forEach((track) => track.stop());
            }
            if (isScreenStreaming) {
                if (hasVideoTrack(newStream)) camera = detectCameraFacingMode(newStream);
                newStream = await prepareCameraBackground(newStream);
            }
            isScreenStreaming = !isScreenStreaming;
            refreshMyAudioAndVideoStreamToPeers(newStream);
            setLocalScreenStatus(isScreenStreaming);
            updateBackgroundControls();

            // UI updates...
            if (window.myVideo) {
                window.myVideo.className = isScreenStreaming ? '' : 'mirror';
                window.myVideo.style.objectFit = isScreenStreaming ? 'contain' : '';
            }
            setShareButtons(isScreenStreaming);

            if (!isScreenStreaming) {
                setLocalAudioStatus(isMyAudioActiveBefore);
                setLocalVideoStatus(isMyVideoActiveBefore);
            }
        }
    } catch (err) {
        console.error('[Error] toggleScreenSharing', err);
        isScreenStreaming = false;
    }
}

function getPreferredVideoDeviceId() {
    return activeVideoDeviceId || localStorageConfig.video.devices.select.id || videoSource?.value || null;
}

function getPreferredAudioDeviceId() {
    return activeAudioDeviceId || localStorageConfig.audio.devices.select.id || audioSource?.value || null;
}

/**
 * Go back to the camera when sharing is stopped from the browser UI ("Stop sharing")
 * @param {MediaStreamTrack} track the screen video track
 */
function handleScreenTrackEnded(track) {
    track?.addEventListener(
        'ended',
        () => {
            if (isScreenStreaming) toggleScreenSharing();
        },
        { once: true }
    );
}

function getScreenCameraPosition() {
    const position = localStorageConfig.video.settings.screen_camera;
    return typeof ScreenCameraComposer !== 'undefined' && ScreenCameraComposer.isPosition(position) ? position : 'off';
}

function setScreenCameraPosition(position) {
    localStorageConfig.video.settings.screen_camera = position;
    saveLocalStorageConfig();
    if (screenComposer) {
        screenComposer.setPosition(position);
    } else if (isScreenStreaming && position !== 'off') {
        popupMessage('toast', 'Camera while sharing screen', 'Applies the next time you share your screen', 'top');
    }
}

/**
 * Draw the camera over the shared screen, if enabled and the camera is on
 * @param {MediaStream} screenStream
 * @returns {Promise<MediaStream>} the composed stream, or the screen stream as is
 */
async function composeScreenWithCamera(screenStream) {
    const position = getScreenCameraPosition();
    const cameraTrack = localMediaStream?.getVideoTracks()[0];
    if (position === 'off' || !isMyVideoActiveBefore || cameraTrack?.readyState !== 'live') return screenStream;
    if (!ScreenCameraComposer.supported()) return screenStream;
    const composer = new ScreenCameraComposer(position);
    try {
        const stream = await composer.start(screenStream, cameraTrack);
        screenComposer = composer;
        return stream;
    } catch (err) {
        console.warn('[Warning] Unable to show the camera over the shared screen', err);
        composer.stop(false);
        return screenStream;
    }
}

function stopScreenComposer() {
    const composer = screenComposer;
    screenComposer = null;
    composer?.stop();
}

function canShareScreen() {
    return !!(navigator.getDisplayMedia || navigator.mediaDevices?.getDisplayMedia);
}

function canShareFile() {
    return typeof FileStreamer !== 'undefined' && FileStreamer.supported();
}

function canStartSharing() {
    if (backgroundEffectsBusy) return false;
    if (recording && recording.isStreamRecording()) {
        popupMessage('toast', 'Recording', 'Cannot start sharing while recording', 'top', null, 'warning');
        return false;
    }
    return true;
}

function setShareButtons(active) {
    const name = 'action-btn ' + (active ? className.screenOff : className.screenOn);
    [initScreenShareBtn, screenShareBtn].forEach((btn) => {
        if (!btn) return;
        btn.className = name;
        setButtonLabel(btn, active ? 'Stop sharing' : 'Share screen or file');
    });
}

// While sharing a file the microphone is mixed with the file audio: (un)muting only affects the microphone
function getLocalMicTrack() {
    return fileStreamer ? fileStreamer.micTrack : localMediaStream?.getAudioTracks()[0];
}

async function handleShareBtnClick() {
    if (fileStreamer) return stopFileStream();
    if (isScreenStreaming) return toggleScreenSharing();
    const source = await chooseShareSource();
    if (source === 'screen') return toggleScreenSharing();
    if (source === 'file') openFileStreamPicker();
}

/**
 * @returns {Promise<'screen'|'file'|null>}
 */
async function chooseShareSource() {
    if (!canShareFile()) return 'screen';
    if (!canShareScreen()) return 'file';
    const result = await Swal.fire({
        background: swal.background,
        position: 'center',
        title: 'What do you want to share?',
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-desktop"></i> Screen',
        denyButtonText: '<i class="fas fa-film"></i> Video or audio file',
        cancelButtonText: 'Cancel',
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    });
    if (result.isConfirmed) return 'screen';
    if (result.isDenied) return 'file';
    return null;
}

function openFileStreamPicker() {
    if (!canStartSharing()) return;
    fileStreamInput.value = '';
    fileStreamInput.click();
}

function handleFileStreamEvents() {
    fileStreamInput.onchange = () => {
        const file = fileStreamInput.files[0];
        fileStreamInput.value = '';
        if (file) startFileStream(file);
    };
    fileStreamPlayBtn.onclick = () => fileStreamer?.togglePlay();
    fileStreamSeek.oninput = () => fileStreamer?.seek(Number(fileStreamSeek.value));
    fileStreamLoopBtn.onclick = () => fileStreamer?.setLoop(!fileStreamer.loop);
    fileStreamMonitorBtn.onclick = () => {
        if (!fileStreamer) return;
        const enabled = fileStreamMonitorBtn.getAttribute('aria-pressed') !== 'true';
        fileStreamer.setMonitor(enabled);
        fileStreamMonitorBtn.setAttribute('aria-pressed', String(enabled));
    };
    fileStreamVolume.oninput = () => fileStreamer?.setVolume(Number(fileStreamVolume.value));
    fileStreamStopBtn.onclick = () => stopFileStream();
}

/**
 * Send a local video/audio file instead of the camera (video) or together with the camera (audio),
 * with the microphone mixed in
 * @param {File} file
 */
async function startFileStream(file) {
    if (fileStreamer || fileStreamStarting || isScreenStreaming || !canStartSharing()) return;
    const kind = FileStreamer.getKind(file);
    if (!kind) {
        return popupMessage('toast', 'Share file', 'Please choose a video or audio file', 'top', null, 'warning');
    }
    const streamer = new FileStreamer(file, kind);
    let stream;
    fileStreamStarting = true;
    try {
        stream = await streamer.start(getLocalMicTrack() || null);
    } catch (err) {
        console.error('[Error] startFileStream', err);
        streamer.stop(false);
        return popupMessage('warning', 'Share file', 'Unable to share this file: ' + err.message);
    } finally {
        fileStreamStarting = false;
    }

    fileStreamer = streamer;
    streamer.onended = () => stopFileStream();
    streamer.onupdate = () => updateFileStreamBar();
    if (streamer.kind === 'video') {
        isMyVideoActiveBefore = localMediaStream?.getVideoTracks()[0]?.enabled ?? false;
        stopCameraEffects();
        localMediaStream?.getVideoTracks().forEach((track) => track.stop());
        refreshMyAudioAndVideoStreamToPeers(stream);
        setLocalScreenStatus(true);
        updateBackgroundControls();
        if (window.myVideo) {
            window.myVideo.className = '';
            window.myVideo.style.objectFit = 'contain';
        }
    } else {
        // Audio only: keep sending the camera as it is
        const videoTracks = localMediaStream?.getVideoTracks() || [];
        refreshMyAudioAndVideoStreamToPeers(new MediaStream([...videoTracks, ...stream.getAudioTracks()]));
    }
    setShareButtons(true);
    showFileStreamBar(file.name, streamer.kind);
}

async function stopFileStream() {
    const streamer = fileStreamer;
    if (!streamer) return;
    if (recording && recording.isStreamRecording()) {
        return popupMessage(
            'toast',
            'Recording',
            'Cannot stop sharing the file while recording',
            'top',
            null,
            'warning'
        );
    }
    // Back to the camera and microphone, like after screen sharing
    if (streamer.kind === 'video') return toggleScreenSharing();
    const micTrack = streamer.micTrack;
    closeFileStreamer(false);
    const videoTracks = localMediaStream?.getVideoTracks() || [];
    refreshMyAudioAndVideoStreamToPeers(new MediaStream([...videoTracks, ...(micTrack ? [micTrack] : [])]));
    setShareButtons(false);
}

/**
 * @param {boolean} stopMic also stop the microphone (true when it is opened again right after)
 */
function closeFileStreamer(stopMic) {
    const streamer = fileStreamer;
    fileStreamer = null;
    streamer?.stop(stopMic);
    fileStreamBar.hidden = true;
}

function showFileStreamBar(name, kind) {
    fileStreamName.textContent = name;
    fileStreamName.title = name;
    fileStreamIcon.className = kind === 'video' ? 'fas fa-film' : 'fas fa-music';
    fileStreamVolume.value = '1';
    fileStreamMonitorBtn.setAttribute('aria-pressed', 'true');
    fileStreamBar.hidden = false;
    updateFileStreamBar();
}

function updateFileStreamBar() {
    const streamer = fileStreamer;
    if (!streamer) return;
    const duration = Number.isFinite(streamer.duration) ? streamer.duration : 0;
    fileStreamPlayBtn.className = streamer.paused ? 'fas fa-play' : 'fas fa-pause';
    setButtonLabel(fileStreamPlayBtn, streamer.paused ? 'Play' : 'Pause');
    fileStreamTime.textContent = FileStreamer.formatTime(streamer.currentTime);
    fileStreamDuration.textContent = FileStreamer.formatTime(duration);
    fileStreamSeek.max = String(duration);
    fileStreamSeek.disabled = !duration;
    // Do not fight the user while dragging the seek bar
    if (!fileStreamSeek.matches(':active')) fileStreamSeek.value = String(streamer.currentTime);
    fileStreamLoopBtn.setAttribute('aria-pressed', String(streamer.loop));
}

function changeCamera(deviceId = false) {
    if (backgroundEffectsBusy || isScreenStreaming) return;
    if (recording && recording.isStreamRecording()) {
        return popupMessage('toast', 'Recording', 'Cannot change camera while recording', 'top', null, 'warning');
    }
    const videoConstraints = getVideoConstraints(deviceId);

    navigator.mediaDevices
        .getUserMedia({
            video: videoConstraints,
        })
        .then(async (camStream) => {
            activeVideoDeviceId = getStreamDeviceId(camStream, 'video') || activeVideoDeviceId;
            camera = detectCameraFacingMode(camStream);
            stopCameraEffects();
            // Remove all existing video tracks from localMediaStream
            if (localMediaStream) {
                localMediaStream.getVideoTracks().forEach((track) => {
                    track.stop();
                    localMediaStream.removeTrack(track);
                });
            }
            camStream = await prepareCameraBackground(camStream);
            // Add the new video track to localMediaStream
            const newVideoTrack = camStream.getVideoTracks()[0];
            if (localMediaStream && newVideoTrack) {
                localMediaStream.addTrack(newVideoTrack);
            } else if (!localMediaStream && newVideoTrack) {
                localMediaStream = new MediaStream([newVideoTrack]);
            }
            refreshMyLocalVideoStream(localMediaStream);
            refreshMyVideoStreamToPeers(localMediaStream);
            setVideoButtons(isVideoStreaming);
            handleCameraMirror(window.myVideo, camera);
        })
        .catch((err) => {
            console.error('[Error] changeCamera', err);
            // Keep showing the camera that is still in use
            restoreDeviceSelect(videoSource, activeVideoDeviceId, setLocalStorageCameraConfig);
            popupMessage('error', 'Change camera', 'Error while swapping camera' + err);
        });
}

async function changeMicrophone(deviceId = false) {
    if (recording && recording.isStreamRecording()) {
        return popupMessage('toast', 'Recording', 'Cannot change microphone while recording', 'top', null, 'warning');
    }
    return replaceLocalMicrophone(deviceId);
}

function isRNNoiseSelected() {
    return (
        !!localStorageConfig?.audio?.settings?.noise_suppression &&
        typeof RNNoiseProcessor !== 'undefined' &&
        RNNoiseProcessor.isSupported()
    );
}

function getAudioConstraints(deviceId = null) {
    const audioConstraints = {
        echoCancellation: true,
        autoGainControl: true,
        // Browser noise suppression is on unless RNNoise replaces it
        noiseSuppression: !isRNNoiseSelected(),
    };
    // Safari and Firefox work better with 'ideal' instead of 'exact'
    if (deviceId) {
        audioConstraints.deviceId = isSafari || isFirefox ? { ideal: deviceId } : { exact: deviceId };
    }
    console.log('Audio constraints', audioConstraints);
    return audioConstraints;
}

function isAudioOutputSupported() {
    return typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
}

function getSelectedSpeakerId() {
    return localStorageConfig?.speaker?.devices?.select?.id || null;
}

async function applySinkId(element, sinkId) {
    if (!element || !isAudioOutputSupported() || typeof element.setSinkId !== 'function') return;
    if (!sinkId) return;
    try {
        await element.setSinkId(sinkId);
    } catch (err) {
        // The saved speaker may be gone: the default output keeps working
        if (err.name === 'NotFoundError')
            console.warn('applySinkId: speaker not found, using the default output', sinkId);
        else console.error('[Error] applySinkId', err);
    }
}

function changeSpeaker(sinkId = false) {
    if (!sinkId || !isAudioOutputSupported()) return;
    const mediaElements = document.querySelectorAll('audio, video');
    mediaElements.forEach((element) => applySinkId(element, sinkId));
    console.log('Speaker (audio output) changed to', sinkId);
}

async function playTestSound() {
    const audioToPlay = new Audio('../sounds/speaker.mp3');
    audioToPlay.volume = 0.5;
    const sinkId = getSelectedSpeakerId();
    if (sinkId) await applySinkId(audioToPlay, sinkId);
    try {
        await audioToPlay.play();
    } catch (err) {
        console.error('[Error] playTestSound', err);
        popupMessage('toast', 'Test speaker', 'Unable to play test sound', 'top', null, 'warning');
    }
}

function getQualityDimensions() {
    return {
        default: { width: 1280, height: 720 },
        qvga: { width: 320, height: 240 },
        vga: { width: 640, height: 480 },
        hd: { width: 1280, height: 720 },
        fhd: { width: 1920, height: 1080 },
        '2k': { width: 2560, height: 1440 },
        '4k': { width: 3840, height: 2160 },
        '6k': { width: 6144, height: 3456 },
        '8k': { width: 7680, height: 4320 },
    };
}

/**
 * Offer only the video qualities the camera supports (all of them when the browser can't tell)
 * @param {MediaStreamTrack} videoTrack raw camera track
 */
function limitVideoQualityToCamera(videoTrack) {
    const { width, height } = videoTrack.getCapabilities?.() || {};
    // Width and height can be swapped on mobile: compare the long and the short side
    const maxSides = [width?.max || Infinity, height?.max || Infinity];
    const maxLong = Math.max(...maxSides);
    const maxShort = Math.min(...maxSides);
    const qualityDimensions = getQualityDimensions();

    for (const option of videoQualitySelect.options) {
        const { width, height } = qualityDimensions[option.value];
        const unsupported =
            option.value !== 'default' && (Math.max(width, height) > maxLong || Math.min(width, height) > maxShort);
        option.hidden = unsupported;
        option.disabled = unsupported; // Safari still lists hidden options
    }

    if (!isSelectedQualityUnsupported()) return;

    resetVideoConstraints();
    videoTrack
        .applyConstraints(getVideoConstraints())
        .catch((err) => console.warn('Unable to apply the default video quality', err));
}

function isSelectedQualityUnsupported() {
    return !!videoQualitySelect.options[videoQualitySelect.selectedIndex]?.disabled;
}

function getVideoConstraints(deviceId = false) {
    let videoConstraints = true;

    elemDisable(videoQualitySelect, localStorageConfig.video.settings.best_quality || !cameraAvailable);
    elemDisable(videoFpsSelect, localStorageConfig.video.settings.best_quality || !cameraAvailable);

    if (localStorageConfig.video.settings.best_quality) {
        resetVideoConstraints();
        videoConstraints = {
            width: { ideal: 7680 },
            height: { ideal: 4320 },
            frameRate: { ideal: 60 },
        };
    } else {
        const videoQuality = videoQualitySelect.value;
        const videoFrameRate = videoFpsSelect.value === 'default' ? 30 : parseInt(videoFpsSelect.value, 10);

        // Helper function to create constraint type based on browser
        const createConstraintType = (value) => ({
            [isFirefox || isSafari || videoQuality === 'default' ? 'ideal' : 'exact']: value,
        });

        // Build video constraints from dimensions
        const dimensions = getQualityDimensions()[videoQuality];
        if (dimensions) {
            videoConstraints = {
                width: createConstraintType(dimensions.width),
                height: createConstraintType(dimensions.height),
            };
        }

        // Handle FPS and UI state
        if (videoQuality === 'default') {
            videoFpsSelect.disabled = true;
            videoFpsSelect.selectedIndex = 0;
        } else if (videoConstraints !== true) {
            // Only add frameRate for non-Firefox and non-Safari browsers
            if (!isFirefox && !isSafari) {
                videoConstraints.frameRate = createConstraintType(videoFrameRate);
            }
            videoFpsSelect.disabled = false;
        }
    }

    // Add device constraint if specified
    if (deviceId) {
        videoConstraints = {
            ...videoConstraints,
            deviceId: isSafari || isFirefox ? { ideal: deviceId } : { exact: deviceId },
        };
    }

    // Firefox and Safari-specific constraint cleanup
    if (isFirefox || isSafari) {
        // Remove frameRate constraint as Firefox and Safari have inconsistent support
        if (videoConstraints && typeof videoConstraints === 'object') {
            delete videoConstraints.frameRate;
        }
        console.log(
            `${isSafari ? 'Safari' : 'Firefox'}: Using ideal constraints instead of exact for better compatibility`
        );
    }

    console.log('Video constraints', videoConstraints);
    return videoConstraints;
}

function setLocalStorageCameraConfig(target) {
    localStorageConfig.video.devices.select.index = target.selectedIndex;
    localStorageConfig.video.devices.select.label = target.options[target.selectedIndex].text;
    localStorageConfig.video.devices.select.id = target.value;
}

function setLocalStorageAudioConfig(target) {
    localStorageConfig.audio.devices.select.index = target.selectedIndex;
    localStorageConfig.audio.devices.select.label = target.options[target.selectedIndex].text;
    localStorageConfig.audio.devices.select.id = target.value;
}

function setLocalStorageSpeakerConfig(target) {
    localStorageConfig.speaker.devices.select.index = target.selectedIndex;
    localStorageConfig.speaker.devices.select.label = target.options[target.selectedIndex].text;
    localStorageConfig.speaker.devices.select.id = target.value;
}

/**
 * Show the device in use in the select (after a camera switch or a failed change) and save it as the preference
 * @param {HTMLSelectElement} select
 * @param {string|null} deviceId
 * @param {function} setLocalStorageConfig
 */
function restoreDeviceSelect(select, deviceId, setLocalStorageConfig) {
    if (!selectDevice(select, deviceId)) return;
    setLocalStorageConfig(select);
    saveLocalStorageConfig();
}

/**
 * Show the devices actually in use in the selects (the saved ones may have been busy).
 * The saved preference is left untouched so it is retried on the next join.
 */
function syncDeviceSelects() {
    selectDevice(videoSource, activeVideoDeviceId);
    selectDevice(audioSource, activeAudioDeviceId);
    if (!cameraAvailable) disableCameraControls();
    if (!microphoneAvailable) disableMicrophoneControls();
}

/**
 * Show a disabled placeholder in the select (the saved device preference is left untouched)
 * @param {HTMLSelectElement} select
 * @param {string} label
 */
function showNoDevice(select, label) {
    select.querySelectorAll('option[data-placeholder]').forEach((option) => option.remove());
    const placeholder = new Option(label, '');
    placeholder.dataset.placeholder = 'true';
    select.add(placeholder);
    select.selectedIndex = placeholder.index;
    select.disabled = true;
}

// Without a microphone there is nothing to configure, the button stays visible to explain why and to retry
function disableMicrophoneControls() {
    showNoDevice(audioSource, 'No microphone');
    elemDisable(switchNoiseSuppression, true);
    elemDisplay(pushToTalkDiv, false);
    updateMediaButtonsUI();
}

// Without a camera there is nothing to configure, the button stays visible to explain why and to retry
function disableCameraControls() {
    elemDisplay(swapCameraBtn, false);
    elemDisable(videoQualitySelect, true);
    elemDisable(videoFpsSelect, true);
    elemDisable(switchMaxVideoQuality, true);
    showNoDevice(videoSource, 'No camera');
    backgroundEffectSelect.value = 'off';
    updateBackgroundControls();
    updateMediaButtonsUI();
}

function restoreMicrophoneControls() {
    audioSource.disabled = false;
    elemDisable(switchNoiseSuppression, false);
    if (!isMobileDevice) pushToTalkDiv.style.display = '';
    updateMediaButtonsUI();
}

function restoreCameraControls() {
    videoSource.disabled = false;
    elemDisable(switchMaxVideoQuality, false);
    elemDisable(videoQualitySelect, localStorageConfig.video.settings.best_quality);
    updateBackgroundControls();
    setupSwapCameraBtn();
    updateMediaButtonsUI();
}

// Created once and moved into each new self-view, so its state survives when the self-view is rebuilt
function createSwapCameraBtn() {
    const button = document.createElement('button');
    button.id = 'swapCameraBtn';
    button.type = 'button';
    button.className = 'fas fa-camera-rotate';
    button.style.display = 'none';
    button.setAttribute('aria-label', 'Switch camera');
    return button;
}

async function setupSwapCameraBtn() {
    let videoInputs = 0;
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        videoInputs = devices.filter((device) => device.kind === 'videoinput').length;
    } catch (err) {
        console.warn('Unable to enumerate cameras', err);
    }
    if (cameraAvailable && videoInputs > 1 && isMobileDevice) {
        swapCameraBtn.onclick = () => {
            swapCamera();
        };
        swapCameraBtn.style.display = '';
    } else {
        elemDisplay(swapCameraBtn, false);
    }
}

/**
 * Label the mic/camera buttons with what a click does, from the icon they show.
 * Unavailable devices are marked too: their buttons stay clickable to explain why and to retry.
 */
function updateMediaButtonsUI() {
    const groups = [
        {
            available: microphoneAvailable,
            elements: [audioBtn, initAudioBtn],
            offIcon: 'fa-microphone-slash',
            on: 'Mute microphone',
            off: 'Unmute microphone',
            unavailable: 'Microphone unavailable, click to try again',
        },
        {
            available: cameraAvailable,
            elements: [videoBtn, initVideoBtn],
            offIcon: 'fa-video-slash',
            on: 'Turn off camera',
            off: 'Turn on camera',
            unavailable: 'Camera unavailable, click to try again',
        },
    ];
    groups.forEach(({ available, elements, offIcon, on, off, unavailable }) => {
        elements.forEach((el) => {
            if (!el) return;
            if (available) {
                el.removeAttribute('data-media-unavailable');
            } else {
                el.setAttribute('data-media-unavailable', 'true');
            }
            const isPushToTalk = el === audioBtn && isPushToTalkActive;
            const label = isPushToTalk ? 'Hold the space bar to talk' : el.classList.contains(offIcon) ? off : on;
            setButtonLabel(el, available ? label : unavailable);
        });
    });
}

/**
 * Describe why a device is unavailable, based on the last getUserMedia error
 * @param {string} kind 'audio' or 'video'
 * @returns {{type: string, title: string, text: string}}
 */
function getMediaUnavailableInfo(kind) {
    const device = kind === 'audio' ? 'microphone' : 'camera';
    const Device = kind === 'audio' ? 'Microphone' : 'Camera';
    const messages = {
        blocked: {
            title: `${Device} blocked`,
            text: `Permission denied. Please allow access to the ${device} in your browser settings, then try again.`,
        },
        missing: {
            title: `No ${device} found`,
            text: `No ${device} was detected. Connect one, then try again.`,
        },
        busy: {
            title: `${Device} busy`,
            text: `The ${device} may be in use by another app. Close it, then try again.`,
        },
        error: {
            title: `${Device} unavailable`,
            text: `Unable to access the ${device}. Check your browser and system settings, then try again.`,
        },
    };
    const types = {
        NotAllowedError: 'blocked',
        PermissionDeniedError: 'blocked',
        SecurityError: 'blocked',
        NotFoundError: 'missing',
        DevicesNotFoundError: 'missing',
        NotReadableError: 'busy',
        TrackStartError: 'busy',
        AbortError: 'busy',
    };
    const type = types[mediaErrors[kind]] || 'error';
    return { type, ...messages[type] };
}

/**
 * Explain why the camera/microphone is unavailable and let the user try again
 * @param {string} kind 'audio' or 'video'
 */
function showMediaUnavailable(kind) {
    if (isRetryingMedia) return;
    const info = getMediaUnavailableInfo(kind);
    Swal.fire({
        background: swal.background,
        position: 'center',
        icon: 'warning',
        title: info.title,
        text: info.text,
        footer: '<a href="https://blog.addpipe.com/common-getusermedia-errors/" target="_blank" rel="noopener noreferrer">Check the common getUserMedia errors</a>',
        showCancelButton: true,
        reverseButtons: true,
        confirmButtonText: 'Try again',
        cancelButtonText: 'Close',
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    }).then((result) => {
        if (result.isConfirmed) retryMediaAccess([kind]);
    });
}

/**
 * Ask again for the camera/microphone (after the user fixed the permission or plugged the device)
 * and start sharing them with the peer when already in a call
 * @param {Array<string>} kinds 'audio' and/or 'video'
 */
async function retryMediaAccess(kinds) {
    if (isRetryingMedia || !kinds.length) return;
    if (isScreenStreaming || fileStreamer) {
        return popupMessage('toast', 'Sharing', 'Stop sharing to retry the camera/microphone', 'top', null, 'warning');
    }
    if (recording && recording.isStreamRecording()) {
        return popupMessage(
            'toast',
            'Recording',
            'Cannot retry the camera/microphone while recording',
            'top',
            null,
            'warning'
        );
    }
    isRetryingMedia = true;

    const wantAudio = kinds.includes('audio');
    const wantVideo = kinds.includes('video');
    const got = { audio: false, video: false };
    let rawStream = null;
    let newStream = null;
    try {
        const audioDeviceId = localStorageConfig.audio.devices.select.id || (audioSource && audioSource.value);
        const videoDeviceId = localStorageConfig.video.devices.select.id || (videoSource && videoSource.value);

        // The video constraints helper keeps the camera selects disabled while the camera is unavailable
        if (wantVideo) cameraAvailable = true;
        const stream = (rawStream = await getBestUserMedia({
            audio: wantAudio && getAudioConstraints(audioDeviceId),
            video: wantVideo && getVideoConstraints(videoDeviceId),
        }));
        got.audio = wantAudio && hasAudioTrack(stream);
        got.video = wantVideo && hasVideoTrack(stream);
        if (wantAudio) microphoneAvailable = got.audio;
        if (wantVideo) cameraAvailable = got.video;

        if (got.audio || got.video) {
            if (got.audio) activeAudioDeviceId = getStreamDeviceId(stream, 'audio') || activeAudioDeviceId;
            if (got.video) activeVideoDeviceId = getStreamDeviceId(stream, 'video') || activeVideoDeviceId;
            newStream = await applyNoiseSuppressionToLocalStream(stream);
            if (got.video) camera = detectCameraFacingMode(newStream);
            newStream = await prepareCameraBackground(newStream);
        }
    } catch (err) {
        console.error('[Error] retry media access', err);
        rawStream?.getTracks().forEach((track) => track.stop());
        newStream = null;
        got.audio = got.video = false;
        if (wantAudio) microphoneAvailable = false;
        if (wantVideo) cameraAvailable = false;
    }

    try {
        if (newStream && (got.audio || got.video)) {
            // Keep the tracks of the device that was not retried
            const kept = (localMediaStream?.getTracks() || []).filter((track) => !got[track.kind]);
            localMediaStream?.getTracks().forEach((track) => got[track.kind] && track.stop());
            localMediaStream = buildUniqueMediaStream(new MediaStream([...kept, ...newStream.getTracks()]));
            setLocalMedia(localMediaStream);
            if (got.video) refreshMyVideoStreamToPeers(localMediaStream);
            if (got.audio) refreshMyAudioStreamToPeers(localMediaStream);
            if (got.audio && !isPushToTalkActive) setLocalAudioStatus(true);
            if (got.video) setLocalVideoStatus(true);
            handleCameraMirror(window.myVideo, camera);
            await enumerateDevices();
            selectDevice(videoSource, activeVideoDeviceId);
            selectDevice(audioSource, activeAudioDeviceId);
            selectDevice(audioOutputSource, getSelectedSpeakerId());
            if (got.audio) changeSpeaker(audioOutputSource.value);
        }
        if (got.audio) restoreMicrophoneControls();
        if (got.video) restoreCameraControls();
        syncDeviceSelects();
        updateBackgroundControls();
        updateMediaButtonsUI();
    } catch (err) {
        console.error('[Error] apply retried media', err);
    } finally {
        isRetryingMedia = false;
    }

    const failed = kinds.filter((kind) => !got[kind === 'audio' ? 'audio' : 'video']);
    if (failed.length) return showMediaUnavailable(failed[0]);
    popupMessage(
        'toast',
        'Ready',
        kinds.length > 1
            ? 'Camera and microphone are ready'
            : kinds[0] === 'audio'
              ? 'Microphone is ready'
              : 'Camera is ready',
        'top'
    );
}

function saveLocalStorageConfig() {
    localStorageConfig.video.devices.count = LS.DEVICES_COUNT.video;
    localStorageConfig.audio.devices.count = LS.DEVICES_COUNT.audio;
    localStorageConfig.speaker.devices.count = LS.DEVICES_COUNT.speaker;
    LS.setConfig(localStorageConfig);
}

function loadLocalStorageConfig() {
    videoSource.selectedIndex = localStorageConfig.video.devices.select.index;
    videoQualitySelect.selectedIndex = localStorageConfig.video.settings.quality_index;
    videoFpsSelect.selectedIndex = localStorageConfig.video.settings.fps_index;
    // Saved with another camera
    if (isSelectedQualityUnsupported()) resetVideoConstraints();
    audioSource.selectedIndex = localStorageConfig.audio.devices.select.index;
    if (isAudioOutputSupported() && audioOutputSource.options.length > 0 && !audioOutputSource.disabled) {
        audioOutputSource.selectedIndex = localStorageConfig?.speaker?.devices?.select?.index ?? 0;
    }
    switchNoiseSuppression.checked = localStorageConfig?.audio?.settings?.noise_suppression ?? false;
    switchMaxVideoQuality.checked = localStorageConfig.video.settings.best_quality;
    screenCameraSelect.value = getScreenCameraPosition();
    if (localStorageConfig.video.init.hide) initHideMeBtn.click();
    if (
        !localStorageConfig.video.settings.best_quality &&
        (localStorageConfig.video.settings.quality_index !== 0 || localStorageConfig.video.settings.fps_index !== 0)
    ) {
        refreshVideoConstraints();
    }
}

function endCall() {
    saveLocalStorageConfig();
    surveyURL ? giveMeFeedback() : redirectOnLeave();
}

function giveMeFeedback() {
    Swal.fire({
        showDenyButton: true,
        showCancelButton: true,
        focusDeny: true,
        background: swal.background,
        imageUrl: image.feedback,
        imageHeight: 72,
        position: 'center',
        title: 'Leave the meeting?',
        text: 'You can optionally rate your MiroTalk experience before you go.',
        confirmButtonText: 'Leave & rate',
        denyButtonText: 'Leave without rating',
        cancelButtonText: 'Stay in meeting',
        customClass: { popup: 'leave-popup', actions: 'leave-actions' },
        showClass: { popup: 'animate__animated animate__fadeIn' },
        hideClass: { popup: 'animate__animated animate__fadeOut' },
    }).then((result) => {
        if (result.isConfirmed) {
            redirectToSurvey();
        } else if (result.isDenied) {
            redirectOnLeave();
        }
    });
}

function redirectToSurvey() {
    signalingSocket.disconnect();
    surveyURL ? openURL(surveyURL) : openURL('/');
}

function redirectOnLeave() {
    signalingSocket.disconnect();
    redirectURL ? openURL(redirectURL) : openURL('/');
}

function attachMediaStream(element, stream) {
    element.srcObject = stream;
    console.log('Success, media stream attached');
}

function setLocalAudioStatus(active = true, e = false) {
    console.log(`This PeerId ${thisPeerId} audio status`, active);
    isAudioStreaming = active;
    setAudioButtons(active, e);
    emitPeerStatus('audio', active);
    localStorageConfig.audio.init.active = active;
    saveLocalStorageConfig();
}

function setLocalVideoStatus(active = true, e = false) {
    console.log(`This PeerId ${thisPeerId} video status`, active);
    isVideoStreaming = active;
    setVideoButtons(active, e);
    emitPeerStatus('video', active);
    localStorageConfig.video.init.active = active;
    saveLocalStorageConfig();
    elemDisable(videoQualitySelect, !active || localStorageConfig.video.settings.best_quality || !cameraAvailable);
    syncSettingsVideoPreview();
}

function setLocalScreenStatus(active = false, e = false) {
    console.log(`This PeerId ${thisPeerId} screen status`, active);
    isScreenStreaming = active;
    setVideoButtons(active, e);
    emitPeerStatus('screen', active);
    if (active) {
        // Sharing with the camera off still sends video: peers joining later must not show the avatar
        isVideoStreaming = true;
        emitPeerStatus('video', true);
    }
}

function setAudioButtons(active, e = false) {
    const micTrack = getLocalMicTrack();
    if (micTrack) micTrack.enabled = active;
    if (e) e.target.className = active ? className.audioOn : className.audioOff;
    if (window.myAudioStatusIcon) setAudioStatusIcon(window.myAudioStatusIcon, active);
    if (audioBtn) audioBtn.className = 'action-btn ' + (active ? className.audioOn : className.audioOff);
    if (initAudioBtn) initAudioBtn.className = 'action-btn ' + (active ? className.audioOn : className.audioOff);
    updateMediaButtonsUI();
}

// Microphone indicator in the corner of the video (status only, not a control)
function setAudioStatusIcon(icon, active) {
    const label = active ? 'Microphone on' : 'Microphone off';
    icon.className = 'audioStatusIcon ' + (active ? className.audioOn : className.audioOff);
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', label);
    icon._tippy ? icon._tippy.setContent(label) : setTippy(icon, label, 'bottom');
}

function setVideoButtons(active, e = false) {
    if (cameraEffects && !isScreenStreaming) cameraEffects.cameraTrack.enabled = active;
    if (localMediaStream.getVideoTracks()[0]) {
        localMediaStream.getVideoTracks()[0].enabled = active;
    }
    if (e) e.target.className = active ? className.videoOn : className.videoOff;
    if (videoBtn) videoBtn.className = 'action-btn ' + (active ? className.videoOn : className.videoOff);
    if (initVideoBtn) initVideoBtn.className = 'action-btn ' + (active ? className.videoOn : className.videoOff);
    updateMediaButtonsUI();
    if (window.myVideoAvatarImage) elemDisplay(window.myVideoAvatarImage, active ? false : true);
}

function resetVideoConstraints() {
    videoQualitySelect.selectedIndex = videoQualitySelectedIndex = 0;
    videoFpsSelect.selectedIndex = videoFpsSelectedIndex = 0;
    localStorageConfig.video.settings.quality_index = 0;
    localStorageConfig.video.settings.fps_index = 0;
    saveLocalStorageConfig();
}

function refreshVideoConstraints() {
    if (isScreenStreaming || backgroundEffectsBusy) return;
    // Check if localMediaStream exists and has video tracks
    if (!localMediaStream || !hasVideoTrack(localMediaStream)) {
        console.warn('Cannot refresh video constraints: no video track available');
        return;
    }

    const videoTrack = cameraEffects?.cameraTrack || localMediaStream.getVideoTracks()[0];
    if (!videoTrack) {
        console.warn('Cannot refresh video constraints: video track is undefined');
        return;
    }

    videoTrack
        .applyConstraints(getVideoConstraints(videoSource.value))
        .then(() => {
            logStreamSettingsInfo('refreshVideoConstraints', localMediaStream);
            refreshMyVideoStreamToPeers(localMediaStream);
            videoQualitySelectedIndex = videoQualitySelect.selectedIndex;
            videoFpsSelectedIndex = videoFpsSelect.selectedIndex;
            localStorageConfig.video.settings.quality_index = videoQualitySelectedIndex;
            localStorageConfig.video.settings.fps_index = videoFpsSelectedIndex;
            saveLocalStorageConfig();
        })
        .catch((err) => {
            videoQualitySelect.selectedIndex = videoQualitySelectedIndex;
            videoFpsSelect.selectedIndex = videoFpsSelectedIndex;
            localStorageConfig.video.settings.quality_index = videoQualitySelectedIndex;
            localStorageConfig.video.settings.fps_index = videoFpsSelectedIndex;
            saveLocalStorageConfig();
            console.error('refreshVideoConstraints', err);
            popupMessage(
                'warning',
                'Video quality/fps',
                "Your device doesn't support the selected video quality and fps, please select the another one."
            );
        });
}

function refreshMyLocalVideoStream(stream) {
    localMediaStream = buildUniqueMediaStream(stream);
    setLocalMedia(localMediaStream);
    logStreamSettingsInfo('refreshMyLocalVideoStream', localMediaStream);
}

function refreshMyLocalAudioStream(stream) {
    localMediaStream = buildUniqueMediaStream(stream);
    setLocalMedia(localMediaStream);
    logStreamSettingsInfo('refreshMyLocalAudioStream', localMediaStream);
}

function replaceOrAddTrack(pc, kind, track, stream) {
    let sender = pc.getSenders().find((s) => s.track && s.track.kind === kind);
    if (sender) {
        sender.replaceTrack(track);
    } else if (track) {
        pc.addTrack(track, stream);
        if (typeof pc.onnegotiationneeded === 'function') pc.onnegotiationneeded();
    }
}

function refreshMyVideoStreamToPeers(stream) {
    if (!thereIsPeerConnections()) return;
    const videoTrack = hasVideoTrack(stream) ? stream.getVideoTracks()[0] : null;
    for (let peerId in peerConnections) {
        replaceOrAddTrack(peerConnections[peerId], 'video', videoTrack, localMediaStream);
    }
}

function refreshMyAudioStreamToPeers(stream) {
    if (!thereIsPeerConnections()) return;
    const audioTrack = hasAudioTrack(stream) ? stream.getAudioTracks()[0] : null;
    for (let peerId in peerConnections) {
        replaceOrAddTrack(peerConnections[peerId], 'audio', audioTrack, localMediaStream);
    }
}

function refreshMyAudioAndVideoStreamToPeers(stream) {
    localMediaStream = buildUniqueMediaStream(stream);
    setLocalMedia(localMediaStream);
    refreshMyVideoStreamToPeers(localMediaStream);
    refreshMyAudioStreamToPeers(localMediaStream);
    logStreamSettingsInfo('refreshMyAudioAndVideoStreamToPeers', localMediaStream);
}

function createVideoMenuItem(id, iconClass, label, { checkable = false, keepOpen = false } = {}) {
    const item = document.createElement('button');
    const icon = document.createElement('i');
    const text = document.createElement('span');
    item.id = id;
    item.type = 'button';
    item.className = 'videoMenuItem';
    item.tabIndex = -1;
    item.setAttribute('role', checkable ? 'menuitemcheckbox' : 'menuitem');
    if (checkable) item.setAttribute('aria-checked', 'false');
    if (keepOpen) item.dataset.keepOpen = 'true';
    icon.className = iconClass;
    icon.setAttribute('aria-hidden', 'true');
    text.textContent = label;
    item.append(icon, text);
    return item;
}

/**
 * Options menu of a video: the button goes in the video header, the menu in the video wrap
 * @param {string} id
 * @param {HTMLButtonElement[]} items from createVideoMenuItem
 * @returns {{ button: HTMLButtonElement, menu: HTMLDivElement }}
 */
function createVideoMenu(id, items) {
    const button = document.createElement('button');
    const menu = document.createElement('div');
    button.id = id + 'Btn';
    button.type = 'button';
    button.className = className.more;
    button.setAttribute('aria-label', 'More options');
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    menu.id = id;
    menu.className = 'videoMenu';
    menu.hidden = true;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Video options');
    menu.append(...items);
    const isHovered = handleVideoMenuHover(button, menu);
    button.addEventListener('click', (e) => {
        if (activeVideoMenu?.menu !== menu) return openVideoMenu(button, menu);
        // Hovering already opened it: a mouse click must not close it (detail is 0 with the keyboard)
        if (!isHovered() || e.detail === 0) closeVideoMenu();
    });
    menu.addEventListener('click', (e) => {
        const item = e.target.closest('.videoMenuItem');
        // detail is 0 when activated with the keyboard
        if (item && !item.dataset.keepOpen) closeVideoMenu(e.detail === 0);
    });
    return { button, menu };
}

/**
 * With a mouse the menu opens on hover and closes when leaving it
 * @param {HTMLButtonElement} button
 * @param {HTMLDivElement} menu
 * @returns {function(): boolean} whether the mouse is over the button
 */
function handleVideoMenuHover(button, menu) {
    const OPEN_DELAY = 150; // Not when the mouse is only crossing the video
    const CLOSE_DELAY = 200; // Time to cross the gap between the button and the menu
    let isHovered = false;
    let timer = null;
    const isOpen = () => activeVideoMenu?.menu === menu;
    const schedule = (callback, delay) => {
        clearTimeout(timer);
        timer = setTimeout(callback, delay);
    };
    const onLeave = (e) => {
        if (e.pointerType === 'mouse') schedule(() => isOpen() && closeVideoMenu(), CLOSE_DELAY);
    };
    button.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        isHovered = true;
        schedule(() => button.isConnected && !isOpen() && openVideoMenu(button, menu, false), OPEN_DELAY);
    });
    button.addEventListener('pointerleave', (e) => {
        isHovered = false;
        onLeave(e);
    });
    menu.addEventListener('pointerenter', () => clearTimeout(timer));
    menu.addEventListener('pointerleave', onLeave);
    return () => isHovered;
}

function openVideoMenu(button, menu, focusFirstItem = true) {
    closeVideoMenu();
    activeVideoMenu = { button, menu };
    menu.hidden = false;
    // Top layer where supported, so no other video or bar can cover the menu
    if (menu.showPopover) {
        menu.setAttribute('popover', 'manual');
        menu.showPopover();
    }
    button.setAttribute('aria-expanded', 'true');
    positionVideoMenu(button.parentElement, menu);
    if (focusFirstItem) getVideoMenuItems(menu)[0]?.focus();
    document.addEventListener('click', handleVideoMenuOutsideClick, true);
    document.addEventListener('keydown', handleVideoMenuKeydown);
    window.addEventListener('resize', handleVideoMenuResize);
}

function closeVideoMenu(restoreFocus = false) {
    if (!activeVideoMenu) return;
    const { button, menu } = activeVideoMenu;
    activeVideoMenu = null;
    if (menu.hidePopover) menu.hidePopover();
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
    document.removeEventListener('click', handleVideoMenuOutsideClick, true);
    document.removeEventListener('keydown', handleVideoMenuKeydown);
    window.removeEventListener('resize', handleVideoMenuResize);
}

// Below the header and aligned to its right edge, above it when there is no room, always inside the viewport
function positionVideoMenu(header, menu) {
    const gap = 6;
    const anchor = header.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const left = Math.max(gap, Math.min(anchor.right - width, window.innerWidth - width - gap));
    const below = anchor.bottom + gap;
    const fitsBelow = below + height + gap <= window.innerHeight;
    menu.style.left = `${left}px`;
    menu.style.top = `${fitsBelow ? below : Math.max(gap, anchor.top - gap - height)}px`;
}

function getVideoMenuItems(menu) {
    return [...menu.children].filter((item) => item.style.display !== 'none');
}

function handleVideoMenuOutsideClick(e) {
    const { button, menu } = activeVideoMenu;
    if (menu.contains(e.target) || button.contains(e.target)) return;
    closeVideoMenu();
    // Dismissing the menu by clicking a video must not also toggle its full screen
    if (e.target.tagName === 'VIDEO') e.stopPropagation();
}

function handleVideoMenuResize() {
    closeVideoMenu();
}

function handleVideoMenuKeydown(e) {
    const { button, menu } = activeVideoMenu;
    const focused = document.activeElement;
    // Opened by hovering while the focus is elsewhere (e.g. typing in the chat): leave the other keys to it
    if (focused !== document.body && focused !== button && !menu.contains(focused)) {
        if (e.key === 'Escape') closeVideoMenu();
        return;
    }
    if (e.key === 'Escape') return closeVideoMenu(true);
    if (e.key === 'Tab') return closeVideoMenu(true);
    const items = getVideoMenuItems(menu);
    const current = items.indexOf(focused);
    const next = {
        ArrowDown: (current + 1) % items.length,
        ArrowUp: (Math.max(current, 0) - 1 + items.length) % items.length,
        Home: 0,
        End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[next].focus();
}

function handlePictureInPicture(pipBtn, videoMedia) {
    if (isVideoPIPSupported) {
        pipBtn.onclick = () => {
            if (document.pictureInPictureElement === videoMedia) {
                document.exitPictureInPicture().catch((error) => {
                    console.error('Failed to exit Picture-in-Picture mode:', error);
                });
            } else if (!videoMedia.disablePictureInPicture && document.pictureInPictureEnabled) {
                videoMedia.requestPictureInPicture().catch((error) => {
                    console.error('Failed to enter Picture-in-Picture mode:', error);
                    popupMessage('warning', 'PIP', error.message);
                    elemDisplay(pipBtn, false);
                });
            }
        };
        if (videoMedia) {
            videoMedia.addEventListener('enterpictureinpicture', () => {
                pipBtn.setAttribute('aria-checked', 'true');
            });
            videoMedia.addEventListener('leavepictureinpicture', (event) => {
                console.log('Exited PiP mode');
                pipBtn.setAttribute('aria-checked', 'false');
                if (videoMedia.paused) {
                    videoMedia.play().catch((error) => {
                        console.error('Error playing video after exit PIP mode:', error);
                    });
                }
            });
        }
    } else {
        elemDisplay(pipBtn, false);
    }
}

function handleVideoFocusMode(videoFocusBtn, videoWrap, media) {
    if (videoFocusBtn) {
        const allVideoWraps = document.querySelectorAll('.myVideoWrap, .remoteVideoWrap');
        let isFocusMode = false;
        videoFocusBtn.addEventListener('click', () => {
            isFocusMode = !isFocusMode;
            videoFocusBtn.setAttribute('aria-checked', String(isFocusMode));
            videoWrap.classList.toggle('focusMode', isFocusMode);
            if (isFocusMode) {
                videoWrap.style.position = 'fixed';
                videoWrap.style.top = '0';
                videoWrap.style.left = '0';
                videoWrap.style.width = '100%';
                videoWrap.style.height = '100%';
                videoWrap.style.zIndex = '9999';
                media.setAttribute('focus-mode', 'true');
                allVideoWraps.forEach((wrap) => {
                    if (wrap.id !== videoWrap.id) {
                        wrap.style.display = 'none';
                    }
                });
            } else {
                videoWrap.style.position = '';
                videoWrap.style.top = '';
                videoWrap.style.left = '';
                videoWrap.style.width = '';
                videoWrap.style.height = '';
                videoWrap.style.zIndex = '';
                media.removeAttribute('focus-mode');
                allVideoWraps.forEach((wrap) => {
                    if (wrap.id !== videoWrap.id) {
                        wrap.style.display = 'block';
                    }
                });
            }
        });
    }
}

function handleVideoRotate(rotateBtn, videoMedia) {
    let currentRotation = 0;
    rotateBtn.onclick = () => {
        currentRotation += 90;
        videoMedia.style.transform = `rotate(${currentRotation}deg)`;
    };
}

function handleFullScreen(fullScreenBtn, videoWrap, videoMedia) {
    if (!isFullScreenSupported()) {
        return elemDisplay(fullScreenBtn, false);
    }

    fullScreenBtn.onclick = () => {
        isFullScreen() ? goOutFullscreen() : goInFullscreen(videoWrap);
    };
    // Also covers leaving the full screen with Esc or the browser controls
    const render = () => {
        const active = isFullScreen();
        const icon = active ? className.fullScreenOff : className.fullScreenOn;
        const label = active ? 'Exit full screen' : 'Full screen';
        const menuIcon = fullScreenBtn.querySelector('i');
        if (menuIcon) {
            menuIcon.className = icon;
            fullScreenBtn.querySelector('span').textContent = label;
        } else {
            fullScreenBtn.className = icon;
            fullScreenBtn.setAttribute('aria-label', label);
            fullScreenBtn._tippy?.setContent(label);
        }
    };
    videoWrap.addEventListener('fullscreenchange', render);
    videoWrap.addEventListener('webkitfullscreenchange', render);
    videoMedia.onclick = () => {
        // Without a mouse a tap shows the controls instead (e.g. iPad, detected as desktop)
        if (isDesktopDevice && canHover) fullScreenBtn.click();
    };
}

function handleVideoZoom(videoMedia, videoWrap, videoAvatarImage) {
    const zoom_center_mode = false;
    const zoom_in_factor = 1.1;
    const zoom_out_factor = 0.9;
    const max_zoom = 15;
    const min_zoom = 1;

    let zoom = 1;
    let pan = { x: 0, y: 0 }; // Fraction of the video size, so it still fits when the tile is resized

    // The zoomed video always covers its tile
    function setPan(x, y) {
        const max = (zoom - 1) / 2;
        pan = { x: Math.max(-max, Math.min(max, x)), y: Math.max(-max, Math.min(max, y)) };
        videoMedia.style.translate = `${pan.x * 100}% ${pan.y * 100}%`;
    }

    // Zoom keeping the point under `focus` (from the center of the video) in place. Via `scale` + `translate`
    // around the center origin, so the .mirror rotateY(180deg) still flips around the center and isn't overridden
    function zoomBy(factor, focus = { x: 0, y: 0 }) {
        const previousZoom = zoom;
        zoom = Math.max(min_zoom, Math.min(max_zoom, zoom * factor));
        const ratio = zoom / previousZoom;
        videoMedia.style.transformOrigin = 'center';
        videoMedia.style.scale = zoom;
        videoMedia.style.cursor = zoom === 1 ? 'pointer' : 'grab';
        setPan(focus.x * (1 - ratio) + pan.x * ratio, focus.y * (1 - ratio) + pan.y * ratio);
    }

    function resetZoom() {
        zoom = 1;
        pan = { x: 0, y: 0 };
        videoMedia.style.scale = '';
        videoMedia.style.translate = '';
        videoMedia.style.transformOrigin = 'center';
        videoMedia.style.cursor = 'pointer';
    }

    // Tilt-wheel / horizontal swipe (deltaY 0) must not zoom; leave it to native horizontal scrolling
    const isHorizontalWheel = (e) => e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY);

    if (!isMobileDevice) {
        videoMedia.addEventListener('wheel', (e) => {
            if (isHorizontalWheel(e)) return;
            e.preventDefault();
            if (isVideoOf()) return;
            if (zoom_center_mode) return zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2);
            const rect = videoWrap.getBoundingClientRect();
            const focus = {
                x: (e.clientX - rect.left) / videoMedia.offsetWidth - 0.5,
                y: (e.clientY - rect.top) / videoMedia.offsetHeight - 0.5,
            };
            zoomBy(e.deltaY < 0 ? zoom_in_factor : zoom_out_factor, focus);
        });

        handleVideoDrag(
            videoMedia,
            () => zoom > 1,
            (dx, dy) => setPan(pan.x + dx / videoMedia.offsetWidth, pan.y + dy / videoMedia.offsetHeight)
        );

        videoMedia.addEventListener('zoomreset', resetZoom);
    }
    function isVideoOf() {
        return videoAvatarImage.style.display == 'block';
    }
}

/**
 * Move a zoomed video around by dragging it with the mouse
 *
 * @param {HTMLVideoElement} video
 * @param {function(): boolean} canDrag
 * @param {function(number, number): void} onDrag called with the distance in px
 */
function handleVideoDrag(video, canDrag, onDrag) {
    const DRAG_MOVE_PX = 4;
    let last = null; // Last position while the button is down
    let isDragged = false;

    video.addEventListener('pointerdown', (e) => {
        isDragged = false;
        if (e.pointerType !== 'mouse' || e.button !== 0 || video.controls || !canDrag()) return;
        last = { x: e.clientX, y: e.clientY };
        video.setPointerCapture(e.pointerId); // Keep dragging outside of the video
    });

    video.addEventListener('pointermove', (e) => {
        if (!last) return;
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        if (!isDragged && Math.hypot(dx, dy) < DRAG_MOVE_PX) return;
        isDragged = true;
        last = { x: e.clientX, y: e.clientY };
        video.style.cursor = 'grabbing';
        onDrag(dx, dy);
    });

    video.addEventListener('lostpointercapture', () => {
        last = null;
        video.style.cursor = canDrag() ? 'grab' : 'pointer';
    });

    // The end of a drag is not a click: do not toggle the full screen or the menu bar
    video.addEventListener(
        'click',
        (e) => {
            if (isDragged) e.stopPropagation();
            isDragged = false;
        },
        { capture: true }
    );
}

function resetVideoZoom() {
    const videoElements = document.querySelectorAll('video');
    videoElements.forEach((video) => {
        video.style.transform = '';
        video.dispatchEvent(new Event('zoomreset'));
    });
}

function handleVideoWrapSize() {
    if (isMobileDevice && !isTabletDevice && !isIPadDevice) {
        document.documentElement.style.setProperty('--my-video-wrap-width', '130px');
        document.documentElement.style.setProperty('--my-video-wrap-height', '205px'); // Safari
    }
}

function toggleChat() {
    toggleSidePanel(chat, 'flex');
}

function saveChat() {
    if (chatMessages.length === 0) {
        return popupMessage('toast', 'Chat', 'No chat messages to save', 'top-end');
    }
    let a = document.createElement('a');
    a.href =
        'data:text/json;charset=utf-8,' +
        encodeURIComponent(JSON.stringify(chatMessages, ['from', 'message', 'time'], 1));
    a.download = getDataTimeString() + '-chat.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    playSound('download');
}

function cleanChat() {
    const messagesSelector = '.msg:not(.transferring)';
    if (!chatBody.querySelector(messagesSelector)) {
        return popupMessage('toast', 'Chat', 'No chat messages to delete', 'top-end');
    }
    Swal.fire({
        position: 'top',
        title: 'Chat',
        text: 'Clear chat messages?',
        showDenyButton: true,
        confirmButtonText: `Yes`,
        denyButtonText: `No`,
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    }).then((result) => {
        if (result.isConfirmed) {
            const messages = chatBody.querySelectorAll(messagesSelector);
            messages.forEach((msg) => chatBody.removeChild(msg));

            chatMessages = [];

            showChatEmptyNoticeIfNoMessages();
            playSound('delete');
        }
    });
}

function toggleChatEmoji() {
    chatEmoji.classList.toggle('show');
}

function handleChatEmojiPicker() {
    const pickerOptions = {
        theme: 'dark',
        perLine: 8,
        onEmojiSelect: addEmojiToMsg,
    };
    const emojiPicker = new EmojiMart.Picker(pickerOptions);
    chatEmoji.appendChild(emojiPicker);

    function addEmojiToMsg(data) {
        chatInput.value += data.native;
        toggleChatEmoji();
    }

    handleClickOutside(emojiPicker, chatEmojiBtn, () => {
        if (chatEmoji && chatEmoji.classList.contains('show')) {
            chatEmoji.classList.remove('show');
        }
    });
}

function handleChatFileSharing() {
    if (chatFileBtn && chatFileInput) {
        chatFileBtn.onclick = () => chatFileInput.click();
        chatFileInput.onchange = (e) => {
            const file = e.target.files[0];
            // Reset so picking the same file again still fires "change"
            chatFileInput.value = '';
            if (file) sendChatFile(file);
        };
    }
}

function sendMessage() {
    if (!thereIsPeerConnections()) {
        popupMessage(
            'info',
            'Chat',
            'No peer is connected to the meeting. The message will be sent when a peer connects',
            'top'
        );
        toggleChat();
        return;
    }
    if (!chatInput.value) return;
    const safeMsg = safeXSS(chatInput.value);
    emitDcMsg(safeMsg);
    chatInput.value = '';
    checkLineBreaks();
}

function emitDcMsg(msg) {
    if (msg) {
        console.log('Send msg: ' + msg);
        const messageId = createMessageId();
        appendMessage(peerName, msg, messageId, true);
        Object.keys(dataChannels).map((peerId) =>
            dataChannels[peerId].send(
                JSON.stringify({
                    type: 'chat',
                    roomId: roomId,
                    peerName: peerName,
                    msg: msg,
                    messageId: messageId,
                })
            )
        );
    }
}

function getPeerLabel(name) {
    return name === peerName ? `${name} (You)` : name;
}

function createChatAvatar(name) {
    const avatar = document.createElement('img');
    avatar.className = 'avatar';
    setAvatarImage(avatar, name);
    return avatar;
}

function appendMessage(name, msg, messageId, isOwn = false) {
    const div = document.createElement('div');
    const span = document.createElement('span');
    const p = document.createElement('pre');
    const messageClass = name === peerName ? 'sent' : 'received';
    const timeNow = getCurrentTimeString();
    div.className = `msg ${messageClass}`;
    span.className = 'from';
    span.innerText = getPeerLabel(name) + ' - ' + timeNow;
    p.className = 'text';
    p.innerHTML = processMessage(msg);
    div.appendChild(createChatAvatar(name));
    div.appendChild(span);
    div.appendChild(p);
    setMessageId(div, messageId, isOwn);
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
    chatMessages.push({
        id: div.dataset.messageId,
        from: name,
        message: msg,
        time: timeNow,
    });
    hljs.highlightAll();
    showChatEmptyNoticeIfNoMessages();
}

function createMessageId() {
    return `${Date.now()}-${++chatMessageCount}`;
}

/**
 * Make a chat message deletable by who sent it: mine get a delete button
 * @param {HTMLElement} div
 * @param {string} [messageId] missing if the peer runs an older version
 * @param {boolean} isOwn sent from here, whatever the name on it
 */
function setMessageId(div, messageId, isOwn) {
    if (typeof messageId !== 'string' || !messageId) return;
    // The peer knows the ids of my messages: with the prefix it can only refer to its own
    div.dataset.messageId = isOwn ? messageId : `received:${messageId}`;
    if (!isOwn) return;
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'msg-delete fas fa-trash';
    deleteBtn.setAttribute('aria-label', 'Delete message');
    deleteBtn.onclick = () => deleteMyMessage(div);
    div.querySelector('.from').appendChild(deleteBtn);
}

function deleteMyMessage(div) {
    Swal.fire({
        position: 'top',
        title: 'Chat',
        text: 'Delete this message for everyone?',
        showDenyButton: true,
        confirmButtonText: `Yes`,
        denyButtonText: `No`,
        showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
        hideClass: { popup: 'animate__animated animate__zoomOut animate__faster' },
    }).then((result) => {
        if (!result.isConfirmed) return;
        removeMessage(div);
        pendingMessageDeletions.push(div.dataset.messageId);
        sendMessageDeletions();
        playSound('delete');
    });
}

// Without an open channel they wait for the next one: the peer may come back with its chat still there
function sendMessageDeletions() {
    const channel = getOpenDataChannel();
    if (!channel) return;
    pendingMessageDeletions
        .splice(0)
        .forEach((messageId) => channel.send(JSON.stringify({ type: 'chatDelete', messageId })));
}

function handleMessageDeletion({ messageId }) {
    const received = Array.from(chatBody.querySelectorAll('.msg')).filter((div) =>
        div.dataset.messageId?.startsWith('received:')
    );
    const index = received.findIndex((div) => div.dataset.messageId === `received:${messageId}`);
    if (index === -1) return;
    const isUnread = received.length - index <= chatUnread;
    removeMessage(received[index]);
    if (isUnread) setChatUnread(chatUnread - 1);
}

function removeMessage(div) {
    const fileLink = div.querySelector('.file-link');
    if (fileLink) URL.revokeObjectURL(fileLink.href);
    div.remove();
    chatMessages = chatMessages.filter(({ id }) => id !== div.dataset.messageId);
    showChatEmptyNoticeIfNoMessages();
}

function processMessage(message) {
    const codeBlockRegex = /```([a-zA-Z0-9]+)?\n([\s\S]*?)```/g;
    let parts = [];
    let lastIndex = 0;

    message.replace(codeBlockRegex, (match, lang, code, offset) => {
        if (offset > lastIndex) {
            parts.push({ type: 'text', value: message.slice(lastIndex, offset) });
        }
        parts.push({ type: 'code', lang, value: code });
        lastIndex = offset + match.length;
    });

    if (lastIndex < message.length) {
        parts.push({ type: 'text', value: message.slice(lastIndex) });
    }

    return parts
        .map((part) => {
            if (part.type === 'text') {
                return part.value;
            } else if (part.type === 'code') {
                return `<pre><code class="language-${part.lang || ''}">${part.value}</code></pre>`;
            }
        })
        .join('');
}

function handleMessage(config) {
    const name = safeXSS(config.peerName);
    const msg = safeXSS(config.msg);
    showChat();
    appendMessage(name, msg, config.messageId);
}

function showChat() {
    playSound('message');
    if (isSidePanelOpen(chat)) return;
    // Don't replace the settings while they are in use
    if (isSidePanelOpen(settings)) return setChatUnread(chatUnread + 1);
    openSidePanel(chat, 'flex');
}

function setChatUnread(count) {
    chatUnread = count;
    [chatOpenBtn, initChatOpenBtn].forEach((btn) => {
        if (!count) return delete btn.dataset.unread;
        btn.dataset.unread = count > 9 ? '9+' : String(count);
        setButtonLabel(btn, `Open chat (${count} unread)`);
    });
}

function checkLineBreaks() {
    chatInput.style.height = '';
    if (getLineBreaks(chatInput.value) > 0 || chatInput.value.length > 50) {
        chatInput.style.height = '150px';
    }
}

function showChatEmptyNoticeIfNoMessages() {
    const messages = chatBody.querySelectorAll('.msg');
    messages.length === 0 ? chatEmptyNotice.classList.remove('hidden') : chatEmptyNotice.classList.add('hidden');
}

// =====================================================
// Handle Peer status
// =====================================================

function emitPeerStatus(element, active) {
    sendToServer('peerStatus', {
        roomId: roomId,
        peerName: peerName,
        element: element,
        active: active,
    });
}

function handlePeerStatus(config) {
    const { element, peerId, active } = config;
    switch (element) {
        case 'audio':
            setPeerAudioStatus(peerId, active);
            break;
        case 'video':
            setPeerVideoStatus(peerId, active);
            break;
        case 'screen':
            setPeerScreenStatus(peerId, active);
            break;
        case 'recording':
            popupMessage(
                'html',
                'Recording',
                `<div style="text-align: left;">
                    🔴 &nbsp;The participant has 
                    <span style="color: ${active ? 'green' : 'red'}">
                        ${active ? 'started' : 'stopped'}
                    </span> 
                    recording the current session
                </div>`,
                'top'
            );
            break;
        default:
            break;
    }
}

function setPeerAudioStatus(peerId, active) {
    console.log(`Remote PeerId ${peerId} audio status`, active);
    if (peersInfo[peerId]) {
        peersInfo[peerId]['peerAudio'] = active;
    }
    const peerAudioStatus = document.getElementById(peerId + '_remoteAudioStatus');
    if (peerAudioStatus) setAudioStatusIcon(peerAudioStatus, active);
}

function setPeerVideoStatus(peerId, active) {
    console.log(`Remote PeerId ${peerId} video status`, active);
    if (peersInfo[peerId]) {
        peersInfo[peerId]['peerVideo'] = active;
    }
    updatePeerMediaDisplay(peerId, active);
}

function setPeerScreenStatus(peerId, active) {
    console.log(`Remote PeerId ${peerId} screen status`, active);
    if (peersInfo[peerId]) {
        peersInfo[peerId]['peerScreen'] = active;
    }
    document.getElementById(peerId + '_remoteVideoWrap')?.classList.toggle('screenShare', active);
    updatePeerMediaDisplay(peerId, active);
}

function updatePeerMediaDisplay(peerId, active) {
    const peerVideo = document.getElementById(peerId + '_remoteVideo');
    const peerVideoAvatarImage = document.getElementById(peerId + '_remoteVideoAvatar');
    if (peerVideoAvatarImage) elemDisplay(peerVideoAvatarImage, !active);
    if (!active)
        document
            .getElementById(peerId + '_remoteVideoWrap')
            ?.querySelector('.video-spinner')
            ?.remove();
    if (peerVideo) peerVideo.style.display = active ? 'block' : 'none';
}

// =====================================================
// Handle recording
// =====================================================

function toggleRecording() {
    recording && recording.isStreamRecording() ? stopRecording() : startRecording();
}

function startRecording() {
    if (!isVideoStreaming && !isAudioStreaming) {
        return popupMessage('toast', 'Video', "There isn't a video/audio stream to recording", 'top', null, 'warning');
    } else {
        try {
            releaseRecordingAudioMixer();
            audioRecorder = new MixedAudioRecorder();

            const audioTracks = getRecordingAudioTracks();

            console.log('Recording Audio streams tracks --->', audioTracks);

            const audioMixerStreams = audioRecorder.getMixedAudioStream([new MediaStream(audioTracks)]);

            const audioMixerTracks = audioMixerStreams.getTracks();
            console.log('Recording Audio mixer tracks --->', audioMixerTracks);

            const recordingStream = getRecordingStream(audioMixerTracks);

            recording = new Recording(
                recordingStream,
                recordingStatus,
                recordingTime,
                recordingBtn,
                videoSource,
                audioSource
            );
            if (!recording.start()) return releaseRecordingAudioMixer();

            // Notice for recording
            emitPeerStatus('recording', true);
        } catch (err) {
            releaseRecordingAudioMixer();
            popupMessage('error', 'Recording', 'Exception while creating MediaRecorder: ' + err);
        }
    }
}

function getRecordingAudioTracks() {
    const audioStreamFromVideoElements = getAudioStreamFromVideoElements();
    const audioStreams =
        audioStreamFromVideoElements.getTracks().length > 0
            ? audioStreamFromVideoElements
            : getAudioStreamFromAudioElements();
    return audioStreams.getAudioTracks();
}

/**
 * The recording mix is built at start: keep it in sync with participants who join/leave later
 * and with local microphone replacements.
 */
function syncRecordingAudio() {
    if (!audioRecorder?.audioDestination) return;
    try {
        audioRecorder.syncTracks(getRecordingAudioTracks());
    } catch (err) {
        console.warn('Recording audio sync failed', err);
    }
}

function releaseRecordingAudioMixer() {
    if (!audioRecorder) return;
    try {
        audioRecorder.stopMixedAudioStream();
    } catch (err) {
        console.warn('Recording audio mixer release failed', err);
    }
    audioRecorder = null;
}

function getAudioStreamFromVideoElements() {
    const videoElements = document.querySelectorAll('video');
    const audioStream = new MediaStream();
    videoElements.forEach((video) => {
        if (video.srcObject) {
            const audioTracks = video.srcObject.getAudioTracks();
            if (audioTracks.length > 0) {
                audioStream.addTrack(audioTracks[0]);
            }
        }
    });
    return audioStream;
}

function getAudioStreamFromAudioElements() {
    const audioElements = document.querySelectorAll('audio');
    const audioStream = new MediaStream();
    audioElements.forEach((audio) => {
        if (audio.srcObject) {
            const audioTracks = audio.srcObject.getAudioTracks();
            if (audioTracks.length > 0) {
                audioStream.addTrack(audioTracks[0]);
            }
        }
    });
    return audioStream;
}

function getRecordingStream(audioMixerTracks) {
    try {
        const combinedTracks = [];

        if (Array.isArray(audioMixerTracks)) {
            combinedTracks.push(...audioMixerTracks);
        }

        if (localMediaStream !== null) {
            const videoTracks = localMediaStream.getVideoTracks();
            console.log('Recording video tracks --->', videoTracks);
            if (Array.isArray(videoTracks)) {
                combinedTracks.push(...videoTracks);
            }
        }

        const recordingStream = new MediaStream(combinedTracks);
        console.log('New Recording Media Stream tracks  --->', recordingStream.getTracks());
        return recordingStream;
    } catch (err) {
        popupMessage('error', 'Recording', 'Unable to recording video + all participants audio: ' + err.message);
        return localMediaStream;
    }
}

function stopRecording() {
    recording.stop();
    releaseRecordingAudioMixer();
    emitPeerStatus('recording', false);
}

function saveRecording() {
    if (recording && recording.isStreamRecording()) stopRecording();
}

function startRecordingTimer() {
    stopRecordingTimer();
    recordingTimer = startElapsedTimer(recordingTime);
}

function stopRecordingTimer() {
    clearInterval(recordingTimer);
    recordingTimer = null;
}

// =====================================================
// Noise Suppression Processor
// =====================================================

function stopNoiseProcessor() {
    microphoneRequest++;
    noiseSuppressionRequest++;
    if (noiseProcessor) {
        noiseProcessor.stopProcessing(true);
        noiseProcessor = null;
        console.log('Noise processor stopped and cleaned up');
    } else {
        console.log('No noise processor to stop');
    }
}

async function initNoiseProcessor() {
    if (!noiseProcessor) {
        if (!RNNoiseProcessor.isSupported()) {
            console.warn('RNNoise is not supported on this browser, skipping noise processor initialization');
            elemDisplay(noiseSuppressionDiv, false);
            return;
        }

        const supports48k = await RNNoiseProcessor.isSampleRateSupported();
        if (noiseProcessor) return;
        if (!supports48k) {
            console.warn('RNNoise: device does not support 48 kHz sample rate, skipping.');
            elemDisplay(noiseSuppressionDiv, false);
            return;
        }

        const enabled = localStorageConfig?.audio?.settings?.noise_suppression ?? false;
        noiseProcessor = new RNNoiseProcessor(enabled);
        noiseProcessor.updateUI();
        console.log('Noise processor initialized with enabled state:', noiseProcessor.noiseSuppressionEnabled);
    }
}

async function applyNoiseSuppressionToLocalStream(stream) {
    if (!stream || !stream.getAudioTracks().length) return stream;
    const request = ++noiseSuppressionRequest;
    await initNoiseProcessor();
    if (request !== noiseSuppressionRequest) throw new Error('Noise suppression request superseded');
    const previousProcessor = noiseProcessor;
    const previousStream = previousProcessor?.mediaStream;
    previousProcessor?.stopProcessing();
    previousStream?.getAudioTracks().forEach((track) => {
        if (!stream.getAudioTracks().includes(track)) track.stop();
    });
    const enabled = localStorageConfig?.audio?.settings?.noise_suppression ?? false;
    const useRNNoise = enabled && !!previousProcessor;
    // RNNoise and browser noise suppression are mutually exclusive: switch the native one before RNNoise reads the mic
    try {
        await setMicrophoneNoiseSuppression(stream, !useRNNoise, () => request === noiseSuppressionRequest);
    } catch (err) {
        console.warn('Could not update native noise suppression:', err);
    }
    if (!useRNNoise) {
        logNoiseSuppressionState(false, stream.getAudioTracks()[0]);
        return stream;
    }
    if (request !== noiseSuppressionRequest) throw new Error('Noise suppression request superseded');
    const processor = new RNNoiseProcessor(true);
    noiseProcessor = processor;
    const isCurrent = () => request === noiseSuppressionRequest && noiseProcessor === processor;
    processor.onError = async (error) => {
        console.error('Noise suppression worklet error:', error);
        try {
            const fallbackStream = await fallbackNoiseSuppression(stream, processor, isCurrent);
            if (isCurrent()) replaceLocalAudioTrack(fallbackStream);
        } catch (err) {
            console.error('Noise suppression fallback error:', err);
        }
    };
    try {
        const processedStream = await processor.applyNoiseSuppressionToStream(stream);
        if (!isCurrent()) {
            processor.stopProcessing();
            throw new Error('Noise suppression request superseded');
        }
        if (processedStream === stream) return await fallbackNoiseSuppression(stream, processor, isCurrent);
        logNoiseSuppressionState(true, stream.getAudioTracks()[0]);
        return processedStream;
    } catch (err) {
        if (!isCurrent()) throw err;
        console.error('Noise suppression error:', err);
        return fallbackNoiseSuppression(stream, processor, isCurrent);
    }
}

// Switch the browser (native) noise suppression of the stream's raw microphone.
// Updates are chained so rapid toggles always settle on the latest state.
// Resolves true when the raw microphone of the stream reports the wanted native suppression state.
function setMicrophoneNoiseSuppression(stream, enabled, isCurrent) {
    const operation = noiseSuppressionConstraints
        .catch(() => {})
        .then(async () => {
            const track = stream?.getAudioTracks()[0];
            if (!isCurrent() || !track || track.readyState === 'ended') return false;
            if (track.getSettings?.().noiseSuppression === enabled) return true;
            try {
                await track.applyConstraints?.({ ...track.getConstraints?.(), noiseSuppression: enabled });
            } catch (err) {
                console.warn('Browser noise suppression could not be updated live:', err);
            }
            const applied = track.getSettings?.().noiseSuppression;
            if (applied === enabled) return true;
            if (applied === undefined || !isCurrent()) return false;
            // Chromium ignores audio processing changes via applyConstraints (crbug.com/390804131): re-capture the mic
            return recaptureMicrophone(stream, track, enabled);
        });
    noiseSuppressionConstraints = operation;
    return operation;
}

// Re-capture the microphone with the wanted native noise suppression and swap the new track into the stream in place
async function recaptureMicrophone(stream, track, enabled) {
    const deviceId = track.getSettings?.().deviceId;
    // Chromium hands back the already open source (and its processing) while any track uses it: release them first
    track.stop();
    localMediaStream?.getAudioTracks().forEach((t) => {
        if (deviceId && t.getSettings?.().deviceId === deviceId) t.stop();
    });
    const getMic = (id) =>
        navigator.mediaDevices.getUserMedia({ audio: { ...getAudioConstraints(id), noiseSuppression: enabled } });
    let newStream;
    try {
        newStream = await getMic(deviceId);
    } catch (err) {
        console.warn('Microphone re-capture failed, retrying with the default microphone:', err);
        try {
            newStream = await getMic();
        } catch (retryErr) {
            console.warn('Browser noise suppression could not be updated:', retryErr);
            return false;
        }
    }
    const newTrack = newStream.getAudioTracks()[0];
    if (!newTrack) return false;
    newTrack.enabled = track.enabled;
    stream.removeTrack(track);
    stream.addTrack(newTrack);
    console.log('Re-captured microphone to switch browser noise suppression', newTrack.getSettings?.());
    return newTrack.getSettings?.().noiseSuppression === enabled;
}

// Effective RNNoise and browser (native) noise suppression state of the raw microphone track
function logNoiseSuppressionState(rnnoise, track) {
    console.log('Noise suppression state', {
        rnnoise,
        native: track?.getSettings?.().noiseSuppression ?? 'not reported',
    });
}

async function fallbackNoiseSuppression(stream, processor, isCurrent) {
    if (!isCurrent()) return stream;
    processor.stopProcessing();
    let nativeSuppressionEnabled = false;
    try {
        nativeSuppressionEnabled = await setMicrophoneNoiseSuppression(stream, true, isCurrent);
    } catch (error) {
        console.warn('Could not enable native noise suppression:', error);
    }
    if (!isCurrent()) return stream;
    stream.getAudioTracks().forEach((track) => {
        track.enabled = isAudioStreaming;
    });
    logNoiseSuppressionState(false, stream.getAudioTracks()[0]);
    localStorageConfig.audio.settings.noise_suppression = false;
    switchNoiseSuppression.checked = false;
    saveLocalStorageConfig();
    popupMessage(
        'warning',
        'Noise suppression',
        nativeSuppressionEnabled
            ? 'RNNoise is unavailable. Using browser noise suppression instead.'
            : 'Noise suppression could not be enabled. Using the microphone without noise suppression.'
    );
    return stream;
}

function replaceLocalAudioTrack(stream) {
    if (fileStreamer) {
        // Swap the microphone mixed with the shared file, the file keeps playing
        const track = stream.getAudioTracks()[0];
        if (!track) return;
        track.enabled = isAudioStreaming;
        const previous = fileStreamer.micTrack;
        fileStreamer.setMicTrack(track);
        if (previous && previous !== track) previous.stop();
        return;
    }
    localMediaStream?.getAudioTracks().forEach((track) => {
        if (!stream.getAudioTracks().includes(track)) track.stop();
        localMediaStream.removeTrack(track);
    });
    const track = stream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = isAudioStreaming;
    if (!localMediaStream) localMediaStream = new MediaStream();
    localMediaStream.addTrack(track);
    refreshMyLocalAudioStream(localMediaStream);
    refreshMyAudioStreamToPeers(localMediaStream);
}

async function getMicrophoneStream(deviceId) {
    try {
        return await navigator.mediaDevices.getUserMedia({ audio: getAudioConstraints(deviceId) });
    } catch (error) {
        // A saved device can be gone (unplugged or its id rotated): fall back to the default microphone
        if (!deviceId || !['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error;
        console.warn('Microphone not available, using the default one', error);
        return navigator.mediaDevices.getUserMedia({ audio: getAudioConstraints() });
    }
}

async function replaceLocalMicrophone(deviceId) {
    const request = ++microphoneRequest;
    noiseSuppressionRequest++;
    let micStream;
    try {
        micStream = await getMicrophoneStream(deviceId);
        if (request !== microphoneRequest) {
            micStream.getAudioTracks().forEach((track) => track.stop());
            return;
        }
        activeAudioDeviceId = getStreamDeviceId(micStream, 'audio') || activeAudioDeviceId;
        micStream.getAudioTracks().forEach((track) => {
            track.enabled = isAudioStreaming;
        });
        const stream = await applyNoiseSuppressionToLocalStream(micStream);
        if (request !== microphoneRequest) {
            micStream.getAudioTracks().forEach((track) => track.stop());
            stream.getAudioTracks().forEach((track) => track.stop());
            return;
        }
        replaceLocalAudioTrack(stream);
    } catch (error) {
        micStream?.getAudioTracks().forEach((track) => track.stop());
        if (request !== microphoneRequest) return;
        console.error('Error changing microphone:', error);
        // Keep showing the microphone that is still in use
        restoreDeviceSelect(audioSource, activeAudioDeviceId, setLocalStorageAudioConfig);
        popupMessage('error', 'Change microphone', 'Error while swapping microphone: ' + error);
    }
}

async function applyNoiseSuppressionWithLogging(stream, logMessage) {
    if (!stream || !stream.getAudioTracks().length) {
        return stream;
    }

    const originalStream = stream;
    const processedStream = await applyNoiseSuppressionToLocalStream(stream);

    // If noise suppression was applied, log it
    if (processedStream !== originalStream) {
        console.log(logMessage);
    }

    return processedStream;
}

async function toggleNoiseSuppressionForLocalStream(enabled = switchNoiseSuppression.checked) {
    if (!RNNoiseProcessor.isSupported()) {
        console.warn('RNNoise is not supported on this browser');
        return;
    }
    if (!localMediaStream || !localMediaStream.getAudioTracks().length) {
        console.warn('No audio tracks in local media stream');
        return;
    }

    localStorageConfig.audio.settings.noise_suppression = enabled;
    localStorageConfig.audio.settings.noise_suppression_user_set = true;
    switchNoiseSuppression.checked = enabled;
    saveLocalStorageConfig();
    // Keep the microphone in use: the saved one may be gone while a fallback device is active
    const audioDeviceId =
        activeAudioDeviceId || localStorageConfig.audio.devices.select.id || (audioSource && audioSource.value);
    return replaceLocalMicrophone(audioDeviceId);
}

// =====================================================
// Handle window
// =====================================================

window.addEventListener(
    'load',
    function (event) {
        resetVideoZoom();
        let resizeTimeout;
        window.addEventListener('resize', () => {
            if (resizeTimeout) cancelAnimationFrame(resizeTimeout);
            resizeTimeout = requestAnimationFrame(function () {
                resetVideoZoom();
            });
        });
    },
    false
);

// Tell the server I am leaving, otherwise a closed page looks like a lost connection
function leaveSignaling() {
    signalingSocket?.disconnect();
}

// iOS Safari has no beforeunload
window.addEventListener('pagehide', leaveSignaling);

window.onbeforeunload = function (e) {
    saveLocalStorageConfig();
    saveRecording();
    stopCameraEffects();
    fileStreamer?.stop();
    stopMediaStream(localMediaStream);
    leaveSignaling();
    cleanupPeerConnections();
    cleanupPeerMediaElements();
    stopNoiseProcessor();
};
