'use strict';

// npx mocha tests/test-home.js

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

class TestStream {
    constructor(tracks = []) {
        this.tracks = [...tracks];
    }
    getTracks() {
        return [...this.tracks];
    }
    addTrack(track) {
        this.tracks.push(track);
    }
    removeTrack(track) {
        this.tracks = this.tracks.filter((item) => item !== track);
    }
}

function makeTrack(kind) {
    return {
        kind,
        readyState: 'live',
        stop() {
            this.readyState = 'ended';
        },
    };
}

function mediaError(name) {
    return Object.assign(new Error(name), { name });
}

function loadFunctions(context, names) {
    const source = fs.readFileSync(path.join(__dirname, '../frontend/js/home.js'), 'utf8');
    for (const name of names) {
        const declaration = source.indexOf(`function ${name}(`);
        assert.notEqual(declaration, -1, name);
        const start = source.slice(declaration - 6, declaration) === 'async ' ? declaration - 6 : declaration;
        const end = source.indexOf('\n}', declaration) + 2;
        vm.runInContext(source.slice(start, end), context);
    }
}

describe('home camera/mic preview', () => {
    let context;
    let requests;
    let respond;

    beforeEach(() => {
        requests = [];
        // Default: every requested kind succeeds
        respond = async (constraints) =>
            new TestStream(['audio', 'video'].filter((kind) => constraints[kind]).map(makeTrack));
        context = vm.createContext({
            console: { warn() {} },
            preview: { open: true, stream: new TestStream(), token: 0, error: '' },
            blockedMedia: { audio: false, video: false },
            mediaLabels: { audio: 'microphone', video: 'camera' },
            localStorageConfig: {
                audio: { init: { active: true }, devices: { select: { id: 'mic-1' } } },
                video: { init: { active: true }, devices: { select: { id: null } } },
            },
            navigator: {
                mediaDevices: {
                    getUserMedia: (constraints) => {
                        requests.push(constraints);
                        return respond(constraints);
                    },
                },
            },
            renderPreview() {},
            renderMediaHint() {},
            refreshPreviewDevices() {},
            LS: {
                saved: null,
                setConfig(config) {
                    this.saved = JSON.parse(JSON.stringify(config));
                },
            },
        });
        loadFunctions(context, [
            'syncPreview',
            'requestPreviewTracks',
            'getPreviewStream',
            'isMediaWanted',
            'getPreviewConstraints',
            'getMediaErrorMessage',
            'switchPreviewDevice',
            'getPreviewDeviceId',
        ]);
    });

    const kinds = () => context.preview.stream.getTracks().map((track) => track.kind);

    it('requests the enabled devices once, using the saved device', async () => {
        await context.syncPreview();
        assert.equal(requests.length, 1);
        assert.deepEqual(JSON.parse(JSON.stringify(requests[0].audio)), { deviceId: { exact: 'mic-1' } });
        assert.ok(requests[0].video);
        assert.deepEqual(kinds(), ['audio', 'video']);
    });

    it('stops a track that was toggled off without requesting again', async () => {
        await context.syncPreview();
        const camera = context.preview.stream.getTracks().find((track) => track.kind === 'video');
        context.localStorageConfig.video.init.active = false;
        await context.syncPreview();
        assert.equal(requests.length, 1);
        assert.equal(camera.readyState, 'ended');
        assert.deepEqual(kinds(), ['audio']);
    });

    it('stops tracks that arrive after the preview was closed', async () => {
        let resolve;
        respond = () => new Promise((callback) => (resolve = callback));
        const pending = context.syncPreview();
        context.preview.token++; // what stopPreview does
        const late = [makeTrack('audio'), makeTrack('video')];
        resolve(new TestStream(late));
        await pending;
        assert.deepEqual(kinds(), []);
        assert.deepEqual(
            late.map((track) => track.readyState),
            ['ended', 'ended']
        );
    });

    it('keeps the microphone when the camera is missing and names only the camera', async () => {
        respond = async (constraints) => {
            if (constraints.video) throw mediaError('NotFoundError');
            return new TestStream([makeTrack('audio')]);
        };
        await context.syncPreview();
        assert.deepEqual(kinds(), ['audio']);
        assert.equal(context.preview.error, 'No camera found. Check that it is connected.');
    });

    it('does not retry device by device after a denial', async () => {
        respond = async () => {
            throw mediaError('NotAllowedError');
        };
        await context.syncPreview();
        assert.equal(requests.length, 1);
        assert.match(context.preview.error, /^Access to the camera or microphone was denied/);
    });

    it('falls back to the default device when the saved one is unplugged', async () => {
        const fallback = respond;
        respond = async (constraints) => {
            if (constraints.audio?.deviceId) throw mediaError('OverconstrainedError');
            return fallback(constraints);
        };
        await context.syncPreview();
        assert.equal(requests.length, 2);
        assert.equal(requests[1].audio.deviceId, undefined);
        assert.deepEqual(kinds(), ['audio', 'video']);
        assert.equal(context.preview.error, '');
    });

    it('switching the camera restarts only the camera and saves it for the room', async () => {
        await context.syncPreview();
        const [mic, oldCamera] = context.preview.stream.getTracks();
        const select = { selectedIndex: 1, value: 'cam-2', options: [{ text: 'Built-in' }, { text: 'USB Camera' }] };
        await context.switchPreviewDevice('video', select);

        assert.equal(oldCamera.readyState, 'ended');
        assert.equal(mic.readyState, 'live');
        assert.equal(requests.length, 2);
        assert.equal(requests[1].audio, false);
        assert.deepEqual(JSON.parse(JSON.stringify(requests[1].video.deviceId)), { exact: 'cam-2' });
        assert.deepEqual(kinds(), ['audio', 'video']);
        assert.deepEqual(context.LS.saved.video.devices.select, { index: 1, label: 'USB Camera', id: 'cam-2' });
    });

    it("selects the real device when the browser reports Chrome's 'default' alias", () => {
        const track = makeTrack('audio');
        track.getSettings = () => ({ deviceId: 'default', groupId: 'group-b' });
        context.preview.stream = new TestStream([track]);
        const devices = [
            { deviceId: 'mic-a', groupId: 'group-a' },
            { deviceId: 'mic-b', groupId: 'group-b' },
        ];
        assert.equal(context.getPreviewDeviceId('audio', devices), 'mic-b');
    });
});

describe('home name field', () => {
    it('stays empty when cleared while a random name is still being animated', () => {
        const timers = new Map();
        const context = vm.createContext({
            shuffleTimers: new Map(),
            setInterval: (callback) => {
                timers.set(timers.size + 1, callback);
                return timers.size;
            },
            clearInterval: (id) => timers.delete(id),
            setTimeout() {},
        });
        loadFunctions(context, ['getInputValue', 'shuffleText', 'clearInput']);
        const input = { value: '', dataset: {}, classList: { add() {}, remove() {} }, focus() {} };

        context.shuffleText(input, 'User_123');
        timers.forEach((tick) => tick());
        assert.equal(context.getInputValue(input), 'User_123');

        context.clearInput(input);
        timers.forEach((tick) => tick());
        assert.equal(input.value, '');
        assert.equal(context.getInputValue(input), '');
    });
});
