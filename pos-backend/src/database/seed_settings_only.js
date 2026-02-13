const pool = require('../config/db');

const seedSettings = async () => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Check if settings exist
        const settingsExist = await client.query('SELECT setting_id FROM business_settings LIMIT 1');

        if (settingsExist.rows.length === 0) {
            await client.query(`
        INSERT INTO business_settings (shop_name, shop_address, gst_number, gst_rate, state_code, email, phone, invoice_prefix)
        VALUES (
          $1, 
          'Shop Address, City, State - Pincode', 
          $2, 
          18.00, 
          $3,
          'shop@example.com',
          '9876543210',
          'INV'
        )
      `, [
                process.env.BUSINESS_NAME || 'My POS Shop',
                process.env.BUSINESS_GST || '27XXXXX1234X1ZX',
                process.env.BUSINESS_STATE_CODE || '27'
            ]);
            console.log('✅ Business settings created');
        } else {
            console.log('ℹ️ Business settings already exist, skipping...');
        }

        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Failed:', err);
    } finally {
        client.release();
        // pool.end(); // Don't end pool if reused? No, script ends. 
        process.exit(0);
    }
};

seedSettings();
