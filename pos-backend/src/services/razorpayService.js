/**
 * Razorpay Payment Gateway Service
 * Handles order creation and payment verification
 */
const Razorpay = require('razorpay');
const crypto = require('crypto');

let razorpayInstance = null;

const getRazorpayInstance = () => {
    if (!razorpayInstance) {
        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            throw new Error('Razorpay credentials not configured');
        }
        razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    }
    return razorpayInstance;
};

/**
 * Create a Razorpay order
 * @param {number} amount - Amount in INR (will be converted to paise)
 * @param {string} receipt - Invoice or receipt number
 * @param {object} notes - Additional metadata
 * @returns {object} Razorpay order object
 */
const createOrder = async (amount, receipt, notes = {}) => {
    const razorpay = getRazorpayInstance();

    const order = await razorpay.orders.create({
        amount: Math.round(amount * 100), // Convert to paise
        currency: 'INR',
        receipt,
        notes,
    });

    return {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
        keyId: process.env.RAZORPAY_KEY_ID,
    };
};

/**
 * Verify payment signature to prevent fraud
 * @param {string} orderId - Razorpay order ID
 * @param {string} paymentId - Razorpay payment ID
 * @param {string} signature - Razorpay signature
 * @returns {boolean} Whether the payment is genuine
 */
const verifyPayment = (orderId, paymentId, signature) => {
    const text = orderId + '|' + paymentId;
    const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(text)
        .digest('hex');

    return generatedSignature === signature;
};

/**
 * Fetch payment details
 * @param {string} paymentId - Razorpay payment ID
 * @returns {object} Payment details
 */
const fetchPayment = async (paymentId) => {
    const razorpay = getRazorpayInstance();
    return await razorpay.payments.fetch(paymentId);
};

/**
 * Issue refund
 * @param {string} paymentId - Razorpay payment ID
 * @param {number} amount - Refund amount in INR (partial or full)
 * @returns {object} Refund details
 */
const issueRefund = async (paymentId, amount) => {
    const razorpay = getRazorpayInstance();
    return await razorpay.payments.refund(paymentId, {
        amount: Math.round(amount * 100),
    });
};

module.exports = {
    createOrder,
    verifyPayment,
    fetchPayment,
    issueRefund,
};
