const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
const { db, conferirBanco } = require('../test-support/banco-teste');
const app = require('../server');

let estufa;
let planta;
let cultivo;
const api = () => request(app);

before(async () => {
  await conferirBanco();
  const nome = () => 'Teste ' + randomUUID();
  estufa = (await api().post('/api/estufas').send({ nome_estufa: nome() }).expect(201)).body.id_estufa;
  planta = (await api().post('/api/plantas').send({
    nome_planta: nome(), variedade: 'Teste'
  }).expect(201)).body.id_planta;
  cultivo = (await api().post('/api/estufas/' + estufa + '/cultivos').send({
    id_planta: planta, data_plantio: '2020-01-01'
  }).expect(201)).body.id_cultivo;
});

after(async () => {
  try {
    if (cultivo) {
      await db.query('DELETE FROM Saida WHERE id_cultivo = ?', [cultivo]);
      await db.query('DELETE FROM Cultivo WHERE id_cultivo = ?', [cultivo]);
    }
    if (planta) await db.query('DELETE FROM Planta WHERE id_planta = ?', [planta]);
    if (estufa) await db.query('DELETE FROM Estufa WHERE id_estufa = ?', [estufa]);
  } finally {
    await db.end();
  }
});

test('Saídas: registra, lista e mantém histórico após encerramento', async () => {
  const dados = { id_estufa: estufa, quantidade_saida: 3, valor_saida: 120, destinatario: 'Cliente' };
  const historico = '/api/cultivos/' + cultivo + '/saidas';
  assert.deepEqual((await api().get(historico).expect(200)).body.saidas, []);
  await api().post('/api/saidas').send({ ...dados, quantidade_saida: 1.5 }).expect(400);
  const { body } = await api().post('/api/saidas').send(dados).expect(201);
  assert.equal(body.id_cultivo, cultivo);
  assert.match(body.data_saida, /^\d{4}-\d{2}-\d{2}$/);
  const recentes = (await api().get('/api/saidas?limite=5').expect(200)).body.saidas;
  const saida = recentes.find(item => item.id_saida === body.id_saida);
  assert.ok(saida);
  assert.equal(saida.id_estufa, estufa);
  assert.equal(saida.id_planta, planta);
  await api().get('/api/saidas?limite=0').expect(400);
  await api().post('/api/cultivos/' + cultivo + '/encerrar').expect(200);
  await api().post('/api/saidas').send(dados).expect(409);
  assert.equal((await api().get(historico).expect(200)).body.saidas.length, 1);
});

test('Histórico de cultivo inexistente retorna 404', async () => {
  await api().get('/api/cultivos/2147483647/saidas').expect(404);
});

test('Saídas: estufa inexistente retorna 404', async () => {
  await api().post('/api/saidas').send({
    id_estufa: 2147483647, quantidade_saida: 1, valor_saida: 40, destinatario: 'Cliente'
  }).expect(404);
});

test('Saídas: histórico ordenado e limite de listagem', async () => {
  let e, p, c;
  try {
    e = (await api().post('/api/estufas').send({ nome_estufa: 'Teste ' + randomUUID() }).expect(201)).body.id_estufa;
    p = (await api().post('/api/plantas').send({ nome_planta: 'Teste ' + randomUUID(), variedade: 'Teste' }).expect(201)).body.id_planta;
    c = (await api().post('/api/estufas/' + e + '/cultivos')
      .send({ id_planta: p, data_plantio: '2020-01-01' }).expect(201)).body.id_cultivo;
    const base = '/api/cultivos/' + c + '/saidas';
    assert.deepEqual((await api().get(base).expect(200)).body.saidas, []);
    const ids = [];
    for (const data_saida of ['2020-02-01', '2020-02-03', '2020-02-03']) {
      const { body } = await api().post('/api/saidas').send({
        id_estufa: e, quantidade_saida: 2, valor_saida: 80, destinatario: 'Cliente', data_saida
      }).expect(201);
      ids.push(body.id_saida);
    }
    const historico = (await api().get(base).expect(200)).body.saidas;
    assert.deepEqual(historico.map(s => s.id_saida), ids.slice().reverse());
    const recentes = (await api().get('/api/saidas?limite=1').expect(200)).body.saidas;
    assert.equal(recentes.length, 1);
    await api().post('/api/cultivos/' + c + '/encerrar').expect(200);
    assert.equal((await api().get(base).expect(200)).body.saidas.length, 3);
  } finally {
    if (c) {
      await db.query('DELETE FROM Saida WHERE id_cultivo = ?', [c]);
      await db.query('DELETE FROM Cultivo WHERE id_cultivo = ?', [c]);
    }
    if (p) await db.query('DELETE FROM Planta WHERE id_planta = ?', [p]);
    if (e) await db.query('DELETE FROM Estufa WHERE id_estufa = ?', [e]);
  }
});
