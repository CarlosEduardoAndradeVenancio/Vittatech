const express = require('express');
const db = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
    try {
      const [linhas] = await db.query('SELECT id_adubo, nome_adubo, marca_adubo, valor_adubo, peso_adubo, unidade, ativo_adubo FROM Adubo ORDER BY nome_adubo');
      res.json(linhas);
    } catch (erro) {
      console.error(erro);
      res.status(500).json({ erro: 'Erro ao buscar os adubos' });
    }
});


router.get('/:id', async (req, res) => {
  const id = req.params.id;               // pega o pedaço da URL
    try{
        const [linhas] = await db.query(
            'SELECT id_adubo, nome_adubo, marca_adubo, valor_adubo, peso_adubo, unidade, ativo_adubo FROM Adubo WHERE id_adubo = ?',
            [id]                                  // o valor entra no lugar do ?
        );

        if(linhas.length === 0) {
            res.status(404).json({ erro: 'Adubo não encontrado' });
            return;
        }

        res.json(linhas[0]);                    // um objeto só, não a lista

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao buscar o adubo' });
    }
});

module.exports = router;