const express = require('express');
const db = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
    try {
      const [linhas] = await db.query('SELECT id_planta, nome_planta, variedade, detalhes_planta, ativo_planta FROM Planta ORDER BY nome_planta');
      res.json(linhas);
    } catch (erro) {
      console.error(erro);
      res.status(500).json({ erro: 'Erro ao buscar as plantas' });
    }
});

router.get('/:id', async (req, res) => {
  const id = req.params.id;               // pega o pedaço da URL
    try{
        const [linhas] = await db.query(
            'SELECT id_planta, nome_planta, variedade, detalhes_planta, ativo_planta FROM Planta WHERE id_planta = ?',
            [id]                                  // o valor entra no lugar do ?
        );

        if(linhas.length === 0) {
            res.status(404).json({ erro: 'Planta não encontrada' });
            return;
        }

        res.json(linhas[0]);                    // um objeto só, não a lista

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar a planta' });
    }
});

module.exports = router;