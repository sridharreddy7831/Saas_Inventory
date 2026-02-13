const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  min: parseInt(process.env.DB_POOL_MIN) || 2,
  max: parseInt(process.env.DB_POOL_MAX) || 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => {
  console.log('📦 PostgreSQL pool connection established');
});

pool.on('error', (err) => {
  console.error('❌ Unexpected error on idle PostgreSQL client:', err);
});

// Test connection on startup
pool.connect()
  .then((client) => {
    console.log('✅ PostgreSQL Connected Successfully');
    client.release();
  })
  .catch((err) => console.error('❌ Database Connection Error:', err.message));

module.exports = pool;
