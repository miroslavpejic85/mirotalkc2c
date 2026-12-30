'use strict';

/**
 * MiroTalk C2C - Server component
 *
 * @link    GitHub: https://github.com/miroslavpejic85/mirotalkc2c
 * @link    Live demo: https://c2c.mirotalk.com
 * @license Open source: AGPLv3 | Commercial/closed source (official channel): https://docs.mirotalk.com/sites/c2c/
 * @author  Miroslav Pejic - miroslav.pejic.85@gmail.com
 * @version 1.6.13
 */

require('dotenv').config();

const { auth, requiresAuth } = require('express-openid-connect');
const { Server } = require('socket.io');
const httpolyglot = require('httpolyglot');
const compression = require('compression');
const express = require('express');
const cors = require('cors');
const checkXSS = require('./xss.js');
const path = require('path');
const { ServerResponse } = require('http');
const ngrok = require('@ngrok/ngrok');
const app = express();
const helmet = require('helmet');
const fs = require('fs');
const logs = require('./logs');
const log = new logs('server');
const ServerApi = require('./api');
const mattermostCli = require('./mattermost');
const sentry = require('./sentry');
const { applyEmbedHeaders, embedAllowedOrigins, embedCsp } = require('./embedHeaders');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = yaml.load(fs.readFileSync(path.join(__dirname, '/api/swagger.yaml'), 'utf8'));
const queryJoin = '/join?room=test&name=test';
const queryRoom = '/?room=test';
const packageJson = require('../package.json');
const { getPwaConfig, isPwaEnabled, applyPwaSection, buildWebManifest, buildServiceWorker } = require('./pwa');
const { getPeerId, isConnectionLost } = require('./peerSession');
const { getSessionSecret, isSafeSessionSecret } = require('./sessionSecret');
const { getIceServers } = require('./iceServers');
const { applySantaHatSection } = require('./santaHat');

// Email alerts and notifications
const nodemailer = require('./lib/nodemailer');
const { env } = require('process');

// Sentry
sentry.start();

// Define paths to the SSL key and certificate files
const keyPath = path.join(__dirname, 'ssl/key.pem');
const certPath = path.join(__dirname, 'ssl/cert.pem');

// Read SSL key and certificate files securely
const options = {
    key: fs.readFileSync(keyPath, 'utf-8'),
    cert: fs.readFileSync(certPath, 'utf-8'),
};

// Server both http and https
const server = httpolyglot.createServer(options, app);

const trustProxy = !!getEnvBoolean(process.env.TRUST_PROXY);

const port = process.env.PORT || 8080;
const host = process.env.HOST || `http://localhost:${port}`;

const apiKeySecret = process.env.API_KEY_SECRET;
const apiBasePath = '/api/v1'; // api endpoint path
const apiDocs = host + apiBasePath + '/docs'; // api docs

// Cors
const cors_origin = process.env.CORS_ORIGIN;
const cors_methods = process.env.CORS_METHODS;

let corsOrigin = '*';
let corsMethods = ['GET', 'POST'];

if (cors_origin && cors_origin !== '*') {
    try {
        corsOrigin = JSON.parse(cors_origin);
    } catch (error) {
        log.error('Error parsing CORS_ORIGIN', error.message);
    }
}

if (cors_methods && cors_methods !== '') {
    try {
        corsMethods = JSON.parse(cors_methods);
    } catch (error) {
        log.error('Error parsing CORS_METHODS', error.message);
    }
}

const corsOptions = {
    origin: corsOrigin,
    methods: corsMethods,
};

const io = new Server({
    maxHttpBufferSize: 1e7,
    transports: ['websocket'],
    cors: corsOptions,
}).listen(server);

const ngrokEnabled = getEnvBoolean(process.env.NGROK_ENABLED);
const ngrokAuthToken = process.env.NGROK_AUTH_TOKEN;

const mattermostCfg = {
    enabled: getEnvBoolean(process.env.MATTERMOST_ENABLED),
    server_url: process.env.MATTERMOST_SERVER_URL,
    username: process.env.MATTERMOST_USERNAME,
    password: process.env.MATTERMOST_PASSWORD,
    token: process.env.MATTERMOST_TOKEN,
};

const noiseSuppressionDefault = getEnvBoolean(process.env.CUSTOM_NOISE_SUPPRESSION_DEFAULT);
const surveyURL = process.env.SURVEY_URL || false;
const redirectURL = process.env.REDIRECT_URL || false;

const pwaConfig = getPwaConfig();

const OIDC = {
    enabled: process.env.OIDC_ENABLED ? getEnvBoolean(process.env.OIDC_ENABLED) : false,
    baseUrlDynamic: process.env.OIDC_BASE_URL_DYNAMIC ? getEnvBoolean(process.env.OIDC_BASE_URL_DYNAMIC) : false,
    /*
     * When `baseUrlDynamic` is true, the OIDC baseURL (and therefore the redirect_uri
     * sent to the IdP) is derived from the incoming `Host` header. To prevent
     * Host-header injection from redirecting authorization codes to an attacker,
     * list every origin the server is allowed to serve here (full origin, no path).
     * The static `config.baseURL` is always trusted and does not need to be repeated.
     *
     * Example: OIDC_ALLOWED_DYNAMIC_BASE_URLS='https://c2c.example.com,https://c2c.eu.example.com'
     */
    allowedDynamicBaseURLs: process.env.OIDC_ALLOWED_DYNAMIC_BASE_URLS
        ? process.env.OIDC_ALLOWED_DYNAMIC_BASE_URLS.split(',')
              .map((u) => u.trim())
              .filter(Boolean)
        : [],
    config: {
        issuerBaseURL: process.env.OIDC_ISSUER_BASE_URL,
        clientID: process.env.OIDC_CLIENT_ID,
        clientSecret: process.env.OIDC_CLIENT_SECRET,
        idTokenSigningAlg: (process.env.OIDC_ID_TOKEN_SIGNING_ALG || '').trim() || 'RS256',
        baseURL: process.env.OIDC_BASE_URL,
        secret: getSessionSecret(process.env.SESSION_SECRET),
        authorizationParams: {
            response_type: 'code',
            scope: 'openid profile email',
        },
        authRequired: process.env.OIDC_AUTH_REQUIRED ? getEnvBoolean(process.env.OIDC_AUTH_REQUIRED) : false,
        auth0Logout: process.env.OIDC_AUTH_LOGOUT ? getEnvBoolean(process.env.OIDC_AUTH_LOGOUT) : true, // Set to true to enable logout with Auth0
        routes: {
            callback: '/auth/callback',
            login: false,
            logout: '/logout',
        },
    },
};

if (OIDC.enabled && !isSafeSessionSecret(process.env.SESSION_SECRET)) {
    log.warn(
        'SESSION_SECRET is missing or publicly known: using a random one, users must log in again after a restart'
    );
}

const OIDCAuth = function (req, res, next) {
    if (OIDC.enabled) {
        if (req.oidc.isAuthenticated()) {
            log.debug('OIDC ------> User already Authenticated');
            return next();
        }
        requiresAuth()(req, res, next);
    } else {
        next();
    }
};

const frontendDir = path.join(__dirname, '../', 'frontend');
const htmlClient = path.join(__dirname, '../', 'frontend/html/client.html');
const htmlHome = path.join(__dirname, '../', 'frontend/html/home.html');
// SHOW_SNOW is the legacy name of this toggle (the snow effect was replaced by the hat)
const santaHatEnabled = getEnvBoolean(process.env.SHOW_SANTA_HAT ?? process.env.SHOW_SNOW, true);
const htmlHomeContent = applySantaHatSection(
    applyPwaSection(
        fs.readFileSync(htmlHome, 'utf8').replace(/{{APP_VERSION}}/g, `v${packageJson.version}`),
        pwaConfig
    ),
    santaHatEnabled
);
const htmlClientContent = applyPwaSection(fs.readFileSync(htmlClient, 'utf8'), pwaConfig);
const htmlPrivacy = path.join(__dirname, '../', 'frontend/html/privacy.html');
const jsConfig = path.join(frontendDir, 'js/config.js');
const jsConfigTemplate = path.join(frontendDir, 'js/config.template.js');

const MAX_ROOM_PEERS = 2;

const channels = {};
const sockets = {};
const peers = {};

const roomExists = (room) => typeof room === 'string' && Object.hasOwn(peers, room);

const normalizeName = (name) => (typeof name === 'string' ? name.trim().toLowerCase() : '');

// The peers of a room are told apart by their name (chat messages, status), so it must be unique
const isNameTaken = (room, name) => {
    const wantedName = normalizeName(name);
    if (!wantedName || !roomExists(room)) return false;
    return Object.values(peers[room]).some(({ peerName }) => normalizeName(peerName) === wantedName);
};

app.set('trust proxy', trustProxy); // Enables trust for proxy headers (e.g., X-Forwarded-For) based on the trustProxy setting
app.use(helmet.noSniff()); // Enable content type sniffing prevention
app.use(applyEmbedHeaders); // Apply iframe embedding restrictions (CSP frame-ancestors / X-Frame-Options)
app.use(compression()); // Enable response compression must be before serving static files
// Serve the user's config.js, falling back to the template when it has not been created yet
app.get('/js/config.js', (req, res) => {
    res.sendFile(fs.existsSync(jsConfig) ? jsConfig : jsConfigTemplate);
});
// Installable app (PWA): public like other static assets, browsers fetch the manifest without credentials
app.get('/manifest.webmanifest', (req, res) => {
    if (!isPwaEnabled(pwaConfig)) return notFound(res.status(404));
    res.setHeader('Cache-Control', 'no-cache');
    res.type('application/manifest+json').send(JSON.stringify(buildWebManifest(pwaConfig)));
});
// Must precede express.static, frontend/sw.js is a template (app version placeholder)
app.get('/sw.js', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('application/javascript').send(buildServiceWorker(pwaConfig));
});
// The room page and home page are served only by their guarded routes ('/join' and '/'), never as static files
const guardedPages = new Set(['/html/client.html', '/html/home.html']);
app.use((req, res, next) => {
    let pathname = req.path;
    try {
        pathname = decodeURIComponent(pathname);
    } catch {
        return notFound(res);
    }
    if (guardedPages.has(pathname.toLowerCase())) return notFound(res);
    next();
});
app.use(express.static(frontendDir, { index: false }));
app.use(cors(corsOptions));
app.use(express.json()); // Api parse body data as json
app.use(express.urlencoded({ extended: false })); // Mattermost
app.use(apiBasePath + '/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument)); // api docs

// Logs requests
app.use((req, res, next) => {
    log.debug('New request:', {
        body: req.body,
        method: req.method,
        path: req.originalUrl,
    });
    next();
});

// Mattermost
const mattermost = new mattermostCli(app, mattermostCfg);

app.use((err, req, res, next) => {
    if (err instanceof SyntaxError || err.status === 400 || 'body' in err) {
        log.error('Request Error', {
            header: req.headers,
            body: req.body,
            error: err.message,
        });
        return res.status(400).send({ status: 404, message: err.message }); // Bad request
    }
    if (req.path.substr(-1) === '/' && req.path.length > 1) {
        let query = req.url.slice(req.path.length);
        res.redirect(301, req.path.slice(0, -1) + query);
    } else {
        next();
    }
});

// OpenID Connect - Dynamically set baseURL based on incoming host and protocol
if (OIDC.enabled) {
    // Build an allowlist of origins permitted to be used as the OIDC baseURL.
    // This prevents Host-header injection from rewriting the redirect_uri
    // (see: https://portswigger.net/web-security/host-header).
    // Sources, in order of precedence:
    //   1. OIDC.allowedDynamicBaseURLs (string[] of full origins from OIDC_ALLOWED_DYNAMIC_BASE_URLS)
    //   2. OIDC.config.baseURL (always trusted)
    const configuredAllowlist = Array.isArray(OIDC.allowedDynamicBaseURLs) ? OIDC.allowedDynamicBaseURLs : [];
    const allowedOrigins = new Set(
        [OIDC.config?.baseURL, ...configuredAllowlist]
            .filter(Boolean)
            .map((u) => {
                try {
                    return new URL(u).origin;
                } catch {
                    return null;
                }
            })
            .filter(Boolean)
    );

    // Cache auth middleware per host+protocol to avoid re-creating on every request
    const authMiddlewareCache = new Map();

    const getAuthMiddleware = (host, protocol, forSocket = false) => {
        // The Socket.IO handshake only needs the session, it must never trigger a login redirect
        const config = forSocket ? { ...OIDC.config, authRequired: false } : OIDC.config;
        const prefix = forSocket ? 'socket:' : '';

        const create = (cfg) => {
            log.debug('OIDC baseURL', cfg.baseURL);
            if (!forSocket) return auth(cfg);
            // express-openid-connect needs Express req/res helpers, which are missing on Engine.IO requests
            const socketAuthApp = express();
            socketAuthApp.set('trust proxy', trustProxy);
            socketAuthApp.use(auth(cfg));
            return socketAuthApp;
        };

        if (!OIDC.baseUrlDynamic) {
            const staticKey = `${prefix}static`;
            if (!authMiddlewareCache.has(staticKey)) authMiddlewareCache.set(staticKey, create(config));
            return authMiddlewareCache.get(staticKey);
        }

        const key = `${prefix}${protocol}://${host}`;
        if (!authMiddlewareCache.has(key)) {
            authMiddlewareCache.set(key, create({ ...config, baseURL: `${protocol}://${host}` }));
        }
        return authMiddlewareCache.get(key);
    };

    const isHostAllowed = (origin) => !OIDC.baseUrlDynamic || allowedOrigins.has(origin);

    // Apply the cached authentication middleware
    app.use((req, res, next) => {
        const host = req.headers.host;
        const protocol = req.protocol === 'https' ? 'https' : 'http';
        const cacheKey = `${protocol}://${host}`;

        // Reject Host headers that are not in the configured allowlist when
        // baseUrlDynamic is enabled. Without this, an attacker can force the
        // OIDC library to issue a redirect_uri pointing to a domain they
        // control and steal the authorization code.
        if (!isHostAllowed(cacheKey)) {
            log.warn('OIDC Host header not in allowlist - rejecting request', {
                host,
                origin: cacheKey,
                allowed: [...allowedOrigins],
            });
            return res.status(400).send('Bad Request: invalid Host header');
        }

        try {
            getAuthMiddleware(host, protocol)(req, res, next);
        } catch (err) {
            log.error('OIDC Auth Middleware Error', err);
            process.exit(1);
        }
    });

    // Load the OIDC session on the Socket.IO handshake (req.oidc), so realtime access can be authorized
    io.engine.use((req, res, next) => {
        const host = req.headers.host;
        const forwardedHttps = trustProxy && String(req.headers['x-forwarded-proto']).split(',')[0].trim() === 'https';
        const protocol = req.socket.encrypted || forwardedHttps ? 'https' : 'http';

        if (!isHostAllowed(`${protocol}://${host}`)) {
            return next(new Error('Invalid Host header'));
        }

        try {
            // A throwaway response keeps Express from altering the Engine.IO response, session cookie writes are discarded
            getAuthMiddleware(host, protocol, true)(req, new ServerResponse(req), next);
        } catch (err) {
            log.error('OIDC Socket Auth Middleware Error', err);
            next(err);
        }
    });
}

app.get('/profile', OIDCAuth, (req, res) => {
    if (OIDC.enabled) {
        log.debug('OIDC User profile requested', req.oidc.user);
        return res.json(req.oidc.user); // Send user information as JSON
    }
    return res.json({ profile: false });
});

app.get('/auth/callback', (req, res, next) => {
    next(); // Let express-openid-connect handle this route
});

app.get('/logout', (req, res) => {
    if (OIDC.enabled) req.logout();
    res.redirect('/'); // Redirect to the home page after logout
});

// Conditional OIDC auth for the home page:
// When a shared room link is opened (e.g. "/?room=xxxx") and that room is
// already active, allow unauthenticated guests to load the home page so they
// can enter their name and join. Otherwise enforce OIDC auth as usual.
// If OIDC_AUTH_REQUIRED=true, the bypass is disabled and SSO is mandatory for
// every visitor (host and guests alike).
const HomeOIDCAuth = (req, res, next) => {
    if (OIDC.enabled && !OIDC.config.authRequired && !req.oidc.isAuthenticated()) {
        const query = checkXSS(req.query || {});
        const room = query && query.room;
        if (roomExists(room)) {
            log.debug('OIDC ------> Guest allowed on home for existing room', { room });
            return next();
        }
    }
    return OIDCAuth(req, res, next);
};

app.get('/', HomeOIDCAuth, (req, res) => {
    return res.type('html').send(htmlHomeContent);
});

app.get('/client-config', (req, res) => {
    return res.json({ noiseSuppressionDefault });
});

// The home page asks it before joining, the 'join' event enforces it
app.get('/name-taken', (req, res) => {
    const { room, name } = checkXSS(req.query);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ taken: isNameTaken(room, name) });
});

app.get('/privacy', (req, res) => {
    return res.sendFile(htmlPrivacy);
});

app.get(
    '/join/',
    (req, res, next) => {
        if (Object.keys(req.query).length === 0) {
            return notFound(res);
        }
        //http://localhost:3000/join?room=test&name=test
        log.debug('[' + req.headers.host + ']' + ' request query', req.query);
        const { room, name } = checkXSS(req.query);
        if (!room || !name) {
            return notFound(res);
        }
        // When OIDC_AUTH_REQUIRED=true, every visitor must be authenticated, even
        // if the room already exists. Force the SSO login flow here.
        if (OIDC.enabled && OIDC.config.authRequired && !req.oidc.isAuthenticated()) {
            return OIDCAuth(req, res, next);
        }
        // OIDC enabled not authorized user, allow join room only if exist
        if (OIDC.enabled && !req.oidc.isAuthenticated()) {
            if (!roomExists(room)) {
                return notFound(res);
            }
        }
        return res.type('html').send(htmlClientContent);
    },
    (req, res) => {
        // Reached only after OIDCAuth completes the login flow above.
        return res.type('html').send(htmlClientContent);
    }
);

// API request meeting room endpoint
app.post([`${apiBasePath}/meeting`], (req, res) => {
    const { host, authorization } = req.headers;
    const api = new ServerApi(host, authorization, apiKeySecret);
    if (!api.isAuthorized()) {
        log.debug('MiroTalk get meeting - Unauthorized', {
            header: req.headers,
            body: req.body,
        });
        return res.status(403).json({ error: api.getUnauthorizedError() });
    }
    const meetingURL = api.getMeetingURL();
    res.json({ meeting: meetingURL });
    log.debug('MiroTalk get meeting - Authorized', {
        header: req.headers,
        body: req.body,
        meeting: meetingURL,
    });
});

// API request join room endpoint
app.post([`${apiBasePath}/join`], (req, res) => {
    const { host, authorization } = req.headers;
    const api = new ServerApi(host, authorization, apiKeySecret);
    if (!api.isAuthorized()) {
        log.debug('MiroTalk get join - Unauthorized', {
            header: req.headers,
            body: req.body,
        });
        return res.status(403).json({ error: api.getUnauthorizedError() });
    }
    const joinURL = api.getJoinURL(req.body);
    res.json({ join: joinURL });
    log.debug('MiroTalk get join - Authorized', {
        header: req.headers,
        body: req.body,
        join: joinURL,
    });
});

app.use((req, res) => {
    return notFound(res);
});

function notFound(res) {
    res.json({ data: '404 not found' });
}

function getEnvBoolean(key, force_true_if_undefined = false) {
    if (key == undefined && force_true_if_undefined) return true;
    return key == 'true' ? true : false;
}

function getServerConfig(tunnelHttps = false) {
    // configurations
    const server = {
        home: host,
        room: host + queryRoom,
        join: host + queryJoin,
    };

    const server_tunnel = tunnelHttps
        ? {
              ngrokHome: tunnelHttps,
              ngrokRoom: tunnelHttps + queryRoom,
              ngrokJoin: tunnelHttps + queryJoin,
              ngrokToken: ngrokAuthToken,
          }
        : false;

    return {
        server: server,
        serverTunnel: server_tunnel,
        trustProxy: trustProxy,
        oidc: OIDC.enabled ? OIDC : false,
        iceServers: getIceServers(),
        cors: corsOptions,
        embed: {
            allowedOrigins: embedAllowedOrigins.length ? embedAllowedOrigins : 'any',
            csp: embedCsp ? embedCsp.csp : 'not set (embedding allowed from any origin)',
        },
        apiDocs: apiDocs,
        apiKeySecret: apiKeySecret,
        mattermost: mattermostCfg.enabled ? mattermostCfg : false,
        redirectURL: redirectURL,
        pwa: pwaConfig.enabled ? pwaConfig : false,
        environment: process.env.NODE_ENV || 'development',
        app_version: packageJson.version,
        nodeVersion: process.versions.node,
    };
}

async function ngrokStart() {
    try {
        await ngrok.authtoken(ngrokAuthToken);
        const listener = await ngrok.forward({ addr: port });
        const tunnelUrl = listener.url();
        log.info('Server config', getServerConfig(tunnelUrl));
    } catch (err) {
        log.warn('Ngrok Start error', err);
        await ngrok.kill();
        process.exit(1);
    }
}

server.listen(port, null, () => {
    if (ngrokEnabled && ngrokAuthToken) {
        ngrokStart();
    } else {
        log.debug('settings', getServerConfig());
    }
    if (!ServerApi.isOwnSecret(apiKeySecret)) {
        log.warn(
            'WARNING: API_KEY_SECRET is unset or set to the default value. REST API requests will be rejected until you set your own (e.g. "openssl rand -hex 32")'
        );
    }
});

// Handle client errors (malformed/incomplete HTTP requests) gracefully
server.on('clientError', (err, socket) => {
    err.code === 'HPE_HEADER_OVERFLOW' || err.message === 'Parse Error'
        ? log.warn('Client HTTP parse error', { error: err.message, code: err.code })
        : log.warn('Client connection error', { error: err.message, code: err.code });
    if (socket && !socket.destroyed) {
        socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    }
});

io.on('error', (error) => {
    log.error('Socket.IO error:', error);
});

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Safety net: a single bad packet must not take down every room
process.on('uncaughtException', (error) => {
    log.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason) => {
    log.error('Unhandled rejection:', reason);
});

// Realtime channel authorization: the OIDC session was loaded on the handshake (io.engine.use above)
io.use((socket, next) => {
    if (!OIDC.enabled) return next();
    const authenticated = !!socket.request.oidc?.isAuthenticated();
    if (OIDC.config.authRequired && !authenticated) {
        log.warn('OIDC ------> Socket connection rejected, authentication required', { id: socket.id });
        return next(new Error('Unauthorized'));
    }
    socket.oidcAuthenticated = authenticated;
    next();
});

// Keep the same peer id (socket.id) when a client reconnects, so the other peer recognizes it and keeps the call running
io.use((socket, next) => {
    const peerId = getPeerId(socket.handshake.auth);
    if (peerId) {
        const previousSocket = sockets[peerId];
        if (previousSocket) {
            // The client is back before its old connection timed out
            previousSocket.replaced = true;
            previousSocket.disconnect(true);
        }
        socket.id = peerId;
    }
    next();
});

io.sockets.on('connect', (socket) => {
    log.debug('[' + socket.id + '] connection accepted');
    socket.channels = {};
    sockets[socket.id] = socket;

    // The client asks if its connection still works, e.g. after a network change
    socket.on('signalingCheck', (callback) => {
        if (typeof callback === 'function') callback();
    });

    socket.on('join', (cfg) => {
        if (!isPlainObject(cfg)) {
            return log.warn('[' + socket.id + '] join blocked: invalid payload');
        }

        const config = checkXSS(cfg);

        log.debug('[' + socket.id + '] join ', config);

        const channel = config.channel;

        if (typeof channel !== 'string' || !channel) {
            return log.warn('[' + socket.id + '] join blocked: invalid channel');
        }

        // OIDC enabled: unauthenticated users may only join already existing rooms
        if (OIDC.enabled && !socket.oidcAuthenticated && !roomExists(channel)) {
            log.warn('[' + socket.id + '] join blocked: authentication required to create room', { channel });
            return sendToPeer(socket.id, sockets, 'unauthorized', { message: 'Authentication required' });
        }

        if (channel in socket.channels) {
            return log.debug('[' + socket.id + '] [Warning] already joined', channel);
        }

        // Enforced here, a modified client could join a call without being noticed. No exception for isRejoin, sent by
        // the client: who really reconnects has already left its place, see the 'replaced' connection above
        if (roomExists(channel) && Object.keys(peers[channel]).length >= MAX_ROOM_PEERS) {
            log.debug('[' + socket.id + '] join blocked: room is busy', { channel });
            return sendToPeer(socket.id, sockets, 'roomIsBusy');
        }

        const peerInfo = isPlainObject(config.peerInfo) ? config.peerInfo : {};

        // Who only reconnects is already in a call: never refuse it
        if (config.isRejoin !== true && isNameTaken(channel, peerInfo.peerName)) {
            log.debug('[' + socket.id + '] join blocked: name already taken', { channel });
            return sendToPeer(socket.id, sockets, 'nameTaken');
        }

        if (!(channel in channels)) channels[channel] = {};
        if (!(channel in peers)) peers[channel] = {};

        peers[channel][socket.id] = peerInfo;

        const activeRooms = getActiveRooms();

        log.info('[Join] - active rooms and peers count', activeRooms);

        log.debug('[Join] - connected peers grp by roomId', peers);

        addPeerTo(channel);

        channels[channel][socket.id] = socket;
        socket.channels[channel] = channel;

        const peerCounts = Object.keys(peers[channel]).length;

        sendToPeer(socket.id, sockets, 'serverInfo', {
            roomPeersCount: peerCounts,
            redirectURL: redirectURL,
            surveyURL: surveyURL,
        });

        // SCENARIO: Notify when the first user join room and is awaiting assistance (not when it only reconnects)...
        if (peerCounts === 1 && config.isRejoin !== true) {
            const { peerName, osName, osVersion, browserName, browserVersion } = peerInfo;
            nodemailer.sendEmailAlert('join', {
                room_id: channel,
                peer_name: peerName,
                domain: String(socket.handshake.headers.host || '').split(':')[0],
                os: osName ? `${osName} ${osVersion}` : '',
                browser: browserName ? `${browserName} ${browserVersion}` : '',
            }); // .env EMAIL_ALERT=true
        }
    });

    function peersShareRoom(peerId) {
        if (typeof peerId !== 'string' || !peerId) return false;
        for (const channel in socket.channels) {
            if (Object.hasOwn(channels, channel) && Object.hasOwn(channels[channel], peerId)) {
                return true;
            }
        }
        return false;
    }

    socket.on('relaySDP', (config) => {
        const { peerId, sessionDescription } = config || {};

        if (!peersShareRoom(peerId) || !sessionDescription || typeof sessionDescription !== 'object') {
            return log.warn('[' + socket.id + '] relaySDP blocked: no shared room with [' + peerId + ']');
        }

        sendToPeer(peerId, sockets, 'sessionDescription', {
            peerId: socket.id,
            sessionDescription: sessionDescription,
        });
        log.debug('[' + socket.id + '] relay SessionDescription to [' + peerId + '] ', {
            type: sessionDescription.type,
        });
    });

    socket.on('relayICE', (config) => {
        const { peerId, iceCandidate } = config || {};

        if (!peersShareRoom(peerId)) {
            return log.warn('[' + socket.id + '] relayICE blocked: no shared room with [' + peerId + ']');
        }

        sendToPeer(peerId, sockets, 'iceCandidate', {
            peerId: socket.id,
            iceCandidate: iceCandidate,
        });
    });

    socket.on('disconnect', (reason) => {
        for (let channel in socket.channels) {
            removePeerFrom(channel, isConnectionLost(socket, reason));
        }
        log.debug('[' + socket.id + '] disconnected', { reason: reason });

        // Extra cleanup: ensure socket is removed from all channels and peers
        for (let channel in channels) {
            if (channels[channel] && channels[channel][socket.id]) {
                delete channels[channel][socket.id];
                log.debug('[' + socket.id + '] cleaned up from channel [' + channel + ']');
            }
        }

        for (let channel in peers) {
            if (peers[channel] && peers[channel][socket.id]) {
                delete peers[channel][socket.id];
                log.debug('[' + socket.id + '] cleaned up from peers [' + channel + ']');
            }
        }

        delete sockets[socket.id];
    });

    socket.on('peerStatus', (cfg) => {
        if (!isPlainObject(cfg)) {
            return log.warn('[' + socket.id + '] peerStatus blocked: invalid payload');
        }

        const config = checkXSS(cfg);

        const { roomId, peerName, element, active } = config;

        if (typeof roomId !== 'string' || !Object.hasOwn(socket.channels, roomId)) return;

        const peerInfo = peers[roomId]?.[socket.id];
        if (peerInfo) {
            switch (element) {
                case 'video':
                    peerInfo.peerVideo = active;
                    break;
                case 'audio':
                    peerInfo.peerAudio = active;
                    break;
                case 'screen':
                    peerInfo.peerScreen = active;
                    break;
            }
        }

        const data = {
            peerId: socket.id,
            peerName: peerName,
            element: element,
            active: active,
        };
        sendToRoom(roomId, socket.id, 'peerStatus', data);

        log.debug('[' + socket.id + '] emit peerStatus to [roomId: ' + roomId + ']', data);
    });

    async function addPeerTo(channel) {
        try {
            const iceServers = getIceServers();
            for (let id in channels[channel]) {
                await channels[channel][id].emit('addPeer', {
                    peerId: socket.id,
                    peers: peers[channel],
                    shouldCreateOffer: false,
                    iceServers: iceServers,
                });
                socket.emit('addPeer', {
                    peerId: id,
                    peers: peers[channel],
                    shouldCreateOffer: true,
                    iceServers: iceServers,
                });
                log.debug('[' + socket.id + '] emit addPeer [' + id + ']');
            }
        } catch (error) {
            log.error('[' + socket.id + '] Error in addPeerTo', error);
        }
    }

    async function removePeerFrom(channel, connectionLost = false) {
        if (!(channel in socket.channels)) {
            log.debug('[' + socket.id + '] [Warning] not in ', channel);
            return;
        }

        try {
            delete socket.channels[channel];
            delete channels[channel][socket.id];
            delete peers[channel][socket.id];

            // Clean up empty channel to prevent memory leak
            if (Object.keys(peers[channel]).length == 0) {
                delete peers[channel];
                delete channels[channel];
                log.debug('[' + socket.id + '] Channel [' + channel + '] is now empty and removed');
            }

            const activeRooms = getActiveRooms();

            log.info('[RemovePeer] - active rooms and peers count', activeRooms);

            log.debug('[RemovePeer] - connected peers grp by roomId', peers);

            for (let id in channels[channel]) {
                // connectionLost: the peers keep the media flowing while it reconnects
                await channels[channel][id].emit('removePeer', { peerId: socket.id, connectionLost });
                socket.emit('removePeer', { peerId: id, connectionLost });
                log.debug('[' + socket.id + '] emit removePeer [' + id + ']');
            }
        } catch (error) {
            log.error('[' + socket.id + '] Error in removePeerFrom', error);
        }
    }

    async function sendToRoom(roomId, socketId, msg, config = {}) {
        for (let peerId in channels[roomId]) {
            if (peerId != socketId) {
                await channels[roomId][peerId].emit(msg, config);
            }
        }
    }

    async function sendToPeer(peerId, sockets, msg, config = {}) {
        if (peerId in sockets) {
            await sockets[peerId].emit(msg, config);
        }
    }

    function getActiveRooms() {
        const roomPeersArray = [];
        for (const roomId in peers) {
            if (peers.hasOwnProperty(roomId)) {
                const peersCount = Object.keys(peers[roomId]).length;
                roomPeersArray.push({
                    roomId: roomId,
                    peersCount: peersCount,
                });
            }
        }
        return roomPeersArray;
    }
});
