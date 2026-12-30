'use strict';

const { v4: uuidV4 } = require('uuid');

// Published in the templates, never accepted
const DEFAULT_API_KEY_SECRET = 'mirotalkc2c_default_secret';

module.exports = class ServerApi {
    constructor(host = null, authorization = null, apiKeySecret = null) {
        this._host = host;
        this._authorization = authorization;
        this._api_key_secret = apiKeySecret;
    }

    // False while API_KEY_SECRET is unset or still the published default: the REST API stays closed
    static isOwnSecret(secret) {
        return typeof secret === 'string' && secret !== '' && secret !== DEFAULT_API_KEY_SECRET;
    }

    isAuthorized() {
        return ServerApi.isOwnSecret(this._api_key_secret) && this._authorization === this._api_key_secret;
    }

    getUnauthorizedError() {
        return ServerApi.isOwnSecret(this._api_key_secret)
            ? 'Unauthorized!'
            : 'Set your own API_KEY_SECRET to use the REST API.';
    }

    getMeetingURL() {
        return this.getProtocol() + this._host + '/?room=' + uuidV4();
    }

    getJoinURL(data) {
        return this.getProtocol() + this._host + '/join?room=' + data.room + '&name=' + data.name;
    }

    getProtocol() {
        return 'http' + (this._host.includes('localhost') ? '' : 's') + '://';
    }
};
