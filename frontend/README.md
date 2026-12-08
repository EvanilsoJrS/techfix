# TechFix | Front-end

Interface web para gestão de assistência técnica, com telas para administradores, técnicos e clientes. O sistema cobre ordens de serviço, diagnóstico, orçamento, estoque e envio de chamados ao Jira pelo back-end.

## Tecnologias

HTML, CSS e JavaScript com Vite. O Supabase Auth autentica os usuários e a API TechFix fornece perfis e dados do sistema.

## Executar localmente

Use Node.js 20.19 ou superior dentro da versão 20, ou Node.js 22.12 ou superior.

A partir da raiz do repositório, execute cd frontend. Faça os passos a seguir dentro dessa pasta.

1. Copie o arquivo `.env.example` para `.env`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com a URL e a chave publicável de um projeto Supabase configurado para o TechFix. Defina `VITE_API_URL` com o endereço de uma instância compatível da API TechFix.
3. Execute os comandos abaixo e abra o endereço informado pelo Vite.

```bash
npm ci
npm run dev
```

No Windows PowerShell, use `npm.cmd` no lugar de `npm` se a execução de scripts estiver desabilitada.

O acesso aos fluxos integrados requer uma conta ativa com perfil na API. O front-end se comunica com a API TechFix. A API acessa o PostgreSQL hospedado no Supabase e realiza a integração com o Jira. As variáveis `VITE_` ficam disponíveis no navegador. Use apenas a chave publicável do Supabase e mantenha as credenciais do banco e do Jira no servidor.

## Build

```bash
npm run build
```

## Estrutura

- `src/` contém telas, componentes, estilos, estado da aplicação e serviços de integração.
- `public/` contém os arquivos estáticos.
- `.env.example` lista as variáveis de configuração com valores vazios.
