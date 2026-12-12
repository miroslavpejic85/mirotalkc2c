'use strict';

// npx mocha tests/test-santa-hat.js

require('should');

const fs = require('fs');
const path = require('path');

const { applySantaHatSection } = require('../backend/santaHat');

describe('test-santa-hat', () => {
    const home = fs.readFileSync(path.join(__dirname, '../frontend/html/home.html'), 'utf8');

    it('keeps the hat and its script when SHOW_SANTA_HAT is on (default)', () => {
        const html = applySantaHatSection(home, true);
        html.should.containEql('id="santaHat"');
        html.should.containEql('js/santa-hat.js');
        html.should.not.containEql('SANTA_HAT_START');
    });

    it('strips the hat and its script with SHOW_SANTA_HAT=false, keeping the logo', () => {
        const html = applySantaHatSection(home, false);
        html.should.not.containEql('santaHat');
        html.should.not.containEql('js/santa-hat.js');
        html.should.not.containEql('SANTA_HAT_START');
        html.should.containEql('images/logo.svg');
        html.should.containEql('js/home.js');
    });
});
