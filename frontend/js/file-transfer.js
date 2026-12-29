'use strict';

/**
 * Chat files, sent directly to the other peer over the data channel.
 * The channel can queue only a few MB: wait for it to drain instead of sending everything at once.
 * Shares its state with client.js.
 */

const FILE_CHUNK_SIZE = 64 * 1024;
const FILE_BUFFER_MAX = 1024 * 1024; // pause sending above this...
const FILE_BUFFER_LOW = 256 * 1024; // ...and continue below this

const outgoingFiles = new Set(); // AbortController of each file queued or being sent
let outgoingFilesQueue = Promise.resolve(); // one at a time: the chunks don't tell which file they belong to

function getOpenDataChannel() {
    return Object.values(dataChannels).find((channel) => channel.readyState === 'open');
}

/**
 * @param {File} file
 * @returns {Promise<void>} settled once the file is sent, canceled or failed
 */
async function sendChatFile(file) {
    if (!file.size) {
        return popupMessage('toast', 'Send file', 'This file is empty', 'top', null, 'warning');
    }
    if (!getOpenDataChannel()) {
        return popupMessage(
            'toast',
            'File not sent',
            'Nobody is in the call yet. Send it once the other person has joined',
            'top',
            5000,
            'warning'
        );
    }
    const controller = new AbortController();
    const messageId = createMessageId();
    const message = createFileMessage(peerName, file.name, file.size, messageId, () => controller.abort('Canceled'));
    outgoingFiles.add(controller);
    outgoingFilesQueue = outgoingFilesQueue.then(async () => {
        try {
            await sendFileChunks(file, messageId, controller.signal, message.setProgress);
            // Not the file type: opened in a new tab, an HTML file would run its scripts on this origin
            message.complete(new Blob([file], { type: 'application/octet-stream' }));
        } catch (err) {
            console.warn('File not sent', err);
            const reason = controller.signal.aborted ? controller.signal.reason : 'Not sent';
            message.fail(reason);
            if (reason !== 'Canceled') {
                popupMessage('toast', 'File not sent', 'The transfer was interrupted', 'top', 5000, 'warning');
            }
        } finally {
            outgoingFiles.delete(controller);
        }
    });
    return outgoingFilesQueue;
}

async function sendFileChunks(file, messageId, signal, onProgress) {
    const channel = getOpenDataChannel();
    if (signal.aborted || !channel) throw new Error('Unable to start the transfer');
    channel.send(
        JSON.stringify({
            type: 'file',
            peerName: peerName,
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type,
            messageId: messageId,
        })
    );
    try {
        for (let offset = 0; offset < file.size; offset += FILE_CHUNK_SIZE) {
            const chunk = await file.slice(offset, offset + FILE_CHUNK_SIZE).arrayBuffer();
            if (channel.bufferedAmount > FILE_BUFFER_MAX) await waitForBuffer(channel, FILE_BUFFER_LOW, signal);
            if (signal.aborted) throw new Error('Transfer aborted');
            channel.send(chunk);
            onProgress(Math.max(0, offset + chunk.byteLength - channel.bufferedAmount));
        }
        await waitForBuffer(channel, 0, signal);
    } catch (err) {
        if (channel.readyState === 'open') channel.send(JSON.stringify({ type: 'fileCancel' }));
        throw err;
    }
}

// Resolves when the channel has at most `limit` bytes left to send
function waitForBuffer(channel, limit, signal) {
    channel.bufferedAmountLowThreshold = limit;
    return new Promise((resolve, reject) => {
        const settle = () => {
            const isInterrupted = signal.aborted || channel.readyState !== 'open';
            if (!isInterrupted && channel.bufferedAmount > limit) return;
            channel.removeEventListener('bufferedamountlow', settle);
            channel.removeEventListener('close', settle);
            signal.removeEventListener('abort', settle);
            isInterrupted ? reject(new Error('Transfer interrupted')) : resolve();
        };
        channel.addEventListener('bufferedamountlow', settle);
        channel.addEventListener('close', settle);
        signal.addEventListener('abort', settle);
        settle();
    });
}

function startIncomingFile(meta) {
    failIncomingFile('Not received');
    incomingFileMeta = meta;
    incomingFileMessage = createFileMessage(meta.peerName, meta.fileName, meta.fileSize, meta.messageId);
    showChat();
}

function failIncomingFile(reason) {
    incomingFileMessage?.fail(reason);
    resetIncomingFile();
}

function resetIncomingFile() {
    incomingFileMeta = null;
    incomingFileMessage = null;
    incomingFileBuffer = [];
    incomingFileReceived = 0;
}

// The peer left: closing its connection from here fires no event on the data channel
function interruptFileTransfers() {
    outgoingFiles.forEach((controller) => controller.abort('Not sent'));
    failIncomingFile('Not received');
}

function formatFileSize(bytes) {
    const kb = bytes / 1024;
    return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Add a file to the chat, with its transfer progress
 * @param {string} name who sends the file
 * @param {string} fileName
 * @param {number} fileSize in bytes
 * @param {string} [messageId] see setMessageId
 * @param {Function} [onCancel] only for the files I send, adds a cancel button
 * @returns {{ setProgress: Function, complete: Function, fail: Function }}
 */
function createFileMessage(name, fileName, fileSize, messageId, onCancel) {
    const title = `📎 ${fileName} (${formatFileSize(fileSize)})`;
    const div = document.createElement('div');
    div.className = `msg transferring ${name === peerName ? 'sent' : 'received'}`;

    const from = document.createElement('span');
    from.className = 'from';
    from.innerText = getPeerLabel(name) + ' - ' + getCurrentTimeString();

    const transfer = document.createElement('div');
    transfer.className = 'file-transfer';
    const label = document.createElement('span');
    label.className = 'file-transfer-name notranslate';
    label.innerText = title;
    const progress = document.createElement('progress');
    progress.max = 100;
    progress.value = 0;
    progress.setAttribute('aria-label', fileName);
    const footer = document.createElement('div');
    footer.className = 'file-transfer-footer';
    const status = document.createElement('span');
    status.innerText = '0%';
    footer.appendChild(status);
    let cancelBtn = null;
    if (onCancel) {
        cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.innerText = 'Cancel';
        cancelBtn.setAttribute('aria-label', `Cancel sending ${fileName}`);
        cancelBtn.onclick = onCancel;
        footer.appendChild(cancelBtn);
    }
    transfer.append(label, progress, footer);

    div.append(createChatAvatar(name), from, transfer);
    setMessageId(div, messageId, !!onCancel);
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
    showChatEmptyNoticeIfNoMessages();

    return {
        setProgress(bytes) {
            const percent = Math.min(100, Math.floor((bytes / fileSize) * 100));
            if (progress.value === percent) return;
            progress.value = percent;
            status.innerText = `${percent}%`;
        },
        complete(blob) {
            const link = document.createElement('a');
            link.className = 'file-link';
            link.innerText = title;
            link.style.color = '#3391FF';
            link.href = URL.createObjectURL(blob);
            link.download = fileName;
            transfer.replaceWith(link);
            div.classList.remove('transferring');
        },
        fail(reason) {
            progress.remove();
            cancelBtn?.remove();
            status.innerText = reason;
            transfer.classList.add('failed');
            div.classList.remove('transferring');
        },
    };
}
