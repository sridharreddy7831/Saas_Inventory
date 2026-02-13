/**
 * WhatsApp Routes
 */
const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const whatsappService = require('../services/whatsappService');

router.use(authenticate);

// Get WhatsApp connection status + QR
router.get('/status', (req, res) => {
    const { status, qr } = whatsappService.getStatus();
    res.json({ success: true, data: { status, qr } });
});

// Initialize WhatsApp & get QR code
router.get('/qr', (req, res) => {
    whatsappService.initialize();
    const { status, qr } = whatsappService.getStatus();
    res.json({ success: true, data: { status, qr } });
});

// Send a message
router.post('/send', async (req, res) => {
    try {
        const { phone, message } = req.body;
        if (!phone || !message) {
            return res.status(400).json({ success: false, message: 'Phone and message are required' });
        }
        const result = await whatsappService.sendMessage(phone, message);
        res.json({ success: true, data: result });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Disconnect WhatsApp
router.post('/disconnect', async (req, res) => {
    await whatsappService.disconnect();
    res.json({ success: true, message: 'Disconnected' });
});

module.exports = router;
