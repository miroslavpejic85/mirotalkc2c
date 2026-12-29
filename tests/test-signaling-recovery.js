'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sinon = require('sinon');
const { spawn } = require('child_process');
const { getPeerId } = require('../backend/peerSession');

const root = path.join(__dirname, '..');
const clientSource = fs.readFileSync(path.join(root, 'frontend/js/client.js'), 'utf8');
const recoverySource = fs.readFileSync(path.join(root, 'frontend/js/signaling-recovery.js'), 'utf8');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function extractFunction(name) {
    const start = clientSource.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
    assert.notEqual(start, -1, `${name} not found`);
    return clientSource.slice(start, clientSource.indexOf('\n}\n', start) + 3);
}

describe('signaling recovery: server', function () {
    this.timeout(30000);

    const PORT = 8123;
    let serverProcess;
    let connections = [];

    async function startServer() {
        serverProcess = spawn(process.execPath, [path.join(root, 'backend/server.js')], {
            env: {
                ...process.env,
                PORT: String(PORT),
                NGROK_ENABLED: 'false',
                OIDC_ENABLED: 'false',
                SENTRY_ENABLED: 'false',
                MATTERMOST_ENABLED: 'false',
                EMAIL_ALERT: 'false',
            },
            stdio: 'ignore',
        });
        for (let i = 0; i < 100; i++) {
            try {
                await fetch(`http://localhost:${PORT}/`);
                return;
            } catch {
                await sleep(100);
            }
        }
        throw new Error('Server did not become ready in time');
    }

    async function stopServer() {
        const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
        serverProcess.kill('SIGKILL');
        await exited;
    }

    // Minimal Socket.IO client: "0" open, "40" connect, "41" disconnect, "42" event
    function connect(name) {
        return new Promise((resolve, reject) => {
            const ws = new WebSocket(`ws://localhost:${PORT}/socket.io/?EIO=4&transport=websocket`);
            const peer = {
                events: [],
                emit: (event, data) => ws.send(`42${JSON.stringify([event, data])}`),
                drop: () => ws.close(),
                leave: () => ws.send('41'),
                received: (event) => peer.events.filter(([type]) => type === event).map(([, data]) => data),
            };
            connections.push(ws);
            ws.onerror = reject;
            ws.onmessage = ({ data: packet }) => {
                if (packet.startsWith('0')) ws.send(`40${JSON.stringify({ sessionKey: name.padEnd(40, '-') })}`);
                if (packet.startsWith('42')) peer.events.push(JSON.parse(packet.slice(2)));
                if (packet.startsWith('40')) {
                    peer.id = JSON.parse(packet.slice(2)).sid;
                    resolve(peer);
                }
            };
        });
    }

    async function join(name, channel) {
        const peer = await connect(name);
        peer.emit('join', { channel, peerInfo: { peerName: name } });
        await sleep(200);
        return peer;
    }

    before(startServer);

    afterEach(() => {
        connections.forEach((ws) => ws.close());
        connections = [];
    });

    after(stopServer);

    it('gives the same peer id at each connection, also after a restart, without exposing the key', async () => {
        const { id } = await connect('ann');
        assert.match(id, /^[\w-]{20}$/);
        assert.equal(id.includes('ann'), false);
        await stopServer();
        await startServer();
        assert.equal((await connect('ann')).id, id);
        assert.notEqual((await connect('bob')).id, id);
    });

    it('ignores a missing or weak key', () => {
        for (const auth of [undefined, {}, { sessionKey: 'short' }, { sessionKey: ['a'.repeat(40)] }]) {
            assert.equal(getPeerId(auth), null);
        }
    });

    it('tells a lost connection from a peer that leaves', async () => {
        const ann = await join('ann', 'lost');
        const bob = await join('bob', 'lost');
        bob.drop();
        await sleep(200);
        assert.deepEqual(ann.received('removePeer'), [{ peerId: bob.id, connectionLost: true }]);

        (await join('bob', 'lost')).leave();
        await sleep(200);
        assert.deepEqual(ann.received('removePeer')[1], { peerId: bob.id, connectionLost: false });
    });

    it('replaces the old connection of a peer that is back before it times out', async () => {
        const ann = await join('ann', 'replaced');
        await join('bob', 'replaced');
        const bob = await join('bob', 'replaced');
        assert.deepEqual(ann.received('removePeer'), [{ peerId: bob.id, connectionLost: true }]);
        assert.equal(bob.received('serverInfo')[0].roomPeersCount, 2);
        ann.emit('relaySDP', { peerId: bob.id, sessionDescription: { type: 'offer', sdp: 'x' } });
        await sleep(200);
        assert.equal(bob.received('sessionDescription').length, 1);
    });

    it('refuses a name already used in the room, but not who only reconnects', async () => {
        const isTaken = async (room, name) => {
            const query = new URLSearchParams({ room, name });
            return (await (await fetch(`http://localhost:${PORT}/name-taken?${query}`)).json()).taken;
        };
        const ann = await join('Ann & Co', 'names');
        assert.equal(await isTaken('names', ' ann & co '), true);
        assert.equal(await isTaken('names', 'bob'), false);
        assert.equal(await isTaken('other', 'Ann & Co'), false);

        const other = await connect('other');
        const peerInfo = { peerName: 'ann & co' };
        other.emit('join', { channel: 'names', peerInfo });
        await sleep(200);
        assert.equal(other.received('nameTaken').length, 1);
        assert.equal(other.received('serverInfo').length, 0);
        assert.equal(ann.received('addPeer').length, 0);

        other.emit('join', { channel: 'names', isRejoin: true, peerInfo });
        await sleep(200);
        assert.equal(other.received('serverInfo').length, 1);

        ann.leave();
        other.leave();
        await sleep(200);
        assert.equal(await isTaken('names', 'Ann & Co'), false);
    });

    it('refuses a third peer, even if it claims to reconnect', async () => {
        const ann = await join('ann', 'busy');
        const bob = await join('bob', 'busy');
        const eve = await connect('eve');
        eve.emit('join', { channel: 'busy', isRejoin: true, peerInfo: { peerName: 'eve' } });
        await sleep(200);
        assert.equal(eve.received('roomIsBusy').length, 1);
        assert.equal(eve.received('addPeer').length, 0);
        assert.equal(ann.received('addPeer').length, 1);

        eve.emit('relaySDP', { peerId: ann.id, sessionDescription: { type: 'offer', sdp: 'x' } });
        await sleep(200);
        assert.equal(ann.received('sessionDescription').length, 0);

        bob.leave();
        await sleep(200);
        assert.equal((await join('eve', 'busy')).received('serverInfo').length, 1);
    });

    it('lets a peer change only its own status', async () => {
        const ann = await join('ann', 'status');
        ann.emit('peerStatus', { roomId: 'status', peerName: 'ann', element: 'audio', active: true });
        const bob = await join('bob', 'status');
        bob.emit('peerStatus', { roomId: 'status', peerName: 'ann', element: 'audio', active: false });
        bob.emit('peerStatus', { roomId: 'status', peerName: 'ann', element: 'video', active: true });
        await sleep(200);
        bob.leave();
        await sleep(200);
        const { peers } = (await join('cat', 'status')).received('addPeer')[0];
        assert.equal(peers[ann.id].peerAudio, true);
        assert.equal(peers[ann.id].peerVideo, undefined);
    });
});

describe('signaling recovery: client', () => {
    const SDP = (certificate) => `v=0\r\na=fingerprint:sha-256 ${certificate}\r\n`;
    let clock, context, bob, socket;

    function createPc() {
        return {
            connectionState: 'connected',
            signalingState: 'stable',
            remoteDescription: { sdp: SDP('AA') },
            createOffer: sinon.spy(async () => ({ type: 'offer', sdp: 'offer' })),
            createAnswer: sinon.spy(async () => ({ type: 'answer', sdp: 'answer' })),
            setLocalDescription: sinon.spy(async function ({ type }) {
                this.signalingState = type === 'offer' ? 'have-local-offer' : 'stable';
            }),
            setRemoteDescription: sinon.spy(async () => {}),
            getConfiguration: () => ({ iceServers: ['turn'] }),
        };
    }

    const flush = async () => {
        for (let i = 0; i < 20; i++) await Promise.resolve();
    };
    const run = (code) => vm.runInContext(code, context);
    const sent = (event) => socket.emit.args.filter(([type]) => type === event).map(([, data]) => data);
    const goOffline = (reason = 'transport close') => {
        socket.connected = false;
        context.handleDisconnect(reason);
    };
    // The server confirmed that I joined again
    const goOnline = () => {
        socket.connected = true;
        run('isRejoining = false; expireAbsentPeers();');
    };

    beforeEach(() => {
        clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        bob = createPc();
        socket = {
            connected: true,
            active: true,
            connect: sinon.spy(),
            disconnect: sinon.spy(() => socket),
            emit: sinon.spy(),
            timeout: () => ({ emit: (_event, callback) => callback(context.checkError) }),
            io: { engine: { close: sinon.spy() } },
        };
        const elements = {};
        const spies = [
            'joinToChannel',
            'handleAddPeer',
            'setPeerAudioStatus',
            'setPeerVideoStatus',
            'setPeerScreenStatus',
            'stopCameraEffects',
            'closeFileStreamer',
            'stopMediaStream',
            'cleanupPeerConnections',
            'cleanupPeerMediaElements',
            'updateMediaUnlockPrompt',
            'syncRecordingAudio',
            'saveLocalStorageConfig',
        ];
        context = vm.createContext({
            ...Object.fromEntries(spies.map((name) => [name, sinon.spy()])),
            window: { crypto: globalThis.crypto },
            document: {
                getElementById: (id) =>
                    (elements[id] ??= { hidden: true, textContent: '', classList: { toggle: () => {} } }),
            },
            console: { log() {}, warn() {}, error() {} },
            RTCSessionDescription: function (description) {
                return description;
            },
            setTimeout,
            clearTimeout,
            signalingSocket: socket,
            localMediaStream: {},
            thisPeerId: 'm',
            peersInfo: { bob: { peerAudio: false, peerVideo: true } },
            peerConnections: { bob },
            dataChannels: { bob: { readyState: 'open' } },
            removed: [],
            elements,
        });
        run(recoverySource);
        [
            'thereIsPeerConnections',
            'sendToServer',
            'sendRtcOffer',
            'handleSessionDescription',
            'handleDisconnect',
            'closeCall',
        ].forEach((name) => run(extractFunction(name)));
        run(`isJoinRequested = true;
            function handleRemovePeer({ peerId }) {
                removed.push(peerId);
                forgetPeerRecovery(peerId);
                delete peerConnections[peerId];
            }`);
    });

    afterEach(() => clock.restore());

    it('keeps the call and the local media running while the server is down', () => {
        goOffline();
        clock.tick(60 * 60 * 1000);
        assert.deepEqual(context.removed, []);
        assert.equal(context.stopMediaStream.called, false);
        assert.equal(context.elements.connectionStatus.hidden, false);
        assert.match(context.elements.connectionStatusText.textContent, /call continues/);
    });

    it('says on the loading screen that the server is unreachable, until it answers', () => {
        const title = () => context.elements.loadingTitle?.textContent;
        context.watchFirstConnection();
        clock.tick(4000);
        assert.equal(title(), undefined);
        clock.tick(2000);
        assert.match(title(), /reach the server/);
        context.endFirstConnection();
        assert.equal(title(), 'Preparing your call');

        context.watchFirstConnection();
        context.endFirstConnection();
        clock.tick(60000);
        assert.equal(title(), 'Preparing your call');
    });

    it('ends the call when I leave', () => {
        goOffline('io client disconnect');
        assert.equal(context.cleanupPeerConnections.calledOnce, true);
        assert.equal(context.stopMediaStream.calledOnce, true);
        assert.equal(context.elements.connectionStatus.hidden, true);
    });

    it('sends nothing while offline and rolls back the pending offer', async () => {
        bob.signalingState = 'have-local-offer';
        goOffline();
        context.sendToServer('peerStatus', {});
        await context.sendRtcOffer('bob');
        assert.equal(socket.emit.called, false);
        assert.equal(bob.setLocalDescription.args[0][0].type, 'rollback');
    });

    it('resumes the peer with its current status, only who joined again sends an offer', async () => {
        for (const shouldCreateOffer of [false, true]) {
            goOffline();
            goOnline();
            await context.resumePeer('bob', shouldCreateOffer);
            assert.equal(sent('relaySDP').length, shouldCreateOffer ? 1 : 0);
        }
        assert.deepEqual(context.setPeerAudioStatus.lastCall.args, ['bob', false]);
        assert.deepEqual(context.setPeerVideoStatus.lastCall.args, ['bob', true]);
        assert.equal(bob.createOffer.args[0][0].iceRestart, false);
        clock.tick(10 * 60 * 1000);
        assert.deepEqual(context.removed, []);
    });

    it('removes a peer that does not come back, but never while its media is flowing', () => {
        goOffline();
        goOnline();
        clock.tick(10 * 60 * 1000);
        assert.deepEqual(context.removed, []);
        bob.connectionState = 'disconnected';
        clock.tick(2 * 60 * 1000);
        assert.deepEqual(context.removed, ['bob']);
    });

    it('removes a peer without media and signaling, unless I am offline too', () => {
        goOffline();
        bob.connectionState = 'failed';
        context.handleIceState('bob', 'failed');
        assert.deepEqual(context.removed, []);
        goOnline();
        context.handleIceState('bob', 'failed');
        assert.deepEqual(context.removed, ['bob']);
    });

    it('keeps who only lost the signaling connection, removes who left', () => {
        context.handlePeerLeft({ peerId: 'bob', connectionLost: true });
        assert.deepEqual(context.removed, []);
        context.handleDataChannelClose('bob', context.dataChannels.bob);
        assert.deepEqual(context.removed, ['bob']);

        context.peerConnections.bob = bob;
        context.handlePeerLeft({ peerId: 'bob', connectionLost: false });
        assert.deepEqual(context.removed, ['bob', 'bob']);
    });

    it('gives the place of an absent peer to who joins', () => {
        context.handlePeerLeft({ peerId: 'bob', connectionLost: true });
        context.removeAbsentPeers({ m: {}, bob: {} });
        assert.deepEqual(context.removed, []);
        context.removeAbsentPeers({ m: {}, cat: {} });
        assert.deepEqual(context.removed, ['bob']);
    });

    it('restarts ICE on a media failure, a bounded number of times', async () => {
        bob.connectionState = 'failed';
        context.handleIceState('bob', 'failed');
        for (let i = 0; i < 50; i++) {
            clock.tick(30000);
            await flush();
        }
        assert.equal(sent('relaySDP').length, 8);
        assert.equal(bob.createOffer.args[0][0].iceRestart, true);
        assert.deepEqual(context.removed, []);
    });

    it('finds a new media path when the network changes, and drops a dead signaling connection', async () => {
        await context.handleNetworkChange();
        await flush();
        assert.equal(bob.createOffer.args[0][0].iceRestart, true);

        context.checkError = new Error('timeout');
        await context.handleNetworkChange();
        assert.equal(socket.io.engine.close.calledOnce, true);
        assert.equal(bob.createOffer.callCount, 1);
    });

    it('resolves an offer collision on one side only', () => {
        const offer = { peerId: 'bob', sessionDescription: { type: 'offer', sdp: SDP('AA') } };
        bob.signalingState = 'have-local-offer';
        context.handleSessionDescription(offer); // 'm' > 'bob': wait for the answer to mine
        assert.equal(bob.setRemoteDescription.called, false);
        context.thisPeerId = 'a';
        context.handleSessionDescription(offer);
        assert.equal(bob.setRemoteDescription.calledOnce, true);
    });

    it('recreates the peer connection when the peer comes back with a new one', () => {
        context.handleSessionDescription({ peerId: 'bob', sessionDescription: { type: 'answer', sdp: SDP('BB') } });
        assert.deepEqual(context.removed, ['bob']);
        const [{ peerId, shouldCreateOffer, iceServers }] = context.handleAddPeer.args[0];
        assert.deepEqual([peerId, shouldCreateOffer, iceServers], ['bob', true, ['turn']]);
        assert.equal(bob.setRemoteDescription.called, false);
    });

    it('retries a refused rejoin while the call is running, then gives up', () => {
        assert.equal(context.retryRejoin(), false); // never disconnected
        goOffline();
        socket.connected = true;
        for (let i = 0; i < 10; i++) {
            assert.equal(context.retryRejoin(), true);
            clock.tick(10000);
        }
        assert.equal(context.joinToChannel.callCount, 10);
        assert.equal(context.retryRejoin(), false);
    });
});
