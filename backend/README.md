# API TechFix

O servidor local usa Node.js e Express. Dentro da pasta `backend/`, execute `npm.cmd ci` e `npm.cmd run dev`. Abra `http://127.0.0.1:3000/health` para conferir a resposta `{"status":"ok"}`. Para trocar a porta, copie o `.env.example` para `.env` e altere `PORT`.

O servidor escuta na interface local. `/health` verifica o Express. O comando `db:check` verifica a conexão PostgreSQL separadamente. O restante deste documento descreve o contrato previsto para as rotas de negócio.

## Conexão do Prisma ao Supabase

1. No painel do projeto novo, abra **Connect → Session pooler** e copie a URI. Substitua o marcador de senha pela senha do banco definida para esse projeto, codificando caracteres reservados nela. Preserve as opções de TLS da URI. Se ela não tiver parâmetros, acrescente `?sslmode=require`.
2. Na pasta `backend/`, copie `.env.example` para `.env` se ainda não existir. Preencha `DATABASE_URL` com a URI. Guarde o arquivo localmente.
3. Execute `npm.cmd ci` e `npm.cmd run db:check`. O comando gera o Prisma Client e faz uma consulta de leitura a `techfix.usuarios`. Ele pode ser executado com Express e Vite parados.

O Prisma consulta `techfix.usuarios` na rota `GET /me`. A estrutura do banco é mantida pelos scripts SQL da pasta `database/`.

## Teste do perfil autenticado

1. No `backend/.env`, mantenha `DATABASE_URL` com a configuração TLS já testada. Preencha `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` com os mesmos valores usados no front-end. Em `FRONTEND_ORIGIN`, use o endereço exato do Vite, como `http://localhost:5173`.
2. Execute `npm.cmd ci` e `npm.cmd run db:check` na pasta `backend/`. Depois, inicie a API com `npm.cmd run dev`.
3. No `frontend/.env`, defina `VITE_API_URL=http://127.0.0.1:3000`, sem o sufixo `/me`, e reinicie o Vite.
4. Abra o TechFix e entre com a conta já vinculada a `techfix.usuarios`. A resposta de `GET /me` deve ser 200, com `role: "administrator"` para a conta administradora. Em **Network**, confira também `GET /dashboard`.

A rota responde 401 sem token válido, 403 para uma identidade sem cadastro ativo e 503 quando o Auth ou o banco estiver indisponível. Use a chave publicável nessa etapa. Preserve o `.env` e o arquivo de CA que você já configurou localmente.

## Indicadores do dashboard

`GET /dashboard` retorna `{ items, recentOrders, inventorySummary }` para administradores e técnicos ativos. `items` mantém os quatro indicadores. **OS abertas** inclui ordens em andamento. **Concluídas no mês** usa a data de conclusão e o mês civil no fuso de São Paulo, inclui OS já entregues e exclui as encerradas sem reparo. `recentOrders` contém até quatro ordens mais recentes por data de abertura. `inventorySummary` contém até três peças, priorizando saldo zero e saldo no mínimo ou abaixo dele. Indicadores ficam em zero e listas vazias quando faltarem registros.

## Listagem de usuários

`GET /users` retorna `{ items: [{ id, name, email, role, active }] }` somente a administradores ativos. Inclui cadastros ativos e inativos, ordenados por nome.

### Cadastro e convite

`POST /users` recebe `{ name, email, role }`. Somente administradores ativos podem criar contas com perfil `technician` ou `client`. A API reserva o e-mail, pede o convite ao Supabase Auth e vincula o UUID retornado. O sucesso retorna 201. Duplicidade retorna 409.

Adicione `SUPABASE_SECRET_KEY` ao `.env` do back-end com a chave `sb_secret_…` do mesmo projeto. O front-end usa apenas a chave publicável. Inclua a origem exata do Vite em **Authentication → URL Configuration → Redirect URLs**. O serviço de e-mail do projeto precisa permitir o destinatário. Se o envio ficar sem confirmação, confira a conta no Supabase Auth e o vínculo em `techfix.usuarios` antes de repetir o cadastro. Uma reserva sem UUID permanece sem acesso.

Esse fluxo cria a conta interna de acesso. O cadastro de negócio em `techfix.clientes` é uma operação separada.

### Edição e situação da conta

`PATCH /users/:id` aceita `name`, `role` e `active`, isoladamente ou juntos, e retorna 200 com o cadastro atualizado. Apenas administradores ativos podem usar a rota. O administrador pode editar o próprio nome, mas a API rejeita alterações no próprio perfil e tentativas de desativar a própria conta. Uma conta sem vínculo com o Supabase Auth não pode ser ativada.

O e-mail é somente leitura. A desativação bloqueia novas chamadas autenticadas à API do TechFix, inclusive `GET /me`, mas preserva a conta e a sessão do Supabase Auth. Reativar a conta libera o acesso ao TechFix novamente.

## Fichas de clientes

- `GET /clients` lista fichas para administradores e técnicos ativos. A lista do técnico omite CPF.
- `GET /clients/eligible-users` lista, para o administrador, contas com perfil Cliente, vínculo com o Auth e sem ficha existente.
- `POST /clients` cria a ficha (201) com `userId`, `name`, `email` e, opcionalmente, `cpf`, `phone` e `address`. `PATCH /clients/:id` edita os dados de contato (200), preservando o vínculo de usuário.

A API bloqueia fichas duplicadas e a mudança de perfil de uma conta com ficha de cliente. O e-mail da ficha é de contato. Gere o Prisma Client novamente com `npm.cmd run db:check` após atualizar o código. O banco já contém a tabela, portanto este passo usa o SQL aplicado anteriormente.

## Equipamentos

- `GET /equipment` lista equipamentos e respectivos clientes para administradores e técnicos.
- `POST /equipment` cadastra um equipamento da ficha selecionada e retorna 201. Campos: `clientId`, `type`, `brand`, `model` e `serialNumber` opcional.
- `PATCH /equipment/:id` edita tipo, marca, modelo ou número de série e retorna 200. A ficha vinculada permanece a mesma, preservando a relação com as ordens de serviço. Cadastro e edição são restritos a técnicos ativos.
- `GET /me/equipment` lista apenas os equipamentos da ficha vinculada ao usuário Cliente autenticado.

O modelo Prisma usa a tabela `techfix.equipamentos` já criada pelo SQL inicial. Execute `npm.cmd run db:check` para regenerar o cliente após alterações no modelo Prisma.

## Abertura de ordens de serviço

- `POST /orders` recebe `equipmentId` e `description` (até 2.000 caracteres) de um cliente autenticado. O equipamento precisa pertencer à sua ficha. A API retorna 201 com número e status `RECEBIDA`. A criação da OS e o primeiro evento do histórico são atômicos.
- `GET /me/orders` lista apenas as ordens do cliente autenticado. `GET /orders` lista as ordens para administradores e técnicos.
- `GET /orders/:id/history` disponibiliza os eventos da OS. Clientes só podem ver o histórico das próprias ordens.

O identificador público usa o formato `OS-<id>`. Esta etapa usa as tabelas e a sequência de identidade do SQL inicial.

`POST /orders/:id/status` recebe `{ status, note?: string }` e é restrito a técnicos ativos. Transições manuais disponíveis: `RECEBIDA → DIAGNOSTICO`, `EM_MANUTENCAO ↔ AGUARDANDO_PECA`, `EM_MANUTENCAO → CONCLUIDA` e `CONCLUIDA → ENTREGUE`. A mudança e o evento do histórico são gravados juntos. A pausa e a retomada não alteram o estoque. Ao iniciar o diagnóstico, o técnico assume a ordem se ela ainda estiver sem responsável. A conclusão registra `data_conclusao`, usada no Dashboard. A entrega preserva essa data. O retorno é 200, e transições incompatíveis com o status atual retornam 409.

Técnicos ativos consultam os laudos com `GET /orders/:id/diagnostic` e registram um novo laudo com `POST /orders/:id/diagnostic`. O corpo recebe `description` (obrigatória) e `procedures` (opcional), até 2.000 caracteres por campo. O POST retorna 201 e grava o laudo e o evento do histórico na mesma operação, enquanto a OS está em `DIAGNOSTICO`. O registro não muda o status da OS.

## Sessão e consultas

- O front-end autentica pelo Supabase Auth. `GET /me` retorna `{ id, name, email, role }` para a conta ativa vinculada ao token. Use `administrator`, `technician` ou `client` no DTO.
- As requisições autenticadas enviam `Authorization: Bearer <token>`. A API valida o token do projeto Supabase, resolve `techfix.usuarios.auth_user_id` pelo `sub`, verifica a conta ativa e aplica o perfil e a titularidade em cada operação. Use 401 para token inválido e 403 para conta sem acesso.
- `GET /dashboard`, `/users`, `/clients`, `/equipment`, `/orders`, `/inventory`, `/me/orders`, `/me/equipment` e `/orders/:id/history` ou `/orders/:id/parts` retornam uma lista ou `{ items: [...] }`. Uma ordem deve retornar `id`, `status`, identificação do equipamento e, quando disponível, `number`. Cada peça usada no seletor necessita de `id`, `name` e `unitPrice` (decimal ou `null`).
- Os cadastros enviam `POST` à rota do recurso e `PATCH /recurso/:id` para edição, quando disponível. As operações de OS usam `POST /orders/:id/status`, `/diagnostic` ou `/parts`. Movimentação recebe `POST /inventory/movements`. Suporte usa `GET /support/tickets?orderId=…&code=…`.

## Orçamento

`GET /orders/:id/budget` e `POST /orders/:id/budget` estão implementados. Técnicos publicam até 100 itens em uma OS em Diagnóstico. Clientes consultam apenas a própria proposta. A API recalcula o total em centavos, grava o valor efetivo e atualiza a OS e seu histórico na mesma transação. `GET /inventory` disponibiliza o catálogo para publicação.

O cliente titular pode decidir a proposta pendente por `POST /orders/:id/budget/approve` ou `POST /orders/:id/budget/reject`. O retorno é 200 com os dois status atualizados. Aprovar libera a manutenção. Rejeitar preenche a data de conclusão e encerra a ordem sem reparo. A decisão grava o histórico na mesma transação e não altera o estoque. Tentativas repetidas retornam 409. A consulta à OS de outro cliente retorna 404.

## Estoque e movimentações manuais

Administradores e técnicos podem cadastrar peças com `POST /inventory` (201) e editar nome, SKU, estoque mínimo e preço de referência com `PATCH /inventory/:id` (200). O preço de referência é um valor decimal em string ou `null`. O SKU é único. A peça inicia com saldo zero, e o saldo só muda por movimentação.

`POST /inventory/movements` recebe `pieceId`, `type` (`entrada` ou `saida`), `quantity` inteira positiva e `note` opcional. O retorno é 201 com o saldo atualizado. A API grava o saldo e o evento de estoque na mesma transação e bloqueia saídas sem saldo suficiente (409).

`GET /orders/:id/parts` lista as peças utilizadas para administradores e técnicos. `POST /orders/:id/parts` recebe `pieceId`, `quantity` inteira positiva e `note` opcional. Só técnicos ativos podem registrar uso, e a OS precisa estar em manutenção. A API debita o saldo, grava o item da OS, cria uma saída vinculada e registra o histórico em uma transação. O retorno é 201 com o saldo restante. Saldo insuficiente ou status incompatível retornam 409.

- `GET /orders/:id/budget`: devolve `204` ou `{ "status": "none" }` quando não houver proposta. Para uma proposta existente, devolve `{ status, total, items }`. Status esperados: `pending`, `approved` e `rejected` (ou os equivalentes `PENDENTE`, `APROVADO` e `REJEITADO`). Cada item contém `type` (`piece` ou `service`), `description` ou `pieceName`, `quantity` e `unitPrice`.
- `POST /orders/:id/budget`: recebe `{ items: [{ type, pieceId, description, quantity, unitPrice }] }`. Serviço usa `pieceId: null` e descrição obrigatória. Peça usa o ID retornado pelo catálogo. O preço unitário é enviado como string decimal com duas casas. Recalcule e valide o total no servidor.
- `POST /orders/:id/budget/approve` e `POST /orders/:id/budget/reject`: aceitam uma única decisão do cliente titular enquanto o orçamento estiver pendente. Grave decisão, data, transição da OS e histórico na mesma transação. Retorne sucesso depois da confirmação.
- A publicação exige Técnico, OS em Diagnóstico e ausência de proposta publicada, seguindo a interface atual. O orçamento fica Pendente e a OS fica Aguardando aprovação. Aprovação move a OS para Em manutenção. Rejeição move para Encerrada sem reparo e preserva o histórico.
- O catálogo sugere o preço, mas o valor do item publicado é o efetivamente proposto. A publicação não altera estoque. Débito de saldo, item usado e saída de estoque devem fazer parte da mesma transação da operação de consumo.
- Cada OS admite uma única proposta, independentemente do status. Valide a publicação na API e trate a restrição de unicidade do banco como conflito. O valor unitário de todo item deve ser maior que zero. O preço de referência da peça continua opcional.

## Suporte externo pelo Jira

Acrescente ao `backend/.env` as variáveis `JIRA_*` do exemplo. Preencha `JIRA_EMAIL` com a conta Atlassian e `JIRA_API_TOKEN` com o token sem escopos já testado via PowerShell. Guarde as credenciais no servidor e reinicie o Express.

A tela Suporte externo usa `POST /support/tickets` com `orderId`, `summary` e `description`. O back-end exige um perfil Técnico ativo, confere a existência da OS e inclui o número dela no título do chamado. O retorno 201 contém `issueKey` e `url`. O Jira armazena o chamado e o TechFix mostra o código retornado. Se o envio não puder ser confirmado, confira a fila antes de repetir.
