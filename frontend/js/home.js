'use strict';

const savedTheme = window.localStorage.getItem('home-theme');
const preferredTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = ['light', 'dark'].includes(savedTheme) ? savedTheme : preferredTheme;

const homeConfig = window.APP_CONFIG?.home || {};

console.log('Location', window.location);
console.log('LocalStorage', window.localStorage);

const roomId = filterXSS(new URLSearchParams(window.location.search).get('room') || '');

const roomIdIn = document.getElementById('roomIdInput');
const userNameIn = document.getElementById('userNameInput');
const userNameError = document.getElementById('userNameError');
const joinForm = document.getElementById('joinForm');
const joinBtn = document.getElementById('joinBtn');
const randomRoomBtn = document.getElementById('randomRoomBtn');
const changeRoomBtn = document.getElementById('changeRoomBtn');
const joinTitle = document.getElementById('join-title');
const joinSubtitle = document.getElementById('join-subtitle');
const randomUserBtn = document.getElementById('randomUserBtn');
const clearUserBtn = document.getElementById('clearUserBtn');
const initAudioBtn = document.getElementById('initAudioBtn');
const initVideoBtn = document.getElementById('initVideoBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const homeBrand = document.getElementById('homeBrand');
const appName = document.getElementById('appName');
const copyrightLabel = document.getElementById('copyrightLabel');
const appVersion = document.getElementById('appVersion');
const aboutBtn = document.getElementById('aboutBtn');
const appSwitcher = document.getElementById('appSwitcher');
const copyRoomBtn = document.getElementById('copyRoomBtn');
const copyToast = document.getElementById('copyToast');
const productIntro = document.querySelector('.product-intro');
const introFooter = document.querySelector('.intro-footer');
const mediaSettings = document.querySelector('.media-settings');
// Keep in sync with the 760px breakpoint in home.css
const compactLayout = window.matchMedia('(max-width: 760px)');
const previewBtn = document.getElementById('previewBtn');
const mediaPreview = document.getElementById('mediaPreview');
const previewVideo = document.getElementById('previewVideo');
const previewCameraOff = document.getElementById('previewCameraOff');
const previewCloseBtn = document.getElementById('previewCloseBtn');
const previewMic = document.getElementById('previewMic');
const previewMeterLevel = document.getElementById('previewMeterLevel');
const previewDevices = document.getElementById('previewDevices');
const deviceFields = {
    video: {
        field: document.getElementById('previewCameraField'),
        select: document.getElementById('previewCameraSelect'),
    },
    audio: {
        field: document.getElementById('previewMicField'),
        select: document.getElementById('previewMicSelect'),
    },
};
const mediaHint = document.getElementById('mediaHint');
const mediaHintText = document.getElementById('mediaHintText');

const LS = new LocalStorage();
const localStorageConfig = LS.getConfig();

const mediaIcons = {
    audioOn: 'fas fa-microphone',
    audioOff: 'fas fa-microphone-slash',
    videoOn: 'fas fa-video',
    videoOff: 'fas fa-video-slash',
};

const mediaLabels = { audio: 'microphone', video: 'camera' };

// Kinds the browser reports as blocked (permission denied), kept in sync by watchMediaPermission
const blockedMedia = { audio: false, video: false };

// Pre-join camera/mic check. token invalidates getUserMedia results that resolve after a newer sync or a close.
const preview = {
    open: false,
    stream: null,
    token: 0,
    error: '',
    audioContext: null,
    meterSource: null,
    meterTrack: null,
    meterFrame: 0,
};

const shuffleTimers = new Map();
let copyFeedbackTimer = 0;

document.addEventListener('DOMContentLoaded', function () {
    initHome();
});

async function initHome() {
    applyHomeConfig();
    updateThemeToggle(document.documentElement.dataset.theme);

    themeToggleBtn.onclick = () => {
        const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem('home-theme', theme);
        updateThemeToggle(theme);
    };

    roomIdIn.value = roomId ? roomId : filterXSS(window.localStorage.room) || '';
    // Sent back here because of the name: I may have typed the room myself
    const isInvited = Boolean(roomId.trim()) && !window.sessionStorage.getItem('nameTaken');
    setInvited(isInvited);
    changeRoomBtn.onclick = () => {
        setInvited(false);
        roomIdIn.focus();
        roomIdIn.select();
    };

    const getUserName = async () => {
        try {
            const { data: profile } = await axios.get('/profile', { timeout: 5000 });
            if (profile && profile.name) {
                console.log('AXIOS GET OIDC Profile retrieved successfully', profile);
                window.localStorage.name = profile.name;
            }
        } catch (error) {
            console.error('AXIOS OIDC Error fetching profile', error.message || error);
        }
        return window.localStorage.name || '';
    };

    userNameIn.value = filterXSS(await getUserName());
    restoreRefusedName();
    if (isInvited && !userNameIn.value) userNameIn.focus();

    roomIdIn.addEventListener('input', () => showNameError(false));
    userNameIn.addEventListener('input', () => showNameError(false));

    randomRoomBtn.onclick = () => {
        showNameError(false);
        shuffleText(roomIdIn, generateRoomId());
    };

    copyRoomBtn.onclick = () => {
        copyInviteLink();
    };

    randomUserBtn.onclick = () => {
        const finalValue = 'User_' + Math.floor(Math.random() * 1000000);
        showNameError(false);
        shuffleText(userNameIn, finalValue);
    };

    clearUserBtn.onclick = () => {
        showNameError(false);
        clearInput(userNameIn);
    };

    updateMediaToggle(initAudioBtn, 'audio', localStorageConfig.audio.init.active);
    updateMediaToggle(initVideoBtn, 'video', localStorageConfig.video.init.active);

    initAudioBtn.onclick = () => {
        const active = !localStorageConfig.audio.init.active;
        localStorageConfig.audio.init.active = active;
        LS.setConfig(localStorageConfig);
        updateMediaToggle(initAudioBtn, 'audio', active, blockedMedia.audio);
        syncPreview();
    };

    initVideoBtn.onclick = () => {
        const active = !localStorageConfig.video.init.active;
        localStorageConfig.video.init.active = active;
        LS.setConfig(localStorageConfig);
        updateMediaToggle(initVideoBtn, 'video', active, blockedMedia.video);
        syncPreview();
    };

    watchMediaPermission('microphone', initAudioBtn, 'audio');
    watchMediaPermission('camera', initVideoBtn, 'video');

    elementDisplay(previewBtn, canPreview());
    previewBtn.onclick = () => {
        preview.open ? stopPreview() : openPreview();
    };
    previewCloseBtn.onclick = () => {
        stopPreview();
        previewBtn.focus();
    };
    for (const [kind, { select }] of Object.entries(deviceFields)) {
        select.onchange = () => switchPreviewDevice(kind, select);
    }
    navigator.mediaDevices?.addEventListener?.('devicechange', () => refreshPreviewDevices());
    window.addEventListener('pagehide', stopPreview);
    placePreview();
    compactLayout.addEventListener('change', placePreview);

    joinForm.onsubmit = async (event) => {
        event.preventDefault();

        const room = getInputValue(roomIdIn);
        const name = getInputValue(userNameIn);
        if (!room || !name || joinBtn.disabled) return;

        showNameError(false);
        joinBtn.disabled = true;
        const nameTaken = await isNameTaken(room, name);
        joinBtn.disabled = false;
        if (nameTaken) return showNameError(true);

        stopPreview();
        const params = new URLSearchParams({ room, name });
        window.localStorage.room = room;
        window.localStorage.name = name;
        window.sessionStorage.setItem('joinConfirmed', room);
        window.location.assign('/join?' + params.toString());
    };

    const aboutUrl = getSafeAboutUrl(homeConfig.about?.url);
    elementDisplay(copyrightLabel, homeConfig.showCopyright !== false);
    elementDisplay(appVersion, homeConfig.showVersion !== false);
    elementDisplay(aboutBtn, homeConfig.about?.show !== false && Boolean(aboutUrl));
    if (aboutUrl) aboutBtn.href = aboutUrl;
    applyAppSwitcherConfig();
    //...
}

function applyAppSwitcherConfig() {
    const { show, domain, apps, urls, docsUrl } = homeConfig.appSwitcher || {};
    elementDisplay(appSwitcher, show === true);
    if (show !== true) return;
    if (typeof domain === 'string' && domain.trim()) appSwitcher.setAttribute('domain', domain.trim());
    const appList = Array.isArray(apps) ? apps.join(',') : apps;
    if (typeof appList === 'string' && appList.trim()) appSwitcher.setAttribute('apps', appList);
    if (urls && typeof urls === 'object') appSwitcher.setAttribute('urls', JSON.stringify(urls));
    if (typeof docsUrl === 'string') appSwitcher.setAttribute('docs-url', docsUrl.trim());
}

function getSafeAboutUrl(configuredUrl) {
    try {
        const aboutUrl = new URL(String(configuredUrl || '').trim(), window.location.origin);
        return ['http:', 'https:'].includes(aboutUrl.protocol) ? aboutUrl.href : '';
    } catch {
        return '';
    }
}

function applyHomeConfig() {
    const configuredAppName = String(homeConfig.appName || '').trim();
    if (!configuredAppName) return;

    const nameParts = configuredAppName.split(/\s+/);
    const accentPart = nameParts.pop();

    appName.replaceChildren();
    if (nameParts.length) {
        appName.append(document.createTextNode(nameParts.join(' ') + ' '));
    }
    const accentName = document.createElement('strong');
    accentName.textContent = accentPart;
    appName.append(accentName);

    document.title = configuredAppName + ' — Private video calls in your browser';
    document.querySelector('meta[name="description"]').content =
        configuredAppName + ' WebRTC real-time cam-2-cam video calls and screen sharing, end-to-end encrypted.';
    document.querySelector('meta[property="og:site_name"]').content = configuredAppName;
    homeBrand.setAttribute('aria-label', configuredAppName + ' home');
    copyrightLabel.textContent = '© ' + new Date().getFullYear() + ' ' + configuredAppName;
    const aboutLabel = 'About ' + configuredAppName;
    aboutBtn.title = aboutLabel;
    aboutBtn.setAttribute('aria-label', aboutLabel);
}

function updateThemeToggle(theme) {
    const isDark = theme === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';
    const label = 'Switch to ' + nextTheme + ' theme';
    const icon = themeToggleBtn.querySelector('i');

    icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    themeToggleBtn.title = label;
    themeToggleBtn.setAttribute('aria-label', label);
    themeToggleBtn.setAttribute('aria-pressed', String(isDark));
}

// Opened from an invite link: the room is already chosen, don't let it be changed by mistake
function setInvited(invited) {
    roomIdIn.readOnly = invited;
    randomRoomBtn.hidden = invited;
    changeRoomBtn.hidden = !invited;
    joinTitle.textContent = invited ? "You're invited" : 'Set up your call';
    joinSubtitle.textContent = invited
        ? 'Enter your name to join the call.'
        : 'Choose a room and how you want to join.';
}

function generateRoomId() {
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
        (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
    );
}

// While the shuffle animation runs the input shows random characters, so read the value it is settling on
function getInputValue(input) {
    return (input.dataset.finalValue ?? input.value).trim();
}

function shuffleText(input, finalValue, duration = 600) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const steps = 10;
    const interval = duration / steps;
    let step = 0;

    clearInterval(shuffleTimers.get(input));
    input.dataset.finalValue = finalValue;
    input.classList.add('shuffle-active');

    const timer = setInterval(() => {
        step++;
        const progress = step / steps;
        let display = '';
        for (let i = 0; i < finalValue.length; i++) {
            if (i < finalValue.length * progress) {
                display += finalValue[i];
            } else {
                display += chars[Math.floor(Math.random() * chars.length)];
            }
        }
        input.value = display;

        if (step >= steps) {
            clearInterval(timer);
            shuffleTimers.delete(input);
            input.value = finalValue;
            delete input.dataset.finalValue;
            setTimeout(() => input.classList.remove('shuffle-active'), 300);
        }
    }, interval);
    shuffleTimers.set(input, timer);
}

// Also stops a running shuffle, which would otherwise fill the field again
function clearInput(input) {
    clearInterval(shuffleTimers.get(input));
    shuffleTimers.delete(input);
    delete input.dataset.finalValue;
    input.classList.remove('shuffle-active');
    input.value = '';
    input.focus();
}

// The room page checks it again, so a failed request must not keep anyone out
async function isNameTaken(room, name) {
    try {
        const { data } = await axios.get('/name-taken', { params: { room, name }, timeout: 3000 });
        return data?.taken === true;
    } catch (error) {
        console.warn('Unable to check the name', error.message || error);
        return false;
    }
}

function showNameError(show) {
    userNameError.hidden = !show;
    userNameIn.setAttribute('aria-invalid', String(show));
    if (!show) return;
    userNameIn.focus();
    userNameIn.select();
}

// The room page sent me back here because my name is already used there
function restoreRefusedName() {
    const name = window.sessionStorage.getItem('nameTaken');
    if (!name) return;
    window.sessionStorage.removeItem('nameTaken');
    userNameIn.value = filterXSS(name);
    showNameError(true);
}

function getInviteUrl(room) {
    return window.location.origin + '/?room=' + encodeURIComponent(room);
}

// Copies a link to the current room, creating a random room first when the field is empty
async function copyInviteLink() {
    let room = getInputValue(roomIdIn);
    if (!room) {
        room = generateRoomId();
        shuffleText(roomIdIn, room);
    }
    const url = getInviteUrl(room);
    if (await copyText(url)) {
        showCopyFeedback();
    } else {
        window.prompt('Copy the invite link', url);
    }
}

// The Clipboard API needs a secure context; plain-http LAN installs fall back to execCommand
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch {
            copied = false;
        }
        area.remove();
        return copied;
    }
}

function showCopyFeedback() {
    const icon = copyRoomBtn.querySelector('i');
    clearTimeout(copyFeedbackTimer);
    icon.className = 'fas fa-check';
    copyRoomBtn.classList.add('copied');
    copyToast.textContent = 'Invite link copied';
    copyToast.classList.add('show');
    copyFeedbackTimer = setTimeout(() => {
        icon.className = 'fas fa-link';
        copyRoomBtn.classList.remove('copied');
        copyToast.classList.remove('show');
        copyFeedbackTimer = setTimeout(() => (copyToast.textContent = ''), 250);
    }, 2000);
}

function updateMediaToggle(btn, kind, active, blocked = false) {
    const on = active && !blocked;
    const icon = btn.querySelector('i');
    const state = btn.querySelector('.toggle-state');
    if (icon) {
        icon.className = on ? mediaIcons[kind + 'On'] : mediaIcons[kind + 'Off'];
    }
    if (state) {
        state.textContent = blocked ? 'Blocked' : on ? 'On' : 'Off';
    }
    btn.classList.toggle('off', !on);
    btn.classList.toggle('blocked', blocked);
    btn.setAttribute('aria-pressed', String(on));
}

/**
 * Lock the toggle in the Off state while the browser permission is blocked,
 * and restore the saved choice when the permission is granted again.
 * Browsers that cannot query the permission keep the toggle as is.
 * @param {string} name permission name ('microphone' or 'camera')
 * @param {HTMLButtonElement} btn
 * @param {string} kind 'audio' or 'video'
 */
async function watchMediaPermission(name, btn, kind) {
    if (!navigator.permissions?.query) return;
    let status;
    try {
        status = await navigator.permissions.query({ name });
    } catch {
        return;
    }
    const defaultTitle = btn.title;
    const update = () => {
        const blocked = status.state === 'denied';
        const changed = blocked !== blockedMedia[kind];
        blockedMedia[kind] = blocked;
        btn.disabled = blocked;
        btn.title = blocked ? `${capitalize(mediaLabels[kind])} access is blocked in the browser` : defaultTitle;
        updateMediaToggle(btn, kind, localStorageConfig[kind].init.active, blocked);
        renderMediaHint();
        elementDisplay(previewBtn, canPreview());
        if (!canPreview()) stopPreview();
        if (changed) syncPreview();
    };
    status.onchange = update;
    update();
}

// Nothing to preview once both devices are blocked; the hint explains how to unblock them
function canPreview() {
    return Boolean(navigator.mediaDevices?.getUserMedia) && !(blockedMedia.audio && blockedMedia.video);
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function getMediaHint() {
    const blocked = ['video', 'audio'].filter((kind) => blockedMedia[kind]);
    if (blocked.length === 2) {
        return "Camera and microphone are blocked. Allow access in your browser's site settings to use them.";
    }
    if (blocked.length === 1) {
        return `${capitalize(mediaLabels[blocked[0]])} is blocked. Allow access in your browser's site settings to use it.`;
    }
    return preview.error;
}

function renderMediaHint() {
    const text = getMediaHint();
    if (mediaHintText.textContent !== text) mediaHintText.textContent = text;
    mediaHint.classList.toggle('show', Boolean(text));
}

function getMediaErrorMessage(error, kinds) {
    const device = kinds.length === 1 ? mediaLabels[kinds[0]] : 'camera or microphone';
    switch (error?.name) {
        case 'NotAllowedError':
        case 'SecurityError':
            return `Access to the ${device} was denied. Allow it in your browser's site settings, then try again.`;
        case 'NotFoundError':
        case 'OverconstrainedError':
            return `No ${device} found. Check that it is connected.`;
        case 'NotReadableError':
        case 'AbortError':
            return `The ${device} is in use by another app or could not start.`;
        default:
            return `Could not start the ${device}.`;
    }
}

function isMediaWanted(kind) {
    return localStorageConfig[kind].init.active && !blockedMedia[kind];
}

// Same devices the room will use: the ones picked here or in the in-room settings. Exact, because with `ideal`
// browsers weigh the device against the resolution hints and may open a different camera than the one chosen.
function getPreviewConstraints(kinds, useSavedDevices = true) {
    const deviceId = (kind) => {
        const id = useSavedDevices && localStorageConfig[kind].devices?.select?.id;
        return id ? { deviceId: { exact: id } } : {};
    };
    return {
        audio: kinds.includes('audio') ? { ...deviceId('audio') } : false,
        video: kinds.includes('video')
            ? { width: { ideal: 1280 }, height: { ideal: 720 }, ...deviceId('video') }
            : false,
    };
}

// A saved device that is no longer connected fails an exact request: fall back to the browser default
async function getPreviewStream(kinds) {
    try {
        return await navigator.mediaDevices.getUserMedia(getPreviewConstraints(kinds));
    } catch (error) {
        const hasSavedDevice = kinds.some((kind) => localStorageConfig[kind].devices?.select?.id);
        if (!hasSavedDevice || !['OverconstrainedError', 'NotFoundError'].includes(error?.name)) throw error;
        return navigator.mediaDevices.getUserMedia(getPreviewConstraints(kinds, false));
    }
}

function stopTracks(stream) {
    stream?.getTracks().forEach((track) => track.stop());
}

function openPreview() {
    if (preview.open) return;
    preview.open = true;
    preview.stream = new MediaStream();
    // Created inside the click so browsers allow it to run (autoplay policy)
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
        try {
            preview.audioContext = new AudioContextClass();
        } catch (error) {
            console.warn('Preview audio meter unavailable', error);
        }
    }
    mediaPreview.hidden = false;
    productIntro.classList.add('previewing');
    updatePreviewButton();
    syncPreview();
    // After layout (and scroll anchoring) settle, bring the whole preview into view if it opened off-screen
    requestAnimationFrame(() => {
        const { top, bottom } = mediaPreview.getBoundingClientRect();
        if (top >= 0 && bottom <= window.innerHeight) return;
        const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        mediaPreview.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
    });
}

// Desktop: the preview replaces the hero copy. Mobile (hero collapsed to a brand row): it sits in the form,
// right above the "Join with" controls. Moving the same node keeps the running stream and meter.
function placePreview() {
    if (compactLayout.matches) mediaSettings.before(mediaPreview);
    else introFooter.before(mediaPreview);
}

function stopPreview() {
    if (!preview.open) return;
    preview.open = false;
    preview.token++;
    preview.error = '';
    stopMicMeter();
    stopTracks(preview.stream);
    preview.stream = null;
    previewVideo.srcObject = null;
    preview.audioContext?.close().catch(() => {});
    preview.audioContext = null;
    mediaPreview.hidden = true;
    previewDevices.hidden = true;
    productIntro.classList.remove('previewing');
    updatePreviewButton();
    renderMediaHint();
}

function updatePreviewButton() {
    previewBtn.setAttribute('aria-expanded', String(preview.open));
    previewBtn.querySelector('i').className = preview.open ? 'fas fa-eye-slash' : 'fas fa-eye';
    previewBtn.querySelector('span').textContent = preview.open ? 'Stop preview' : 'Check camera & mic';
}

// Brings the preview in line with the toggles: stops tracks that were turned off, requests only the missing ones
async function syncPreview() {
    if (!preview.open) return;
    const token = ++preview.token;
    preview.error = '';
    for (const track of preview.stream.getTracks()) {
        if (!isMediaWanted(track.kind) || track.readyState === 'ended') {
            track.stop();
            preview.stream.removeTrack(track);
        }
    }
    const missing = ['audio', 'video'].filter(
        (kind) => isMediaWanted(kind) && !preview.stream.getTracks().some((track) => track.kind === kind)
    );
    renderPreview();
    if (missing.length) {
        const { tracks, error, failedKinds } = await requestPreviewTracks(missing);
        if (token !== preview.token) {
            tracks.forEach((track) => track.stop());
            return;
        }
        tracks.forEach((track) => preview.stream.addTrack(track));
        if (error) {
            console.warn('Preview getUserMedia failed', error);
            preview.error = getMediaErrorMessage(error, failedKinds);
        }
        renderPreview();
    }
    renderMediaHint();
    refreshPreviewDevices();
}

// A missing or busy device fails the whole combined request, so retry each kind on its own to keep the other one.
// Not after a denial: that could prompt the user again.
async function requestPreviewTracks(kinds) {
    try {
        const stream = await getPreviewStream(kinds);
        return { tracks: stream.getTracks(), error: null, failedKinds: [] };
    } catch (error) {
        if (kinds.length === 1 || ['NotAllowedError', 'SecurityError'].includes(error?.name)) {
            return { tracks: [], error, failedKinds: kinds };
        }
        const result = { tracks: [], error: null, failedKinds: [] };
        for (const kind of kinds) {
            try {
                const stream = await getPreviewStream([kind]);
                result.tracks.push(...stream.getTracks());
            } catch (kindError) {
                result.error = kindError;
                result.failedKinds.push(kind);
            }
        }
        return result;
    }
}

// Without permission browsers list devices with an empty id, and Chrome adds a 'default' alias: same filter as the room
function getUsableDevices(devices, kind) {
    const type = kind === 'video' ? 'videoinput' : 'audioinput';
    return devices.filter((device) => device.kind === type && device.deviceId && device.deviceId !== 'default');
}

// The device actually in use (matched by group when the browser reports the 'default' alias), else the saved one
function getPreviewDeviceId(kind, devices) {
    const track = preview.stream?.getTracks().find((item) => item.kind === kind);
    const settings = track?.getSettings?.() || {};
    const inUse =
        devices.find((device) => device.deviceId === settings.deviceId) ||
        (settings.groupId && devices.find((device) => device.groupId === settings.groupId));
    if (inUse) return inUse.deviceId;
    const saved = localStorageConfig[kind].devices.select.id;
    return devices.some((device) => device.deviceId === saved) ? saved : devices[0]?.deviceId || '';
}

// Device pickers only appear for kinds with a real choice (more than one device)
async function refreshPreviewDevices() {
    if (!preview.open || !navigator.mediaDevices?.enumerateDevices) return;
    let devices;
    try {
        devices = await navigator.mediaDevices.enumerateDevices();
    } catch (error) {
        console.warn('Preview enumerate devices failed', error);
        return;
    }
    if (!preview.open) return;

    let shown = 0;
    for (const [kind, { field, select }] of Object.entries(deviceFields)) {
        const list = getUsableDevices(devices, kind);
        const fallback = kind === 'video' ? 'Camera' : 'Microphone';
        select.replaceChildren(
            ...list.map((device, index) => new Option(device.label || `${fallback} ${index + 1}`, device.deviceId))
        );
        select.value = getPreviewDeviceId(kind, list);
        // Off or blocked: keep showing the device that will be used, but greyed out until it is turned back on
        select.disabled = !isMediaWanted(kind);
        field.hidden = list.length < 2;
        if (!field.hidden) shown++;
    }
    previewDevices.hidden = shown === 0;
    previewDevices.classList.toggle('single', shown === 1);
}

// Saved in the same shape the room settings use, so the room joins with this device
function switchPreviewDevice(kind, select) {
    Object.assign(localStorageConfig[kind].devices.select, {
        index: select.selectedIndex,
        label: select.options[select.selectedIndex]?.text ?? null,
        id: select.value,
    });
    LS.setConfig(localStorageConfig);
    for (const track of preview.stream?.getTracks() || []) {
        if (track.kind !== kind) continue;
        track.stop();
        preview.stream.removeTrack(track);
    }
    return syncPreview();
}

function renderPreview() {
    const videoTrack = preview.stream?.getVideoTracks()[0] || null;
    const audioTrack = preview.stream?.getAudioTracks()[0] || null;
    const shownTrack = previewVideo.srcObject?.getVideoTracks()[0] || null;
    if (videoTrack !== shownTrack) {
        previewVideo.srcObject = videoTrack ? new MediaStream([videoTrack]) : null;
    }

    const cameraLabel = previewCameraOff.querySelector('span');
    if (blockedMedia.video) cameraLabel.textContent = 'Camera is blocked';
    else if (!isMediaWanted('video')) cameraLabel.textContent = 'Camera is off';
    else if (preview.error && !videoTrack) cameraLabel.textContent = 'Camera unavailable';
    else cameraLabel.textContent = 'Starting camera…';
    previewCameraOff.hidden = Boolean(videoTrack);

    previewMic.classList.toggle('off', !audioTrack);
    previewMic.querySelector('i').className = audioTrack ? mediaIcons.audioOn : mediaIcons.audioOff;
    previewMic.querySelector('.preview-mic-label').textContent = blockedMedia.audio ? 'Mic blocked' : 'Mic off';
    startMicMeter(audioTrack);
}

function startMicMeter(track) {
    if (preview.meterTrack === track) return;
    stopMicMeter();
    const audioContext = preview.audioContext;
    if (!track || !audioContext) return;

    audioContext.resume?.().catch(() => {});
    const source = audioContext.createMediaStreamSource(new MediaStream([track]));
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let level = 0;

    const draw = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);
        // -60 dB (silence) .. -10 dB (loud speech) mapped to 0..1, with a short decay so the bar does not flicker
        const target = Math.min(1, Math.max(0, (20 * Math.log10(rms || 1e-8) + 60) / 50));
        level = Math.max(target, level * 0.9);
        previewMeterLevel.style.transform = `scaleX(${level.toFixed(3)})`;
        preview.meterFrame = requestAnimationFrame(draw);
    };

    preview.meterSource = source;
    preview.meterTrack = track;
    draw();
}

function stopMicMeter() {
    cancelAnimationFrame(preview.meterFrame);
    preview.meterFrame = 0;
    preview.meterSource?.disconnect();
    preview.meterSource = null;
    preview.meterTrack = null;
    previewMeterLevel.style.transform = 'scaleX(0)';
}

function elementDisplay(elem, display) {
    elem.hidden = !display;
}
