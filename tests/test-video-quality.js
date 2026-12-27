'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sinon = require('sinon');
const { JSDOM } = require('jsdom');

const read = (file) => fs.readFileSync(path.join(__dirname, '../frontend', file), 'utf8');
const source = read('js/client.js');
const html = read('html/client.html');

const getSelect = (id) =>
    new JSDOM(html.match(new RegExp(`<select id="${id}">[\\s\\S]*?</select>`))[0]).window.document.getElementById(id);

describe('video quality options', () => {
    let context, quality, fps, settings;

    beforeEach(() => {
        quality = getSelect('videoQualitySelect');
        fps = getSelect('videoFpsSelect');
        settings = { best_quality: false, quality_index: 0, fps_index: 0 };
        context = vm.createContext({
            console: { log() {}, warn() {} },
            videoQualitySelect: quality,
            videoFpsSelect: fps,
            videoQualitySelectedIndex: 0,
            videoFpsSelectedIndex: 0,
            localStorageConfig: {
                video: { settings, devices: { select: { index: 0 } }, init: {} },
                audio: { devices: { select: { index: 0 } } },
            },
            cameraAvailable: true,
            isFirefox: false,
            isSafari: false,
            videoSource: {},
            audioSource: {},
            audioOutputSource: { options: [] },
            switchNoiseSuppression: {},
            switchMaxVideoQuality: {},
            screenCameraSelect: {},
            isAudioOutputSupported: () => false,
            getScreenCameraPosition: () => 'off',
            elemDisable: (element, disable) => (element.disabled = disable),
            saveLocalStorageConfig() {},
            refreshVideoConstraints: sinon.spy(),
        });
        for (const name of [
            'getQualityDimensions',
            'limitVideoQualityToCamera',
            'isSelectedQualityUnsupported',
            'getVideoConstraints',
            'resetVideoConstraints',
            'loadLocalStorageConfig',
        ]) {
            const start = source.search(new RegExp(`(async )?function ${name}\\(`));
            vm.runInContext(source.slice(start, source.indexOf('\n}', start) + 2), context);
        }
    });

    const camera = (width, height) => ({
        applyConstraints: sinon.stub().resolves(),
        getCapabilities: () => (width ? { width: { max: width }, height: { max: height } } : {}),
    });
    const offered = () => [...quality.options].filter((o) => !o.hidden && !o.disabled).map((o) => o.value);

    it('offers only the qualities up to the camera maximum, in any orientation', () => {
        for (const size of [
            [1920, 1080],
            [1080, 1920],
        ]) {
            context.limitVideoQualityToCamera(camera(...size));
            assert.deepEqual(offered(), ['default', 'qvga', 'vga', 'hd', 'fhd']);
        }
    });

    it('offers every quality again when the browser does not report the capabilities', () => {
        for (const track of [camera(), { applyConstraints() {} }]) {
            context.limitVideoQualityToCamera(camera(640, 480));
            assert.deepEqual(offered(), ['default', 'qvga', 'vga']);
            context.limitVideoQualityToCamera(track);
            assert.equal(offered().length, 9);
        }
    });

    it('keeps a supported quality and resets an unsupported one', () => {
        quality.value = 'hd';
        const track = camera(1280, 720);
        context.limitVideoQualityToCamera(track);
        assert.equal(quality.value, 'hd');
        sinon.assert.notCalled(track.applyConstraints);

        const small = camera(640, 480);
        context.limitVideoQualityToCamera(small);
        assert.equal(quality.value, 'default');
        assert.equal(settings.quality_index, 0);
        assert.equal(small.applyConstraints.firstCall.args[0].width.ideal, 1280);
    });

    it('drops a saved quality the camera does not support without trying to apply it', () => {
        context.limitVideoQualityToCamera(camera(1280, 720));
        settings.quality_index = [...quality.options].findIndex((o) => o.value === 'fhd');
        context.loadLocalStorageConfig();
        assert.equal(quality.value, 'default');
        assert.equal(settings.quality_index, 0);
        sinon.assert.notCalled(context.refreshVideoConstraints);
    });
});
