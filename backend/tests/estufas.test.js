const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
const { db, conferirBanco } = require('../test-support/banco-teste');
const app = require('../server');

const api = () => request(app);
const idsCriados = [];
const nome = () => 'Teste ' + randomUUID();
const base = '/api/estufas';

before(conferirBanco);

async function cadastrar(dados) {
  const resposta = await api().post(base).send(dados);
  if (resposta.status === 201 && resposta.body.id_estufa) {
    idsCriados.push(resposta.body.id_estufa);
  }
  assert.equal(resposta.status, 201, JSON.stringify(resposta.body));
  assert.ok(resposta.body.id_estufa);
  return resposta.body.id_estufa;
}

// Remove apenas as estufas criadas por esta suíte no banco de testes.
after(async () => {
  try {
    for (const id of idsCriados) {
      await db.query('DELETE FROM Estufa WHERE id_estufa = ?', [id]);
    }
  } finally {
    await db.end();
  }
});

test('Estufas: cadastra, lista, consulta, edita e alterna atividade', async () => {
  const entrada = { nome_estufa: nome(), detalhes_estufa: 'Lado norte' };
  const id = await cadastrar(entrada);

  const lista = await api().get(base).expect(200);
  assert.ok(lista.body.some(item => item.id_estufa === id));

  const detalhe = await api().get(base + '/' + id).expect(200);
  assert.equal(detalhe.body.estufa.nome_estufa, entrada.nome_estufa);
  assert.equal(detalhe.body.estufa.detalhes_estufa, entrada.detalhes_estufa);
  assert.equal(detalhe.body.estufa.ativo_estufa, 1);
  assert.equal(detalhe.body.cultivo_atual, null);
  assert.deepEqual(detalhe.body.historico, []);

  const alteracao = { nome_estufa: nome(), detalhes_estufa: 'Lado sul' };
  await api().put(base + '/' + id).send(alteracao).expect(200);
  const editada = await api().get(base + '/' + id).expect(200);
  assert.equal(editada.body.estufa.nome_estufa, alteracao.nome_estufa);
  assert.equal(editada.body.estufa.detalhes_estufa, alteracao.detalhes_estufa);

  for (const ativo of [0, 1]) {
    await api().patch(base + '/' + id + '/ativo').expect(200);
    const atual = await api().get(base + '/' + id).expect(200);
    assert.equal(atual.body.estufa.ativo_estufa, ativo);
  }
});

test('Estufas: detalhes são opcionais no cadastro', async () => {
  const id = await cadastrar({ nome_estufa: nome() });
  const detalhe = await api().get(base + '/' + id).expect(200);
  assert.equal(detalhe.body.estufa.detalhes_estufa, null);
});

test('Estufas: retorna 404 para consulta, edição e atividade inexistentes', async () => {
  await api().get(base + '/-1').expect(404);
  await api().put(base + '/-1').send({ nome_estufa: nome(), detalhes_estufa: null }).expect(404);
  await api().patch(base + '/-1/ativo').expect(404);
});

test('Estufas: edição sem detalhes limpa a descrição anterior', async () => {
  const id = await cadastrar({ nome_estufa: nome(), detalhes_estufa: 'Descrição inicial' });
  const nomeNovo = nome();
  await api().put(base + '/' + id).send({ nome_estufa: nomeNovo }).expect(200);
  const { body } = await api().get(base + '/' + id).expect(200);
  assert.equal(body.estufa.nome_estufa, nomeNovo);
  assert.equal(body.estufa.detalhes_estufa, null);
});

test('Estufas: exclusão remove uma estufa sem cultivo', async () => {
  const id = await cadastrar({ nome_estufa: nome() });
  await api().delete(base + '/' + id).expect(200);
  idsCriados.splice(idsCriados.indexOf(id), 1);
  await api().get(base + '/' + id).expect(404);
  await api().delete(base + '/' + id).expect(404);
});
