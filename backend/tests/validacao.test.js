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
app.use('/api/cultivos', require('../routes/cultivos'));
app.use('/api/saidas', require('../routes/saida'));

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

const saidaValida = { id_estufa: 1, quantidade_saida: 3, valor_saida: 120, destinatario: 'Cliente', data_saida: '2026-02-10' };
for (const [nome, alteracao] of [
  ['estufa ausente', { id_estufa: null }],
  ['estufa zero', { id_estufa: 0 }],
  ['quantidade negativa', { quantidade_saida: -1 }],
  ['quantidade fracionada', { quantidade_saida: 1.5 }],
  ['valor zero', { valor_saida: 0 }],
  ['valor em texto', { valor_saida: '120' }],
  ['destinatário vazio', { destinatario: '  ' }],
  ['destinatário longo', { destinatario: 'a'.repeat(201) }],
  ['data inexistente', { data_saida: '2026-02-30' }],
  ['formato de data inválido', { data_saida: '10/02/2026' }]
]) {
  test('Saída rejeita ' + nome, async () => {
    await request(app).post('/api/saidas').send({ ...saidaValida, ...alteracao }).expect(400);
  });
}

for (const limite of ['0', '101', '-1', '1.5', 'abc']) {
  test('Listagem de saídas rejeita limite ' + limite, async () => {
    await request(app).get('/api/saidas').query({ limite }).expect(400);
  });
}

for (const id of ['0', '-1', 'abc', '1.5']) {
  test('Histórico rejeita ID de cultivo ' + id, async () => {
    await request(app).get('/api/cultivos/' + id + '/saidas').expect(400);
  });
}

for (const [nome, alteracao] of [
  ['planta inválida', { id_planta: 0 }],
  ['tipo inválido', { tipo_plantio: 'outro' }],
  ['investimento negativo', { valor_investimento: -1 }],
  ['data inexistente', { data_plantio: '2026-02-30' }],
  ['data sem formato', { data_plantio: '10/02/2026' }]
]) {
  test('Cultivo rejeita ' + nome, async () => {
    await request(app).post('/api/estufas/1/cultivos')
      .send({ id_planta: 1, data_plantio: '2026-02-10', ...alteracao }).expect(400);
  });
}

for (const ids of [null, '1', [0], [-1], [1.5], ['1'], [1, 1]]) {
  test('Vínculo de adubações rejeita ' + JSON.stringify(ids), async () => {
    await request(app).put('/api/cultivos/1/adubacoes').send({ ids_aplicacoes: ids }).expect(400);
  });
}
