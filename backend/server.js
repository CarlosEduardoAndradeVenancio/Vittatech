require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');

// Rotas
const autenticacao = require('./routes/autenticacao');
const estufas = require('./routes/estufas');
const plantas = require('./routes/plantas');
const aplicacoes = require('./routes/aplicacoes');
const cultivos = require('./routes/cultivos');
const saidas = require('./routes/saida');
const dashboard = require('./routes/dashboard');

// Middlewares
const autenticar = require('./middlewares/autenticacao');
const erros = require('./middlewares/erros');

const app = express();
app.use(express.json());

// ---------- Rotas livres ----------
app.use('/api/auth', autenticacao);

// Rota de teste: confere se o servidor e o banco estão funcionando
app.get('/api/saude', async (req, res, next) => {
  try {
    const [linhas] = await db.query('SELECT COUNT(*) AS total FROM Estufa');
    res.json({ servidor: 'ok', banco: 'ok', estufas: linhas[0].total });
  } catch (erro) {
    return next(erro);
  }
});

// ---------- Porteiro: daqui pra baixo, /api exige token ----------
app.use('/api', autenticar);

app.use('/api/estufas', estufas);
app.use('/api/plantas', plantas);
app.use('/api/aplicacoes', aplicacoes);
app.use('/api/cultivos', cultivos);
app.use('/api/saidas', saidas);
app.use('/api/dashboard', dashboard);

// Entrega as telas (a pasta frontend)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Tratamento de erros (sempre por último)
app.use(erros);

// Só liga o servidor quando o arquivo é executado direto (os testes apenas importam o app)
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Vittatech rodando na porta ${PORT}`);
  });
}

module.exports = app;