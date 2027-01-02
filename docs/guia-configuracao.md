# Guia de configuração do SentinelX

Este guia mostra, passo a passo, como configurar o SentinelX no seu computador e publicar
o primeiro deploy na Cloudflare. **Nunca cole segredos (Client Secret, chave de
criptografia, tokens) em conversas, issues, prints ou commits.** Cada valor deve ser
digitado apenas nos arquivos locais ignorados pelo Git (`.dev.vars`) ou nos secrets do
Worker/Actions.

Tempo estimado: 20 a 30 minutos na primeira vez.

---

## 1. Pré-requisitos

- Node.js 22.22 ou mais recente (recomendado: 24 LTS).
- pnpm 12 (`npm install -g pnpm@12.31.0` se ainda não tiver).
- Git.
- Uma conta no GitHub.
- Uma conta gratuita na Cloudflare (o plano Workers Free não pede cartão).
- Google Chrome instalado (usado pelos testes de ponta a ponta).

Confira as versões:

```powershell
node --version
pnpm --version
git --version
```

---

## 2. Rodar no seu computador

### 2.1. Instalar dependências

```powershell
pnpm install --frozen-lockfile
```

### 2.2. Criar o aplicativo OAuth no GitHub (desenvolvimento)

1. Abra <https://github.com/settings/developers>.
2. Clique em **OAuth Apps** → **New OAuth App**.
3. Preencha:
   - **Application name:** `SentinelX (dev)`
   - **Homepage URL:** `http://localhost:5173`
   - **Authorization callback URL:** `http://localhost:5173/api/auth/github/callback`
4. Clique em **Register application**.
5. Copie o **Client ID**.
6. Clique em **Generate a new client secret** e copie o valor **uma vez** (ele não aparece
   de novo). Guarde-o apenas no seu gerenciador de senhas e no `.dev.vars`.

> Dica: crie um aplicativo separado para produção (`SentinelX`) com as URLs da Cloudflare.
> Assim o login local e o login publicado não disputam o mesmo callback.

### 2.3. Criar o `.dev.vars`

```powershell
Copy-Item .dev.vars.example .dev.vars
notepad .dev.vars
```

Preencha:

```dotenv
APP_ORIGIN=http://localhost:5173
GITHUB_CLIENT_ID=<Client ID do app de desenvolvimento>
GITHUB_CLIENT_SECRET=<Client Secret do app de desenvolvimento>
WEBHOOK_ENCRYPTION_KEY=<resultado do comando abaixo>
```

Gere a chave de criptografia dos webhooks (32 bytes aleatórios em base64):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

O `.dev.vars` está no `.gitignore`. Nunca faça commit dele.

### 2.4. Aplicar as migrações no banco local e subir o app

```powershell
pnpm db:migrate:local
pnpm dev
```

Abra <http://localhost:5173>. Verifique:

- `/` mostra a landing.
- `/demo` mostra o painel de exemplo (estático, sem chamar a API).
- `/status/demo-loja-online` mostra a página pública de exemplo; `/status/:slug`
  consulta a API pública para monitores reais cadastrados.
- `/api/health` responde `{"status":"ok","service":"sentinelx"}`.
- **Entrar com GitHub** conclui o login e leva para `/app`.
- Em `/app`, o botão de tema alterna diretamente entre claro e escuro e o menu do usuário permite **Sair**.

Sem o `.dev.vars`, a landing e a demo continuam abrindo, mas o botão de login mostra um
erro de configuração do servidor (esperado).

---

## 3. Publicar na Cloudflare

Os comandos abaixo são executados no seu terminal. O Wrangler abre o navegador para você
autorizar a conta; nenhum token precisa ser colado no chat.

### 3.1. Renovar o login do Wrangler

O login atual pode não ter a permissão `d1:write` (necessária para criar o banco). Rode:

```powershell
pnpm exec wrangler login
```

Autorize no navegador com a conta correta. Confira com:

```powershell
pnpm exec wrangler whoami
```

A lista de permissões deve incluir `d1:write` e `workers_scripts:write`.

### 3.2. Criar o banco D1

```powershell
pnpm exec wrangler d1 create sentinelx-db
```

A saída mostra um `database_id` parecido com `1234abcd-...`. Copie esse ID e substitua o
valor fictício `00000000-0000-0000-0000-000000000000` **nos dois arquivos**:

- `wrangler.jsonc` → `d1_databases[0].database_id`
- `cloudflare.config.ts` → `env.DB.id`

O `wrangler.jsonc` é lido pelos comandos de migração do D1; o `cloudflare.config.ts` é
lido pelo plugin do Vite e pelo comando `cf deploy`. Os dois precisam apontar para o mesmo
banco.

> Alternativa sem CLI: crie o banco em **Storage & Databases → D1 → Create** e copie o ID.

### 3.3. Aplicar as migrações no banco remoto

```powershell
pnpm db:migrate:remote
```

Deve aplicar `0000_initial_schema.sql` e `0001_monitor_limits.sql` (inclui os triggers que
garantem 5 monitores por usuário e 30 monitores ativos no total).

### 3.4. Autenticar o CLI `cf`

O deploy usa o CLI `cf` (`cf deploy --prebuilt`), que tem login próprio e não reaproveita
a sessão do Wrangler. Autentique uma vez neste computador:

```powershell
pnpm exec cf auth login
```

O comando abre o navegador (ou mostra um link/código para autorizar na sua conta Cloudflare).
Se preferir automação local, copie `.env.example` para `.env` e preencha
`CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` (o CLI `cf` lê esse arquivo; o `.env` está
no `.gitignore`). Para o Wrangler (migrações), exporte as mesmas variáveis no terminal ou
use o login do passo 3.1.

### 3.5. Primeiro deploy do Worker

```powershell
pnpm deploy
```

Esse comando roda o build (`tsc` + `vite build`) e publica o Worker `sentinelx` com os
assets estáticos. A saída mostra a URL pública, no formato:

```text
https://sentinelx.<seu-subdominio>.workers.dev
```

Se for a primeira vez, a Cloudflare pode pedir para escolher um subdomínio `workers.dev`.
Anote a URL: ela será `APP_ORIGIN` na produção.

> Neste primeiro momento a landing e a demo já abrem, e `/api/health` responde. O login
> ainda não funciona até configurarmos o aplicativo OAuth e os secrets do Worker.

### 3.6. Criar o aplicativo OAuth de produção

1. Em <https://github.com/settings/developers>, crie outro OAuth App com:
   - **Application name:** `SentinelX`
   - **Homepage URL:** `https://sentinelx.<seu-subdominio>.workers.dev`
   - **Authorization callback URL:** `https://sentinelx.<seu-subdominio>.workers.dev/api/auth/github/callback`
2. Gere e copie o **Client Secret** (e anote o **Client ID**).

### 3.7. Configurar os secrets do Worker

Use o painel da Cloudflare: **Workers & Pages → sentinelx → Settings → Variables and
Secrets → Add** (tipo **Secret**) para cada item abaixo. Ou, pelo terminal (cada comando
pede o valor de forma interativa):

```powershell
pnpm exec wrangler secret put APP_ORIGIN
pnpm exec wrangler secret put GITHUB_CLIENT_ID
pnpm exec wrangler secret put GITHUB_CLIENT_SECRET
pnpm exec wrangler secret put WEBHOOK_ENCRYPTION_KEY
```

Valores:

| Nome                    | Valor                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| `APP_ORIGIN`            | `https://sentinelx.<seu-subdominio>.workers.dev` (sem `/` no final)  |
| `GITHUB_CLIENT_ID`      | Client ID do OAuth App de **produção**                                |
| `GITHUB_CLIENT_SECRET`  | Client Secret do OAuth App de **produção**                            |
| `WEBHOOK_ENCRYPTION_KEY`| Chave base64 de 32 bytes (pode gerar uma nova só para produção)       |

Depois de salvar os secrets, teste em uma janela anônima:

1. `https://sentinelx.<seu-subdominio>.workers.dev/` → **Entrar com GitHub**.
2. Autorize no GitHub → deve cair em `/app` mostrando seu login.
3. Recarregue a página → a sessão continua (cookie `HttpOnly` + `Secure`).
4. **Sair** → volta para a landing e o cookie é limpo.
5. Se o retorno falhar com `/?erro=oauth`, confira se a **Authorization callback URL**
   do app do GitHub bate exatamente com `APP_ORIGIN + /api/auth/github/callback` e se o
   Client Secret salvo é o do app de produção.

---

## 4. Repositório no GitHub e CI/CD

### 4.1. Configurar a identidade do Git e criar o primeiro commit

Se ainda não houver `user.name`/`user.email` configurados, defina-os (use o e-mail
associado à sua conta GitHub para os commits contarem no perfil):

```powershell
git config user.name "Seu Nome"
git config user.email "seu-email-do-github@users.noreply.github.com"
git add .
git commit -m "chore: initial SentinelX setup"
```

Antes de comitar, confirme que `.dev.vars`, `.cloudflare/`, `.wrangler/`, `node_modules/`
e `playwright-report/` **não** aparecem em `git status`. (O `.prettierignore` já ignora
`.cloudflare/`, `.wrangler/`, `migrations/` e `docs/`; os arquivos do código, workflow e
configurações continuam formatados pelo Prettier.)

### 4.2. Criar o repositório e enviar o código

1. Crie um repositório vazio no GitHub (sem README, sem `.gitignore`).
2. Conecte e envie:

```powershell
git remote add origin https://github.com/<seu-usuario>/SentinelX.git
git branch -M main
git push -u origin main
```

### 4.3. Criar o token de API da Cloudflare para o GitHub Actions

1. Abra <https://dash.cloudflare.com/profile/api-tokens> → **Create Token** →
   **Create Custom Token**.
2. Nome: `SentinelX GitHub Actions`.
3. Permissões:
   - **Account → Workers Scripts → Edit**
   - **Account → D1 → Edit**
   - **Account → Account Settings → Read**
4. Em **Account Resources**, selecione a sua conta Cloudflare.
5. Crie o token e copie o valor uma vez.

### 4.4. Cadastrar os secrets no GitHub

No repositório: **Settings → Secrets and variables → Actions → New repository secret**:

| Secret                  | Valor                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Token criado no passo 4.3                                             |
| `CLOUDFLARE_ACCOUNT_ID` | ID da conta (visível na URL do dashboard ou em `wrangler whoami`)    |

Nenhum segredo da aplicação (GitHub OAuth, chave de webhook) vai para o GitHub Actions:
eles ficam apenas nos secrets do Worker, configurados no passo 3.7.

### 4.5. O que o workflow faz

O arquivo `.github/workflows/ci.yml` roda em todo `push` e `pull_request`:

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm test` (testes do Worker com D1 real em Miniflare + testes do cliente em jsdom)
6. `pnpm build`
7. `pnpm exec cf deploy --prebuilt --dry-run` (valida a configuração de deploy sem enviar nada)
8. `pnpm db:migrate:local` (aplica as migrações no D1 local usado pelos testes de ponta a ponta)
9. `pnpm exec playwright test` (smoke tests e axe em desktop e 360 px com o Chrome do runner)

Apenas em `push` para `main`, depois de tudo verde, o job `deploy` roda:

```powershell
pnpm db:migrate:remote
pnpm deploy
```

Enquanto `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` não estiverem cadastrados,
esse job fica verde e apenas ignora as duas etapas de publicação, mostrando um aviso
(`Deploy ignorado`) no resumo da execução. Assim o CI não quebra em forks nem antes de
os secrets existirem. Se preferir publicar manualmente do computador, basta rodar os
dois comandos acima.

---

## 5. Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| `/?erro=oauth` depois de autorizar no GitHub | Callback do OAuth App diferente de `APP_ORIGIN + /api/auth/github/callback`, ou Client ID/Secret trocados | Confira os três valores no GitHub e nos secrets do Worker |
| `server_misconfigured` ao clicar em entrar | Falta `APP_ORIGIN` ou app OAuth não configurado | Preencha o `.dev.vars` (local) ou os secrets do Worker (produção) |
| `wrangler d1 ...` reclama de permissão | Token sem `d1:write` | `pnpm exec wrangler login` de novo |
| `pnpm deploy` pede login ou diz `Not authenticated` | Sessão do `cf` ausente/expirada | `pnpm exec cf auth login` |
| `pnpm deploy` falha dizendo que o banco não existe | `database_id` ainda é o fictício ou divergente entre os dois arquivos | Repita o passo 3.2 |
| Testes do Worker falham ao iniciar | Porta/workerd preso ou dependências desatualizadas | `pnpm install --frozen-lockfile` e rode `pnpm test:workers` isoladamente |
| `playwright` não acha o navegador | Chrome não instalado no caminho padrão | Instale o Google Chrome ou rode `pnpm exec playwright install chromium` e remova `channel: "chrome"` de `playwright.config.ts` |
| Página pública retorna 500 no preview local | D1 local sem as migrações | Rode `pnpm db:migrate:local` ou use `pnpm test:e2e`, que já migra antes do Playwright |
| Login funciona local, mas não em produção | `APP_ORIGIN` com barra no final ou apontando para localhost | Use a URL pública exata, sem `/` no final |
