const express = require('express');
const db = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
    try {
      const [linhas] = await db.query(`SELECT 
        id_aplicacao, nome_planta_aplicada, dia_inicial, 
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
      `SELECT id_aplicacao, nome_planta_aplicada, dia_inicial, 
              dia_final, detalhes_aplicacao, ativo_aplicacao
       FROM Aplicacao
       WHERE id_aplicacao = ?`,
      [id]
    );

    if (aplicacoes.length === 0) {
      res.status(404).json({ erro: 'Aplicação não encontrada' });
      return;
    }

    res.json(aplicacoes[0]);

  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao buscar a aplicação' });
  }
});

module.exports = router;