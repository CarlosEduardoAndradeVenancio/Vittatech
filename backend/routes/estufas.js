const express = require('express');
const db = require('../db');
const router = express.Router();

//METODO GET PARA LISTAR TODAS AS ESTUFAS COM SEUS CULTIVOS ATUAIS
router.get('/', async (req, res, next) => {
    try {
      const [linhas] = await db.query(
        `SELECT
          e.id_estufa,
          e.nome_estufa,
          e.detalhes_estufa,
          e.ativo_estufa,
          c.id_cultivo,
          c.data_plantio,
          p.id_planta,
          p.nome_planta,
          p.variedade
        FROM Estufa AS e
        LEFT JOIN Cultivo AS c
          ON c.id_estufa = e.id_estufa
        AND c.data_fim IS NULL
        LEFT JOIN Planta AS p
          ON p.id_planta = c.id_planta
        ORDER BY e.nome_estufa`
      );
      res.json(linhas);
    } catch (erro) {
      return next(erro);
    }
});

//GET PARA LISTAR UMA ESTUFA ESPECÍFICA COM SEU CULTIVO ATUAL E HISTÓRICO DE CULTIVOS
router.get('/:id', async (req, res, next) => {
  const id = req.params.id;

  try {
    const [estufas] = await db.query(
      `SELECT id_estufa, nome_estufa, detalhes_estufa, ativo_estufa
       FROM Estufa
       WHERE id_estufa = ?`,
      [id]
    );

    if (estufas.length === 0) {
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }

    const [cultivosAtuais] = await db.query(
      `SELECT
         c.id_cultivo,
         c.tipo_plantio,
         c.valor_investimento,
         c.data_plantio,
         c.data_fim,
         p.id_planta,
         p.nome_planta,
         p.variedade,
         DATEDIFF(CURDATE(), c.data_plantio) AS dias_em_cultivo,
         COALESCE(SUM(s.quantidade_saida), 0) AS total_caixas_saida,
         COALESCE(SUM(s.valor_saida), 0) AS valor_total_saida
       FROM Cultivo c
       INNER JOIN Planta p ON p.id_planta = c.id_planta
       LEFT JOIN Saida s ON s.id_cultivo = c.id_cultivo
       WHERE c.id_estufa = ?
         AND c.data_fim IS NULL
       GROUP BY c.id_cultivo, c.tipo_plantio, c.valor_investimento,
                c.data_plantio, c.data_fim, p.id_planta,
                p.nome_planta, p.variedade
       ORDER BY c.data_plantio DESC, c.id_cultivo DESC
       LIMIT 1`,
      [id]
    );

    const cultivoAtual = cultivosAtuais[0] ?? null;
    if (cultivoAtual) {
      const [adubacoes] = await db.query(
        `SELECT a.id_aplicacao, a.nome_planta_aplicada, a.dia_inicial,
                a.dia_final, a.detalhes_aplicacao, a.ativo_aplicacao, ca.data_vinculo
         FROM Cultivo_Aplicacao ca
         INNER JOIN Aplicacao a ON a.id_aplicacao = ca.id_aplicacao
         WHERE ca.id_cultivo = ?
         ORDER BY ca.data_vinculo DESC, a.id_aplicacao DESC LIMIT 1`,
        [cultivoAtual.id_cultivo]
      );
      cultivoAtual.adubacao_em_uso = adubacoes[0] ?? null;
    }

    const [historico] = await db.query(
      `SELECT
         c.id_cultivo,
         c.tipo_plantio,
         c.valor_investimento,
         c.data_plantio,
         c.data_fim,
         DATEDIFF(c.data_fim, c.data_plantio) AS dias_cultivo,
         p.id_planta,
         p.nome_planta,
         p.variedade,
         COALESCE(SUM(s.quantidade_saida), 0) AS total_caixas_saida,
         COALESCE(SUM(s.valor_saida), 0) AS valor_total_saida
       FROM Cultivo c
       INNER JOIN Planta p ON p.id_planta = c.id_planta
       LEFT JOIN Saida s ON s.id_cultivo = c.id_cultivo
       WHERE c.id_estufa = ?
         AND c.data_fim IS NOT NULL
       GROUP BY c.id_cultivo, c.tipo_plantio, c.valor_investimento,
                c.data_plantio, c.data_fim, p.id_planta,
                p.nome_planta, p.variedade
       ORDER BY c.data_fim DESC, c.id_cultivo DESC`,
      [id]
    );

    return res.json({ estufa: estufas[0], cultivo_atual: cultivoAtual, historico });

  } catch (erro) {
    return next(erro);
  }
});

//METODO POST PARA CRIAR UMA NOVA ESTUFA
router.post('/', async (req, res, next) => {
  const { nome_estufa, detalhes_estufa } = req.body ?? {};

  try {
    if(typeof nome_estufa !== 'string' || !nome_estufa || !nome_estufa.trim() ){
      return res.status(400).json({ erro: 'Nome da estufa é obrigatórios' });
    }
    if(detalhes_estufa != null && typeof detalhes_estufa !== 'string') {
      return res.status(400).json({ erro: 'Detalhes da estufa devem ser texto' });
    }

    const [result] = await db.query(
      `INSERT INTO Estufa (nome_estufa, detalhes_estufa, ativo_estufa)
       VALUES (?, ?, 1)`,
      [nome_estufa, detalhes_estufa ?? null]
    );
    return res.status(201).json({ id_estufa: result.insertId, nome_estufa: nome_estufa, detalhes_estufa });
  
  } catch (erro) {
    return next(erro);
  }
});

//METODO PUT PARA ATUALIZAR UMA ESTUFA
router.put('/:id', async (req, res, next) => {
  const id = req.params.id;
  const { nome_estufa, detalhes_estufa } = req.body ?? {};

  try {
    if(typeof nome_estufa !== 'string' || !nome_estufa || !nome_estufa.trim() ){
      return res.status(400).json({ erro: 'Nome da estufa é obrigatórios' });
    }
    if(detalhes_estufa != null && typeof detalhes_estufa !== 'string') {
      return res.status(400).json({ erro: 'Detalhes da estufa devem ser texto' });
    }

    const [result] = await db.query(
      `UPDATE Estufa
       SET nome_estufa = ?, detalhes_estufa = ?
       WHERE id_estufa = ?`,
      [nome_estufa, detalhes_estufa ?? null, id]
    );

    if(result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }

    return res.json({ id_estufa: id, nome_estufa: nome_estufa, detalhes_estufa });

  } catch (erro) {
    return next(erro);
  }
});

//METODO PATCH PARA ATIVAR OU INATIVAR UMA ESTUFA
router.patch('/:id/ativo', async (req, res, next) => {
  try {
    const [result] = await db.query(
      'UPDATE Estufa SET ativo_estufa = NOT ativo_estufa WHERE id_estufa = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }
    return res.json({ mensagem: 'Atividade alterada com sucesso' });
  } catch (erro) {
    return next(erro);
  }
});

//METODO DELETE PARA EXCLUIR UMA ESTUFA SEM CULTIVOS
router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await db.query('DELETE FROM Estufa WHERE id_estufa = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }
    return res.json({ mensagem: 'Estufa excluída com sucesso' });
  } catch (erro) {
    if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ erro: 'Estufa já utilizada, inative em vez de excluir' });
    }
    return next(erro);
  }
});

//METODO POST PARA CADASTRAR UM CULTIVO
router.post('/:id/cultivos', async (req, res, next) => {
  const { id_planta, tipo_plantio, valor_investimento, data_plantio } = req.body ?? {};
  const id_estufa = req.params.id;

  if (!Number.isSafeInteger(id_planta) || id_planta <= 0) {
    return res.status(400).json({ erro: 'Informe um id de planta válido' });
  }
  if (tipo_plantio != null && !['muda', 'semente'].includes(tipo_plantio)) {
    return res.status(400).json({ erro: 'Tipo de plantio inválido' });
  }
  if (valor_investimento != null && (!Number.isFinite(valor_investimento) || valor_investimento < 0)) {
    return res.status(400).json({ erro: 'Valor de investimento inválido' });
  }
  if (typeof data_plantio !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data_plantio)) {
    return res.status(400).json({ erro: 'Informe a data no formato AAAA-MM-DD' });
  }
  const data = new Date(data_plantio + 'T00:00:00Z');
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== data_plantio) {
    return res.status(400).json({ erro: 'Data de plantio inválida' });
  }

  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    // A trava na estufa serializa cadastros simultâneos para a mesma estufa.
    const [estufas] = await conexao.query(
      'SELECT id_estufa FROM Estufa WHERE id_estufa = ? FOR UPDATE', [id_estufa]
    );
    if (estufas.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }
    const [abertos] = await conexao.query(
      'SELECT id_cultivo FROM Cultivo WHERE id_estufa = ? AND data_fim IS NULL FOR UPDATE', [id_estufa]
    );
    if (abertos.length > 0) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'A estufa já possui um cultivo ativo' });
    }
    const [plantas] = await conexao.query('SELECT id_planta, ativo_planta FROM Planta WHERE id_planta = ?', [id_planta]);
    if (plantas.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Planta não encontrada' });
    }
    if (!plantas[0].ativo_planta) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'Planta inativa não pode ser usada em novo cultivo' });
    }
    const [result] = await conexao.query(
      `INSERT INTO Cultivo 
       (id_estufa, id_planta, tipo_plantio, valor_investimento, data_plantio)
       VALUES (?, ?, ?, ?, ?)`,
      [id_estufa, id_planta, tipo_plantio ?? null, valor_investimento ?? null, data_plantio]
    );
    await conexao.commit();
    return res.status(201).json({
      id_cultivo: result.insertId, id_estufa, id_planta,
      tipo_plantio: tipo_plantio ?? null, valor_investimento: valor_investimento ?? null, data_plantio
    });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    return next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

module.exports = router;
