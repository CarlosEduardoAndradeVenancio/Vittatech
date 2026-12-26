const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
const { db, conferirBanco } = require('../test-support/banco-teste');
const app = require('../server');

const registros = {
  Saida: [], Cultivo_Aplicacao: [], Cultivo: [],
  Aplicacao: [], Planta: [], Estufa: []
};
const chaves = {
  Saida: 'id_saida', Cultivo: 'id_cultivo', Aplicacao: 'id_aplicacao',
  Planta: 'id_planta', Estufa: 'id_estufa'
};
const api = () => request(app);
const nome = () => 'Teste ' + randomUUID();

async function cadastrar(plural, tabela, dados) {
  const resposta = await api().post('/api/' + plural).send(dados).expect(201);
  const id = resposta.body[chaves[tabela]];
  assert.ok(id);
  registros[tabela].push(id);
  return id;
}

async function aplicacao() {
  return cadastrar('aplicacoes', 'Aplicacao', {
    nome_planta_aplicada: nome(), dia_inicial: 0, dia_final: 20
  });
}

async function inserir(tabela, sql, valores) {
  const [resultado] = await db.query(sql, valores);
  registros[tabela].push(resultado.insertId);
  return resultado.insertId;
}

async function criarCultivo(encerrado = false) {
  const planta = await cadastrar('plantas', 'Planta', {
    nome_planta: nome(), variedade: 'Teste'
  });
  const estufa = await inserir('Estufa',
    'INSERT INTO Estufa (nome_estufa) VALUES (?)', [nome()]);
  const cultivo = await inserir('Cultivo',
    'INSERT INTO Cultivo (id_estufa, id_planta, data_plantio, data_fim) VALUES (?, ?, DATE_SUB(CURDATE(), INTERVAL 10 DAY), ' +
    (encerrado ? 'CURDATE()' : 'NULL') + ')', [estufa, planta]);
  return { planta, estufa, cultivo };
}

// Só remove IDs criados por esta suíte, começando pelos registros dependentes.
after(async () => {
  try {
    for (const tabela of ['Saida', 'Cultivo_Aplicacao', 'Cultivo', 'Aplicacao', 'Planta', 'Estufa']) {
      for (const id of registros[tabela]) {
        const coluna = tabela === 'Cultivo_Aplicacao' ? 'id_cultivo' : chaves[tabela];
        await db.query('DELETE FROM ' + tabela + ' WHERE ' + coluna + ' = ?', [id]);
      }
    }
  } finally {
    await db.end();
  }
});

before(conferirBanco);

test('Saúde informa servidor e banco disponíveis', async () => {
  const { body } = await api().get('/api/saude').expect(200);
  assert.equal(body.servidor, 'ok');
  assert.equal(body.banco, 'ok');
  assert.ok(Number.isFinite(Number(body.estufas)));
});

for (const caso of [
  {
    plural: 'plantas', tabela: 'Planta', campo: 'nome_planta',
    dados: () => ({ nome_planta: nome(), variedade: 'Italiano', detalhes_planta: 'Inicial' }),
    alteracao: { nome_planta: 'Planta editada', variedade: 'Cereja', detalhes_planta: 'Alterado' },
    invalidos: [{}, { nome_planta: ' ', variedade: 'X' },
      { nome_planta: 'Tomate' }, { nome_planta: 123, variedade: 'X' },
      { nome_planta: 'Tomate', variedade: 'X', detalhes_planta: 123 }]
  },
  {
    plural: 'aplicacoes', tabela: 'Aplicacao', campo: 'nome_planta_aplicada',
    dados: () => ({ nome_planta_aplicada: nome(), dia_inicial: 0, dia_final: 20 }),
    alteracao: { nome_planta_aplicada: 'Aplicação editada', dia_inicial: 21, dia_final: 60, detalhes_aplicacao: 'Alterado' },
    invalidos: [{}, { nome_planta_aplicada: ' ', dia_inicial: 0, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: -1, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 20, dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 20, dia_final: 10 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: '0', dia_final: 20 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 0, dia_final: 1.5 },
      { nome_planta_aplicada: 'Tomate', dia_inicial: 0, dia_final: 20, detalhes_aplicacao: 123 }]
  }
]) {
  const { plural, tabela, campo, dados, alteracao, invalidos } = caso;
  const base = '/api/' + plural;
  const chave = chaves[tabela];

  test(plural + ': rejeita dados inválidos no cadastro e na edição', async () => {
    for (const invalido of invalidos) {
      await api().post(base).send(invalido).expect(400);
      await api().put(base + '/1').send(invalido).expect(400);
    }
  });

  test(plural + ': retorna 404 para ID inexistente', async () => {
    await api().get(base + '/-1').expect(404);
    await api().put(base + '/-1').send(dados()).expect(404);
    await api().patch(base + '/-1/ativo').expect(404);
    await api().delete(base + '/-1').expect(404);
  });

  test(plural + ': cadastra, lista, consulta, edita, alterna e exclui', async () => {
    const entrada = dados();
    const id = await cadastrar(plural, tabela, entrada);
    const lista = await api().get(base).expect(200);
    assert.ok(Array.isArray(lista.body));
    assert.ok(lista.body.some(item => item[chave] === id));
    const detalhe = await api().get(base + '/' + id).expect(200);
    assert.equal(detalhe.body[campo], entrada[campo]);
    assert.equal(detalhe.body['ativo_' + (tabela === 'Planta' ? 'planta' : 'aplicacao')], 1);
    await api().put(base + '/' + id).send(alteracao).expect(200);
    const editado = await api().get(base + '/' + id).expect(200);
    for (const [key, value] of Object.entries(alteracao)) assert.equal(editado.body[key], value);
    const ativo = tabela === 'Planta' ? 'ativo_planta' : 'ativo_aplicacao';
    for (const esperado of [0, 1]) {
      await api().patch(base + '/' + id + '/ativo').expect(200);
      const atual = await api().get(base + '/' + id).expect(200);
      assert.equal(atual.body[ativo], esperado);
    }
    await api().delete(base + '/' + id).expect(200);
    await api().get(base + '/' + id).expect(404);
    registros[tabela] = registros[tabela].filter(item => item !== id);
  });
}

test('Planta e aplicação vinculadas ao cultivo não podem ser excluídas', async () => {
  const { planta, cultivo } = await criarCultivo();
  const ap = await aplicacao();
  await db.query('INSERT INTO Cultivo_Aplicacao (id_cultivo, id_aplicacao) VALUES (?, ?)', [cultivo, ap]);
  registros.Cultivo_Aplicacao.push(cultivo);
  await api().delete('/api/plantas/' + planta).expect(409);
  await api().delete('/api/aplicacoes/' + ap).expect(409);
});

test('Estufa sem cultivo retorna cultivo_atual nulo', async () => {
  const id = await inserir('Estufa', 'INSERT INTO Estufa (nome_estufa) VALUES (?)', [nome()]);
  const { body } = await api().get('/api/estufas/' + id).expect(200);
  assert.equal(body.estufa.id_estufa, id);
  assert.equal(body.cultivo_atual, null);
  assert.deepEqual(body.historico, []);
});

test('Estufas e cultivos exibem planta, saídas e aplicações vinculadas', async () => {
  const { planta, estufa, cultivo } = await criarCultivo();
  const ap = await aplicacao();
  await db.query('INSERT INTO Cultivo_Aplicacao (id_cultivo, id_aplicacao) VALUES (?, ?)', [cultivo, ap]);
  registros.Cultivo_Aplicacao.push(cultivo);
  await inserir('Saida',
    'INSERT INTO Saida (id_cultivo, quantidade_saida, valor_saida, destinatario) VALUES (?, ?, ?, ?)',
    [cultivo, 3, 120, 'Teste']);
  const lista = await api().get('/api/estufas').expect(200);
  assert.equal(lista.body.find(item => item.id_estufa === estufa).id_planta, planta);
  const detalhe = await api().get('/api/estufas/' + estufa).expect(200);
  assert.equal(detalhe.body.cultivo_atual.id_cultivo, cultivo);
  assert.equal(Number(detalhe.body.cultivo_atual.total_caixas_saida), 3);
  const consulta = await api().get('/api/cultivos/' + cultivo).expect(200);
  assert.equal(consulta.body.id_planta, planta);
  assert.equal(Number(consulta.body.total_caixas_saida), 3);
  assert.equal(Number(consulta.body.valor_total_saida), 120);
  assert.equal(consulta.body.adubacoes_do_cultivo[0].id_aplicacao, ap);
});

test('Cultivo encerrado aparece no histórico da estufa', async () => {
  const { estufa, cultivo } = await criarCultivo(true);
  const detalhe = await api().get('/api/estufas/' + estufa).expect(200);
  assert.equal(detalhe.body.cultivo_atual, null);
  assert.equal(detalhe.body.historico[0].id_cultivo, cultivo);
  const consulta = await api().get('/api/cultivos/' + cultivo).expect(200);
  assert.ok(consulta.body.data_fim);
  assert.equal(consulta.body.adubacao_em_uso, null);
});

test('Adubação em uso corresponde à última vinculada ao cultivo', async () => {
  const { cultivo } = await criarCultivo();
  const primeira = await aplicacao();
  const futura = await cadastrar('aplicacoes', 'Aplicacao', {
    nome_planta_aplicada: nome(), dia_inicial: 21, dia_final: 60
  });
  // A última vinculada é selecionada mesmo fora da faixa dos 10 dias.
  for (const [id, dataVinculo] of [
    [primeira, '2026-01-01 10:00:00'],
    [futura, '2026-01-02 10:00:00']
  ]) {
    await db.query(
      'INSERT INTO Cultivo_Aplicacao (id_cultivo, id_aplicacao, data_vinculo) VALUES (?, ?, ?)',
      [cultivo, id, dataVinculo]
    );
    registros.Cultivo_Aplicacao.push(cultivo);
  }
  const { body } = await api().get('/api/cultivos/' + cultivo).expect(200);
  assert.equal(body.dias_em_cultivo, 10);
  assert.equal(body.adubacao_em_uso?.id_aplicacao, futura);
});

test('Estufa e cultivo inexistentes retornam 404', async () => {
  await api().get('/api/estufas/-1').expect(404);
  await api().get('/api/cultivos/-1').expect(404);
});
