'use strict';

// npx mocha tests/test-file-transfer.js

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = (file) => fs.readFileSync(path.join(__dirname, '../frontend/js', file), 'utf8');

function loadClientFunctions(context, names) {
    const source = read('client.js');
    for (const name of names) {
        const start = source.indexOf(`\nfunction ${name}(`) + 1;
        assert.notEqual(start, 0, name);
        vm.runInContext(source.slice(start, source.indexOf('\n}\n', start) + 3), context);
    }
}

// Like the browsers: sending with a full queue throws
class TestChannel extends EventTarget {
    readyState = 'open';
    bufferedAmount = 0;
    bufferedAmountLowThreshold = 0;
    received = [];
    stalled = false;

    send(data) {
        if (this.readyState !== 'open') throw new Error('InvalidStateError');
        const size = data.byteLength ?? data.length;
        if (this.bufferedAmount + size > 2 * 1024 * 1024) throw new Error('send queue is full');
        this.bufferedAmount += size;
        this.received.push(data);
        if (!this.stalled) setImmediate(() => this.drain(size));
    }

    drain(size) {
        const wasAbove = this.bufferedAmount > this.bufferedAmountLowThreshold;
        this.bufferedAmount -= size;
        if (wasAbove && this.bufferedAmount <= this.bufferedAmountLowThreshold) {
            this.dispatchEvent(new Event('bufferedamountlow'));
        }
    }

    get signals() {
        return this.received.filter((data) => typeof data === 'string').map((data) => JSON.parse(data).type);
    }
}

describe('chat file transfer', () => {
    let context, channel, messages, popups;

    beforeEach(() => {
        channel = new TestChannel();
        messages = [];
        popups = [];
        context = vm.createContext({
            console: { warn() {} },
            AbortController,
            Blob,
            peerName: 'ann',
            dataChannels: { bob: channel },
            incomingFileMeta: null,
            incomingFileMessage: null,
            incomingFileBuffer: [],
            incomingFileReceived: 0,
            popupMessage: (...args) => popups.push(args[1]),
            playSound() {},
            showChat() {},
        });
        vm.runInContext(read('file-transfer.js'), context);
        loadClientFunctions(context, ['handleIncomingDataChannelMessage', 'handleFileChunk']);
        context.createFileMessage = (_name, fileName, _size, cancel) => {
            const message = { fileName, cancel, progress: [], state: 'transferring' };
            message.setProgress = (bytes) => message.progress.push(bytes);
            message.complete = (blob) => Object.assign(message, { state: 'complete', blob });
            message.fail = (reason) => (message.state = reason);
            messages.push(message);
            return message;
        };
    });

    const bigFile = (name = 'video.mp4') => new File([new Uint8Array(5 * 1024 * 1024)], name);
    const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

    it('sends a file larger than the channel queue and shows the progress', async () => {
        await context.sendChatFile(bigFile());
        const bytes = channel.received.slice(1).reduce((total, chunk) => total + chunk.byteLength, 0);
        assert.equal(bytes, 5 * 1024 * 1024);
        assert.equal(messages[0].state, 'complete');
        assert.ok(messages[0].progress.length > 1);
        assert.deepEqual(popups, []);
    });

    it('sends one file at a time', async () => {
        await Promise.all([context.sendChatFile(bigFile('a')), context.sendChatFile(bigFile('b'))]);
        const starts = channel.received.flatMap((data, index) => (typeof data === 'string' ? [index] : []));
        assert.deepEqual(starts, [0, 81]);
    });

    it('does not show a file as sent while nobody is in the call', async () => {
        context.dataChannels = {};
        await context.sendChatFile(bigFile());
        assert.deepEqual(messages, []);
        assert.deepEqual(popups, ['File not sent']);
    });

    it('tells the peer when I cancel, and goes on with the next file', async () => {
        channel.stalled = true;
        const first = context.sendChatFile(bigFile('a'));
        await tick();
        messages[0].cancel();
        await first;
        assert.equal(messages[0].state, 'Canceled');
        assert.deepEqual(channel.signals, ['file', 'fileCancel']);
        assert.deepEqual(popups, []);

        channel.stalled = false;
        channel.bufferedAmount = 0;
        await context.sendChatFile(bigFile('b'));
        assert.equal(messages[1].state, 'complete');
    });

    it('fails both ways when the peer leaves', async () => {
        channel.stalled = true;
        const sending = context.sendChatFile(bigFile());
        context.handleIncomingDataChannelMessage(JSON.stringify({ type: 'file', fileName: 'in', fileSize: 10 }));
        await tick();
        channel.readyState = 'closed'; // closed from my side: no event
        context.interruptFileTransfers();
        await sending;
        assert.deepEqual(
            messages.map(({ state }) => state),
            ['Not sent', 'Not received']
        );
        assert.deepEqual(popups, ['File not sent']);
    });

    it('receives a file, and drops the chunks of a canceled one', () => {
        const start = JSON.stringify({ type: 'file', fileName: 'in', fileSize: 8 });
        context.handleIncomingDataChannelMessage(start);
        vm.runInContext('handleIncomingDataChannelMessage(new ArrayBuffer(4))', context);
        context.handleIncomingDataChannelMessage(JSON.stringify({ type: 'fileCancel' }));
        vm.runInContext('handleIncomingDataChannelMessage(new ArrayBuffer(4))', context);
        assert.equal(messages[0].state, 'Canceled by the sender');

        context.handleIncomingDataChannelMessage(start);
        vm.runInContext('handleIncomingDataChannelMessage(new ArrayBuffer(8))', context);
        assert.equal(messages[1].state, 'complete');
        assert.equal(messages[1].blob.size, 8);
    });
});

describe('chat unread badge', () => {
    it('keeps the settings open and counts the messages, otherwise opens the chat', () => {
        const button = () => ({ dataset: {}, label: '' });
        const chat = {};
        const settings = {};
        const opened = [];
        let openPanel = settings;
        const context = vm.createContext({
            chat,
            settings,
            chatUnread: 0,
            chatOpenBtn: button(),
            initChatOpenBtn: button(),
            playSound() {},
            isSidePanelOpen: (panel) => panel === openPanel,
            openSidePanel: (panel) => opened.push(panel),
            setButtonLabel: (btn, label) => (btn.label = label),
        });
        loadClientFunctions(context, ['showChat', 'setChatUnread']);

        for (let i = 0; i < 10; i++) context.showChat();
        assert.deepEqual(opened, []);
        assert.equal(context.chatOpenBtn.dataset.unread, '9+');
        assert.equal(context.chatOpenBtn.label, 'Open chat (10 unread)');

        context.setChatUnread(0);
        assert.equal('unread' in context.chatOpenBtn.dataset, false);

        openPanel = null;
        context.showChat();
        assert.deepEqual(opened, [chat]);
    });
});
