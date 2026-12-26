const express = require('express');
const db = require('../db');
const router = express.Router();

    //METODO GET PARA PUXAR TODAS APLICAÇÃO
router.get('/', async (req, res, next) => {
    try {
      const [linhas] = await db.query(`SELECT
        id_aplicacao, nome_planta_aplicada, dia_inicial,
        dia_final, detalhes_aplicacao, ativo_aplicacao
        FROM Aplicacao
        ORDER BY nome_planta_aplicada`);
      res.json(linhas);
    } catch (erro) {
      return next(erro);
    }
});

  //METODO GET PARA PUXAR UMA APLICAÇÃO
router.get('/:id', async (req, res, next) => {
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
    return next(erro);
  }
});

  //METODO POST PARA CADASTRAR UMA APLICAÇÃO
router.post('/', async (req, res, next) => {
  const { nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao } = req.body ?? {};

  try {
    if(typeof nome_planta_aplicada !== 'string' || !nome_planta_aplicada.trim() || dia_inicial === undefined || dia_final === undefined) {
      return res.status(400).json({ erro: 'Nome da planta aplicada, dia inicial e dia final são obrigatórios' });
    }
    if(detalhes_aplicacao != null && typeof detalhes_aplicacao !== 'string') {
      return res.status(400).json({ erro: 'Detalhes da aplicação devem ser texto' });
    }
    if(!Number.isInteger(dia_inicial) || !Number.isInteger(dia_final)) {
      return res.status(400).json({ erro: 'Dia inicial e dia final devem ser números inteiros' });
    }
    if(dia_inicial < 0 || dia_final <= dia_inicial) {
      return res.status(400).json({ erro: 'Dia inicial deve ser maior ou igual a zero e dia final deve ser maior que o dia inicial' });
    }

    const [result] = await db.query(
      `INSERT INTO Aplicacao
      (nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao, ativo_aplicacao)
      VALUES (?, ?, ?, ?, ?)`,
      [nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao ?? null, 1]
    );
    res.status(201).json({ id_aplicacao: result.insertId, nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao: detalhes_aplicacao ?? null, ativo_aplicacao: 1 });

  } catch (erro) {
      return next(erro);
  }
});

    //METODO PUT PARA ATUALIZAR UMA APLICAÇÃO EXISTENTE
router.put('/:id', async (req, res, next) => {
  const id = req.params.id;
  const { nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao } = req.body ?? {};

  try {
    if(typeof nome_planta_aplicada !== 'string' || !nome_planta_aplicada.trim() || dia_inicial === undefined || dia_final === undefined) {
      return res.status(400).json({ erro: 'Nome da planta aplicada, dia inicial e dia final são obrigatórios' });
    }
    if(detalhes_aplicacao != null && typeof detalhes_aplicacao !== 'string') {
      return res.status(400).json({ erro: 'Detalhes da aplicação devem ser texto' });
    }
    if(!Number.isInteger(dia_inicial) || !Number.isInteger(dia_final)) {
      return res.status(400).json({ erro: 'Dia inicial e dia final devem ser números inteiros' });
    }
    if(dia_inicial < 0 || dia_final <= dia_inicial) {
      return res.status(400).json({ erro: 'Dia inicial deve ser maior ou igual a zero e dia final deve ser maior que o dia inicial' });
    }

    const [result] = await db.query(
      `UPDATE Aplicacao
      SET nome_planta_aplicada = ?, dia_inicial = ?, dia_final = ?, detalhes_aplicacao = ?
      WHERE id_aplicacao = ?`,
      [nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao ?? null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Aplicação não encontrada' });
    }

    res.status(200).json({ id_aplicacao: id, nome_planta_aplicada, dia_inicial, dia_final, detalhes_aplicacao: detalhes_aplicacao ?? null });

  } catch (erro) {
      return next(erro);
  }
});

    //METODO PATCH PARA ATUALIZAR A ATIVIDADE DE UMA APLICAÇÃO EXISTENTE
router.patch('/:id/ativo', async (req, res, next) => {
  const id = req.params.id;

  try {
    const [result] = await db.query(
      `UPDATE Aplicacao
      SET ativo_aplicacao = NOT ativo_aplicacao
       WHERE id_aplicacao = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Aplicação não encontrada' });
    }

    res.status(200).json({ mensagem: 'Alterações feitas com sucesso' });

  } catch (erro) {
      return next(erro);
  }
});

    //METODO DELETE PARA DELETAR UMA APLICAÇÃO
router.delete('/:id', async (req, res, next) =>{
  const id = req.params.id;
  try{
    const [result] = await db.query(
      `DELETE FROM Aplicacao
       WHERE id_aplicacao = ?`,
      [id]
    )
    if (result.affectedRows === 0 ) {
      return res.status(404).json({ erro: 'Aplicação não encontrada'});
    }
    res.status(200).json({ mensagem: 'Deletado com sucesso' });

  } catch (erro) {
    if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ erro: 'Aplicação utilizada no momento, inative ao invés de excluir' });
    }
    return next(erro);
  }
});

module.exports = router;
