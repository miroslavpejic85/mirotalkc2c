'use strict';

// Seasonal Santa hat on the home logo, shown only in December and January.
// Disable with SHOW_SANTA_HAT=false: the server then strips the SANTA_HAT_START/END blocks from home.html.

(() => {
    const hat = document.getElementById('santaHat');
    if (!hat) return;
    const month = new Date().getMonth(); // 0 = January, 11 = December
    // SVG elements have no `hidden` property, so drop the attribute itself
    if (month === 11 || month === 0) hat.removeAttribute('hidden');
    else hat.remove();
})();
