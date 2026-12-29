'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const utilsSource = fs.readFileSync(path.join(__dirname, '../frontend/js/utils.js'), 'utf8');

describe('avatar', () => {
    let context, photos;

    beforeEach(() => {
        photos = [];
        context = vm.createContext({
            Image: function () {
                photos.push(this);
            },
            genGravatar: (email) => 'https://gravatar.test/' + email,
        });
        for (const name of ['setAvatarImage', 'getInitials', 'genInitialsAvatar', 'isValidEmail']) {
            const start = utilsSource.indexOf(`function ${name}(`);
            vm.runInContext(utilsSource.slice(start, utilsSource.indexOf('\n}', start) + 2), context);
        }
    });

    it('gets the initials from any kind of name', () => {
        const expected = {
            Miroslav: 'M',
            'miroslav pejic': 'MP',
            'Anna Maria de Rossi': 'AR',
            User_517585: 'U5',
            'john.doe@example.com': 'JD',
            'élodie Ñandú': 'ÉÑ',
            '李 小龙': '李小',
            '🚀': '🚀',
            '<"&>': '?',
            '': '?',
        };
        for (const [name, initials] of Object.entries(expected)) {
            assert.equal(context.getInitials(name), initials, name);
        }
    });

    it('shows the photo only once it is loaded, the initials until then', () => {
        const elem = {};
        context.setAvatarImage(elem, 'john@example.com');
        assert.match(decodeURIComponent(elem.src), />J<\/text>/);
        photos[0].onload();
        assert.equal(elem.src, 'https://gravatar.test/john@example.com');

        context.setAvatarImage({}, 'John');
        assert.equal(photos.length, 1);
    });

    it('accepts names that are not a string, they come from the other peer', () => {
        for (const name of [undefined, null, 42, {}, ['a']]) {
            const elem = {};
            context.setAvatarImage(elem, name);
            assert.match(elem.src, /^data:image\/svg\+xml,/);
        }
    });
});
