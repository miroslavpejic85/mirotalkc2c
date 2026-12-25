'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const streamerSource = fs.readFileSync(path.join(__dirname, '../frontend/js/file-stream.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(__dirname, '../frontend/js/client.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../frontend/html/client.html'), 'utf8');

class TestStream {
    constructor(tracks = []) {
        this.tracks = tracks;
    }
    getTracks() {
        return this.tracks;
    }
    getVideoTracks() {
        return this.tracks.filter((track) => track.kind === 'video');
    }
    getAudioTracks() {
        return this.tracks.filter((track) => track.kind === 'audio');
    }
}

function makeTrack(kind, id) {
    return {
        kind,
        id,
        enabled: true,
        readyState: 'live',
        stopped: 0,
        stop() {
            this.stopped++;
            this.readyState = 'ended';
        },
        addEventListener() {},
    };
}

function loadFunctions(context, names) {
    for (const name of names) {
        const declaration = clientSource.indexOf(`function ${name}(`);
        assert.notEqual(declaration, -1, name);
        const start = clientSource.slice(declaration - 6, declaration) === 'async ' ? declaration - 6 : declaration;
        const end = clientSource.indexOf('\n}', declaration) + 2;
        vm.runInContext(clientSource.slice(start, end), context);
    }
}

describe('FileStreamer', () => {
    let context;
    let Streamer;
    let media;
    let audioContexts;
    let mixed;
    let canvasTrack;

    function makeNode(name) {
        return {
            name,
            connections: [],
            gain: { value: 1 },
            connect(node) {
                this.connections.push(node);
            },
            disconnect() {
                this.connections = [];
                this.disconnected = true;
            },
        };
    }

    beforeEach(() => {
        audioContexts = [];
        mixed = makeTrack('audio', 'mixed');
        canvasTrack = makeTrack('video', 'canvas');
        media = null;
        class FakeAudioContext {
            constructor() {
                this.destination = makeNode('speakers');
                this.sources = [];
                audioContexts.push(this);
            }
            createMediaStreamDestination() {
                return Object.assign(makeNode('send'), { stream: new TestStream([mixed]) });
            }
            createGain() {
                return makeNode('gain');
            }
            createMediaElementSource(element) {
                return Object.assign(makeNode('file'), { element });
            }
            createMediaStreamSource(stream) {
                const source = Object.assign(makeNode('mic'), { track: stream.getAudioTracks()[0] });
                this.sources.push(source);
                return source;
            }
            async resume() {}
            async close() {
                this.closed = true;
            }
        }
        const createMedia = (tag) => {
            const listeners = {};
            media = {
                tag,
                style: {},
                videoWidth: tag === 'video' ? 1920 : 0,
                videoHeight: tag === 'video' ? 1080 : 0,
                readyState: 4,
                paused: true,
                loop: false,
                removed: false,
                setAttribute() {},
                removeAttribute(name) {
                    if (name === 'src') this.src = '';
                },
                addEventListener(type, handler) {
                    (listeners[type] ||= []).push(handler);
                },
                removeEventListener(type, handler) {
                    listeners[type] = (listeners[type] || []).filter((h) => h !== handler);
                },
                emit(type) {
                    (listeners[type] || []).forEach((handler) => handler());
                },
                load() {
                    if (this.src) setImmediate(() => this.emit(this.src === 'blob:broken' ? 'error' : 'loadeddata'));
                },
                async play() {
                    this.paused = false;
                },
                pause() {
                    this.paused = true;
                },
                remove() {
                    this.removed = true;
                },
            };
            return media;
        };
        context = vm.createContext({
            MediaStream: TestStream,
            window: { AudioContext: FakeAudioContext },
            URL: {
                createObjectURL: (file) => (file.broken ? 'blob:broken' : 'blob:file'),
                revokeObjectURL() {},
            },
            document: {
                body: { appendChild() {} },
                createElement: (tag) =>
                    tag === 'canvas'
                        ? {
                              width: 300,
                              height: 150,
                              getContext: () => ({ drawImage() {} }),
                              captureStream: () => new TestStream([canvasTrack]),
                          }
                        : createMedia(tag),
            },
            console: { warn() {} },
            setInterval: () => 1,
            clearInterval() {},
        });
        vm.runInContext(`${streamerSource}\nthis.FileStreamer = FileStreamer;`, context);
        Streamer = context.FileStreamer;
    });

    it('detects video and audio files by type or extension', () => {
        assert.equal(Streamer.getKind({ type: 'video/mp4', name: 'a' }), 'video');
        assert.equal(Streamer.getKind({ type: 'audio/mpeg', name: 'a' }), 'audio');
        assert.equal(Streamer.getKind({ type: '', name: 'Movie.MKV' }), 'video');
        assert.equal(Streamer.getKind({ type: '', name: 'song.flac' }), 'audio');
        assert.equal(Streamer.getKind({ type: 'image/png', name: 'a.png' }), null);
    });

    it('formats playback times', () => {
        assert.equal(Streamer.formatTime(0), '0:00');
        assert.equal(Streamer.formatTime(65.9), '1:05');
        assert.equal(Streamer.formatTime(3725), '1:02:05');
        assert.equal(Streamer.formatTime(NaN), '0:00');
    });

    it('sends a capped canvas picture and the file mixed with the microphone', async () => {
        const mic = makeTrack('audio', 'mic');
        const streamer = new Streamer({ type: 'video/mp4', name: 'movie.mp4' });
        const stream = await streamer.start(mic);
        assert.deepEqual(
            Array.from(stream.getTracks(), (t) => t.id),
            ['canvas', 'mixed']
        );
        assert.equal(streamer.canvas.width, 1280);
        assert.equal(streamer.canvas.height, 720);
        const [ctx] = audioContexts;
        assert.equal(ctx.sources[0].track, mic);
        assert.equal(ctx.sources[0].connections[0], streamer.destination);
        assert.equal(streamer.fileSource.connections[0], streamer.fileGain);
        assert.ok(streamer.fileGain.connections.includes(streamer.destination));
        assert.equal(media.paused, false);
    });

    it('sends a video without a picture as audio', async () => {
        const streamer = new Streamer({ type: 'video/webm', name: 'voice.webm' });
        media.videoWidth = 0;
        const stream = await streamer.start(null);
        assert.equal(streamer.kind, 'audio');
        assert.deepEqual(
            Array.from(stream.getTracks(), (t) => t.id),
            ['mixed']
        );
    });

    it('swaps the microphone without touching the file audio', async () => {
        const streamer = new Streamer({ type: 'audio/mpeg', name: 'song.mp3' });
        await streamer.start(makeTrack('audio', 'mic'));
        const [ctx] = audioContexts;
        const next = makeTrack('audio', 'next-mic');
        streamer.setMicTrack(next);
        assert.equal(ctx.sources[0].disconnected, true);
        assert.equal(ctx.sources[1].track, next);
        assert.equal(streamer.micTrack, next);
        assert.ok(streamer.fileGain.connections.includes(streamer.destination));
    });

    it('releases the file and keeps the microphone when asked', async () => {
        const mic = makeTrack('audio', 'mic');
        const streamer = new Streamer({ type: 'video/mp4', name: 'movie.mp4' });
        await streamer.start(mic);
        streamer.stop(false);
        assert.equal(mic.stopped, 0);
        assert.equal(mixed.stopped, 1);
        assert.equal(canvasTrack.stopped, 1);
        assert.equal(media.removed, true);
        assert.equal(audioContexts[0].closed, true);
    });

    it('reports the end of the file unless it loops', async () => {
        let ended = 0;
        const streamer = new Streamer({ type: 'audio/mpeg', name: 'song.mp3' });
        await streamer.start(null);
        streamer.onended = () => ended++;
        streamer.setLoop(true);
        media.emit('ended');
        assert.equal(ended, 0);
        streamer.setLoop(false);
        media.emit('ended');
        assert.equal(ended, 1);
    });

    it('rejects files the browser cannot play', async () => {
        const streamer = new Streamer({ type: 'video/x-unknown', name: 'a.mp4', broken: true }, 'video');
        await assert.rejects(streamer.start(null), /cannot play/);
    });
});

describe('sharing a video/audio file', () => {
    let context;
    let camera;
    let mic;
    let streamers;
    let peerStreams;
    let popups;
    let mediaRequests;

    beforeEach(() => {
        camera = makeTrack('video', 'camera');
        mic = makeTrack('audio', 'mic');
        streamers = [];
        peerStreams = [];
        popups = [];
        mediaRequests = [];
        class FakeStreamer {
            static getKind(file) {
                return file.kind;
            }
            static formatTime(seconds) {
                return String(seconds);
            }
            constructor(file, kind) {
                this.file = file;
                this.kind = kind;
                this.outputTrack = makeTrack('video', 'file-video');
                this.mixedTrack = makeTrack('audio', 'mixed');
                this.paused = false;
                this.currentTime = 0;
                this.duration = 10;
                this.loop = false;
                streamers.push(this);
            }
            async start(micTrack) {
                if (this.file.broken) throw new Error('cannot play');
                this.micTrack = micTrack;
                const tracks = this.kind === 'video' ? [this.outputTrack] : [];
                return new TestStream([...tracks, this.mixedTrack]);
            }
            setMicTrack(track) {
                this.micTrack = track;
            }
            stop(stopMic = true) {
                this.stopped = true;
                this.outputTrack.stop();
                this.mixedTrack.stop();
                if (stopMic) this.micTrack?.stop();
            }
        }
        const control = () => ({ value: '', hidden: true, setAttribute() {}, matches: () => false });
        context = vm.createContext({
            FileStreamer: FakeStreamer,
            MediaStream: TestStream,
            fileStreamer: null,
            fileStreamStarting: false,
            screenComposer: null,
            cameraEffects: null,
            backgroundEffectsBusy: false,
            recording: null,
            camera: 'user',
            localMediaStream: new TestStream([camera, mic]),
            isScreenStreaming: false,
            isAudioStreaming: true,
            isMyAudioActiveBefore: false,
            isMyVideoActiveBefore: false,
            activeVideoDeviceId: 'cam',
            activeAudioDeviceId: 'mic',
            window: { myVideo: { style: {} } },
            console: { error() {}, warn() {}, log() {} },
            className: { audioOn: 'on', audioOff: 'off', screenOn: 'screen', screenOff: 'stop' },
            setButtonLabel() {},
            updateMediaButtonsUI() {},
            audioBtn: control(),
            initAudioBtn: control(),
            screenShareBtn: control(),
            initScreenShareBtn: control(),
            fileStreamBar: control(),
            fileStreamIcon: control(),
            fileStreamName: control(),
            fileStreamPlayBtn: control(),
            fileStreamTime: control(),
            fileStreamSeek: control(),
            fileStreamDuration: control(),
            fileStreamLoopBtn: control(),
            fileStreamMonitorBtn: control(),
            fileStreamVolume: control(),
            videoSource: control(),
            audioSource: control(),
            localStorageConfig: {
                audio: { devices: { select: { id: 'stored-mic' } } },
                video: { devices: { select: { id: 'stored-cam' } }, settings: {} },
            },
            popupMessage: (...args) => popups.push(args),
            hasVideoTrack: (stream) => !!stream?.getVideoTracks().length,
            stopCameraEffects() {},
            updateBackgroundControls() {},
            prepareCameraBackground: async (stream) => stream,
            detectCameraFacingMode: () => 'user',
            applyNoiseSuppressionWithLogging: async (stream) => stream,
            getAudioConstraints: (deviceId) => ({ deviceId }),
            getVideoConstraints: (deviceId) => ({ deviceId }),
            getStreamDeviceId: () => undefined,
            selectDevice() {},
            getBestUserMedia: async (constraints) => {
                mediaRequests.push(constraints);
                return new TestStream([makeTrack('video', 'camera-again'), makeTrack('audio', 'mic-again')]);
            },
            refreshMyAudioAndVideoStreamToPeers(stream) {
                context.localMediaStream = stream;
                peerStreams.push(stream);
            },
            setLocalScreenStatus(active) {
                context.isScreenStreaming = active;
            },
            setLocalAudioStatus() {},
            setLocalVideoStatus() {},
        });
        loadFunctions(context, [
            'getLocalMicTrack',
            'setShareButtons',
            'canStartSharing',
            'startFileStream',
            'stopFileStream',
            'closeFileStreamer',
            'showFileStreamBar',
            'updateFileStreamBar',
            'setAudioButtons',
            'replaceLocalAudioTrack',
            'toggleScreenSharing',
            'getPreferredVideoDeviceId',
            'getPreferredAudioDeviceId',
            'stopScreenComposer',
        ]);
    });

    const sent = () => Array.from(context.localMediaStream.getTracks(), (track) => track.id);

    it('sends the video file instead of the camera, with the microphone mixed in', async () => {
        await context.startFileStream({ kind: 'video', name: 'movie.mp4' });
        const [streamer] = streamers;
        assert.equal(context.fileStreamer, streamer);
        assert.equal(streamer.micTrack, mic);
        assert.deepEqual(sent(), ['file-video', 'mixed']);
        assert.equal(peerStreams.length, 1);
        assert.equal(camera.stopped, 1);
        assert.equal(mic.stopped, 0);
        assert.equal(context.isScreenStreaming, true);
        assert.equal(context.screenShareBtn.className, 'action-btn stop');
        assert.equal(context.fileStreamBar.hidden, false);
        assert.equal(context.fileStreamName.textContent, 'movie.mp4');
    });

    it('mutes only the microphone, not the shared file', async () => {
        await context.startFileStream({ kind: 'video', name: 'movie.mp4' });
        context.setAudioButtons(false);
        assert.equal(mic.enabled, false);
        assert.equal(streamers[0].mixedTrack.enabled, true);
    });

    it('returns to the camera and microphone when the video file is stopped', async () => {
        await context.startFileStream({ kind: 'video', name: 'movie.mp4' });
        await context.stopFileStream();
        assert.equal(streamers[0].stopped, true);
        assert.equal(mic.stopped, 1, 'the microphone is opened again');
        assert.equal(context.fileStreamer, null);
        assert.equal(context.isScreenStreaming, false);
        assert.equal(context.fileStreamBar.hidden, true);
        assert.deepEqual(sent(), ['camera-again', 'mic-again']);
        assert.deepEqual(JSON.parse(JSON.stringify(mediaRequests)), [
            { audio: { deviceId: 'mic' }, video: { deviceId: 'cam' } },
        ]);
        assert.equal(context.screenShareBtn.className, 'action-btn screen');
    });

    it('returns to the camera when the video file ends', async () => {
        await context.startFileStream({ kind: 'video', name: 'movie.mp4' });
        await streamers[0].onended();
        assert.equal(context.fileStreamer, null);
        assert.deepEqual(sent(), ['camera-again', 'mic-again']);
    });

    it('keeps the camera when sharing an audio file and gives the microphone back after', async () => {
        await context.startFileStream({ kind: 'audio', name: 'song.mp3' });
        assert.deepEqual(sent(), ['camera', 'mixed']);
        assert.equal(context.isScreenStreaming, false);
        await context.stopFileStream();
        assert.deepEqual(sent(), ['camera', 'mic']);
        assert.equal(camera.stopped, 0);
        assert.equal(mic.stopped, 0);
        assert.equal(streamers[0].mixedTrack.stopped, 1);
        assert.equal(mediaRequests.length, 0);
    });

    it('swaps the microphone in the mix when the device changes', async () => {
        await context.startFileStream({ kind: 'audio', name: 'song.mp3' });
        const next = makeTrack('audio', 'next-mic');
        context.replaceLocalAudioTrack(new TestStream([next]));
        assert.equal(streamers[0].micTrack, next);
        assert.equal(mic.stopped, 1);
        assert.deepEqual(sent(), ['camera', 'mixed']);
    });

    it('keeps the camera and warns when the file cannot be played', async () => {
        await context.startFileStream({ kind: 'video', name: 'broken.mp4', broken: true });
        assert.equal(context.fileStreamer, null);
        assert.equal(streamers[0].stopped, true);
        assert.equal(mic.stopped, 0);
        assert.equal(camera.stopped, 0);
        assert.deepEqual(sent(), ['camera', 'mic']);
        assert.equal(popups[0][0], 'warning');
    });

    it('does not start or stop while recording', async () => {
        context.recording = { isStreamRecording: () => true };
        await context.startFileStream({ kind: 'audio', name: 'song.mp3' });
        assert.equal(streamers.length, 0);

        context.recording = null;
        await context.startFileStream({ kind: 'audio', name: 'song.mp3' });
        context.recording = { isStreamRecording: () => true };
        await context.stopFileStream();
        assert.equal(context.fileStreamer, streamers[0]);
        assert.equal(popups.length, 2);
    });
});

describe('file sharing wiring', () => {
    it('loads the file streamer before the client and has a file picker for video and audio', () => {
        assert.match(html, /<script defer src="\.\.\/js\/file-stream\.js"><\/script>[\s\S]*client\.js/);
        assert.match(html, /<input id="fileStreamInput" type="file" accept="video\/\*,audio\/\*"/);
        assert.match(html, /<div id="fileStreamBar"[^>]*hidden>/);
    });
});
