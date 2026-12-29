'use strict';

/**
 * The controls of a video sit in its center (client.css), so they must not stay over a face: they show on hover or,
 * without a mouse, by tapping the video, and hide once the pointer rests. Not while the options menu is open.
 */
class TileControls {
    static MOUSE_REST = 3000;
    static TOUCH_REST = 4000;

    /**
     * @param {object} options
     * @param {boolean} options.canHover the main pointer is a mouse
     * @param {() => boolean} options.isMenuOpen
     */
    constructor({ canHover, isMenuOpen }) {
        this.canHover = canHover;
        this.isMenuOpen = isMenuOpen;
        this.timer = null;
        for (const type of ['pointermove', 'pointerdown']) {
            document.addEventListener(type, () => this.wake(), { capture: true, passive: true });
        }
        // On click, not pointerdown: the tap that shows the controls must not also press the one under the finger
        if (!canHover) document.addEventListener('click', (e) => this.handleTap(e.target));
    }

    wake() {
        document.body.classList.remove('tile-controls-idle');
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.rest(), this.canHover ? TileControls.MOUSE_REST : TileControls.TOUCH_REST);
    }

    rest() {
        if (this.isMenuOpen()) return this.wake();
        this.canHover ? document.body.classList.add('tile-controls-idle') : this.hideTapped();
    }

    handleTap(target) {
        if (target.closest('.videoHeader, .videoMenu')) return;
        const tile = target.closest('.myVideoWrap, .remoteVideoWrap');
        const show = !!tile && !tile.hasAttribute('data-controls-shown');
        this.hideTapped();
        if (show) tile.setAttribute('data-controls-shown', '');
    }

    hideTapped() {
        document.querySelectorAll('[data-controls-shown]').forEach((el) => el.removeAttribute('data-controls-shown'));
    }
}
