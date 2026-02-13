const pool = require('../config/db');

const migrate = async () => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        console.log('🔄 Updating payment_method enum constraint...');

        // Drop existing constraint
        await client.query(`
            ALTER TABLE transactions 
            DROP CONSTRAINT IF EXISTS transactions_payment_method_check
        `);

        // Add new constraint with 'bank_transfer'
        await client.query(`
            ALTER TABLE transactions 
            ADD CONSTRAINT transactions_payment_method_check 
            CHECK (payment_method IN ('cash', 'card', 'upi', 'razorpay', 'mixed', 'bank_transfer'))
        `);

        console.log('✅ Constraint updated successfully');
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Migration failed:', error.message);
    } finally {
        client.release();
        process.exit(0);
    }
};

migrate();
