/**
 * Database Clear Script
 * Clears all data EXCEPT the admin user and business settings
 */
const pool = require('../config/db');

const clearDb = async () => {
    const client = await pool.connect();
    console.log('🧹 Clearing database (preserving admin)...');

    try {
        await client.query('BEGIN');

        // Disable triggers if necessary, but manual deletion order is safer

        // 1. Clear transactional data first (child tables)
        console.log('Deleting transactions and movements...');
        await client.query('DELETE FROM transaction_items');
        await client.query('DELETE FROM stock_movements');
        await client.query('DELETE FROM notifications');
        await client.query('DELETE FROM transactions');

        // 2. Clear inventory and entities
        console.log('Deleting inventory, customers, vendors...');
        await client.query('DELETE FROM inventory_items');
        await client.query('DELETE FROM customers');
        await client.query('DELETE FROM vendors');

        // 3. Clear users EXCEPT admin
        console.log('Deleting users (except admin)...');
        await client.query("DELETE FROM users WHERE username != 'admin'");

        // 4. Optionally clear other tables if they exist
        // await client.query('DELETE FROM ...'); 

        // Reset sequences (optional but good for clean start)
        // This requires knowing sequence names. Usually table_column_seq.
        // await client.query('ALTER SEQUENCE transactions_transaction_id_seq RESTART WITH 1');

        await client.query('COMMIT');
        console.log('\n✅ Database cleared successfully!');
        console.log('   - Admin user preserved');
        console.log('   - Business settings preserved');

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Clearing failed:', error.message);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
};

clearDb()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
