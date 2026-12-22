const express = require('express');
const db = require('../db');
const router = express.Router();

// GET /api/cultivos/:id  (consulta de cultivo, aberto ou encerrado)
router.get('/:id', async (req, res) => {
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
        ap.valor_aplicacao,
        ap.ativo_aplicacao,
        ca.data_vinculo
      FROM Cultivo_Aplicacao AS ca
      INNER JOIN Aplicacao AS ap
        ON ap.id_aplicacao = ca.id_aplicacao
      WHERE ca.id_cultivo = ?
      ORDER BY ca.data_vinculo DESC, ap.id_aplicacao DESC`,
      [id]
    );
    
    const adubacaoEmUso = adubacoesDoCultivo[0] ?? null;
    
    if(adubacaoEmUso) {
      const [adubos] = await db.query(
        `SELECT 
          ad.id_adubo,
          ad.nome_adubo,
          ad.marca_adubo
        FROM Adubo_Aplicacao AS aa
        INNER JOIN Adubo AS ad
          ON ad.id_adubo = aa.id_adubo
        WHERE aa.id_aplicacao = ?`,
        [adubacaoEmUso.id_aplicacao]
      );
      adubacaoEmUso.adubos = adubos;
    }

  res.json({ ...cultivo, adubacoes_do_cultivo: adubacoesDoCultivo, adubacao_em_uso: adubacaoEmUso});

  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao buscar o cultivo' });
  }
});

module.exports = router;