# Testes do Vittatech

Execute os comandos dentro de `backend`.

- `npm run test:unit` verifica as validações de Plantas e Aplicações sem MariaDB.
- `npm run test:integracao` verifica as rotas com o MariaDB real.
- `npm test` executa as duas suítes.

## Banco de testes

1. Ligue o MariaDB no XAMPP.
2. Crie `estufa_db_teste` no phpMyAdmin, caso ainda não exista.
3. Se as tabelas ainda não existem, importe uma cópia de `database/seed.sql` em que **tanto** `CREATE DATABASE` **quanto** `USE` apontem para `estufa_db_teste`. Não importe o arquivo original no banco de desenvolvimento.
4. Confira `backend/.env.test` com os dados da sua conexão e `DB_NAME=estufa_db_teste`.

A suíte de integração confere o nome do banco conectado antes dos testes. Ela cria registros próprios e tenta removê-los ao terminar, na ordem das dependências. Se o processo for interrompido, podem sobrar registros com nomes começando por `Teste ` no banco de testes.

Os testes de Estufas e Cultivos preparam os registros relacionados por SQL porque essas rotas ainda oferecem apenas consultas. Os testes cobrem o comportamento atualmente implementado, incluindo o bloqueio de exclusão por vínculo.
