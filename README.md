<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/JuaoX/SentinelX/main/public/brand/sentinelx-logo-dark.png" />
    <img src="https://raw.githubusercontent.com/JuaoX/SentinelX/main/public/brand/sentinelx-logo-light.png" alt="SentinelX" width="320" />
  </picture>
</h1>

<p align="center">
  Monitoramento de uptime simples e gratuito, feito para caber no plano gratuito da Cloudflare.
</p>

<p align="center">
  <a href="https://github.com/JuaoX/SentinelX/actions/workflows/ci.yml"><img src="https://github.com/JuaoX/SentinelX/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=000" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=fff" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflare&logoColor=fff" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="Licença MIT" />
</p>

**Aplicação:** <https://sentinelx.juaox.workers.dev>  
**Demonstração:** <https://sentinelx.juaox.workers.dev/#demonstracao>  
**Status público real:** <https://sentinelx.juaox.workers.dev/status/m7aadnk7zhvs>

O SentinelX verifica sites a cada 5 minutos, registra cada queda, abre um incidente após duas falhas seguidas e avisa no Discord quando o site cai e quando volta. A página pública de status permite compartilhar o estado dos serviços sem expor dados da conta.

## Capturas

| Landing                                                    | Demonstração na landing                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Landing do SentinelX](docs/capturas/landing-desktop.png) | ![Demonstração na landing do SentinelX](docs/capturas/demo-desktop.png) |

## Stack

- **Frontend:** React 19, Vite 8, TypeScript strict, Tailwind CSS v4, shadcn/ui via `radix-ui`, React Router 8, TanStack Query 5, React Hook Form, Zod, Recharts, Motion.
- **Backend:** Cloudflare Workers com assets estáticos, Hono, D1, Drizzle ORM e Cron Trigger por minuto.
- **Qualidade:** Vitest com D1 real em Miniflare, Testing Library, Playwright, `@axe-core/playwright`, ESLint, Prettier, pnpm e GitHub Actions.

## Como funciona

1. **Autenticação:** login somente com GitHub (OAuth com `state` e PKCE S256), sessão em cookie `HttpOnly` e `Secure`, CSRF em toda escrita e autorização no servidor em todas as rotas.
2. **Monitores:** até 5 sites por usuário e 30 monitores ativos no total, com limites garantidos por triggers no D1. Cada verificação faz `GET` anônimo com timeout de 10 segundos e até 3 redirecionamentos; só conta como no ar uma resposta HTTP final entre 200 e 299.
3. **Incidentes e alertas:** a regra pura abre o incidente na segunda falha consecutiva e fecha na primeira verificação bem-sucedida. As notificações entram na outbox no mesmo batch atômico da verificação e são entregues ao webhook do Discord, com retentativas, backoff e respeito a `Retry-After`.
4. **Painel e páginas públicas:** disponibilidade de 24 h, 7 dias e 30 dias, gráfico de tempo de resposta, histórico de incidentes, atualização automática e botão Atualizar. A rota pública `/status/:slug` expõe somente nome, hostname, status, disponibilidade, gráfico e incidentes.
5. **Cron único:** um Cron Trigger `* * * * *` processa até 6 monitores vencidos por minuto, entrega até 3 alertas pendentes e faz a limpeza periódica de dados expirados.

Monitores pausados não são verificados e o tempo de pausa não entra na disponibilidade. A demonstração fica na própria landing, com dados estáticos, somente leitura e sem chamar a API.

## Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> W[Cloudflare Worker + assets estáticos]
  W -->|/api/*| H[Hono]
  H --> D[(D1 + Drizzle)]
  H -.->|OAuth| G[GitHub]
  C[Cron Trigger * * * * *] --> K[Verificações HTTP + incidentes]
  K --> D
  K --> A[Outbox de alertas] -->|webhook| Discord
```

- `src/client/features/` organiza landing, dados de demonstração, autenticação, painel, monitores e página pública.
- `src/server/routes/` contém apenas rotas HTTP; validação, autorização e regras ficam em `src/server/middleware/` e `src/server/services/`.
- `src/shared/` concentra schemas Zod, DTOs e validações puras usadas no cliente e no servidor.
- A regra de incidentes é uma função pura testada sem relógio nem banco (`evaluateIncidentRule`).

## Segurança

- Sessão em cookie `__Host-` com `HttpOnly`, `Secure` e `SameSite=Lax`; apenas o hash SHA-256 do token fica no D1.
- CSRF por validação de `Origin` e token double-submit em toda mutação.
- Webhooks do Discord restritos ao domínio oficial, criptografados com AES-256-GCM no D1 e nunca devolvidos pela API.
- Validação anti-SSRF bloqueia protocolos e portas inválidos, credenciais, IPs literais e hosts internos; cada redirecionamento é revalidado.
- Rate limit atômico no D1: 60 escritas por minuto por usuário, 120 requisições por minuto por IP na página pública e limites próprios em OAuth e logout.
- CSP restritiva, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`.
- Limitações conhecidas do anti-SSRF estão documentadas em [SECURITY.md](SECURITY.md).

## Qualidade e testes

- **Worker:** testes de integração com D1 real em Miniflare cobrindo schema, triggers, OAuth, sessão, CSRF, rate limit, CRUD, validação anti-SSRF, executor HTTP, cron, incidentes, outbox, entrega de alertas, página pública e retenção.
- **Cliente:** testes em jsdom com Testing Library para cliente HTTP, landing com demonstração estática, página pública, tema, rotas protegidas, painel e monitores.
- **Ponta a ponta:** Playwright em desktop (1280 px) e mobile (360 px), incluindo acessibilidade com axe (WCAG 2.2 AA) em temas claro e escuro e navegação por teclado no gráfico.
- **CI:** formatação, lint, tipos, testes, build, dry-run de deploy e Playwright a cada push e pull request.

## Rodando localmente

Pré-requisitos: Node.js 22.22 ou mais recente, pnpm 12, Git, Google Chrome e uma conta gratuita na Cloudflare. O passo a passo completo de OAuth, D1, secrets e deploy está em [docs/guia-configuracao.md](docs/guia-configuracao.md).

```powershell
pnpm install --frozen-lockfile
Copy-Item .dev.vars.example .dev.vars
pnpm db:migrate:local
pnpm dev
```

Abra <http://localhost:5173>. Sem `.dev.vars`, a landing (com a demonstração) e `/api/health` funcionam, mas o login não conclui.

| Comando         | Descrição                                               |
| --------------- | ------------------------------------------------------- |
| `pnpm dev`      | Sobe Vite, Worker e D1 local em `http://localhost:5173` |
| `pnpm check`    | Formatação, lint, tipos, testes e build                 |
| `pnpm test:e2e` | Migra o D1 local, gera o build e executa o Playwright   |
| `pnpm deploy`   | Gera o build e publica com `cf deploy --prebuilt`       |

## Deploy

O app está publicado em Cloudflare Workers com Worker `sentinelx`, assets estáticos, Cron Trigger por minuto e banco D1 `sentinelx-db`. O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) aplica as migrações e publica em `main` após os checks quando `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` estão configurados nos secrets do repositório. Sem esses secrets, o deploy é manual com `pnpm deploy`.

## Documentação

- [Guia de configuração](docs/guia-configuracao.md)
- [Plano da Fase 1](docs/plano-fase-1.md)
- [Como contribuir](CONTRIBUTING.md)
- [Política de segurança](SECURITY.md)
- [Código de conduta](CODE_OF_CONDUCT.md)

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
