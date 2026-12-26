'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const utilsSource = fs.readFileSync(path.join(__dirname, '../frontend/js/utils.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(__dirname, '../frontend/js/client.js'), 'utf8');

function extractFunction(source, name) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\n}', start) + 2;
    return source.slice(start, end);
}

describe('main buttons space', () => {
    it('keeps the video above the visible buttons bar only', () => {
        const classes = new Set();
        const customProperties = new Map();
        const buttonsBar = { offsetHeight: 0 }; // hidden while waiting
        const waitingBar = { offsetHeight: 60 };
        const context = vm.createContext({
            buttonsBar,
            document: {
                getElementById: () => waitingBar,
                documentElement: {
                    style: {
                        getPropertyValue: (key) => customProperties.get(key) || '',
                        setProperty: (key, value) => customProperties.set(key, value),
                    },
                },
                body: { classList: { toggle: (name, force) => (force ? classes.add(name) : classes.delete(name)) } },
            },
            getComputedStyle: () => ({ bottom: '14px', paddingTop: '20px' }),
        });
        vm.runInContext(extractFunction(clientSource, 'syncButtonsBarReserve'), context);

        context.syncButtonsBarReserve();
        assert.equal(customProperties.get('--waiting-bar-reserve'), '46px');
        assert.deepEqual([...classes], ['waiting-bar-reserved']);

        buttonsBar.offsetHeight = 50;
        waitingBar.offsetHeight = 0;
        context.syncButtonsBarReserve();
        assert.equal(customProperties.get('--buttons-bar-reserve'), '70px');
        assert.equal(customProperties.get('--waiting-bar-reserve'), '0px');
        assert.deepEqual([...classes], ['buttons-bar-reserved']);
    });
});

describe('main buttons labels', () => {
    function makeButton() {
        const attributes = {};
        const tooltip = { text: null };
        return {
            className: '',
            classList: {
                contains(name) {
                    return this.owner.className.split(' ').includes(name);
                },
            },
            getAttribute: (name) => attributes[name] ?? null,
            setAttribute: (name, value) => (attributes[name] = value),
            removeAttribute: (name) => delete attributes[name],
            _tippy: { setContent: (text) => (tooltip.text = text) },
            attributes,
            tooltip,
        };
    }

    function createLabelsContext(overrides = {}) {
        const buttons = {};
        ['audioBtn', 'initAudioBtn', 'videoBtn', 'initVideoBtn'].forEach((name) => {
            buttons[name] = makeButton();
            buttons[name].classList.owner = buttons[name];
        });
        const context = vm.createContext({
            ...buttons,
            window: {},
            className: {
                audioOn: 'fas fa-microphone',
                audioOff: 'fas fa-microphone-slash',
                videoOn: 'fas fa-video',
                videoOff: 'fas fa-video-slash',
            },
            microphoneAvailable: true,
            cameraAvailable: true,
            isPushToTalkActive: false,
            isScreenStreaming: false,
            cameraEffects: null,
            localMediaStream: { getVideoTracks: () => [] },
            getLocalMicTrack: () => null,
            ...overrides,
        });
        vm.runInContext(extractFunction(utilsSource, 'setButtonLabel'), context);
        ['updateMediaButtonsUI', 'setAudioButtons', 'setVideoButtons'].forEach((name) =>
            vm.runInContext(extractFunction(clientSource, name), context)
        );
        return context;
    }

    const labelOf = (button) => {
        assert.equal(button.tooltip.text, button.attributes['aria-label'], 'tooltip and accessible name must match');
        return button.attributes['aria-label'];
    };

    it('describe what a click does in the current state', () => {
        const context = createLabelsContext();
        context.setAudioButtons(true);
        context.setVideoButtons(true);
        assert.equal(labelOf(context.audioBtn), 'Mute microphone');
        assert.equal(labelOf(context.initVideoBtn), 'Turn off camera');

        context.setAudioButtons(false);
        context.setVideoButtons(false);
        assert.equal(labelOf(context.initAudioBtn), 'Unmute microphone');
        assert.equal(labelOf(context.videoBtn), 'Turn on camera');
    });

    it('keep the unavailable hint when the state changes, until the device is back', () => {
        const context = createLabelsContext({ microphoneAvailable: false });
        context.setAudioButtons(false);
        assert.equal(labelOf(context.audioBtn), 'Microphone unavailable, click to try again');
        assert.equal(context.audioBtn.attributes['data-media-unavailable'], 'true');

        context.microphoneAvailable = true;
        context.setAudioButtons(true);
        assert.equal(labelOf(context.audioBtn), 'Mute microphone');
        assert.equal('data-media-unavailable' in context.audioBtn.attributes, false);
    });

    it('explain push to talk only on the in-call microphone button', () => {
        const context = createLabelsContext({ isPushToTalkActive: true });
        context.setAudioButtons(false);
        assert.equal(labelOf(context.audioBtn), 'Hold the space bar to talk');
        assert.equal(labelOf(context.initAudioBtn), 'Unmute microphone');
    });
});
