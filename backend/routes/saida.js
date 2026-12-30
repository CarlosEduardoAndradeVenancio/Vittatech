const express = require('express');
const db = require('../db');
const router = express.Router();

// Registra uma saída no cultivo atual da estufa escolhida.
router.post('/', async (req, res, next) => {
  const { id_estufa, quantidade_saida, valor_saida, destinatario } = req.body ?? {};
  let { data_saida } = req.body ?? {};

  if (!Number.isSafeInteger(id_estufa) || id_estufa <= 0) {
    return res.status(400).json({ erro: 'Informe um ID de estufa válido' });
  }
  if (!Number.isSafeInteger(quantidade_saida) || quantidade_saida <= 0) {
    return res.status(400).json({ erro: 'Quantidade de saída deve ser um número inteiro positivo' });
  }
  if (!Number.isFinite(valor_saida) || valor_saida <= 0) {
    return res.status(400).json({ erro: 'Valor de saída deve ser um número positivo' });
  }
  if (typeof destinatario !== 'string' || !destinatario.trim() || destinatario.trim().length > 200) {
    return res.status(400).json({ erro: 'Informe um destinatário de até 200 caracteres' });
  }
  if (data_saida == null) {
    data_saida = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  }
  if (typeof data_saida !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data_saida)) {
    return res.status(400).json({ erro: 'Informe a data no formato AAAA-MM-DD' });
  }
  const data = new Date(data_saida + 'T00:00:00Z');
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== data_saida) {
    return res.status(400).json({ erro: 'Data de saída inválida' });
  }

  let conexao;
  try {
    conexao = await db.getConnection();
    await conexao.beginTransaction();
    const [estufas] = await conexao.query(
      'SELECT id_estufa FROM Estufa WHERE id_estufa = ? FOR UPDATE', [id_estufa]
    );
    if (!estufas.length) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Estufa não encontrada' });
    }
    const [cultivos] = await conexao.query(
      'SELECT id_cultivo FROM Cultivo WHERE id_estufa = ? AND data_fim IS NULL FOR UPDATE', [id_estufa]
    );
    if (cultivos.length !== 1) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'A estufa precisa ter um único cultivo aberto' });
    }
    const id_cultivo = cultivos[0].id_cultivo;
    const [result] = await conexao.query(
      `INSERT INTO Saida (id_cultivo, quantidade_saida, valor_saida, destinatario, data_saida)
       VALUES (?, ?, ?, ?, ?)`,
      [id_cultivo, quantidade_saida, valor_saida, destinatario.trim(), data_saida]
    );
    await conexao.commit();
    return res.status(201).json({
      id_saida: result.insertId, id_estufa, id_cultivo, quantidade_saida,
      valor_saida, destinatario: destinatario.trim(), data_saida
    });
  } catch (erro) {
    if (conexao) await conexao.rollback();
    return next(erro);
  } finally {
    if (conexao) conexao.release();
  }
});

// Lista as saídas mais recentes, com limite padrão de 5.
router.get('/', async (req, res, next) => {
  const limite = req.query.limite === undefined ? 5 : Number(req.query.limite);
  if ((req.query.limite !== undefined && (typeof req.query.limite !== 'string' || !/^\d+$/.test(req.query.limite))) ||
      !Number.isSafeInteger(limite) || limite < 1 || limite > 100) {
    return res.status(400).json({ erro: 'O limite deve ser um inteiro entre 1 e 100' });
  }
  try {
    const [saidas] = await db.query(
      `SELECT s.id_saida, s.id_cultivo, s.data_saida, s.quantidade_saida, s.valor_saida,
              s.destinatario, e.id_estufa, e.nome_estufa, p.id_planta, p.nome_planta
       FROM Saida s
       INNER JOIN Cultivo c ON c.id_cultivo = s.id_cultivo
       INNER JOIN Estufa e ON e.id_estufa = c.id_estufa
       INNER JOIN Planta p ON p.id_planta = c.id_planta
       ORDER BY s.data_saida DESC, s.id_saida DESC
       LIMIT ?`, [limite]
    );
    return res.json({ saidas });
  } catch (erro) {
    return next(erro);
  }
});

module.exports = router;
