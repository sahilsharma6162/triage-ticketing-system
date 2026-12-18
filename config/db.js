const { Pool } = require('pg');
require('dotenv').config();

const dbHost = process.env.DB_HOST || '127.0.0.1';
const dbPort = parseInt(process.env.DB_PORT || '5432', 10);
const dbUser = process.env.DB_USER || 'postgres';
const dbPassword = process.env.DB_PASSWORD || '';
const dbName = process.env.DB_NAME || 'ticket_triage';

const pool = new Pool({
  host: dbHost,
  port: dbPort,
  user: dbUser,
  password: dbPassword,
  database: dbName,
  connectionTimeoutMillis: 5000,
  statement_timeout: 15000,
});


pool.on('error',error=>console.error('Idle PostgreSQL connection failed',error.code));
module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
