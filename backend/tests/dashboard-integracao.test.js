const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
const { db, conferirBanco } = require('../test-support/banco-teste');
const app = require('../server');

let estufa, planta, cultivo, hoje;
const api = () => request(app);

before(async () => {
  await conferirBanco();
  hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const anterior = new Date(hoje + 'T00:00:00Z');
  anterior.setUTCDate(anterior.getUTCDate() - 31);
  estufa = (await api().post('/api/estufas').send({ nome_estufa: 'Teste ' + randomUUID() }).expect(201)).body.id_estufa;
  planta = (await api().post('/api/plantas').send({
    nome_planta: 'Teste ' + randomUUID(), variedade: 'Teste'
  }).expect(201)).body.id_planta;
  cultivo = (await api().post('/api/estufas/' + estufa + '/cultivos')
    .send({ id_planta: planta, data_plantio: anterior.toISOString().slice(0, 10) }).expect(201)).body.id_cultivo;
  for (const [data_saida, quantidade_saida] of [[anterior.toISOString().slice(0, 10), 2], [hoje, 3]]) {
    await api().post('/api/saidas').send({
      id_estufa: estufa, quantidade_saida, valor_saida: quantidade_saida * 40,
      destinatario: 'Cliente de teste', data_saida
    }).expect(201);
  }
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

test('Dashboard no banco retorna planta e tendência da estufa', async () => {
  const { body } = await api().get('/api/dashboard').expect(200);
  const item = body.estufas.find(e => e.id_estufa === estufa);
  assert.ok(item);
  assert.ok(item.nome_planta);
  assert.equal(item.caixas_atual, 3);
  assert.equal(item.caixas_anterior, 2);
  assert.equal(item.tendencia, 'subindo');
});

test('Dashboard no banco soma caixas e completa os meses da estufa', async () => {
  const { body } = await api().get('/api/dashboard').expect(200);
  const serie = body.serie.filter(e => e.id_estufa === estufa);
  assert.equal(serie.length, 12);
  assert.equal(serie.reduce((total, e) => total + e.caixas, 0), 5);
  assert.equal(serie.find(e => e.mes === hoje.slice(0, 7)).caixas, 3);
});
