'use strict';

const assert = require('assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const checkXSS = require('../backend/xss');
const { redact } = require('../backend/logRedactor');
const { getIceServers } = require('../backend/iceServers');
const { getSessionSecret, DEFAULT_SESSION_SECRET } = require('../backend/sessionSecret');
const { getJoinRoomBody } = require('../backend/lib/nodemailer');
const ServerApi = require('../backend/api');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const clientSource = read('frontend/js/client.js');

function loadFunctions(names, context) {
    vm.createContext(context);
    for (const name of names) {
        const start = clientSource.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
        assert.notEqual(start, -1, `${name} not found`);
        vm.runInContext(clientSource.slice(start, clientSource.indexOf('\n}\n', start) + 3), context);
    }
    return context;
}

describe('security: sanitizer', () => {
    it('never returns the original data when it fails', () => {
        let nested = '<img src=x onerror=alert(1)>';
        for (let i = 0; i < 20000; i++) nested = [nested];
        assert.deepEqual(checkXSS(nested), []);
        assert.deepEqual(checkXSS({ peerName: '<img src=x onerror=alert(1)>', nested }), {});
    });

    it('drops HTML that would freeze the server', () => {
        const start = Date.now();
        assert.equal(checkXSS('<div>'.repeat(100000)), '');
        assert.equal(checkXSS('<p>a</p>'.repeat(100000)), '');
        assert.ok(Date.now() - start < 2000);
        assert.equal(checkXSS('<p>a</p>'.repeat(20)), '<p>a</p>'.repeat(20));
    });
});

describe('security: email alert', () => {
    it('shows what the user sent as text', () => {
        const link = '<a href="https://evil.test">x</a>';
        const body = getJoinRoomBody({
            peer_name: 'Ann &amp; Co',
            room_id: link,
            domain: link,
            os: link,
            browser: link,
        });
        assert.equal(body.includes('<a '), false);
        assert.ok(body.includes('<td>Ann &amp; Co</td>'));
    });
});

describe('security: secrets', () => {
    it('masks the secrets of the server config in the logs', () => {
        const config = {
            apiKeySecret: 's1',
            iceServers: [{ urls: 'turn:x', username: 'u', credential: 's2' }],
            oidc: { config: { clientSecret: 's3', secret: 's4' } },
            header: { authorization: 's5', cookie: 's6', host: 'visible' },
        };
        const logged = JSON.stringify(redact(config));
        assert.doesNotMatch(logged, /s[1-6]"/);
        assert.match(logged, /visible/);
        assert.equal(config.apiKeySecret, 's1');
    });

    it('refuses the REST API with a missing or publicly known API key', () => {
        for (const secret of [undefined, '', 'mirotalkc2c_default_secret']) {
            const api = new ServerApi('localhost', secret, secret);
            assert.equal(api.isAuthorized(), false);
            assert.match(api.getUnauthorizedError(), /API_KEY_SECRET/);
        }
        assert.equal(new ServerApi('localhost', 'my-key', 'my-key').isAuthorized(), true);
        assert.equal(new ServerApi('localhost', 'wrong', 'my-key').isAuthorized(), false);
    });

    it('never signs sessions with a missing or publicly known secret', () => {
        for (const secret of [undefined, '', ' ', DEFAULT_SESSION_SECRET]) {
            assert.match(getSessionSecret(secret), /^[0-9a-f]{64}$/);
        }
        assert.equal(getSessionSecret('my own secret'), 'my own secret');
    });

    it('gives temporary TURN credentials with a shared secret, the fixed ones without', () => {
        const env = {
            TURN_SERVER_ENABLED: 'true',
            TURN_SERVER_URL: 'turn:x',
            TURN_SERVER_USERNAME: 'user',
            TURN_SERVER_CREDENTIAL: 'pass',
        };
        assert.deepEqual(getIceServers(env), [{ urls: 'turn:x', username: 'user', credential: 'pass' }]);

        const [{ username, credential }] = getIceServers({ ...env, TURN_SERVER_SECRET: 'shared' });
        assert.ok(Number(username) > Date.now() / 1000);
        assert.equal(credential, crypto.createHmac('sha1', 'shared').update(username).digest('base64'));
    });
});

describe('security: client', () => {
    it('ignores the type of a received file, HTML would run on this origin', () => {
        const blobs = [];
        const context = loadFunctions(['handleFileChunk'], {
            Blob,
            incomingFileMessage: { setProgress() {}, complete: (blob) => blobs.push(blob) },
            resetIncomingFile() {},
            playSound() {},
            incomingFileMeta: { peerName: 'eve', fileName: 'a.html', fileSize: 4, fileType: 'text/html' },
            incomingFileBuffer: [],
            incomingFileReceived: 0,
        });
        context.handleFileChunk(new ArrayBuffer(4));
        assert.equal(blobs[0].type, 'application/octet-stream');
    });

    it('asks before joining from a link only if the browser would not ask', async () => {
        const needsConfirmation = ({ confirmed = null, framed = false, camera = 'granted', query } = {}) => {
            const window = { sessionStorage: { getItem: () => confirmed } };
            window.self = window;
            window.top = framed ? {} : window;
            const permissions = {
                query: query || (async ({ name }) => ({ state: name === 'camera' ? camera : 'prompt' })),
            };
            const context = { window, navigator: { permissions }, roomId: 'room' };
            return loadFunctions(['needsJoinConfirmation'], context).needsJoinConfirmation();
        };
        assert.equal(await needsConfirmation(), true);
        assert.equal(await needsConfirmation({ confirmed: 'other' }), true);
        assert.equal(await needsConfirmation({ query: () => Promise.reject(new TypeError()) }), true);
        assert.equal(await needsConfirmation({ confirmed: 'room' }), false);
        assert.equal(await needsConfirmation({ camera: 'prompt' }), false);
        assert.equal(await needsConfirmation({ framed: true }), false);
    });

    it('loads scripts and styles from a CDN only with a fixed version and an integrity hash', () => {
        for (const page of ['client', 'home', 'privacy']) {
            const tags = read(`frontend/html/${page}.html`).match(/<(script|link)\b[^>]*>/g);
            for (const tag of tags.filter((tag) => /(src|href)="https:/.test(tag) && !/rel="canonical"/.test(tag))) {
                assert.match(tag, /integrity="sha(384|512)-/, tag);
                assert.match(tag, /@?\d+\.\d+\.\d+\//, tag);
            }
        }
    });
});
