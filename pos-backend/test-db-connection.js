const pool = require('./src/config/db');

async function testConnection() {
    try {
        const client = await pool.connect();
        console.log('CONNECTED_SUCCESSFULLY');
        client.release();
        process.exit(0);
    } catch (err) {
        console.error('CONNECTION_FAILED:', err.message);
        process.exit(1);
    }
}

testConnection();
