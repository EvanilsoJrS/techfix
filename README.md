# TechFix

- `frontend/` contém a interface HTML, CSS e JavaScript com Vite e Supabase Auth. O cliente HTTP usa o token da sessão para chamar a futura API.
- `backend/` contém o servidor Node.js com Express, o Prisma e as rotas `GET /health`, `GET /me` e `GET /dashboard`. O README da pasta explica como testar a conexão, o perfil e os indicadores.
- `database/` contém a migração PostgreSQL de referência do Supabase. Revise o esquema e as permissões antes de aplicá-la.

Abra `frontend/` no terminal e execute `npm.cmd ci` e `npm.cmd run dev`. Use Node.js compatível com a versão do Vite indicada no `package.json`. Para validar a compilação, execute `npm.cmd run build`.

Consulte `frontend/README.md` para testar o convite e o login do Supabase Auth. Com `VITE_API_URL` vazia, o aplicativo exibe **Sessão iniciada** após autenticar. Com a API configurada, `GET /me` define o perfil e a área do usuário.

Na aba Orçamento, o técnico pode montar a proposta de uma OS em Diagnóstico que ainda não tenha proposta publicada. O catálogo vem da API, o preço sugerido pode ser alterado na proposta e o navegador calcula os subtotais para pré-visualização. A publicação e as decisões do cliente atualizam a consulta à proposta e à lista de ordens. Uma OS rejeitada é exibida como **Encerrada sem reparo** e fica disponível para consulta.
