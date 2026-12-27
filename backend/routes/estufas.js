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
      [nome_estufa, detalhes_estufa]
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
      [nome_estufa, detalhes_estufa, id]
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
  const id = req.params.id;

  try {
    const [result] = await db.query(
      `UPDATE Estufa
       SET ativo_estufa = NOT ativo_estufa
       WHERE id_estufa = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }

    res.status(200).json({ mensagem: 'Alterações feitas com sucesso' });

  } catch (erro) {
    return next(erro);
  }
});

module.exports = router;
