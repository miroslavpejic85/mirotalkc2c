'use strict';

// npx mocha tests/test-snow.js

require('should');

const fs = require('fs');
const path = require('path');

const { applySnowSection } = require('../backend/snow');

describe('test-snow', () => {
    const home = fs.readFileSync(path.join(__dirname, '../frontend/html/home.html'), 'utf8');

    it('keeps the snow assets and container when SHOW_SNOW is on (default)', () => {
        const html = applySnowSection(home, true);
        html.should.containEql('id="snow-container"');
        html.should.containEql('js/snow.js');
        html.should.containEql('css/snow.css');
        html.should.not.containEql('SNOW_START');
    });

    it('strips the snow assets and container with SHOW_SNOW=false', () => {
        const html = applySnowSection(home, false);
        html.should.not.containEql('snow-container');
        html.should.not.containEql('js/snow.js');
        html.should.not.containEql('css/snow.css');
        html.should.not.containEql('SNOW_START');
        html.should.containEql('js/home.js');
    });
});
