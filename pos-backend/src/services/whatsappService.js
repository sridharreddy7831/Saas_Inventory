/**
 * WhatsApp Service — manages Client instance & QR
 */
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');

let client = null;
let qrData = null;
let status = 'disconnected'; // disconnected | qr | authenticated | ready | error

const getStatus = () => ({ status, qr: qrData });

const initialize = () => {
    if (client) return;

    client = new Client({
        authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        },
    });

    client.on('qr', async (qr) => {
        qrData = await qrcode.toDataURL(qr);
        status = 'qr';
        console.log('[WhatsApp] QR code generated');
    });

    client.on('authenticated', () => {
        status = 'authenticated';
        qrData = null;
        console.log('[WhatsApp] Authenticated');
    });

    client.on('ready', () => {
        status = 'ready';
        qrData = null;
        console.log('[WhatsApp] Client is ready');
    });

    client.on('disconnected', (reason) => {
        status = 'disconnected';
        qrData = null;
        client = null;
        console.log('[WhatsApp] Disconnected:', reason);
    });

    client.on('auth_failure', (msg) => {
        status = 'error';
        console.error('[WhatsApp] Auth failure:', msg);
    });

    client.initialize().catch((err) => {
        status = 'error';
        console.error('[WhatsApp] Init error:', err.message);
    });
};

const sendMessage = async (phone, message) => {
    if (!client || status !== 'ready') {
        throw new Error('WhatsApp is not connected. Please scan the QR code first.');
    }
    // Format: add @c.us suffix, strip any non-digit chars
    const chatId = phone.replace(/\D/g, '') + '@c.us';
    try {
        const result = await client.sendMessage(chatId, message);
        return { success: true, messageId: result.id._serialized };
    } catch (err) {
        throw new Error('Failed to send message: ' + err.message);
    }
};

const disconnect = async () => {
    if (client) {
        try { await client.destroy(); } catch { }
        client = null;
        status = 'disconnected';
        qrData = null;
    }
};

module.exports = { initialize, getStatus, sendMessage, disconnect };
