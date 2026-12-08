# Banco de dados do TechFix

O banco de dados do TechFix foi criado em um projeto novo no Supabase com o script [techfix-001-criacao.sql](./techfix-001-criacao.sql). Ele cria o esquema PostgreSQL `techfix` com 11 tabelas, seus relacionamentos, restrições de integridade, índices e regras de acesso. O campo `usuarios.auth_user_id` vincula o cadastro da aplicação à identidade gerenciada pelo Supabase Auth.

## Criação em um novo ambiente

Em um projeto Supabase onde o esquema `techfix` ainda não existe, abra o SQL Editor e execute o conteúdo completo de `techfix-001-criacao.sql` uma única vez. O script cria a estrutura em uma transação. As tabelas começam vazias.
