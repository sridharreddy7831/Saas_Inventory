/**
 * Migration: Add current_session_id to users table for single-session enforcement.
 */
const pool = require('../config/db');

const up = async () => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        console.log('Adding current_session_id column to users table...');

        // Add column if not exists
        await client.query(`
            ALTER TABLE users 
            ADD COLUMN IF NOT EXISTS current_session_id TEXT;
        `);

        // Index for performance (optional but good)
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_users_session_id ON users(current_session_id);
        `);

        await client.query('COMMIT');
        console.log('✅ Migration successful: Added session tracking.');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', error.message);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
};

up().then(() => process.exit(0)).catch(() => process.exit(1));
