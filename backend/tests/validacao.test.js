const { test } = require('node:test');
const express = require('express');
const request = require('supertest');

// Estas rotas devem rejeitar os dados antes de consultar o banco.
const caminhoDb = require.resolve('../db');
require.cache[caminhoDb] = {
  id: caminhoDb,
  filename: caminhoDb,
  loaded: true,
  exports: { query: async () => { throw new Error('Consulta inesperada no teste de validação'); } }
};

const app = express();
app.use(express.json());
app.use('/api/plantas', require('../routes/plantas'));
app.use('/api/aplicacoes', require('../routes/aplicacoes'));
app.use('/api/estufas', require('../routes/estufas'));

const casos = [
  {
    rota: '/api/estufas',
    dados: [{}, { nome_estufa: ' ' }, { nome_estufa: 12 },
      { nome_estufa: 'Estufa 1', detalhes_estufa: 12 }]
  },
  {
    rota: '/api/plantas',
    dados: [
      {}, { nome_planta: ' ', variedade: 'Italiano' },
      { nome_planta: 'Tomate' }, { nome_planta: 12, variedade: 'X' },
      { nome_planta: 'Tomate', variedade: 'X', detalhes_planta: 12 }
    ]
  },
  {
    rota: '/api/aplicacoes',
    dados: [
      {}, { nome_planta_aplicada: ' ', dia_inicial: 0, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: -1, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 20, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 20, dia_final: 10 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: '0', dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 0, dia_final: 1.5 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 0, dia_final: 20, detalhes_aplicacao: 12 }
    ]
  }
];

for (const { rota, dados } of casos) {
  for (const [indice, body] of dados.entries()) {
    test(rota + ': cadastro e edição inválidos, caso ' + (indice + 1), async () => {
      await request(app).post(rota).send(body).expect(400);
      await request(app).put(rota + '/1').send(body).expect(400);
    });
  }
}
