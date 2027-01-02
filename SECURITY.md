# Política de segurança

## Versões suportadas

O SentinelX está em desenvolvimento ativo. Apenas a branch `main` recebe
correções de segurança; ainda não há uma versão estável 1.0 publicada.

## Como relatar uma vulnerabilidade

**Não abra uma issue pública.** Use o relato privado de vulnerabilidades do
GitHub:

1. Abra a aba **Security** do repositório.
2. Clique em **Report a vulnerability** (GitHub Security Advisories).
3. Descreva o problema, os passos para reproduzir e o impacto esperado.

Não inclua segredos reais, dados de terceiros nem provas de conceito que
derrubem serviços de outras pessoas. Você pode esperar uma resposta inicial em
até 7 dias. Se a falha for confirmada, corrigimos na `main` e publicamos o
aviso depois da correção.

## Escopo

Estão no escopo, entre outros:

- login OAuth do GitHub, cookies de sessão, CSRF, `state`/PKCE e logout;
- autorização e isolamento de dados entre usuários;
- validação de URL, proteção contra SSRF e redirecionamentos na verificação;
- criptografia e entrega de webhooks do Discord;
- exposição de segredos no cliente, em logs ou no repositório.

Relatos de má configuração da sua própria conta ou de serviços de terceiros
fora do controle do projeto não são considerados vulnerabilidades do SentinelX.

## Práticas do repositório

- Segredos ficam apenas em `.dev.vars` (ignorado pelo Git) e nos secrets do
  Worker/Actions. Nunca faça commit deles.
- Dependências e ações do GitHub são atualizadas por Dependabot.
- Antes de cada entrega rodam formatação, lint, tipos, testes e build
  (`pnpm check`), além dos testes de ponta a ponta.
