'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const sinon = require('sinon');
const { JSDOM } = require('jsdom');

const source = fs.readFileSync(path.join(__dirname, '../frontend/js/tile-controls.js'), 'utf8');

describe('Video controls visibility', () => {
    let window;
    let document;
    let clock;
    let isMenuOpen;

    function init(canHover) {
        ({ window } = new JSDOM(
            `<body>
                <div class="myVideoWrap" id="me"><div class="videoHeader"><button id="more"></button></div><video></video></div>
                <div class="remoteVideoWrap" id="ann"><video></video></div>
                <button id="mute"></button>
            </body>`,
            { runScripts: 'outside-only' }
        ));
        ({ document } = window);
        isMenuOpen = false;
        Object.assign(window, { setTimeout, clearTimeout, options: { canHover, isMenuOpen: () => isMenuOpen } });
        window.eval(`${source}\nnew TileControls(options);`);
    }

    const shown = () => [...document.querySelectorAll('[data-controls-shown]')].map((el) => el.id);
    const isIdle = () => document.body.classList.contains('tile-controls-idle');
    const move = () => document.body.dispatchEvent(new window.Event('pointermove', { bubbles: true }));
    const tap = (selector) => {
        const target = document.querySelector(selector);
        target.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
        target.click();
    };

    beforeEach(() => (clock = sinon.useFakeTimers()));
    afterEach(() => {
        clock.restore();
        window.close();
    });

    it('hides them when the mouse rests, but not while the options menu is open', () => {
        init(true);
        isMenuOpen = true;
        move();
        clock.tick(3000);
        assert.equal(isIdle(), false);

        isMenuOpen = false;
        clock.tick(3000);
        assert.equal(isIdle(), true);

        move();
        assert.equal(isIdle(), false);
    });

    it('shows them on the tapped video only, and hides them with a tap on it or outside', () => {
        init(false);
        tap('#me video');
        assert.deepEqual(shown(), ['me']);
        tap('#ann video');
        assert.deepEqual(shown(), ['ann']);
        tap('#ann video');
        assert.deepEqual(shown(), []);
        tap('#me video');
        tap('#mute');
        assert.deepEqual(shown(), []);
    });

    it('keeps the tapped ones while they are used, and hides them after a while', () => {
        init(false);
        tap('#me video');
        clock.tick(3000);
        tap('#more');
        clock.tick(3000);
        assert.deepEqual(shown(), ['me']);
        clock.tick(1000);
        assert.deepEqual(shown(), []);
    });
});
