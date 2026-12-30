const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const db = require('../db');
const dashboard = require('../routes/dashboard');

test('Dashboard reúne indicadores, meses sem saídas e tendências', async t => {
  t.mock.method(db, 'query', async (sql, parametros) => {
    if (sql.includes('AS receita')) {
      assert.match(parametros[0], /^\d{4}-\d{2}-01$/);
      return [[{ receita: '120.00', caixas: '3' }]];
    }
    if (sql.includes('COUNT(*)')) return [[{ total: 5 }]];
    if (sql.includes('DATE_FORMAT')) {
      return [[{ id_estufa: 1, nome_estufa: 'Estufa 1', mes: parametros[0].slice(0, 7), caixas: '3' }]];
    }
    if (sql.includes('AS caixas_atual')) return [[
      { id_estufa: 1, nome_estufa: 'Estufa 1', caixas_atual: '111', caixas_anterior: '100' },
      { id_estufa: 2, nome_estufa: 'Estufa 2', caixas_atual: '90', caixas_anterior: '100' },
      { id_estufa: 3, nome_estufa: 'Estufa 3', caixas_atual: '0', caixas_anterior: '0' },
      { id_estufa: 4, nome_estufa: 'Estufa 4', caixas_atual: '2', caixas_anterior: '0' },
      { id_estufa: 5, nome_estufa: 'Estufa 5', caixas_atual: '89', caixas_anterior: '100' }
    ]];
    if (sql.includes('LIMIT 5')) return [[{ id_saida: 1 }]];
    throw new Error('Consulta inesperada');
  });
  const app = express();
  app.use('/api/dashboard', dashboard);
  const { body } = await request(app).get('/api/dashboard').expect(200);
  assert.equal(body.receita_mes, 120);
  assert.equal(body.caixas_mes, 3);
  assert.equal(body.estufas_ativas, 5);
  assert.equal(body.meses.length, 12);
  assert.equal(body.serie.length, 60);
  assert.equal(body.serie[0].caixas, 3);
  assert.equal(body.serie[1].caixas, 0);
  assert.deepEqual(body.estufas.map(e => e.tendencia), ['subindo', 'estável', 'estável', 'subindo', 'caindo']);
  assert.equal(body.ultimas_saidas[0].id_saida, 1);
});

function criarApp() {
  const app = express();
  app.use('/api/dashboard', dashboard);
  app.use((erro, req, res, next) => res.status(500).json({ erro: 'Falha na consulta' }));
  return app;
}

function simularConsultas(t, { estufas = [], serie = [], recentes = [], resumo = {}, total = 0 } = {}) {
  return t.mock.method(db, 'query', async (sql, parametros) => {
    if (sql.includes('AS receita')) return [[{ receita: resumo.receita ?? 0, caixas: resumo.caixas ?? 0 }]];
    if (sql.includes('COUNT(*)')) return [[{ total }]];
    if (sql.includes('DATE_FORMAT')) return [typeof serie === 'function' ? serie(parametros) : serie];
    if (sql.includes('AS caixas_atual')) return [estufas];
    if (sql.includes('LIMIT 5')) return [recentes];
    throw new Error('Consulta inesperada');
  });
}

test('Dashboard vazio retorna zeros e listas vazias', async t => {
  simularConsultas(t);
  const { body } = await request(criarApp()).get('/api/dashboard').expect(200);
  assert.equal(body.receita_mes, 0);
  assert.equal(body.caixas_mes, 0);
  assert.equal(body.estufas_ativas, 0);
  assert.equal(body.meses.length, 12);
  assert.deepEqual(body.serie, []);
  assert.deepEqual(body.estufas, []);
  assert.deepEqual(body.ultimas_saidas, []);
});

test('Tendência respeita os limites de 10% e o período anterior zerado', async t => {
  const valores = [[110, 100], [111, 100], [90, 100], [89, 100], [0, 0], [1, 0], [0, 10]];
  simularConsultas(t, {
    estufas: valores.map(([atual, anterior], i) => ({
      id_estufa: i + 1, caixas_atual: String(atual), caixas_anterior: String(anterior)
    })),
    total: valores.length
  });
  const { body } = await request(criarApp()).get('/api/dashboard').expect(200);
  assert.deepEqual(body.estufas.map(e => e.tendencia),
    ['estável', 'subindo', 'estável', 'caindo', 'estável', 'subindo', 'caindo']);
});

test('Série preenche lacunas e preserva os dados de estufas inativas com histórico', async t => {
  const consulta = simularConsultas(t, {
    estufas: [{ id_estufa: 2, nome_estufa: 'Ativa', caixas_atual: 0, caixas_anterior: 0 }],
    serie: parametros => [{ id_estufa: 1, nome_estufa: 'Antiga', mes: parametros[0].slice(0, 7), caixas: '8' }],
    total: 1
  });
  const { body } = await request(criarApp()).get('/api/dashboard').expect(200);
  const inicio = consulta.mock.calls.find(c => c.arguments[0].includes('DATE_FORMAT')).arguments[1][0];
  const mesInicial = inicio.slice(0, 7);
  assert.equal(body.serie.length, 24);
  assert.equal(body.serie.filter(e => e.id_estufa === 2 && e.caixas === 0).length, 12);
  assert.equal(body.serie.find(e => e.id_estufa === 1 && e.mes === mesInicial).caixas, 8);
  assert.equal(body.meses[11], body.mes);
  for (let i = 1; i < body.meses.length; i++) assert.ok(body.meses[i] > body.meses[i - 1]);
});

test('Consultas usam dois períodos consecutivos de 30 dias', async t => {
  const consulta = simularConsultas(t);
  await request(criarApp()).get('/api/dashboard').expect(200);
  const parametros = consulta.mock.calls.find(c => c.arguments[0].includes('AS caixas_atual')).arguments[1];
  const [atual, atualRepetido, anterior, fim] = parametros;
  const dias = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
  assert.equal(atual, atualRepetido);
  assert.equal(dias(anterior, atual), 30);
  assert.equal(dias(atual, fim), 30);
});

test('Falha de consulta é encaminhada ao tratamento de erros', async t => {
  t.mock.method(db, 'query', async () => { throw new Error('Banco indisponível'); });
  const { body } = await request(criarApp()).get('/api/dashboard').expect(500);
  assert.equal(body.erro, 'Falha na consulta');
});
