-- Vittatech: dados de exemplo para o estufa_db
-- Rode DEPOIS do script que cria as tabelas, em um banco recém-criado
-- (os ids abaixo assumem AUTO_INCREMENT começando em 1).
-- Requer a coluna Cultivo.data_fim (DATE NULL): veja o ALTER TABLE combinado no chat.
-- O usuário de login não está aqui: a senha precisa de hash (bcrypt),
-- então criamos o primeiro usuário pelo próprio sistema.

USE estufa_db;

INSERT INTO Estufa (nome_estufa, detalhes_estufa, ativo_estufa) VALUES
('Estufa 1', NULL, TRUE),
('Estufa 2', NULL, TRUE),
('Estufa 3', NULL, TRUE),
('Estufa 4', NULL, FALSE);

INSERT INTO Planta (nome_planta, variedade, detalhes_planta, ativo_planta) VALUES
('Tomate',   'Italiano',  NULL, TRUE),
('Tomate',   'Cereja',    NULL, TRUE),
('Pepino',   'Caipira',   NULL, TRUE),
('Berinjela','Comprida',  NULL, TRUE),
('Pimentão', 'Amarelo',   NULL, TRUE),
('Pimentão', 'Vermelho',  NULL, FALSE);

INSERT INTO Adubo (nome_adubo, marca_adubo, valor_adubo, peso_adubo, unidade, ativo_adubo) VALUES
('Adubo X', 'Marca A', 45.00, 25.000, 'kg', TRUE),
('Adubo Y', 'Marca B', 32.50,  5.000, 'l',  TRUE),
('Adubo A', 'Marca A', 60.00, 10.000, 'kg', TRUE),
('Adubo Z', 'Marca C', 28.90,  1.000, 'kg', TRUE);

INSERT INTO Aplicacao (nome_planta_aplicada, valor_aplicacao, dia_inicial, dia_final, detalhes_aplicacao, ativo_aplicacao) VALUES
('Tomate',    85.00,  0, 20, NULL, TRUE),
('Tomate',   120.00, 21, 60, NULL, TRUE),
('Berinjela', 70.00,  0, 20, NULL, TRUE),
('Berinjela', 95.00, 21, 60, NULL, TRUE),
('Pimentão',  75.00,  0, 20, NULL, TRUE),
('Pimentão', 110.00, 21, 60, NULL, TRUE),
('Pepino',    60.00,  0, 20, NULL, FALSE),
('Pepino',    90.00, 21, 60, NULL, FALSE);

INSERT INTO Adubo_Aplicacao (id_aplicacao, id_adubo, peso_aplicacao, unidade) VALUES
(1, 1, 100.000, 'g'),
(1, 3, 150.000, 'g'),
(2, 1, 300.000, 'g'),
(2, 2, 150.000, 'ml'),
(2, 3, 450.000, 'g'),
(2, 4,  30.000, 'g'),
(3, 1,  90.000, 'g'),
(4, 3, 200.000, 'g'),
(5, 1,  80.000, 'g'),
(6, 2, 120.000, 'ml'),
(7, 1,  60.000, 'g'),
(8, 3, 180.000, 'g');

-- Cultivos 1 e 2 são histórico encerrado da Estufa 1 (data_fim preenchida);
-- 3, 4 e 5 estão em andamento, um por estufa (data_fim NULL).
INSERT INTO Cultivo (id_estufa, id_planta, valor_investimento, tipo_plantio, data_plantio, data_fim) VALUES
(1, 5, 2200.00, 'Solo',      '2026-03-05', '2026-05-30'),
(1, 3, 1800.00, 'Solo',      '2026-06-10', '2026-08-10'),
(1, 1, 2500.00, 'Solo',      '2026-08-25', NULL),
(2, 5, 2300.00, 'Solo',      '2026-08-20', NULL),
(3, 3, 1700.00, 'Substrato', '2026-08-28', NULL);

INSERT INTO Cultivo_Aplicacao (id_cultivo, id_aplicacao, data_vinculo) VALUES --usa TIMESTAMP no data_vinculo
(1, 5, '2026-03-05 01:00:00'),
(1, 6, '2026-03-05 02:00:00'),
(2, 7, '2026-06-10 03:00:00'),
(2, 8, '2026-06-10 10:40:00'),
(3, 1, '2026-08-25 00:00:00'),
(3, 2, '2026-08-25 12:37:00'),
(4, 5, '2026-08-20 09:00:00'),
(4, 6, '2026-08-20 11:00:00'),
(5, 7, '2026-08-28 05:00:00'),
(5, 8, '2026-08-28 08:00:00');

-- Caixas a R$ 40,00. Estufa 1 (cultivo 3) sobe, Estufa 2 (cultivo 4) fica estável,
-- Estufa 3 (cultivo 5) cai: é o que o gráfico do dashboard vai mostrar.
INSERT INTO Saida (id_cultivo, data_saida, quantidade_saida, valor_saida, destinatario) VALUES
(3, '2026-09-12', 30, 1200.00, 'Mercado Central'),
(3, '2026-09-26', 30, 1200.00, 'Feira do Produtor'),
(3, '2026-10-10', 35, 1400.00, 'Mercado Central'),
(3, '2026-10-24', 35, 1400.00, 'Restaurante Sabor'),
(3, '2026-11-08', 40, 1600.00, 'Mercado Central'),
(3, '2026-11-22', 40, 1600.00, 'Feira do Produtor'),
(3, '2026-12-03', 65, 2600.00, 'Mercado Central'),
(3, '2026-12-14', 25, 1000.00, 'Restaurante Sabor'),
(4, '2026-09-11', 35, 1400.00, 'Feira do Produtor'),
(4, '2026-09-25', 35, 1400.00, 'Mercado Central'),
(4, '2026-10-09', 31, 1240.00, 'Mercado Central'),
(4, '2026-10-23', 31, 1240.00, 'Restaurante Sabor'),
(4, '2026-11-07', 33, 1320.00, 'Feira do Produtor'),
(4, '2026-11-21', 32, 1280.00, 'Mercado Central'),
(4, '2026-12-02', 52, 2080.00, 'Mercado Central'),
(4, '2026-12-11', 18,  720.00, 'Feira do Produtor'),
(5, '2026-09-14', 34, 1360.00, 'Mercado Central'),
(5, '2026-09-28', 34, 1360.00, 'Feira do Produtor'),
(5, '2026-10-12', 26, 1040.00, 'Mercado Central'),
(5, '2026-10-26', 26, 1040.00, 'Restaurante Sabor'),
(5, '2026-11-09', 20,  800.00, 'Mercado Central'),
(5, '2026-11-23', 20,  800.00, 'Feira do Produtor'),
(5, '2026-12-05', 16,  640.00, 'Mercado Central'),
(5, '2026-12-12', 12,  480.00, 'Restaurante Sabor'),
(1, '2026-04-20', 50, 2000.00, 'Mercado Central'),
(2, '2026-07-15', 40, 1600.00, 'Feira do Produtor');