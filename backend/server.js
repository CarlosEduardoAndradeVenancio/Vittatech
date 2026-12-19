require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
app.use(express.json());

// Rota de teste: confere se o servidor e o banco estão funcionando
app.get('/api/saude', async (req, res) => {
  try {
    const [linhas] = await db.query('SELECT COUNT(*) AS total FROM Estufa');
    res.json({ servidor: 'ok', banco: 'ok', estufas: linhas[0].total });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ servidor: 'ok', banco: 'erro' });
  }
});

// Entrega as telas (a pasta frontend)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Vittatech rodando em http://localhost:${PORT}`);
});