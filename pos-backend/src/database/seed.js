/**
 * Database Seed Script
 * Creates initial admin user and business settings
 */
const pool = require('../config/db');
const bcrypt = require('bcrypt');

const seed = async () => {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        console.log('🌱 Seeding database...\n');

        // 1. Create Admin User
        const adminExists = await client.query(
            "SELECT user_id FROM users WHERE username = 'admin'"
        );

        if (adminExists.rows.length === 0) {
            const hashedPassword = await bcrypt.hash('admin123', 12);
            await client.query(`
        INSERT INTO users (username, email, password_hash, full_name, role)
        VALUES ('admin', 'admin@posapp.com', $1, 'System Administrator', 'admin')
      `, [hashedPassword]);
            console.log('✅ Admin user created (username: admin, password: admin123)');
        } else {
            console.log('ℹ️ Admin user already exists, skipping...');
        }

        // 2. Create Business Settings
        const settingsExist = await client.query(
            'SELECT setting_id FROM business_settings LIMIT 1'
        );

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

        // 3. Create Sample Cashier
        const cashierExists = await client.query(
            "SELECT user_id FROM users WHERE username = 'cashier1'"
        );

        if (cashierExists.rows.length === 0) {
            const hashedPassword = await bcrypt.hash('cashier123', 12);
            await client.query(`
        INSERT INTO users (username, email, password_hash, full_name, role)
        VALUES ('cashier1', 'cashier1@posapp.com', $1, 'Default Cashier', 'cashier')
      `, [hashedPassword]);
            console.log('✅ Sample cashier created (username: cashier1, password: cashier123)');
        } else {
            console.log('ℹ️ Sample cashier already exists, skipping...');
        }

        // 4. Create Sample Manager
        const managerExists = await client.query(
            "SELECT user_id FROM users WHERE username = 'manager1'"
        );

        if (managerExists.rows.length === 0) {
            const hashedPassword = await bcrypt.hash('manager123', 12);
            await client.query(`
        INSERT INTO users (username, email, password_hash, full_name, role)
        VALUES ('manager1', 'manager1@posapp.com', $1, 'Default Manager', 'manager')
      `, [hashedPassword]);
            console.log('✅ Sample manager created (username: manager1, password: manager123)');
        } else {
            console.log('ℹ️ Sample manager already exists, skipping...');
        }

        await client.query('COMMIT');
        console.log('\n✅ Database seeding completed successfully!');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Seeding failed:', error.message);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
};

seed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
