const express = require('express');
const db = require('../db');
const router = express.Router();

    //METODO GET PARA LISTAR TODAS AS PLANTAS
router.get('/', async (req, res, next) => {
    try {
      const [linhas] = await db.query('SELECT id_planta, nome_planta, variedade, detalhes_planta, ativo_planta FROM Planta ORDER BY nome_planta');
      res.json(linhas);
    } catch (erro) {
      return next(erro);
    }
});

    //METODO GET PARA LISTAR UMA PLANTA ESPECIFICA PELO ID
router.get('/:id', async (req, res, next) => {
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
    return next(erro);
    }
});

    //METODO POST PARA CRIAR UMA NOVA PLANTA
router.post('/', async (req, res, next) => {
    const { nome_planta, variedade, detalhes_planta } = req.body ?? {};
    try {
        if (typeof nome_planta !== 'string' || !nome_planta.trim() || typeof variedade !== 'string' || !variedade.trim()) {
            return res.status(400).json({ erro: 'Nome e variedade são obrigatórios' });
        }
        if (detalhes_planta != null && typeof detalhes_planta !== 'string') {
            return res.status(400).json({ erro: 'Detalhes da planta devem ser texto' });
        }
        const [result] = await db.query(
            'INSERT INTO Planta (nome_planta, variedade, detalhes_planta, ativo_planta) VALUES (?, ?, ?, ?)',
            [nome_planta, variedade, detalhes_planta ?? null, 1]
        );
        res.status(201).json({ id_planta: result.insertId, nome_planta, variedade, detalhes_planta: detalhes_planta ?? null, ativo_planta: 1 });
    } catch (erro) {
        return next(erro);
    }
});

    //METODO PUT PARA ATUALIZAR UMA PLANTA EXISTENTE
router.put('/:id', async (req, res, next) => {
    const id = req.params.id;                               // pega o pedaço da URL
    const { nome_planta, variedade, detalhes_planta } = req.body ?? {};
    try {

        if (typeof nome_planta !== 'string' || !nome_planta.trim() || typeof variedade !== 'string' || !variedade.trim()) {
            return res.status(400).json({ erro: 'Nome e variedade são obrigatórios' });
        }
        if (detalhes_planta != null && typeof detalhes_planta !== 'string') {
            return res.status(400).json({ erro: 'Detalhes da planta devem ser texto' });
        }
        const [result] = await db.query(
            `UPDATE Planta 
             SET nome_planta = ?, variedade = ?, detalhes_planta = ? 
             WHERE id_planta = ?`,
            [nome_planta, variedade, detalhes_planta?.trim() || null, id]
        )
        if (result.affectedRows === 0 ) {
            return res.status(404).json({ erro: 'Planta não encontrada'});
        }
        res.status(200).json({ mensagem: 'Alterações feitas com sucesso' });

    } catch (erro) {
        return next(erro);
    }
});

    //METODO PATCH PARA ATUALIZAR A ATIVIDADE DE UMA PLANTA EXISTENTE
router.patch('/:id/ativo', async (req, res, next) =>{
    const id = req.params.id;
    try{
        const [result] = await db.query(
            `UPDATE Planta 
             SET ativo_planta = NOT ativo_planta 
             WHERE id_planta = ?`,
            [id]
        )
        if (result.affectedRows === 0 ) {
            return res.status(404).json({ erro: 'Planta não encontrada'});
        }
        res.status(200).json({ mensagem: 'Alterações feitas com sucesso' });

    } catch (erro) {
        return next(erro);
    }

});

    //METODO DELETE PARA DELETAR UMA PLANTA 
router.delete('/:id', async (req, res, next) =>{
    const id = req.params.id;
    try{
        const [result] = await db.query(
            `DELETE FROM Planta 
             WHERE id_planta = ?`,
            [id]
        )
        if (result.affectedRows === 0 ) {
            return res.status(404).json({ erro: 'Planta não encontrada'});
        }
        res.status(200).json({ mensagem: 'Deletado com sucesso' });

    } catch (erro) {
        if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ erro: 'Planta utilizada no momento, inative ao invés de excluir' });            
        }
        return next(erro);
    }

});

module.exports = router;
