require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  decimalNumbers: true,

});

  //O evento 'connection' dispara sempre que uma nova conexão é criada no pool
   pool.on('connection', (connection) => {
    connection.query("SET time_zone = '-03:00'");
  });

module.exports = pool;