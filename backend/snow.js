'use strict';

// Seasonal snow on the home page (on unless SHOW_SNOW=false): keep or strip the SNOW_START/END blocks.
function applySnowSection(html, enabled) {
    return html.replace(/<!-- SNOW_START -->([\s\S]*?)<!-- SNOW_END -->/g, (_, content) => (enabled ? content : ''));
}

module.exports = { applySnowSection };
