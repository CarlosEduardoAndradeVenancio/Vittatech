const express = require('express');
const db = require('../db');
const router = express.Router();

//GET /api/estufas (refazer)	média (LEFT JOIN para trazer a planta atual)

router.get('/', async (req, res) => {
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
        ORDER BY e.nome_estufa;`
      );
      res.json(linhas);
    } catch (erro) {
      console.error(erro);
      res.status(500).json({ erro: 'Erro ao buscar as estufas' });
    }
});

router.get('/:id', async (req, res) => {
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

    let adubacao = [];
    const cultivoAtual = cultivosAtuais[0] ?? null;

    if (cultivoAtual) {
      const [adubos] = await db.query(
        `SELECT DISTINCT
           ad.id_adubo,
           ad.nome_adubo,
           ad.marca_adubo,
           ad.valor_adubo,
           ad.peso_adubo,
           ad.unidade,
           aa.peso_aplicacao,
           aa.unidade AS unidade_aplicacao,
           ap.id_aplicacao,
           ap.nome_planta_aplicada,
           ap.dia_inicial,
           ap.dia_final
         FROM Cultivo_Aplicacao ca
         INNER JOIN Aplicacao ap
           ON ap.id_aplicacao = ca.id_aplicacao
         INNER JOIN Adubo_Aplicacao aa
           ON aa.id_aplicacao = ap.id_aplicacao
         INNER JOIN Adubo ad
           ON ad.id_adubo = aa.id_adubo
         WHERE ca.id_cultivo = ?
         ORDER BY ap.dia_inicial, ad.nome_adubo`,
        [cultivoAtual.id_cultivo]
      );

      adubacao = adubos;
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

    return res.json({
      estufa: estufas[0],
      cultivo_atual: cultivoAtual,
      adubacao_em_uso: adubacao,
      historico
    });

  } catch (erro) {
    console.error(erro);
    return res.status(500).json({
      erro: 'Erro ao buscar os dados da estufa'
    });
  }
});

module.exports = router;