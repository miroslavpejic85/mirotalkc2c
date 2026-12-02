'use strict';

/**
 * Plays a local video/audio file and sends it as the outgoing media: the picture through a canvas
 * (capped resolution, works in every browser) and the sound mixed with the microphone, so the
 * presenter can talk over it. Peers just receive regular tracks, no renegotiation or signaling.
 */
class FileStreamer {
    static MAX_WIDTH = 1280;
    static MAX_HEIGHT = 720;
    static MAX_FPS = 30;
    static VIDEO_EXTENSIONS = ['mp4', 'm4v', 'webm', 'ogv', 'mov', 'mkv'];
    static AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus', 'weba'];

    static supported() {
        const canvas = document.createElement('canvas');
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        return (
            typeof canvas.captureStream === 'function' &&
            !!AudioContextClass &&
            typeof AudioContextClass.prototype.createMediaStreamDestination === 'function'
        );
    }

    /**
     * @param {File} file
     * @returns {'video'|'audio'|null}
     */
    static getKind(file) {
        const type = (file?.type || '').toLowerCase();
        if (type.startsWith('video/')) return 'video';
        if (type.startsWith('audio/')) return 'audio';
        const extension = (file?.name || '').toLowerCase().split('.').pop();
        if (FileStreamer.VIDEO_EXTENSIONS.includes(extension)) return 'video';
        if (FileStreamer.AUDIO_EXTENSIONS.includes(extension)) return 'audio';
        return null;
    }

    static formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
        const total = Math.floor(seconds);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = String(total % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
    }

    constructor(file, kind = FileStreamer.getKind(file)) {
        this.file = file;
        this.kind = kind;
        this.stopped = false;
        this.micTrack = null;
        this.micSource = null;
        this.outputTrack = null;
        this.onended = null;
        this.onupdate = null;
        this.url = URL.createObjectURL(file);
        this.media = document.createElement(kind === 'video' ? 'video' : 'audio');
        this.media.playsInline = true;
        this.media.preload = 'auto';
        // Kept in the DOM (but invisible) so browsers keep decoding frames
        this.media.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
        this.media.setAttribute('aria-hidden', 'true');
        document.body.appendChild(this.media);
    }

    /**
     * @param {MediaStreamTrack|null} micTrack mixed with the file audio
     * @returns {Promise<MediaStream>} the canvas video track (video files only) and the mixed audio track
     */
    async start(micTrack) {
        await this.load();
        if (this.stopped) throw new Error('File streaming stopped');

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioContextClass();
        this.destination = this.audioContext.createMediaStreamDestination();
        this.fileGain = this.audioContext.createGain();
        this.monitorGain = this.audioContext.createGain();
        this.fileSource = this.audioContext.createMediaElementSource(this.media);
        this.fileSource.connect(this.fileGain);
        this.fileGain.connect(this.destination);
        // The presenter hears the file locally too (the own tile is muted)
        this.fileGain.connect(this.monitorGain);
        this.monitorGain.connect(this.audioContext.destination);
        this.setMicTrack(micTrack);

        const tracks = [];
        if (this.kind === 'video') {
            this.canvas = document.createElement('canvas');
            this.context = this.canvas.getContext('2d');
            this.render();
            this.outputTrack = this.canvas.captureStream(FileStreamer.MAX_FPS).getVideoTracks()[0];
            if ('contentHint' in this.outputTrack) this.outputTrack.contentHint = 'motion';
            this.stopTicker = this.startTicker(1000 / FileStreamer.MAX_FPS, () => this.render());
            tracks.push(this.outputTrack);
        }
        tracks.push(this.destination.stream.getAudioTracks()[0]);

        this.media.addEventListener('ended', () => {
            if (!this.stopped && !this.media.loop) this.onended?.();
        });
        for (const type of ['play', 'pause', 'timeupdate', 'durationchange', 'volumechange']) {
            this.media.addEventListener(type, () => this.onupdate?.());
        }
        await this.play();
        return new MediaStream(tracks);
    }

    load() {
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                this.media.removeEventListener('loadeddata', onLoaded);
                this.media.removeEventListener('error', onError);
            };
            const onLoaded = () => {
                cleanup();
                if (this.kind === 'video' && !this.media.videoWidth) {
                    // A "video" without a picture (e.g. an audio only .webm/.mp4) is sent as audio
                    this.kind = 'audio';
                }
                resolve();
            };
            const onError = () => {
                cleanup();
                reject(new Error('This browser cannot play the selected file'));
            };
            this.media.addEventListener('loadeddata', onLoaded);
            this.media.addEventListener('error', onError);
            this.media.src = this.url;
            this.media.load();
        });
    }

    /**
     * Timers of hidden tabs are heavily throttled, so frames are paced from a worker when possible.
     */
    startTicker(interval, tick) {
        try {
            const source = 'let id;onmessage=(e)=>{clearInterval(id);id=setInterval(()=>postMessage(0),e.data);};';
            const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
            const worker = new Worker(url);
            worker.onmessage = tick;
            worker.postMessage(interval);
            return () => {
                worker.terminate();
                URL.revokeObjectURL(url);
            };
        } catch (error) {
            console.warn('File stream worker unavailable, using a regular timer', error);
            const id = setInterval(tick, interval);
            return () => clearInterval(id);
        }
    }

    resize() {
        const { videoWidth, videoHeight } = this.media;
        const scale = Math.min(1, FileStreamer.MAX_WIDTH / videoWidth, FileStreamer.MAX_HEIGHT / videoHeight);
        const width = Math.max(1, Math.round(videoWidth * scale));
        const height = Math.max(1, Math.round(videoHeight * scale));
        if (this.canvas.width === width && this.canvas.height === height) return;
        this.canvas.width = width;
        this.canvas.height = height;
    }

    render() {
        if (this.stopped || this.media.readyState < 2 || !this.media.videoWidth) return;
        this.resize();
        this.context.drawImage(this.media, 0, 0, this.canvas.width, this.canvas.height);
        this.outputTrack?.requestFrame?.();
    }

    /**
     * Mix another microphone (device change, noise suppression) without touching the file audio
     * @param {MediaStreamTrack|null} track
     */
    setMicTrack(track) {
        this.micSource?.disconnect();
        this.micSource = null;
        this.micTrack = track || null;
        if (!track || !this.audioContext || this.stopped) return;
        this.micSource = this.audioContext.createMediaStreamSource(new MediaStream([track]));
        this.micSource.connect(this.destination);
    }

    async play() {
        if (this.stopped) return false;
        try {
            await this.audioContext?.resume();
            await this.media.play();
            return true;
        } catch (error) {
            // Autoplay can be blocked: the presenter starts it from the playback bar
            console.warn('File stream playback did not start', error);
            this.onupdate?.();
            return false;
        }
    }

    pause() {
        this.media.pause();
    }

    togglePlay() {
        return this.media.paused ? this.play() : this.pause();
    }

    seek(time) {
        const duration = this.media.duration;
        if (!Number.isFinite(duration)) return;
        this.media.currentTime = Math.min(Math.max(0, time), duration);
    }

    setLoop(loop) {
        this.media.loop = !!loop;
        this.onupdate?.();
    }

    /** @param {number} volume 0..1, what peers receive and the presenter hears */
    setVolume(volume) {
        if (this.fileGain) this.fileGain.gain.value = Math.min(Math.max(0, volume), 1);
    }

    /** @param {boolean} enabled whether the presenter hears the file */
    setMonitor(enabled) {
        if (this.monitorGain) this.monitorGain.gain.value = enabled ? 1 : 0;
    }

    get paused() {
        return this.media.paused;
    }

    get currentTime() {
        return this.media.currentTime;
    }

    get duration() {
        return this.media.duration;
    }

    get loop() {
        return this.media.loop;
    }

    /**
     * @param {boolean} stopMic also stop the microphone (false when it keeps being used after streaming)
     */
    stop(stopMic = true) {
        if (this.stopped) return;
        this.stopped = true;
        this.stopTicker?.();
        this.outputTrack?.stop();
        this.destination?.stream.getTracks().forEach((track) => track.stop());
        this.micSource?.disconnect();
        if (stopMic) this.micTrack?.stop();
        this.media.pause();
        this.media.removeAttribute('src');
        this.media.load();
        this.media.remove();
        URL.revokeObjectURL(this.url);
        this.audioContext?.close().catch(() => {});
    }
}
