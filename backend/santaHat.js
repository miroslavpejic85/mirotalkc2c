'use strict';

// Seasonal Santa hat on the home logo (on unless SHOW_SANTA_HAT=false): keep or strip the SANTA_HAT_START/END blocks.
function applySantaHatSection(html, enabled) {
    return html.replace(/<!-- SANTA_HAT_START -->([\s\S]*?)<!-- SANTA_HAT_END -->/g, (_, content) =>
        enabled ? content : ''
    );
}

module.exports = { applySantaHatSection };
