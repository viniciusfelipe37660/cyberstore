require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 60000,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// DEBUG TEMPORÁRIO
console.log('>>> Conectando em:', {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  database: process.env.DB_NAME,
});

pool.query('SELECT DATABASE() AS db, @@port AS port, @@hostname AS host')
  .then(([rows]) => console.log('>>> Confirmado pelo MySQL:', rows[0]))
  .catch(err => console.error('>>> ERRO ao verificar conexão:', err));

module.exports = pool;