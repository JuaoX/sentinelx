# SentinelX: Plano da Fase 1

> **Status:** aprovado com ajustes em 30/12/2026; Fase 2 em execução.
> **Data da pesquisa:** 30/12/2026.
> **Ajustes aprovados incorporados:** limite global de 30 monitores ativos (além de 5 por usuário); "No ar" somente para HTTP 200 a 299; monitor pausado aparece como "Pausado" e o tempo de pausa não conta na disponibilidade; demonstração estática identificada como exemplo + página pública de status real monitorando sites externos.
> **Escopo:** plano de produto, telas, dados, rotas, limites do plano gratuito e riscos. Nenhum código de aplicação foi criado nesta fase.

## 1. Resumo

SentinelX é um monitor de sites para portfólio: o usuário entra com GitHub, cadastra até 5 endereços, o sistema verifica cada um a cada ~5 minutos, mantém histórico, abre um incidente após 2 falhas seguidas, avisa por webhook do Discord na queda e na recuperação, e publica uma página de status em `/status/:slug`.

Princípios que vou seguir:

- Escopo pequeno, acabamento profissional: tudo em português na interface, código e nomes técnicos em inglês.
- Segurança não é opcional: autorização no servidor em toda consulta, SSRF tratado em profundidade, segredos só no servidor.
- Custo zero real: um único Worker, um único D1, um único Cron Trigger, sem serviços pagos.
- Regras de incidente, segurança de URL e cálculo de disponibilidade serão funções puras e testadas.
- Nada será declarado como testado sem ter sido executado.

Fora do escopo, conforme combinado: pagamentos, app móvel, SMS, e-mail, equipes e várias regiões.

---

## 2. Decisões de produto e regras

### 2.1 Verificação

- **Frequência:** cada monitor ativo é verificado a cada 5 minutos, contados a partir da verificação anterior. O cron roda a cada minuto e processa apenas os monitores vencidos, em lotes pequenos. Isso permite suportar mais monitores sem estourar o limite de 50 subrequisições por invocação.
- **Método:** `GET`, sem enviar cookies, credenciais ou cabeçalhos de autenticação. O corpo da resposta é sempre descartado/cancelado e nunca lido para armazenamento.
- **O que é "no ar":** resposta final com status HTTP entre **200 e 299**, dentro do tempo limite. Redirecionamentos são seguidos até 3 vezes; se a resposta final não for 2xx, ou se houver erro de rede, TLS, timeout, URL bloqueada ou excesso de redirecionamentos, a verificação conta como falha.
- **Redirecionamentos:** seguidos manualmente, no máximo 3. Cada destino é revalidado contra as regras de SSRF antes de ser acessado. Se o redirecionamento for inválido/bloqueado ou passar de 3, a verificação falha.
- **Timeout:** orçamento total de 10 segundos por monitor, incluindo todos os redirecionamentos. O timeout não é maior porque o cron precisa terminar bem antes do limite de 15 minutos e porque a experiência de um site realmente fora do ar não deve esperar mais que isso.
- **Tempo de resposta:** tempo total até os cabeçalhos da resposta final (incluindo redirecionamentos). É registrado para respostas HTTP, inclusive 4xx/5xx; fica nulo em timeout/erro de rede. As médias usam apenas verificações com tempo medido.
- **Limites do alvo:** somente `http` e `https`, portas padrão (80/443), sem usuário/senha na URL, sem IP literal (explico abaixo), domínio com pelo menos um ponto e host que não seja localhost/local.
- **Por que não aceito IP literal:** a documentação do Workers informa que `fetch()` direto para IP literal retorna 403 no Worker implantado (exceto 1.1.1.1). Permitir IP público geraria falsos incidentes. Então o formulário exige um domínio; ainda assim, a função pura de validação classifica e bloqueia IPs privados/reservados, inclusive em redirecionamentos.

### 2.2 Incidentes

Regra pura, sem I/O, que recebe o estado anterior do monitor e o resultado da verificação e devolve o próximo estado + eventual evento de incidente.

| Situação anterior | Resultado da verificação | Próximo estado | Incidente / alerta |
| --- | --- | --- | --- |
| Sem falhas ou 1 falha, sem incidente aberto | Sucesso | 0 falhas, estado "no ar" | Nenhum |
| Sem falhas, sem incidente aberto | 1ª falha | 1 falha; guarda o horário da 1ª falha | Nenhum |
| 1 falha, sem incidente aberto | 2ª falha | 2+ falhas | **Abre incidente** (`started_at` = 1ª falha, `opened_at` = agora); enfileira alerta "queda" |
| Incidente aberto | Nova falha | Continua aberto | Nenhum alerta novo |
| Incidente aberto | Sucesso | 0 falhas, estado "no ar" | **Fecha incidente** (`resolved_at` = agora); enfileira alerta "recuperação" |
| Sem incidente aberto | Sucesso após falhas | 0 falhas | Nenhum |

- O incidente começa a contar da **primeira falha** (`started_at`), mas só é aberto e alertado na segunda falha consecutiva.
- **Pausar** não fecha incidente: as verificações param, o monitor aparece como **"Pausado"** e o tempo de pausa não entra na disponibilidade (ela é calculada só sobre verificações registradas). Um incidente aberto permanece aberto e só fecha na primeira verificação bem-sucedida depois de retomar.
- **Editar a URL** zera a sequência de falhas e volta o último estado para "aguardando verificação"; se houver incidente aberto, ele continua e fecha na primeira verificação bem-sucedida da nova URL. Editar nome ou webhook não mexe no estado.
- **Excluir** o monitor remove em cascata verificações, resumos, incidentes e notificações.

### 2.3 Alertas (Discord)

- O webhook é opcional por monitor. Só é aceito `https://discord.com/api/webhooks/<id>/<token>` (sem query string, sem redirecionamentos).
- A URL é armazenada **criptografada com AES-GCM**; a chave fica apenas em segredo do Worker (`WEBHOOK_ENCRYPTION_KEY`). A API nunca devolve a URL nem parte dela: apenas `hasWebhook: true/false`.
- Ao abrir ou fechar um incidente, crio uma linha em uma **outbox** (`notifications`) dentro da mesma transação em lote das verificações. O cron tenta entregar até 3 notificações por invocação.
- **Retentativas:** até 5 tentativas com backoff (1, 5, 15 e 60 min). Respeito `429` + `Retry-After` do Discord. Erros 401/403/404 são definitivos e marcam a notificação como falha; rede/5xx/timeout tentam de novo.
- A mensagem não permite menções (`allowed_mentions: { parse: [] }`) e usa `?wait=true` para ter confirmação real do Discord. O corpo da resposta do Discord não é armazenado.
- Deduplicação garantida por `UNIQUE (incident_id, kind)`: no máximo um alerta de queda e um de recuperação por incidente.

### 2.4 Disponibilidade, gráfico e histórico

- **24 h:** janela rolante das últimas 24 horas, calculada a partir das verificações detalhadas.
- **7 d:** soma dos resumos diários dos últimos 7 dias UTC, incluindo o dia atual.
- **30 d:** soma dos resumos diários dos últimos 30 dias UTC, incluindo o dia atual.
- A disponibilidade é `verificações no ar / total de verificações` da janela. Sem verificações na janela, exibo `-` (nunca 100% artificial).
- **Gráfico de tempo de resposta:** 24 h em blocos de 30 minutos (48 pontos, a partir das verificações); 7 d e 30 d com a média diária dos resumos. O gráfico tem resumo textual e alternativa em tabela.
- **Retenção:** verificações detalhadas por 7 dias (limpeza horária indexada); resumos diários por 30 dias. Incidentes e notificações ficam enquanto o monitor existir (volume pequeno). A limpeza roda dentro do mesmo cron, em uma janela fixa por hora.

### 2.5 Limites de monitores, slug e demonstração

- O limite de **5 monitores por usuário** é garantido por um **trigger no D1** além da checagem no serviço, para evitar corrida em criações simultâneas.
- O limite **global de 30 monitores ativos** (não pausados) também é garantido por triggers no D1: criar monitor ativo ou retomar um monitor pausado é bloqueado com mensagem clara quando já existem 30 ativos. Pausar um monitor libera uma vaga; monitores pausados continuam contando apenas no limite de 5 por usuário. A API valida antes e mapeia o erro do trigger (`global_active_monitor_limit_reached`) para a mesma mensagem amigável, inclusive em corrida.
- Cada monitor recebe um `slug` aleatório de 12 caracteres (base32 minúsculo) na criação, imutável. A página pública mostra nome, hostname (sem caminho/query), status, disponibilidade, gráfico e incidentes: nunca dados do dono, URL completa, id interno ou webhook.
- **Demonstração estática:** "Ver demonstração" abre `/demo`, com dados de exemplo embutidos no bundle do cliente, claramente identificados como exemplo. Não cria sessão, não chama API e não tem nenhum controle de escrita. As páginas públicas de exemplo usam slugs reservados `demo-*` e são renderizadas pelo mesmo componente da página real, só que com os dados de exemplo. Nenhuma rota de API aceita um "modo demo". O horário de "última verificação" da demo é relativo a uma data fixa de referência para não parecer dado ao vivo.
- **Página pública real:** além da demo, o deploy publica `/status/:slug` com dados reais de monitores ativos de sites externos (ex.: sites institucionais ou de serviços públicos estáveis), cadastrados pelo operador na própria aplicação. O link fica visível no README e na landing; não há dados fake nessa página.

---

## 3. Telas e rotas do frontend

Todas as telas são mobile-first a partir de 360 px, com tema claro/escuro e estados de carregando, vazio, erro e sucesso.

| Rota | Acesso | Conteúdo e ações | Estados |
| --- | --- | --- | --- |
| `/` | Público | Proposta do produto em linguagem simples, como funciona (3 passos), "Entrar com GitHub" e "Ver demonstração". Se logado, mostra "Abrir painel". | Erro de login via `?erro=oauth`; carregando sessão |
| `/demo` | Público, somente leitura | Painel de exemplo com 3 monitores (um no ar, um fora do ar com incidente aberto, um pausado), aviso de demonstração, links para as páginas públicas de exemplo. Sem botões de criar/editar/pausar/excluir. | - |
| `/demo/monitors/:demoId` | Público, somente leitura | Mesma experiência do painel de um monitor, com dados de exemplo e link para a página pública de exemplo. | Monitor de demo inexistente → não encontrado |
| `/app` | Autenticado | Lista dos monitores do usuário (até 5) com status, host, última verificação e disponibilidade 24 h; botão "Novo monitor" (desabilitado com explicação ao atingir 5); botão de tema e menu do usuário com sair. | Carregando (skeleton), vazio com CTA, erro com "Tentar novamente", sessão expirada → landing |
| `/app/monitors/new` | Autenticado | Formulário: nome, URL e webhook do Discord opcional, com texto de ajuda. Limite de 5 e erros de campo vindos do servidor. | Enviando, sucesso (vai para o detalhe + toast), erro de limite, erro de validação |
| `/app/monitors/:id` | Dono do monitor | Status atual, última verificação, link público + copiar, ações (editar, pausar/retomar, excluir com confirmação), cards de disponibilidade 24 h/7 d/30 d, gráfico de tempo de resposta com seletor de período e tabela alternativa, histórico de incidentes, aviso de incidente aberto. | Carregando, não encontrado (inclusive monitor de outro usuário), erro, pausado, sem dados, erro de ação |
| `/app/monitors/:id/edit` | Dono do monitor | Edição de nome, URL e webhook. O webhook atual nunca é preenchido: mostro "Webhook configurado" e ofereço removê-lo ou substituí-lo. | Enviando, sucesso (volta ao detalhe + toast), erros de campo |
| `/status/:slug` | Público | Página pública: nome + hostname, status com ícone e texto, última verificação, incidente ativo, disponibilidade 24 h/7 d/30 d, gráfico com seletor de período e tabela alternativa, histórico de incidentes, atualização automática a cada 60 s. | Carregando, não encontrado, erro com retry, sem dados, pausado; slugs `demo-*` usam dados de exemplo |
| `*` | Público | Página 404 com link para o início. | - |

### Padrões de interface e acessibilidade (WCAG 2.2 AA)

- Status sempre com **ícone + texto**: "No ar", "Fora do ar", "Pausado", "Aguardando verificação", "Sem dados". Nunca só cor.
- Componentes shadcn/ui (Radix) para diálogos, menus e abas, com foco visível, navegação por teclado e retorno de foco.
- Formulários com React Hook Form + Zod compartilhado; `label` explícito, `aria-invalid`, `aria-describedby`, resumo de erros e foco no primeiro erro.
- Alvos de toque de pelo menos 44 px, contraste mínimo 4,5:1 para texto e 3:1 para componentes, layout em uma coluna a partir de 360 px.
- Gráficos com `<figure>`, título, resumo textual e botão "Ver dados em tabela"; animações desligadas com `prefers-reduced-motion`.
- Toasts e atualizações assíncronas com `aria-live="polite"`; nenhuma atualização automática rouba foco.
- Tema claro/escuro com padrão escuro, alternado por botão e persistido em `localStorage`, aplicado antes da primeira pintura; `<html lang="pt-BR">`.
- Datas relativas com `<time datetime>` e valor absoluto acessível.

---

## 4. Modelo de dados (D1 / SQLite)

Todos os horários são inteiros em milissegundos UTC (`INTEGER`). Dias de resumo são `TEXT` no formato `YYYY-MM-DD` (UTC). Chaves primárias textuais usam UUID v4, exceto onde indicado.

### 4.1 Tabelas

**`users`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | TEXT PK | UUID |
| `github_id` | TEXT NOT NULL UNIQUE | id numérico do GitHub guardado como texto |
| `login` | TEXT NOT NULL | login GitHub |
| `name` | TEXT NULL | nome público |
| `avatar_url` | TEXT NULL | avatar público |
| `created_at`, `updated_at` | INTEGER NOT NULL | |

**`sessions`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `token_hash` | TEXT PK | SHA-256 do token opaco; o token bruto só existe no cookie |
| `user_id` | TEXT NOT NULL FK → `users(id)` ON DELETE CASCADE | |
| `expires_at` | INTEGER NOT NULL | 7 dias |
| `created_at` | INTEGER NOT NULL | |

Índices: `idx_sessions_user_id (user_id)`, `idx_sessions_expires_at (expires_at)`.

**`monitors`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | TEXT PK | UUID |
| `user_id` | TEXT NOT NULL FK → `users(id)` ON DELETE CASCADE | |
| `name` | TEXT NOT NULL | 1 a 60 caracteres |
| `url` | TEXT NOT NULL | URL normalizada |
| `slug` | TEXT NOT NULL UNIQUE | 12 caracteres, nunca começa com `demo-` |
| `webhook_url_encrypted` | TEXT NULL | AES-GCM; nunca sai do servidor |
| `is_paused` | INTEGER NOT NULL DEFAULT 0 | 0/1 |
| `paused_at` | INTEGER NULL | início da pausa atual; NULL quando ativo; tempo pausado não conta na disponibilidade |
| `last_status` | TEXT NOT NULL DEFAULT 'unknown' | `unknown` / `up` / `down` |
| `last_http_status` | INTEGER NULL | status HTTP final |
| `last_response_time_ms` | INTEGER NULL | |
| `last_error_code` | TEXT NULL | código seguro, sem mensagem interna |
| `last_checked_at` | INTEGER NULL | |
| `next_check_at` | INTEGER NULL | NULL quando pausado |
| `consecutive_failures` | INTEGER NOT NULL DEFAULT 0 | |
| `first_failure_at` | INTEGER NULL | horário da 1ª falha da sequência atual |
| `created_at`, `updated_at` | INTEGER NOT NULL | |

Índices/constraints:

- `idx_monitors_user_created (user_id, created_at)`: lista do dono.
- `idx_monitors_due (next_check_at) WHERE is_paused = 0`: índice parcial para a busca de vencidos.
- Trigger `trg_monitors_user_limit_ins` (`BEFORE INSERT`) que aborta com `monitor_limit_reached` se o usuário já tiver 5 monitores.
- Trigger `trg_monitors_global_active_ins` (`BEFORE INSERT`) que aborta com `global_monitor_limit_reached` se o novo monitor não estiver pausado e já houver 30 monitores ativos.
- Trigger `trg_monitors_global_active_resume` (`BEFORE UPDATE OF is_paused`) que aborta com `global_active_monitor_limit_reached` ao retomar (`1 → 0`) com 30 monitores já ativos. Pausar (`0 → 1`) sempre libera a vaga; o serviço também valida antes para devolver a mensagem amigável.

**`checks`** (retenção de 7 dias)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `monitor_id` | TEXT NOT NULL FK → `monitors(id)` ON DELETE CASCADE | |
| `checked_at` | INTEGER NOT NULL | |
| `status` | TEXT NOT NULL | `up` / `down` |
| `http_status` | INTEGER NULL | |
| `response_time_ms` | INTEGER NULL | |
| `error_code` | TEXT NULL | `timeout`, `network`, `tls`, `http_status`, `too_many_redirects`, `blocked_url`, `invalid_redirect`, `unknown` |

Índice: `idx_checks_monitor_checked (monitor_id, checked_at)`: cobre 24 h, gráfico e limpeza por monitor. Não crio índice global em `checked_at` para não pagar escrita extra em cada verificação; a limpeza é feita por monitor usando o índice composto.

**`daily_summaries`** (retenção de 30 dias)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `monitor_id` | TEXT NOT NULL FK → `monitors(id)` ON DELETE CASCADE | |
| `day` | TEXT NOT NULL | `YYYY-MM-DD` UTC |
| `total_checks` | INTEGER NOT NULL DEFAULT 0 | |
| `up_checks` | INTEGER NOT NULL DEFAULT 0 | |
| `response_time_sum_ms` | INTEGER NOT NULL DEFAULT 0 | |
| `response_time_count` | INTEGER NOT NULL DEFAULT 0 | amostras com tempo medido |
| `updated_at` | INTEGER NOT NULL | |

PK composta `(monitor_id, day)`. Índice `idx_daily_summaries_day (day)` para a limpeza. `down_checks` e média são derivados.

**`incidents`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | TEXT PK | UUID |
| `monitor_id` | TEXT NOT NULL FK → `monitors(id)` ON DELETE CASCADE | |
| `started_at` | INTEGER NOT NULL | 1ª falha |
| `opened_at` | INTEGER NOT NULL | 2ª falha consecutiva |
| `resolved_at` | INTEGER NULL | primeira verificação bem-sucedida; NULL = aberto |
| `cause_code` | TEXT NULL | código da falha que abriu |
| `cause_http_status` | INTEGER NULL | |
| `created_at`, `updated_at` | INTEGER NOT NULL | |

Índices: `idx_incidents_monitor_started (monitor_id, started_at DESC)`; índice único parcial `idx_incidents_one_open (monitor_id) WHERE resolved_at IS NULL` (garante no máximo um incidente aberto por monitor).

**`notifications`** (outbox de alertas)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | TEXT PK | UUID |
| `incident_id` | TEXT NOT NULL FK → `incidents(id)` ON DELETE CASCADE | |
| `kind` | TEXT NOT NULL | `opened` / `resolved` |
| `status` | TEXT NOT NULL DEFAULT 'pending' | `pending` / `sent` / `failed` |
| `attempts` | INTEGER NOT NULL DEFAULT 0 | |
| `next_attempt_at` | INTEGER NOT NULL | |
| `sent_at` | INTEGER NULL | |
| `last_error_code` | TEXT NULL | ex.: `http_429`, `http_404`, `timeout` |
| `created_at`, `updated_at` | INTEGER NOT NULL | |

Constraints: `UNIQUE (incident_id, kind)`; índice parcial `idx_notifications_pending (next_attempt_at) WHERE status = 'pending'`.

**`rate_limits`**

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `key` | TEXT PK | ex.: `auth:ip:<sha256>`, `write:user:<id>`, `public:ip:<sha256>` |
| `window_start` | INTEGER NOT NULL | |
| `count` | INTEGER NOT NULL | |
| `expires_at` | INTEGER NOT NULL | |

Índice `idx_rate_limits_expires (expires_at)` para limpeza. IPs são guardados só como hash.

### 4.2 Relacionamentos

```mermaid
erDiagram
  users ||--o{ sessions : possui
  users ||--o{ monitors : cadastra
  monitors ||--o{ checks : registra
  monitors ||--o{ daily_summaries : resume
  monitors ||--o{ incidents : abre
  incidents ||--o{ notifications : enfileira
```

### 4.3 Decisões de integridade e retenção

- `db.batch()` do D1 roda em uma transação SQLite: agrupo a gravação das verificações, atualizações de monitores, resumos, incidentes e outbox em um único batch atômico.
- Não uso transações interativas (o D1 não as aceita); escritas condicionais e constraints (trigger de limite, índices únicos parciais, `UNIQUE` da outbox) resolvem as corridas.
- Limpeza horária (mesmo cron, minuto fixo): verificações com mais de 7 dias por monitor; resumos com `day` anterior à janela de 30 dias; sessões e contadores expirados; lotes limitados para não gerar transações gigantes.
- `EXPLAIN QUERY PLAN` será verificado nos testes de integração para as consultas quentes (vencidos, pendências, verificações por monitor, incidentes por monitor, resumos por período).

---

## 5. Rotas da API (Hono)

Todas as rotas ficam sob `/api`. Rotas de escrita exigem sessão + CSRF + verificação de origem. Erros seguem `{ error: { code, message, fieldErrors? } }`; detalhes internos nunca vão para o navegador.

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| GET | `/api/health` | Público | Verificação simples de saúde, sem D1 |
| GET | `/api/auth/github` | Público + rate limit | Gera `state` + PKCE (S256), grava cookie temporário e redireciona ao GitHub |
| GET | `/api/auth/github/callback` | Público + cookie OAuth + rate limit | Valida `state`, troca `code` + `code_verifier`, busca perfil, cria/atualiza usuário e sessão, define cookies e redireciona a `/app` |
| GET | `/api/auth/me` | Público | `{ user }` ou `{ user: null }` |
| POST | `/api/auth/logout` | Sessão + CSRF | Apaga a sessão no D1 e limpa cookies |
| GET | `/api/monitors` | Sessão | Monitores do usuário + status atual + disponibilidade 24 h |
| POST | `/api/monitors` | Sessão + CSRF | Cria monitor (máx. 5); webhook validado e criptografado |
| GET | `/api/monitors/:id` | Dono | Detalhe + disponibilidade 24 h/7 d/30 d + série do gráfico (`?range=24h\|7d\|30d`) |
| PATCH | `/api/monitors/:id` | Dono + CSRF | Edita nome/URL; `webhookUrl` string substitui, `null` remove, ausente mantém |
| POST | `/api/monitors/:id/pause` | Dono + CSRF | Pausa; `next_check_at = NULL`; incidente aberto permanece |
| POST | `/api/monitors/:id/resume` | Dono + CSRF | Retoma; `next_check_at = agora` |
| DELETE | `/api/monitors/:id` | Dono + CSRF | Exclui monitor e dados em cascata |
| GET | `/api/monitors/:id/incidents` | Dono | Histórico de incidentes (até 50) |
| GET | `/api/public/status/:slug` | Público + rate limit | Projeção pública + disponibilidade + série (`?range=`) + incidentes (até 20) |

Regras transversais:

- **Autorização:** toda consulta/atualização de monitor inclui `user_id = sessão.userId`; monitor inexistente ou de outro usuário responde **404** (não 403), sem revelar existência. Testes com dois usuários cobrem cada rota.
- **Rotas finas:** `server/routes/` só faz parsing, validação Zod, chamada ao serviço e resposta. Propriedade, regras de negócio e acesso ao D1 ficam em `server/services/` e `server/db/`.
- **Rate limits (D1, janela fixa):** auth início/callback 20 e 30 por 10 min por IP (hash); escritas autenticadas 60/min por usuário; API pública de status 120/min por IP (hash). Resposta 429 com `Retry-After`. Não dependo do binding Rate Limiting do Workers porque ele é aproximado e separado por localidade; contadores no D1 são determinísticos e funcionam no plano gratuito.
- **Cache HTTP:** respostas públicas com `Cache-Control: public, max-age=60` para reduzir leituras repetidas.

### 5.1 Autenticação, sessão e CSRF em detalhe

- **Cookies em produção:** `__Host-sentinelx_session` (HttpOnly, Secure, SameSite=Lax, Path=/, sem Domain, 7 dias); `__Host-sentinelx_csrf` (Secure, SameSite=Lax, Path=/, legível pelo JS, mesmo prazo); `__Host-sentinelx_oauth` (HttpOnly, Secure, SameSite=Lax, Path=/, 10 min). O prefixo `__Host-` impede injeção por subdomínio.
- **Sessão:** token aleatório de 32 bytes; o banco guarda só o SHA-256. Logout apaga a linha. Expiração verificada no servidor a cada requisição.
- **OAuth:** `state` aleatório comparado em tempo constante + PKCE S256; escopo mínimo `read:user` (sem e-mail, sem repositórios, sem `offline_access`). O token do GitHub é usado só para ler o perfil e descartado imediatamente: portanto a mudança do GitHub para tokens expiráveis (novos apps a partir de 05/01/2027) não nos afeta.
- **CSRF:** dupla proteção em todo POST/PATCH/DELETE: `Origin` precisa ser igual a `APP_ORIGIN` **e** o cabeçalho `X-CSRF-Token` precisa bater com o cookie CSRF (comparação em tempo constante). O cliente lê o cookie CSRF e envia o cabeçalho; um site malicioso não consegue ler o cookie nem enviar esse cabeçalho.
- **Rate limit de login:** por IP com hash; o IP vem de `CF-Connecting-IP` (não confio em `X-Forwarded-For`). Em desenvolvimento, aceito o fallback local.

---

## 6. Arquitetura e fluxos

### 6.1 Estrutura de pastas

```text
SentinelX/
  docs/
    plano-fase-1.md
  migrations/                 # SQL gerado pelo Drizzle Kit e aplicado no D1
  public/                     # arquivos estáticos (ícones etc.)
  src/
    client/
      features/
        auth/                 # sessão, login, rota protegida
        landing/              # página inicial
        demo/                 # dados de exemplo + telas somente leitura
        monitors/             # lista, criar, editar, pausar, excluir
        dashboard/            # detalhe, disponibilidade, gráfico, incidentes
        public-status/        # página pública /status/:slug
      components/             # layout, tema, status, gráficos, empty/error, shadcn/ui
      lib/                    # cliente HTTP, QueryClient, formatadores
      App.tsx, main.tsx, router.tsx, index.css
    server/
      routes/                 # auth, monitors, public, health (sem regra de negócio)
      services/
        auth/                 # sessão, OAuth, CSRF
        monitors/             # CRUD, limite, slug
        check/                # validação de URL, IP, execução da verificação
        incidents/            # regras puras + serviço de transição
        alerts/               # validação/criptografia do webhook, outbox, entrega
        metrics/              # disponibilidade, séries do gráfico
        maintenance/          # retenção e limpeza
      db/
        schema.ts             # tabelas Drizzle
        queries/              # consultas indexadas e autorizadas
        client.ts
      middleware/             # sessão, CSRF, origem, rate limit, erros
      cron/                   # handler scheduled
      index.ts                # entrada do Worker: fetch + scheduled
    shared/
      schemas/                # Zod de entrada/saída usado pelos dois lados
      types/                  # DTOs e tipos comuns
      constants.ts            # limites, janelas, códigos de erro
  e2e/                        # Playwright
  tests/                      # helpers de integração
  .dev.vars.example
  .github/workflows/ci.yml
  drizzle.config.ts
  eslint.config.js
  package.json
  playwright.config.ts
  pnpm-lock.yaml
  prettier.config.*
  tsconfig.json
  vite.config.ts
  vitest.config.ts
  worker-configuration.d.ts
  wrangler.jsonc
  README.md
```

> Observação: a árvore acima é o alvo; os nomes exatos de arquivos de configuração serão fixados na Fase 2 junto com as versões estáveis.

### 6.2 Fluxo de uma requisição

```mermaid
flowchart LR
  B[Navegador<br/>React + Vite] -->|estáticos| A[Worker: assets]
  B -->|/api/*| W[Worker: Hono]
  W --> MW[Middlewares<br/>origem, CSRF, sessão, rate limit]
  MW --> R[Rotas finas]
  R --> S[Serviços]
  S --> Q[Consultas D1]
  Q --> D[(D1)]
  S -->|OAuth / perfil| GH[GitHub]
```

- Um único Worker serve os arquivos estáticos e a API. `run_worker_first: ["/api/*"]` garante que a API seja tratada pelo Hono; as demais rotas caem no fallback da SPA (`/status/:slug`, `/demo`, etc.).
- Requisições a arquivos estáticos são gratuitas e ilimitadas; só as rotas que chamam o Worker contam no limite diário.
- Sem CORS: frontend e API são da mesma origem, inclusive em desenvolvimento com o plugin do Cloudflare Vite.

### 6.3 Fluxo do cron (um único Cron Trigger: `* * * * *`)

1. **Buscar vencidos:** `SELECT` dos monitores com `is_paused = 0 AND next_check_at <= agora`, ordenados por `next_check_at`, limite **6** (índice parcial).
2. **Verificar em paralelo (até 6):** cada monitor passa pela validação de URL, até 3 redirecionamentos manuais validados, timeout total de 10 s, sem guardar corpo.
3. **Aplicar regras puras:** para cada resultado, calcular novo estado do monitor, evento de incidente e intenção de notificação.
4. **Gravar em um `db.batch()`:** insert das verificações, update dos monitores (`next_check_at = agora + 5 min`), upsert dos resumos diários, insert de incidentes e outbox. `next_check_at` só é atualizado depois da verificação; monitores pausados ou excluídos não são tocados.
5. **Entregar alertas:** buscar até 3 notificações pendentes com `next_attempt_at <= agora`, enviar ao Discord (sem redirecionar), atualizar status/tentativas em outro batch.
6. **Manutenção:** uma vez por hora (minuto fixo), no mesmo cron, apagar dados expirados em lotes limitados (verificações > 7 dias por monitor, resumos fora da janela de 30 dias, sessões e rate limits expirados). Nesse minuto, o lote de verificações pode cair para 5 para manter folga de subrequisições.
7. Se não houver monitores vencidos, o cron só faz as leituras mínimas e termina.

**Concorrência e idempotência:** o próximo cron só ocorre 60 s depois e as verificações têm timeout de 10 s; ainda assim, os índices únicos parciais (incidente aberto e outbox) impedem duplicação de incidente/alerta mesmo se duas execuções se sobrepuserem. Se um monitor não for processado em um minuto por excesso de fila, ele continua vencido e é pego no minuto seguinte: atraso, nunca perda.

### 6.4 Pipeline de verificação e SSRF

1. **Validar URL de entrada** (função pura, também usada na criação/edição e em cada redirecionamento):
   - apenas `http:`/`https:`;
   - sem `username`/`password`, sem portas diferentes de 80/443;
   - hostname normalizado (minúsculo, sem ponto final), com pelo menos um ponto;
   - rejeitar `localhost`, sufixos `.localhost`, `.local`, `.internal`, `.home.arpa`, `.lan`, `.localdomain`, `.intranet`, `.corp`, `.private` e nomes de metadados conhecidos;
   - rejeitar qualquer IP literal. Ainda assim, a função pura de classificação de IP cobre IPv4 e IPv6 (loopback, RFC 1918, CGNAT, link-local, multicast, reservados, documentação, benchmark, ULA, IPv4 mapeado em IPv6 etc.) e é testada com todos esses casos;
   - rejeitar URL que não seja `http/https`, com caracteres de controle, tamanho acima de 2048 caracteres ou host vazio.
2. **Buscar com `redirect: "manual"`, `cache: "no-store"`, `AbortController` de 10 s**, cabeçalhos mínimos (`User-Agent`, `Accept`). Não envio cookies nem credenciais. Não leio o corpo; chamo `response.body?.cancel()`.
3. **Redirecionamentos:** para 301/302/303/307/308 com `Location`, resolvo a URL relativa, aplico novamente a validação completa e acesso o novo destino. Máximo 3 saltos; sem `Location` ou destino inválido → falha.
4. **Classificar:** 200 a 399 = `up`; 400+ = `down` com `error_code = http_status`; exceções mapeadas para códigos seguros (`timeout`, `network`, `tls`, `blocked_url`, `invalid_redirect`, `unknown`). Mensagens internas de erro não são persistidas nem exibidas.
5. **Proteção de plataforma:** conforme a documentação atual do Workers, `fetch()` implantado bloqueia IP literal (403) e retorna 530 quando um hostname resolve para faixas privadas/reservadas, além de proteger IPs internos da Cloudflare. Nossa validação é a primeira barreira; a da plataforma é defesa em profundidade. Em `workerd` local essas proteções de saída não valem: por isso o validador próprio também bloqueia tudo localmente e os testes de rede externa são mockados.

**O que a proteção SSRF não cobre (vai para o README):**

- Serviços públicos que funcionam como proxy aberto e buscam recursos internos por conta própria (ex.: um encurtador/visualizador público que acessa `169.254.169.254`).
- Conteúdo servido por um IP público que seja sensível, ou endpoints que exigem autenticação e respondem de forma diferente para usuários anônimos.
- DNS rebinding/TOCTOU: a validação da aplicação resolve o hostname e o `fetch` resolve de novo; a mitigação efetiva é a proteção de IP de saída da Cloudflare no ambiente implantado. O `workerd` local não é um sandbox de rede seguro e nunca deve ser exposto publicamente.
- Cadeias de CNAME/redirect que mudam depois da validação (cada salto é revalidado; o conteúdo final não é inspecionado).
- Listas de bloqueio de hostnames locais não são exaustivas; a barreira principal para IPs é a validação de IP literal + proteção da plataforma.
- O monitor faz apenas `GET` anônimo; não há autenticação nem verificação de propriedade do domínio.

### 6.5 Por que o cron roda a cada minuto se a verificação é a cada 5 minutos

Cada invocação do Workers Free tem no máximo **50 subrequisições**. Se o cron rodasse a cada 5 minutos e tentasse processar todos os monitores de uma vez, o limite estouraria rapidamente. Rodando a cada minuto e pegando apenas os vencidos em lotes de 6, cada monitor continua sendo verificado a cada ~5 minutos, o trabalho fica distribuído e o orçamento de subrequisições por invocação permanece seguro.

---

## 7. Limites do plano gratuito e orçamento

### 7.1 Limites conferidos na documentação oficial (30/12/2026)

| Produto | Limite no plano gratuito | Fonte |
| --- | --- | --- |
| Workers: requisições | 100.000/dia (reset 00:00 UTC); invocações de cron contam | https://developers.cloudflare.com/workers/platform/limits/ e /pricing/ |
| Workers: CPU | 10 ms por invocação (HTTP e Cron Trigger) | /workers/platform/limits/ |
| Workers: subrequisições | 50 por invocação (cada salto de redirecionamento conta) | /workers/platform/limits/ |
| Workers: conexões simultâneas de saída | 6 por invocação | /workers/platform/limits/ |
| Workers: memória / tamanho | 128 MB por isolate; 64 MiB de Worker | /workers/platform/limits/ |
| Cron Triggers | 5 por conta; duração máxima de 15 min por invocação | /workers/platform/limits/ e /workers/configuration/cron-triggers/ |
| Arquivos estáticos | 20.000 arquivos por versão, 25 MiB por arquivo; requisições a estáticos são gratuitas e ilimitadas | /workers/platform/limits/ e /workers/static-assets/billing-and-limitations/ |
| D1: linhas lidas | 5.000.000/dia | /d1/platform/pricing/ |
| D1: linhas escritas | 100.000/dia (INSERT, UPDATE, DELETE e manutenção de índices contam) | /d1/platform/pricing/ |
| D1: armazenamento | 5 GB por conta; 500 MB por banco; 10 bancos por conta | /d1/platform/limits/ |
| D1: Time Travel | 7 dias no plano gratuito | /d1/platform/limits/ |
| D1: consultas por invocação | 1.000 (um `db.batch()` conta como 1 consulta) | /d1/platform/limits/ |
| D1: outros | consulta com até 30 s; linha até 2 MB; SQL até 100 KB; 100 parâmetros por consulta | /d1/platform/limits/ |
| GitHub OAuth | Gratuito; escopo `read:user`; token descartado após o login | https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps |
| Discord webhooks | Gratuito; sem limite fixo documentado por webhook; tratar 429 e `Retry-After` | https://docs.discord.com/developers/resources/webhook e /topics/rate-limits |
| GitHub Actions | Repositório público: runners padrão gratuitos | (fora do produto; usado no CI) |

> Datas e limites podem mudar. Antes do deploy da Fase 2, revalidarei estes números; o desenho não depende de nenhum recurso pago.

### 7.2 Orçamento para 30 monitores ativos (meta segura)

Premissas: 30 monitores ativos, cada um verificado 288 vezes/dia (a cada 5 min), lote de 6 monitores por minuto, cron a cada minuto.

| Recurso | Estimativa | Limite grátis | Folga |
| --- | --- | --- | --- |
| Invocações do cron | 1.440/dia | 100.000 req/dia | ~98.560 req/dia para API |
| Verificações | 30 × 288 = 8.640/dia | - |: |
| Subrequisições por invocação do cron (pior caso) | ~36 (6 verificações × até 4 saltos = 24, + 2 selects D1, + 2 batches D1, + 3 alertas, + até 5 na manutenção) | 50 | ~14 |
| Linhas escritas no D1 (estimativa conservadora) | ~8 por verificação → ~69.000/dia + alertas/API/limpeza ≈ 75 a 85 mil | 100.000/dia | ~15 a 25 mil |
| Linhas lidas no D1 | consultas indexadas; dezenas de milhares a poucas centenas de milhares/dia | 5.000.000/dia | alta |
| Armazenamento | verificações de 7 dias: ~60 mil linhas pequenas; resumos: 900 linhas; incidentes: poucos | 500 MB/banco | alta |
| CPU por invocação | caminho de cron enxuto, sem Hono, lotes pequenos; D1/fetch não contam como CPU | 10 ms | a medir na Fase 3 |

**Capacidade e degradação:** com lote de 6 por minuto, a capacidade nominal é de **30 monitores ativos** dentro da cadência de 5 minutos. Entre 31 e ~38 monitores ainda cabe no limite de escritas do D1, mas a fila começa a atrasar verificações; acima de ~40, o limite de escritas do D1 (e não o de requisições) passa a ser o gargalo. Com mais monitores, os vencidos são processados nos minutos seguintes (atraso, não perda). Isso será medido com `meta.rows_written`/`meta.rows_read` reais na Fase 3 e documentado no README. Para este portfólio, 30 monitores ativos + demonstração estática é suficiente; se o projeto crescer, o próximo passo natural é plano pago ou repensar a arquitetura de processamento.

**Por que não dá para simplesmente aumentar o lote:** o limite de 50 subrequisições por invocação não muda com o plano gratuito, e o limite de 10 ms de CPU torna inviável fazer muitas verificações ou payloads grandes na mesma invocação. O desenho privilegia lotes pequenos e previsíveis.

---

## 8. Segurança (resumo das obrigações)

| Requisito | Como será atendido |
| --- | --- |
| SSRF | Validação pura de URL/IP/host, somente http/https, portas 80/443, sem IP literal, redirecionamentos manuais revalidados (máx. 3), timeout total de 10 s, sem guardar corpo; proteção de plataforma como defesa em profundidade; limitações documentadas no README |
| Webhook | Apenas `https://discord.com/api/webhooks/<id>/<token>`, sem redirecionamento, criptografado em repouso, nunca devolvido nem logado; API expõe só `hasWebhook` |
| Autorização | Sessão obrigatória; toda query/update por id inclui `user_id`; 404 para recurso de outro usuário; testes com dois usuários; rotas públicas só com projeção pública |
| Demonstração | Dados estáticos no bundle; sem sessão, sem API, sem controles de escrita; slugs `demo-*` reservados |
| Sessão | Cookie `__Host-`, HttpOnly, Secure, SameSite=Lax, Path=/, 7 dias; token opaco aleatório; hash SHA-256 no D1; logout apaga no servidor |
| CSRF | Origin obrigatório + token duplo-submit em cabeçalho `X-CSRF-Token` em todas as escritas; cookie CSRF `__Host-` |
| OAuth | `state` aleatório em tempo constante + PKCE S256 + cookie HttpOnly de curta duração; escopo mínimo `read:user`; token do GitHub descartado |
| Rate limit | Contadores no D1 por IP (hash) e por usuário; 429 + `Retry-After`; políticas para login, escritas e API pública; Cloudflare DDoS como camada extra |
| Segredos | `GITHUB_CLIENT_SECRET` e `WEBHOOK_ENCRYPTION_KEY` só como secrets do Worker; `.dev.vars` no `.gitignore`; `.dev.vars.example` no repositório; nunca logar cookies, tokens, códigos OAuth, webhooks ou corpos de erro externos |
| Cabeçalhos | CSP restritiva (sem script inline; `img-src` inclui avatares do GitHub), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`, HSTS em produção, `lang="pt-BR"` |
| Dependências | Versões estáveis atuais fixadas no `pnpm-lock.yaml`; `pnpm audit` no CI; sem bibliotecas desnecessárias |
| Dados | Mínimo necessário do GitHub (id, login, nome, avatar); sem e-mail; IP só como hash; exclusão em cascata ao excluir monitor; sem corpo de resposta de sites monitorados |

---

## 9. Testes e CI

- **Unitários (Vitest):** regras de incidente (todas as transições e sequências), validação de URL/IP/redirecionamento, validação de webhook, criptografia do webhook, backoff de alertas, cálculo de disponibilidade e buckets do gráfico, rate limit.
- **Integração Workers (`@cloudflare/vitest-plugin` com `cloudflareTest()`):** Hono + D1 real local com migrações aplicadas via `readD1Migrations`/`applyD1Migrations`; `fetch` externo mockado (alvos, GitHub, Discord); cron (`scheduled`) chamado por helper; testes de ownership com dois usuários; limites de 5 por usuário e 30 ativos globais via triggers; transação de batch; `EXPLAIN QUERY PLAN` das consultas quentes; cookies/CSRF/state OAuth.
- **Frontend (Testing Library):** formulários com RHF + Zod, estados de carregando/vazio/erro/sucesso, navegação por teclado em diálogos, status com texto além de cor, alternativa em tabela do gráfico, tema.
- **Playwright:** landing → demo somente leitura → página pública de exemplo; criar/editar/pausar/excluir monitor com sessão semeada no banco de teste (sem bypass em produção); página pública real; viewport 360×800 e desktop; tema claro/escuro; verificação de acessibilidade com axe (dependência de desenvolvimento) e navegação por teclado.
- **CI (GitHub Actions):** `pnpm install --frozen-lockfile`, typecheck, lint, format check, testes, build, Playwright e deploy em `main` após tudo verde. O deploy roda migrações D1 e `wrangler deploy` usando secrets do repositório.
- **O que não será automatizado com serviço real:** login real no GitHub e envio real ao Discord ficam em um smoke test manual documentado, porque exigem credenciais e interação humana. Nos testes automatizados, esses provedores são mockados. Não vou afirmar que "testei" algo que não executei.

---

## 10. Riscos e mitigações

| Risco | Probabilidade / impacto | Mitigação |
| --- | --- | --- |
| Estourar 50 subrequisições ou 10 ms de CPU no cron | Média / alto | Lote de 3 a 6, timeout, `batch()`, índice parcial, caminho de cron sem Hono; medir CPU e `meta` reais na Fase 3; reduzir lote se necessário |
| Estourar 100 mil escritas/dia no D1 | Média / alto | Meta de 30 monitores ativos, índice único em `checks` (sem índice global), limpeza em lote, medir escritas; documentar capacidade e atraso acima dela |
| Cron atrasar ou executar de forma duplicada | Baixa / médio | Estado idempotente, índices únicos parciais, outbox deduplicada, próxima verificação relativa à execução; atraso é visível como "última verificação há X min" |
| Alerta perdido ou duplicado | Média / médio | Outbox transacional, `UNIQUE (incident_id, kind)`, retentativas com backoff, respeito a 429; falha definitiva registrada; sem promessa de entrega exactly-once |
| SSRF residual (proxy público, DNS rebinding, dev local) | Baixa / alto | Validação pura + revalidação de cada salto + proteção de saída da Cloudflare em produção + proibição de IP literal; README explica o que não cobre; nunca expor `workerd` local |
| Credenciais/URLs sensíveis vazando em logs ou respostas | Baixa / alto | DTOs sem webhook, criptografia AES-GCM, logs com lista de campos permitidos, testes que garantem ausência do webhook nas respostas |
| Login quebrar por mudança no GitHub (tokens expiráveis a partir de 01/2027) | Baixa / baixo | Token descartado após o perfil; sem refresh token; callback sem fragmento |
| Cookies `Secure`/`__Host-` em desenvolvimento local | Média / baixo | Testar cedo na Fase 2 com `localhost` (contexto seguro); manter `Secure` em produção; Playwright valida o fluxo |
| Limites do plano gratuito mudarem | Baixa / médio | Números conferidos em 30/12/2026 com fontes; revalidar antes do deploy; sem dependência de recursos pagos |
| D1 indisponível ou limitação de throughput single-threaded | Baixa / médio | Consultas indexadas e poucas escritas por lote; Time Travel de 7 dias; páginas exibem erro com retry |
| Privacidade da página pública | Baixa / médio | Slug aleatório, só hostname, sem dono nem URL completa; usuário ciente de que a página é pública; exclusão em cascata |
| Complexidade do escopo (criptografia, outbox, OAuth+PKCE, a11y) | Média / médio | Fases pequenas com critério de aceite; regras puras testadas; demo com dados estáticos; sem funcionalidades fora do escopo |
| Excesso de tráfego na API pública consumir D1 | Baixa / médio | Cache HTTP de 60 s, rate limit por IP, consultas indexadas, página estática gratuita; limite diário de Workers é o teto final |

---

## 11. Fases, dependências externas e critérios de aceite

### Fase 2: base do projeto, banco, login, CI e primeiro deploy

- Scaffold React + Vite + TypeScript strict + Tailwind + shadcn/ui; Worker Hono + D1 + Drizzle; plugin oficial do Cloudflare Vite; dependências fixadas no `pnpm-lock.yaml`.
- Migrações iniciais (schema completo ou incremental, decidirei com base no risco; o alvo é o schema da seção 4), `.dev.vars.example`, scripts de desenvolvimento e seed local.
- OAuth GitHub com state + PKCE, sessão, CSRF, `/api/auth/me`, logout, landing e rota protegida básica.
- CI completa no GitHub Actions; deploy no `*.workers.dev` com migrações aplicadas.
- Critério de aceite: typecheck, lint, testes e build verdes; login real funcionando na URL pública; cookies com flags corretas; rota protegida sem sessão retorna 401; demo ainda não implementada ou apenas placeholder.

**Dependências externas que você precisará fornecer/confirmar na Fase 2:** conta Cloudflare com Workers Free + D1, GitHub OAuth App (client id/secret e callback `<origem>/api/auth/github/callback`), repositório GitHub para o Actions e secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`. Sem isso, consigo entregar e testar tudo localmente, mas não o deploy público. O passo a passo fica em `docs/guia-configuracao.md`; nenhum valor secreto deve ser colado no chat: apenas nomes de variáveis e IDs públicos.

### Fase 3: funcionalidades, uma por vez

1. **Monitores:** CRUD, limite de 5, pausa/retomada, slug, autorização e telas.
2. **Verificação:** validação SSRF, executor com redirecionamentos/timeout, cron em lotes, retenção/limpeza e testes.
3. **Incidentes e alertas:** regras puras, transições, outbox, webhook Discord criptografado, retentativas e testes.
4. **Painel:** disponibilidade, gráfico, histórico, estados de UI, polling e testes.
5. **Página pública e demonstração:** `/status/:slug`, dados de exemplo estáticos, acessibilidade e testes ponta a ponta.

Cada item só é considerado pronto com testes próprios verdes e sem regressão nos anteriores.

### Fase 4: revisão de segurança, acessibilidade e README

- Revisão de segurança (checklist da seção 8), testes de abuso (ownership, CSRF, webhook, SSRF, rate limit).
- Auditoria de acessibilidade (axe + teclado + contraste + zoom 200% + 360 px) e correções.
- README com problema, capturas, diagrama, decisões, limites do plano gratuito, o que o SSRF não cobre, capacidade, como rodar, testar e fazer deploy.
- Commits em Conventional Commits durante todo o projeto.

**Definição de pronto do MVP:** typecheck, lint, testes e build passando; deploy público funcionando com demonstração de dados de exemplo; README completo; commits no padrão.

---

## 12. Decisões que preciso que você aprove (ou ajuste)

1. **Cron a cada minuto com lote de 6 monitores**, verificações a cada ~5 min e meta de 30 monitores ativos no plano gratuito (acima disso, atraso; ~40 é o teto prático).
2. **"No ar" = HTTP 200 a 399 em até 10 s**, seguindo até 3 redirecionamentos; 4xx/5xx/timeout/erro = falha. Não há opção de código esperado nem método customizado no MVP.
3. **Pausar não fecha incidente aberto**; ele só fecha na primeira verificação com sucesso após retomar. Editar a URL zera a sequência de falhas e mantém eventual incidente aberto até o próximo sucesso.
4. **Sem IP literal**: só domínios, portas 80/443. A lista de IPs privados/reservados continua implementada e testada para URLs/redirecionamentos.
5. **Webhook criptografado no D1** com chave em segredo do Worker (além de validado, mascarado e nunca devolvido).
6. **Demonstração 100% estática no cliente**, sem sessão e sem nenhuma chamada de API; páginas públicas de exemplo em `/status/demo-*`.
7. **Incidentes e notificações mantidos enquanto o monitor existir**; verificações 7 dias e resumos 30 dias (janelas 7 d/30 d em dias UTC, incluindo hoje; 24 h rolante).
8. **Deploy em `*.workers.dev`** com GitHub OAuth App próprio; preciso das credenciais/recursos externos listados na Fase 2 para o deploy público.

Se estiver de acordo, é só responder **"aprovado"** (ou apontar os ajustes). Com a aprovação, começo pela Fase 2.

---

## 13. Fontes oficiais consultadas (30/12/2026)

- Cloudflare Workers: Limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Workers: Pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Workers: Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Cloudflare Workers: Static Assets / Billing and limitations: https://developers.cloudflare.com/workers/static-assets/ e https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Cloudflare Workers: Fetch (proteções de IP de saída e modos de redirecionamento): https://developers.cloudflare.com/workers/runtime-apis/fetch/
- Cloudflare Workers: Rate Limiting (avaliado e não adotado como base): https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- Cloudflare D1: Limits: https://developers.cloudflare.com/d1/platform/limits/
- Cloudflare D1: Pricing: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare D1: `batch()` e transações: https://developers.cloudflare.com/d1/worker-api/d1-database/
- Cloudflare D1: Use indexes: https://developers.cloudflare.com/d1/best-practices/use-indexes/
- GitHub: Authorizing OAuth apps: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
- Discord: Webhook Resource: https://docs.discord.com/developers/resources/webhook
- Discord: Rate Limits: https://docs.discord.com/developers/topics/rate-limits
