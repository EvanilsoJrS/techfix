# Front-end TechFix

## Teste do Supabase Auth

1. Copie `.env.example` para `.env`. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com a URL e a chave publicável do projeto novo. Para testar apenas a autenticação, deixe `VITE_API_URL` vazia.
2. Execute `npm.cmd ci` e `npm.cmd run dev` nesta pasta.
3. Em **Authentication → URL Configuration**, configure a **Site URL** com o endereço exato exibido pelo Vite. Se enviar o convite com destino explícito, inclua o endereço em **Redirect URLs**. Um convite padrão enviado pelo painel usa a Site URL configurada no projeto.
4. Envie um convite novo pelo painel do projeto e abra o link com o Vite em execução. Na tela **Defina sua senha inicial**, informe e confirme a senha.
5. Confira **Sessão iniciada**. Saia, entre com a senha que definiu e recarregue a página para conferir a restauração da sessão.

O front-end recebe o retorno do convite na raiz. Suporta o retorno padrão com tokens no fragmento e um link de template personalizado com `token_hash` e `type=invite`. A URL do callback é limpa depois da leitura. Mantenha o `.env` local e use a chave publicável nesta aplicação.

Para conectar à futura API, configure `VITE_API_URL` e reinicie o Vite. O perfil vem de `GET /me` após a autenticação.

O front-end usa HTML, CSS e JavaScript. A pasta `src/` contém os componentes, telas, estado da aplicação, cliente HTTP e serviços de integração. O módulo `features/budget/` concentra a interface e as regras de preenchimento do orçamento. Consulte o contrato da API em `../backend/README.md`.
