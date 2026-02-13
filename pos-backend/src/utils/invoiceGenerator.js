const pool = require('../config/db');

/**
 * Generate next invoice number
 * Format: INV-2024-000001
 */
const generateInvoiceNumber = async () => {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Get and increment the counter atomically
        const result = await client.query(`
      UPDATE business_settings 
      SET invoice_counter = invoice_counter + 1, updated_at = CURRENT_TIMESTAMP
      RETURNING invoice_prefix, invoice_counter
    `);

        if (result.rows.length === 0) {
            throw new Error('Business settings not found. Please run database seed first.');
        }

        const { invoice_prefix, invoice_counter } = result.rows[0];
        const year = new Date().getFullYear();
        const paddedCounter = String(invoice_counter).padStart(6, '0');
        const invoiceNumber = `${invoice_prefix}-${year}-${paddedCounter}`;

        await client.query('COMMIT');

        return invoiceNumber;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

/**
 * Generate purchase order number
 * Format: PO-2024-000001
 */
const generatePurchaseOrderNumber = async () => {
    const year = new Date().getFullYear();
    const result = await pool.query(
        'SELECT COUNT(*) as count FROM vendor_purchases WHERE EXTRACT(YEAR FROM created_at) = $1',
        [year]
    );
    const count = parseInt(result.rows[0].count) + 1;
    return `PO-${year}-${String(count).padStart(6, '0')}`;
};

module.exports = {
    generateInvoiceNumber,
    generatePurchaseOrderNumber,
};
