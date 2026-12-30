const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
const { db, conferirBanco } = require('../test-support/banco-teste');
const app = require('../server');

const api = () => request(app);
const nome = () => 'Teste ' + randomUUID();
const ids = { estufas: [], plantas: [], aplicacoes: [], cultivos: [] };
before(conferirBanco);

async function criar(rota, dados, chave, grupo) {
  const { body } = await api().post('/api/' + rota).send(dados).expect(201);
  assert.ok(body[chave]);
  ids[grupo].push(body[chave]);
  return body[chave];
}

after(async () => {
  try {
    for (const id of ids.cultivos) {
      await db.query('DELETE FROM Cultivo_Aplicacao WHERE id_cultivo = ?', [id]);
      await db.query('DELETE FROM Cultivo WHERE id_cultivo = ?', [id]);
    }
    for (const id of ids.aplicacoes) await db.query('DELETE FROM Aplicacao WHERE id_aplicacao = ?', [id]);
    for (const id of ids.plantas) await db.query('DELETE FROM Planta WHERE id_planta = ?', [id]);
    for (const id of ids.estufas) await db.query('DELETE FROM Estufa WHERE id_estufa = ?', [id]);
  } finally {
    await db.end();
  }
});

test('Estufa sem cultivo pode ser excluída', async () => {
  const id = await criar('estufas', { nome_estufa: nome() }, 'id_estufa', 'estufas');
  await api().delete('/api/estufas/' + id).expect(200);
  await api().get('/api/estufas/' + id).expect(404);
});

test('Cultivo: cria, vincula adubações, encerra e preserva histórico', async () => {
  const estufa = await criar('estufas', { nome_estufa: nome() }, 'id_estufa', 'estufas');
  const planta = await criar('plantas', { nome_planta: nome(), variedade: 'Teste' }, 'id_planta', 'plantas');
  const aplicacao = await criar('aplicacoes', {
    nome_planta_aplicada: nome(), dia_inicial: 0, dia_final: 20
  }, 'id_aplicacao', 'aplicacoes');
  const base = '/api/estufas/' + estufa + '/cultivos';
  const entrada = { id_planta: planta, tipo_plantio: 'muda', data_plantio: '2020-01-01' };
  const { body } = await api().post(base).send(entrada).expect(201);
  const cultivo = body.id_cultivo;
  ids.cultivos.push(cultivo);
  await api().post(base).send(entrada).expect(409);
  await api().delete('/api/estufas/' + estufa).expect(409);
  const rota = '/api/cultivos/' + cultivo;
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: [aplicacao, aplicacao] }).expect(400);
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: [aplicacao] }).expect(200);
  const consulta = await api().get(rota).expect(200);
  assert.equal(consulta.body.adubacao_em_uso.id_aplicacao, aplicacao);
  const detalhe = await api().get('/api/estufas/' + estufa).expect(200);
  assert.equal(detalhe.body.cultivo_atual.adubacao_em_uso.id_aplicacao, aplicacao);
  await api().post(rota + '/encerrar').expect(200);
  await api().post(rota + '/encerrar').expect(409);
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: [] }).expect(409);
  const historico = await api().get('/api/estufas/' + estufa).expect(200);
  assert.equal(historico.body.cultivo_atual, null);
  assert.equal(historico.body.historico[0].id_cultivo, cultivo);
});

test('Cultivo: substitui e remove vínculos sem alterar os mantidos', async () => {
  const estufa = await criar('estufas', { nome_estufa: nome() }, 'id_estufa', 'estufas');
  const planta = await criar('plantas', { nome_planta: nome(), variedade: 'Teste' }, 'id_planta', 'plantas');
  const adubacoes = [];
  for (let i = 0; i < 3; i++) {
    adubacoes.push(await criar('aplicacoes', {
      nome_planta_aplicada: nome(), dia_inicial: i * 10, dia_final: i * 10 + 9
    }, 'id_aplicacao', 'aplicacoes'));
  }
  const { body: criado } = await api().post('/api/estufas/' + estufa + '/cultivos')
    .send({ id_planta: planta, data_plantio: '2020-01-01' }).expect(201);
  ids.cultivos.push(criado.id_cultivo);
  const rota = '/api/cultivos/' + criado.id_cultivo;
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: adubacoes.slice(0, 2) }).expect(200);
  const antes = (await api().get(rota).expect(200)).body.adubacoes_do_cultivo;
  const mantida = antes.find(a => a.id_aplicacao === adubacoes[1]);
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: adubacoes.slice(1) }).expect(200);
  const depois = (await api().get(rota).expect(200)).body.adubacoes_do_cultivo;
  assert.deepEqual(depois.map(a => a.id_aplicacao).sort(), adubacoes.slice(1).sort());
  assert.equal(depois.find(a => a.id_aplicacao === adubacoes[1]).data_vinculo, mantida.data_vinculo);
  await api().put(rota + '/adubacoes').send({ ids_aplicacoes: [] }).expect(200);
  assert.deepEqual((await api().get(rota).expect(200)).body.adubacoes_do_cultivo, []);
});

test('Cultivo: planta inativa e estufa inexistente não aceitam novo plantio', async () => {
  const estufa = await criar('estufas', { nome_estufa: nome() }, 'id_estufa', 'estufas');
  const planta = await criar('plantas', { nome_planta: nome(), variedade: 'Teste' }, 'id_planta', 'plantas');
  const entrada = { id_planta: planta, data_plantio: '2020-01-01' };
  await api().post('/api/estufas/2147483647/cultivos').send(entrada).expect(404);
  await api().patch('/api/plantas/' + planta + '/ativo').expect(200);
  await api().post('/api/estufas/' + estufa + '/cultivos').send(entrada).expect(409);
});

test('Cultivo inexistente não pode ser encerrado ou receber adubações', async () => {
  await api().get('/api/cultivos/2147483647').expect(404);
  await api().post('/api/cultivos/2147483647/encerrar').expect(404);
  await api().put('/api/cultivos/2147483647/adubacoes').send({ ids_aplicacoes: [] }).expect(404);
});
