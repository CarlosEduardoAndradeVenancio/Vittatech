const path = require('node:path');

// Carrega o ambiente de teste antes de importar o pool.
const configuracao = require('dotenv').config({
  path: path.join(__dirname, '..', '.env.test'),
  override: true,
  quiet: true
});

if (configuracao.error) throw configuracao.error;
if (configuracao.parsed?.DB_NAME !== 'estufa_db_teste') {
  throw new Error('O .env.test precisa apontar para estufa_db_teste.');
}

const db = require('../db');

async function conferirBanco() {
  const [linhas] = await db.query('SELECT DATABASE() AS banco');
  if (linhas[0].banco !== 'estufa_db_teste') {
    throw new Error('A conexão não está usando estufa_db_teste.');
  }
}

module.exports = { db, conferirBanco };
