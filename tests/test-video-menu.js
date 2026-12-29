'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sinon = require('sinon');
const { JSDOM } = require('jsdom');

const clientSource = fs.readFileSync(path.join(__dirname, '../frontend/js/client.js'), 'utf8');

function extractFunction(source, name) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\n}', start) + 2;
    return source.slice(start, end);
}

function createContext({ canHover = true } = {}) {
    const { window } = new JSDOM('<div id="wrap"><div id="header"></div><video id="video"></video></div>');
    const { document } = window;
    const context = vm.createContext({
        window,
        document,
        console: { log() {}, error() {} },
        className: { more: 'videoMenuBtn', fullScreenOn: 'fs-on', fullScreenOff: 'fs-off' },
        activeVideoMenu: null,
        isVideoPIPSupported: true,
        isDesktopDevice: true,
        canHover,
        setTimeout,
        clearTimeout,
        fullScreen: false,
        isFullScreenSupported: () => true,
        isFullScreen: () => context.fullScreen,
        goInFullscreen: () => (context.fullScreen = true),
        goOutFullscreen: () => (context.fullScreen = false),
    });
    [
        'createVideoMenuItem',
        'createVideoMenu',
        'handleVideoMenuHover',
        'openVideoMenu',
        'closeVideoMenu',
        'positionVideoMenu',
        'getVideoMenuItems',
        'handleVideoMenuOutsideClick',
        'handleVideoMenuResize',
        'handleVideoMenuKeydown',
        'handlePictureInPicture',
        'handleFullScreen',
    ].forEach((name) => vm.runInContext(extractFunction(clientSource, name), context));

    const items = [
        context.createVideoMenuItem('pip', 'pip', 'Picture in picture', { checkable: true }),
        context.createVideoMenuItem('fs', 'fs-on', 'Full screen'),
        context.createVideoMenuItem('rotate', 'rotate', 'Rotate video', { keepOpen: true }),
    ];
    const { button, menu } = context.createVideoMenu('menu', items);
    document.getElementById('header').append(button);
    const wrap = document.getElementById('wrap');
    wrap.append(menu);
    const press = (key) =>
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    const point = (target, type, pointerType = 'mouse') =>
        target.dispatchEvent(Object.assign(new window.Event(type), { pointerType }));
    const video = document.getElementById('video');
    return { context, window, document, wrap, video, items, button, menu, press, point };
}

describe('Video options menu', () => {
    it('closes after an action but stays open for repeatable ones', () => {
        const { button, menu, items } = createContext();
        button.click();
        assert.equal(menu.hidden, false);
        assert.equal(button.getAttribute('aria-expanded'), 'true');

        items[2].click();
        assert.equal(menu.hidden, false);

        items[1].click();
        assert.equal(menu.hidden, true);
        assert.equal(button.getAttribute('aria-expanded'), 'false');
    });

    it('dismisses on a video click without toggling its full screen', () => {
        const { context, button, menu, items, video, wrap } = createContext();
        context.handleFullScreen(items[1], wrap, video);
        button.click();
        video.click();
        assert.equal(menu.hidden, true);
        assert.equal(context.fullScreen, false);

        video.click();
        assert.equal(context.fullScreen, true);
    });

    it('moves with the arrow keys, skips unavailable items and returns the focus on Escape', () => {
        const { document, button, menu, items, press } = createContext();
        items[1].style.display = 'none';
        button.click();
        assert.equal(document.activeElement, items[0]);
        press('ArrowDown');
        assert.equal(document.activeElement, items[2]);
        press('ArrowDown');
        assert.equal(document.activeElement, items[0]);
        press('ArrowUp');
        assert.equal(document.activeElement, items[2]);
        press('Escape');
        assert.equal(menu.hidden, true);
        assert.equal(document.activeElement, button);
    });

    describe('on mouse hover', () => {
        let clock;
        beforeEach(() => (clock = sinon.useFakeTimers()));
        afterEach(() => clock.restore());

        it('opens when the mouse stops on the button, not when it only crosses it', () => {
            const { button, menu, point } = createContext();
            point(button, 'pointerenter');
            clock.tick(100);
            point(button, 'pointerleave');
            clock.tick(1000);
            assert.equal(menu.hidden, true);

            point(button, 'pointerenter');
            clock.tick(150);
            assert.equal(menu.hidden, false);
        });

        it('stays open on a click and while moving to the menu, closes when leaving it', () => {
            const { window, button, menu, point } = createContext();
            point(button, 'pointerenter');
            clock.tick(150);
            button.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }));
            assert.equal(menu.hidden, false);

            point(button, 'pointerleave');
            clock.tick(100);
            point(menu, 'pointerenter');
            clock.tick(1000);
            assert.equal(menu.hidden, false);

            point(menu, 'pointerleave');
            clock.tick(200);
            assert.equal(menu.hidden, true);
        });

        it('leaves the focus and the keys to the field in use', () => {
            const { document, button, menu, press, point } = createContext();
            const chat = document.body.appendChild(document.createElement('textarea'));
            chat.focus();
            point(button, 'pointerenter');
            clock.tick(150);
            press('ArrowDown');
            assert.equal(document.activeElement, chat);
            press('Escape');
            assert.equal(menu.hidden, true);
            assert.equal(document.activeElement, chat);
        });

        it('is toggled by a tap only on touch devices', () => {
            const { window, button, menu, point } = createContext();
            const tap = () => {
                point(button, 'pointerenter', 'touch');
                point(button, 'pointerleave', 'touch');
                button.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 }));
                clock.tick(1000);
            };
            tap();
            assert.equal(menu.hidden, false);
            tap();
            assert.equal(menu.hidden, true);
        });
    });

    it('does not toggle the full screen with a tap: it shows the controls', () => {
        const { context, items, video, wrap } = createContext({ canHover: false });
        context.handleFullScreen(items[1], wrap, video);
        video.click();
        assert.equal(context.fullScreen, false);
    });

    it('updates the full screen control when leaving without the button (Esc)', () => {
        const { context, window, items, video, wrap } = createContext();
        const headerBtn = window.document.createElement('button');
        context.handleFullScreen(items[1], wrap, video);
        context.handleFullScreen(headerBtn, wrap, video);

        context.fullScreen = true;
        wrap.dispatchEvent(new window.Event('fullscreenchange'));
        assert.equal(items[1].textContent, 'Exit full screen');
        assert.equal(headerBtn.className, 'fs-off');

        context.fullScreen = false;
        wrap.dispatchEvent(new window.Event('fullscreenchange'));
        assert.equal(items[1].textContent, 'Full screen');
        assert.equal(items[1].querySelector('i').className, 'fs-on');
        assert.equal(headerBtn.className, 'fs-on');
    });

    it('exits picture in picture on the second activation', () => {
        const { context, window, document, items, video } = createContext();
        let pipElement = null;
        Object.defineProperty(document, 'pictureInPictureElement', { get: () => pipElement });
        document.pictureInPictureEnabled = true;
        video.requestPictureInPicture = async () => {
            pipElement = video;
            video.dispatchEvent(new window.Event('enterpictureinpicture'));
        };
        document.exitPictureInPicture = async () => {
            pipElement = null;
            video.dispatchEvent(new window.Event('leavepictureinpicture'));
        };
        video.play = async () => {};
        context.handlePictureInPicture(items[0], video);

        items[0].click();
        assert.equal(pipElement, video);
        assert.equal(items[0].getAttribute('aria-checked'), 'true');

        items[0].click();
        assert.equal(pipElement, null);
        assert.equal(items[0].getAttribute('aria-checked'), 'false');
    });
});
