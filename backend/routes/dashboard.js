const express = require('express');
const db = require('../db');
const router = express.Router();

function dataISO(data) {
  return data.toISOString().slice(0, 10);
}

function calcularTendencia(atual, anterior) {
  if (anterior === 0) return atual > 0 ? 'subindo' : 'estável';
  if (atual > anterior * 1.1) return 'subindo';
  if (atual < anterior * 0.9) return 'caindo';
  return 'estável';
}

router.get('/', async (req, res, next) => {
  try {
    // Usa o calendário de São Paulo independentemente do fuso do servidor.
    const hoje = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Sao_Paulo'
    }).format(new Date());
    const referencia = new Date(hoje + 'T00:00:00Z');
    const inicioMes = hoje.slice(0, 7) + '-01';
    const fim = new Date(referencia);
    fim.setUTCDate(fim.getUTCDate() + 1);
    const inicioAtual = new Date(fim);
    inicioAtual.setUTCDate(inicioAtual.getUTCDate() - 30);
    const inicioAnterior = new Date(inicioAtual);
    inicioAnterior.setUTCDate(inicioAnterior.getUTCDate() - 30);
    const meses = Array.from({ length: 12 }, (_, i) =>
      dataISO(new Date(Date.UTC(
        referencia.getUTCFullYear(), referencia.getUTCMonth() - 11 + i, 1
      ))).slice(0, 7)
    );

    const [[resumo], [contagem], [serie], [estufas], [recentes]] = await Promise.all([
      db.query(
        `SELECT COALESCE(SUM(valor_saida), 0) AS receita,
                COALESCE(SUM(quantidade_saida), 0) AS caixas
         FROM Saida WHERE data_saida >= ? AND data_saida < ?`,
        [inicioMes, dataISO(fim)]
      ),
      db.query('SELECT COUNT(*) AS total FROM Estufa WHERE ativo_estufa = TRUE'),
      db.query(
        `SELECT e.id_estufa, e.nome_estufa, DATE_FORMAT(s.data_saida, '%Y-%m') AS mes,
                SUM(s.quantidade_saida) AS caixas
         FROM Saida s
         JOIN Cultivo c ON c.id_cultivo = s.id_cultivo
         JOIN Estufa e ON e.id_estufa = c.id_estufa
         WHERE s.data_saida >= ? AND s.data_saida < ?
         GROUP BY e.id_estufa, e.nome_estufa, DATE_FORMAT(s.data_saida, '%Y-%m')
         ORDER BY mes, e.id_estufa`,
        [meses[0] + '-01', dataISO(fim)]
      ),
      db.query(
        `SELECT e.id_estufa, e.nome_estufa, p.nome_planta, p.variedade,
                COALESCE(t.atual, 0) AS caixas_atual,
                COALESCE(t.anterior, 0) AS caixas_anterior
         FROM Estufa e
         LEFT JOIN Cultivo c ON c.id_cultivo = (
           SELECT c2.id_cultivo FROM Cultivo c2
           WHERE c2.id_estufa = e.id_estufa AND c2.data_fim IS NULL
           ORDER BY c2.data_plantio DESC, c2.id_cultivo DESC LIMIT 1
         )
         LEFT JOIN Planta p ON p.id_planta = c.id_planta
         LEFT JOIN (
           SELECT c3.id_estufa,
                  SUM(CASE WHEN s.data_saida >= ? THEN s.quantidade_saida ELSE 0 END) AS atual,
                  SUM(CASE WHEN s.data_saida < ? THEN s.quantidade_saida ELSE 0 END) AS anterior
           FROM Saida s JOIN Cultivo c3 ON c3.id_cultivo = s.id_cultivo
           WHERE s.data_saida >= ? AND s.data_saida < ?
           GROUP BY c3.id_estufa
         ) t ON t.id_estufa = e.id_estufa
         WHERE e.ativo_estufa = TRUE ORDER BY e.nome_estufa, e.id_estufa`,
        [dataISO(inicioAtual), dataISO(inicioAtual), dataISO(inicioAnterior), dataISO(fim)]
      ),
      db.query(
        `SELECT s.id_saida, s.id_cultivo, s.data_saida, s.quantidade_saida,
                s.valor_saida, s.destinatario, e.id_estufa, e.nome_estufa,
                p.id_planta, p.nome_planta
         FROM Saida s
         JOIN Cultivo c ON c.id_cultivo = s.id_cultivo
         JOIN Estufa e ON e.id_estufa = c.id_estufa
         JOIN Planta p ON p.id_planta = c.id_planta
         ORDER BY s.data_saida DESC, s.id_saida DESC LIMIT 5`
      )
    ]);

    // Inclui meses sem saídas com zero para facilitar o gráfico de linhas.
    const linhasPorEstufa = new Map();
    for (const linha of serie) {
      if (!linhasPorEstufa.has(linha.id_estufa)) {
        linhasPorEstufa.set(linha.id_estufa, { nome: linha.nome_estufa, meses: new Map() });
      }
      linhasPorEstufa.get(linha.id_estufa).meses.set(linha.mes, Number(linha.caixas));
    }
    for (const estufa of estufas) {
      if (!linhasPorEstufa.has(estufa.id_estufa)) {
        linhasPorEstufa.set(estufa.id_estufa, { nome: estufa.nome_estufa, meses: new Map() });
      }
    }
    const serieCompleta = Array.from(linhasPorEstufa, ([id, dados]) =>
      meses.map(mes => ({
        id_estufa: id, nome_estufa: dados.nome, mes, caixas: dados.meses.get(mes) ?? 0
      }))
    ).flat();

    return res.json({
      mes: meses[11],
      receita_mes: Number(resumo[0].receita),
      caixas_mes: Number(resumo[0].caixas),
      estufas_ativas: Number(contagem[0].total),
      meses,
      serie: serieCompleta,
      estufas: estufas.map(linha => {
        const atual = Number(linha.caixas_atual);
        const anterior = Number(linha.caixas_anterior);
        return { ...linha, caixas_atual: atual, caixas_anterior: anterior,
          tendencia: calcularTendencia(atual, anterior) };
      }),
      ultimas_saidas: recentes
    });
  } catch (erro) {
    return next(erro);
  }
});

module.exports = router;
