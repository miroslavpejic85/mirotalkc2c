'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const utilsSource = fs.readFileSync(path.join(__dirname, '../frontend/js/utils.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(__dirname, '../frontend/js/client.js'), 'utf8');
const storageSource = fs.readFileSync(path.join(__dirname, '../frontend/js/storage.js'), 'utf8');

function extractFunction(source, name) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\n}', start) + 2;
    return source.slice(start, end);
}

function createContext({ pinnedSetting = null } = {}) {
    const classes = new Set();
    const customProperties = new Map();
    const buttonsBar = { offsetHeight: 50, style: { display: 'flex' } };
    const waitingBar = { offsetHeight: 60, style: { display: 'flex' } };
    const config = {
        video: {
            settings: {
                buttons_bar_pinned: pinnedSetting,
            },
        },
    };
    const context = vm.createContext({
        localStorageConfig: config,
        buttonsBar,
        waitingDivContainer: { style: { display: 'block' } },
        waitingBar,
        document: {
            getElementById: () => waitingBar,
            querySelector: () => null,
            documentElement: {
                style: {
                    getPropertyValue: (key) => customProperties.get(key) || '',
                    setProperty: (key, value) => customProperties.set(key, value),
                },
            },
            body: { classList: { toggle: (name, force) => (force ? classes.add(name) : classes.delete(name)) } },
        },
        getComputedStyle: (element) => ({
            display: element.style.display || 'flex',
            bottom: '14px',
            paddingTop: '20px',
        }),
        elemDisplay: (element, show) => {
            element.style.display = show ? 'flex' : 'none';
        },
        animateCSS: (element, animation) => {
            context.animations.push({ element, animation });
            return Promise.resolve();
        },
        toggleClassElements() {},
        setTimeout() {},
        animations: [],
        classes,
        customProperties,
    });
    vm.runInContext(extractFunction(utilsSource, 'isButtonsBarPinned'), context);
    vm.runInContext(extractFunction(utilsSource, 'checkElements'), context);
    vm.runInContext(extractFunction(clientSource, 'syncButtonsBarReserve'), context);
    return { context, config, classes, customProperties };
}

describe('main buttons visibility preference', () => {
    it('defaults to pinned on every device', () => {
        assert.equal(vm.runInContext('isButtonsBarPinned()', createContext().context), true);
    });

    it('allows the saved setting to override the default', () => {
        assert.equal(vm.runInContext('isButtonsBarPinned()', createContext({ pinnedSetting: true }).context), true);
        assert.equal(vm.runInContext('isButtonsBarPinned()', createContext({ pinnedSetting: false }).context), false);
    });

    it('auto-hides the pre-join controls when visibility is disabled', async () => {
        const { context } = createContext({ pinnedSetting: false });
        vm.runInContext('checkElements()', context);
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(vm.runInContext('waitingBar.style.display', context), 'none');
        assert.equal(vm.runInContext('animations[0].animation', context), 'fadeOutDown');
    });

    it('synchronizes the video layout immediately after a preference change', () => {
        const { context, customProperties, classes } = createContext({ pinnedSetting: true });
        vm.runInContext('syncButtonsBarReserve()', context);
        assert.equal(customProperties.get('--waiting-bar-reserve'), '46px');
        assert.equal(classes.has('waiting-bar-reserved'), true);

        vm.runInContext(
            'localStorageConfig.video.settings.buttons_bar_pinned = false; syncButtonsBarReserve()',
            context
        );
        assert.equal(customProperties.get('--waiting-bar-reserve'), '0px');
        assert.equal(classes.has('waiting-bar-reserved'), false);
    });

    it('adds the automatic setting default to stored configurations', () => {
        const context = vm.createContext({
            localStorage: {
                getItem: () => null,
                setItem() {},
            },
        });
        vm.runInContext(storageSource, context);
        assert.equal(
            vm.runInContext('new LocalStorage().getConfig().video.settings.buttons_bar_pinned', context),
            null
        );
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
