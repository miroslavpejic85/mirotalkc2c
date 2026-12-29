'use strict';

const crypto = require('crypto');

const SESSION_KEY_PATTERN = /^[\w-]{32,128}$/;

// The signaling connection dropped, the peer itself did not leave: its peer connection can still be alive
const CONNECTION_LOST_REASONS = new Set(['transport close', 'transport error', 'ping timeout']);

/**
 * Stable peer id across reconnections and server restarts. It is derived from a secret known only by the page,
 * so the other peer, who knows the id, can't take it over.
 * @param {object} auth Socket.IO handshake auth
 * @returns {string|null} same format as a Socket.IO id, null without a valid key
 */
function getPeerId(auth) {
    const key = auth?.sessionKey;
    if (typeof key !== 'string' || !SESSION_KEY_PATTERN.test(key)) return null;
    return crypto.createHash('sha256').update(`mirotalkc2c-peer:${key}`).digest('base64url').slice(0, 20);
}

/**
 * @param {object} socket
 * @param {string} reason Socket.IO disconnect reason
 * @returns {boolean} false if the peer left on purpose
 */
function isConnectionLost(socket, reason) {
    return socket.replaced === true || CONNECTION_LOST_REASONS.has(reason);
}

module.exports = { getPeerId, isConnectionLost };
