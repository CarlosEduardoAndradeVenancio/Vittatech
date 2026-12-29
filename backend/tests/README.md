# Testes do Vittatech

Execute os comandos dentro de `backend`.

- `npm run test:unit` verifica as validações de Plantas, Aplicações e Estufas sem MariaDB.
- `npm run test:integracao` verifica as rotas de Aplicações, Plantas, Estufas e Cultivos com o MariaDB real.
- `npm test` executa as duas suítes.

## Banco de testes

1. Ligue o MariaDB no XAMPP.
2. Crie `estufa_db_teste` no phpMyAdmin, caso ainda não exista.
3. Se as tabelas ainda não existem, importe uma cópia de `database/seed.sql` em que **tanto** `CREATE DATABASE` **quanto** `USE` apontem para `estufa_db_teste`. Não importe o arquivo original no banco de desenvolvimento.
4. Confira `backend/.env.test` com os dados da sua conexão e `DB_NAME=estufa_db_teste`.

A suíte de integração confere o nome do banco conectado antes dos testes. Ela cria registros próprios e tenta removê-los ao terminar, na ordem das dependências. Se o processo for interrompido, podem sobrar registros com nomes começando por `Teste ` no banco de testes.

Os testes de Cultivos cobrem criação, vínculo de adubações, encerramento e consulta ao histórico. A suíte também verifica a exclusão de estufas sem cultivo e o bloqueio de exclusão quando há vínculo.

Para vincular adubações, `PUT /api/cultivos/:id/adubacoes` recebe `{"ids_aplicacoes":[1,2]}`. A lista substitui os vínculos anteriores, preservando a data dos que continuam vinculados. A adubação em uso é a mais recentemente vinculada, com o maior ID como desempate de data.
