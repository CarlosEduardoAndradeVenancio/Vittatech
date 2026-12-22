const express = require('express');
const db = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
    try {
      const [linhas] = await db.query(`SELECT 
        id_aplicacao, nome_planta_aplicada, valor_aplicacao, dia_inicial, 
        dia_final, detalhes_aplicacao, ativo_aplicacao 
        FROM Aplicacao 
        ORDER BY nome_planta_aplicada`);
      res.json(linhas);
    } catch (erro) {
      console.error(erro);
      res.status(500).json({ erro: 'Erro ao buscar as aplicações' });
    }
});


router.get('/:id', async (req, res) => {
  const id = req.params.id;
  try {
    // Consulta 1: só a adubação
    const [aplicacoes] = await db.query(
      `SELECT id_aplicacao, nome_planta_aplicada, valor_aplicacao,
              dia_inicial, dia_final, detalhes_aplicacao, ativo_aplicacao
       FROM Aplicacao
       WHERE id_aplicacao = ?`,
      [id]
    );

    if (aplicacoes.length === 0) {
      res.status(404).json({ erro: 'Aplicação não encontrada' });
      return;
    }

    // Consulta 2: os adubos dessa adubação
    const [adubos] = await db.query(
      `SELECT ad.id_adubo, ad.nome_adubo, aa.peso_aplicacao,
              aa.unidade AS unidade_aplicacao
       FROM Adubo_Aplicacao aa
       INNER JOIN Adubo ad ON ad.id_adubo = aa.id_adubo
       WHERE aa.id_aplicacao = ?
       ORDER BY ad.nome_adubo`,
      [id]
    );

    res.json({ ...aplicacoes[0], adubos });

  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao buscar a aplicação' });
  }
});

module.exports = router;