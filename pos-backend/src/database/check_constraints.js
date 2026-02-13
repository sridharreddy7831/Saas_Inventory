const pool = require('../config/db');

const check = async () => {
    const client = await pool.connect();
    try {
        const res = await client.query(`
      SELECT conname, pg_get_constraintdef(oid) 
      FROM pg_constraint 
      WHERE conrelid = 'transactions'::regclass 
      AND contype = 'c';
    `);
        console.log('Constraints:', JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        client.release();
        process.exit(0);
    }
};

check();
