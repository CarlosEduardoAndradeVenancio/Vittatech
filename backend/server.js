require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');
const estufas = require('./routes/estufas');        //estufas
const plantas = require('./routes/plantas');        //plantas
const adubos  = require('./routes/adubos');         //adubos
const aplicacoes = require('./routes/aplicacoes');  //aplicacoes
const cultivos = require('./routes/cultivos');      //cultivos

const app = express();
app.use(express.json());
app.use('/api/estufas', estufas);        // estufa
app.use('/api/plantas', plantas);        // plantas
app.use('/api/adubos', adubos);          // adubos
app.use('/api/aplicacoes', aplicacoes);  // aplicacoes
app.use('/api/cultivos', cultivos);      // cultivos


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