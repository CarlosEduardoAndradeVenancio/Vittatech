require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./db');
const estufas = require('./routes/estufas');           //estufas
const plantas = require('./routes/plantas');           //plantas
const aplicacoes = require('./routes/aplicacoes');     //aplicacoes
const cultivos = require('./routes/cultivos');         //cultivos
const saidas = require('./routes/saida');              //saidas
const dashboard = require('./routes/dashboard');       //dashboard
const autenticacao = require('./routes/autenticacao'); //autenticacao

const erros = require('./middlewares/erros');             //ERROS
const autenticar = require('./middlewares/autenticacao'); //Autenticação

const app = express();
app.use(express.json());
app.use('/api/saidas', saidas);          // saidas
app.use('/api/auth', autenticacao);      // autenticacao

app.use('/api/autenticar', autenticar);  // Autenticação

app.use('/api/estufas', estufas);        // estufa
app.use('/api/plantas', plantas);        // plantas
app.use('/api/aplicacoes', aplicacoes);  // aplicacoes
app.use('/api/cultivos', cultivos);      // cultivos
app.use('/api/dashboard', dashboard);    // dashboard

// Rota de teste: confere se o servidor e o banco estão funcionando
app.get('/api/saude', async (req, res, next) => {
  try {
    const [linhas] = await db.query('SELECT COUNT(*) AS total FROM Estufa');
    res.json({ servidor: 'ok', banco: 'ok', estufas: linhas[0].total });
  } catch (erro) {
    return next(erro);
  }
});


// Entrega as telas (a pasta frontend)
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use(erros);                          // ERROS

/* const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Vittatech rodando em http://localhost:${PORT}`);
}); */

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Vittatech rodando na porta ${PORT}`);
  });
}

module.exports = app;
