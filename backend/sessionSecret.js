'use strict';

const crypto = require('crypto');

// Published in the source and in .env.template: anyone could forge a login session with it
const DEFAULT_SESSION_SECRET = 'mirotalk-c2c-oidc-secret';

const isSafeSessionSecret = (secret) => !!secret?.trim() && secret.trim() !== DEFAULT_SESSION_SECRET;

/**
 * @param {string|undefined} secret SESSION_SECRET
 * @returns {string} the configured secret, or a random one (sessions end at restart) if missing or publicly known
 */
function getSessionSecret(secret) {
    return isSafeSessionSecret(secret) ? secret : crypto.randomBytes(32).toString('hex');
}

module.exports = { getSessionSecret, isSafeSessionSecret, DEFAULT_SESSION_SECRET };
