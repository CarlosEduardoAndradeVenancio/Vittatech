const express = require('express');
const db = require('../db');
const router = express.Router();

// GET /api/cultivos/:id  (consulta de cultivo, aberto ou encerrado)
router.get('/:id', async (req, res, next) => {
  const id = req.params.id;

  try {
    // 1) Dados do cultivo + planta + total de saídas
    const [cultivos] = await db.query(
      `SELECT
         c.id_cultivo,
         c.id_estufa,
         c.tipo_plantio,
         c.valor_investimento,
         c.data_plantio,
         c.data_fim,
         DATEDIFF(COALESCE(c.data_fim, CURDATE()), c.data_plantio) AS dias_em_cultivo,
         p.id_planta,
         p.nome_planta,
         p.variedade,
         COALESCE(SUM(s.quantidade_saida), 0) AS total_caixas_saida,
         COALESCE(SUM(s.valor_saida), 0) AS valor_total_saida
       FROM Cultivo c
       INNER JOIN Planta p ON p.id_planta = c.id_planta
       LEFT JOIN Saida s ON s.id_cultivo = c.id_cultivo
       WHERE c.id_cultivo = ?
       GROUP BY c.id_cultivo, c.id_estufa, c.tipo_plantio, c.valor_investimento,
                c.data_plantio, c.data_fim, p.id_planta, p.nome_planta, p.variedade`,
      [id]
    );

    if (cultivos.length === 0) {
      return res.status(404).json({ erro: 'Cultivo não encontrado' });
    }

    const cultivo = cultivos[0];

    // 2) Adubos todas as adubações vinculadas
    const [adubacoesDoCultivo] = await db.query(
      `SELECT
        ap.id_aplicacao,
        ap.nome_planta_aplicada,
        ap.dia_inicial,
        ap.dia_final,
        ap.ativo_aplicacao,
        ap.detalhes_aplicacao,
        ca.data_vinculo
      FROM Cultivo_Aplicacao AS ca
      INNER JOIN Aplicacao AS ap
        ON ap.id_aplicacao = ca.id_aplicacao
      WHERE ca.id_cultivo = ?
      ORDER BY ca.data_vinculo DESC, ap.id_aplicacao DESC`,
      [id]
    );
    
    const adubacaoEmUso = adubacoesDoCultivo[0] ?? null;

  res.json({ ...cultivo, adubacoes_do_cultivo: adubacoesDoCultivo, adubacao_em_uso: adubacaoEmUso});

  } catch (erro) {
    return next(erro);
  }
});

// Encerra o cultivo na data atual do banco.
router.post('/:id/encerrar', async (req, res, next) => {
  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    const [cultivos] = await conexao.query(
      'SELECT id_cultivo, data_fim, (data_plantio > CURDATE()) AS plantio_futuro FROM Cultivo WHERE id_cultivo = ? FOR UPDATE',
      [req.params.id]
    );
    if (cultivos.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Cultivo não encontrado' });
    }
    if (cultivos[0].data_fim !== null || cultivos[0].plantio_futuro) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'Cultivo encerrado ou com plantio futuro' });
    }
    await conexao.query('UPDATE Cultivo SET data_fim = CURDATE() WHERE id_cultivo = ?', [req.params.id]);
    await conexao.commit();
    return res.json({ mensagem: 'Cultivo encerrado com sucesso' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    return next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

// Substitui a lista de adubações do cultivo aberto.
router.put('/:id/adubacoes', async (req, res, next) => {
  const { ids_aplicacoes } = req.body ?? {};
  if (!Array.isArray(ids_aplicacoes) ||
      ids_aplicacoes.some(id => !Number.isSafeInteger(id) || id <= 0) ||
      new Set(ids_aplicacoes).size !== ids_aplicacoes.length) {
    return res.status(400).json({ erro: 'Informe uma lista de IDs de adubações válidos e sem repetição' });
  }

  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    const [cultivos] = await conexao.query(
      'SELECT id_cultivo, data_fim FROM Cultivo WHERE id_cultivo = ? FOR UPDATE', [req.params.id]
    );
    if (cultivos.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Cultivo não encontrado' });
    }
    if (cultivos[0].data_fim !== null) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'Cultivo encerrado não pode ser alterado' });
    }
    for (const id of ids_aplicacoes) {
      const [aplicacoes] = await conexao.query(
        'SELECT id_aplicacao, ativo_aplicacao FROM Aplicacao WHERE id_aplicacao = ? FOR UPDATE', [id]
      );
      if (aplicacoes.length === 0 || !aplicacoes[0].ativo_aplicacao) {
        await conexao.rollback();
        return res.status(400).json({ erro: 'Adubação inexistente ou inativa' });
      }
    }
    const [vinculos] = await conexao.query(
      'SELECT id_aplicacao FROM Cultivo_Aplicacao WHERE id_cultivo = ?', [req.params.id]
    );
    const existentes = new Set(vinculos.map(vinculo => vinculo.id_aplicacao));
    for (const id of existentes) {
      if (!ids_aplicacoes.includes(id)) {
        await conexao.query(
          'DELETE FROM Cultivo_Aplicacao WHERE id_cultivo = ? AND id_aplicacao = ?', [req.params.id, id]
        );
      }
    }
    for (const id of ids_aplicacoes) {
      if (existentes.has(id)) continue;
      await conexao.query(
        'INSERT INTO Cultivo_Aplicacao (id_cultivo, id_aplicacao) VALUES (?, ?)', [req.params.id, id]
      );
    }
    await conexao.commit();
    return res.json({ mensagem: 'Adubações atualizadas com sucesso' });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    return next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

// Histórico de saídas de um cultivo, aberto ou encerrado.
router.get('/:id/saidas', async (req, res, next) => {
  const id = req.params.id;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({ erro: 'Informe um ID de cultivo válido' });
  }
  try {
    const [cultivos] = await db.query('SELECT id_cultivo FROM Cultivo WHERE id_cultivo = ?', [id]);
    if (!cultivos.length) {
      return res.status(404).json({ erro: 'Cultivo não encontrado' });
    }
    const [saidas] = await db.query(
      `SELECT id_saida, id_cultivo, data_saida, quantidade_saida, valor_saida, destinatario
       FROM Saida WHERE id_cultivo = ?
       ORDER BY data_saida DESC, id_saida DESC`, [id]
    );
    return res.json({ saidas });
  } catch (erro) {
    return next(erro);
  }
});

module.exports = router;
