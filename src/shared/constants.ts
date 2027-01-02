/** Limites de produto, também aplicados por triggers no D1. */
export const MAX_MONITORS_PER_USER = 5;
export const MAX_ACTIVE_MONITORS_GLOBAL = 30;

/** Verificação de monitores. */
export const CHECK_INTERVAL_MS = 5 * 60 * 1000;
export const CHECK_TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 3;
export const MONITOR_BATCH_SIZE = 6;
/** No minuto da limpeza horária o lote cai para 5, liberando subrequisições ao D1. */
export const MAINTENANCE_MONITOR_BATCH_SIZE = 5;
export const MAINTENANCE_MINUTE = 0;

/** Alertas no Discord (outbox processada pelo mesmo cron). */
export const ALERT_BATCH_SIZE = 3;
export const ALERT_MAX_ATTEMPTS = 5;
/** Espera após a 1ª, 2ª, 3ª e 4ª falha; a 5ª marca a notificação como falha definitiva. */
export const ALERT_RETRY_BACKOFF_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000] as const;
export const ALERT_TIMEOUT_MS = 10_000;

/** Sessão e OAuth. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_SECONDS = SESSION_TTL_MS / 1000;
export const OAUTH_STATE_TTL_SECONDS = 10 * 60;
export const OAUTH_STATE_TTL_MS = OAUTH_STATE_TTL_SECONDS * 1000;
export const OAUTH_REQUEST_TIMEOUT_MS = 10_000;

/** Cookies `__Host-` (HttpOnly/Secure/Path=/; o de CSRF é legível pelo JS). */
export const SESSION_COOKIE_NAME = "__Host-sentinelx_session";
export const CSRF_COOKIE_NAME = "__Host-sentinelx_csrf";
export const OAUTH_COOKIE_NAME = "__Host-sentinelx_oauth";
export const CSRF_HEADER_NAME = "X-CSRF-Token";

/** Rate limits em janela fixa de 10 minutos (auth) e 1 minuto (API autenticada/pública). */
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const AUTH_START_RATE_LIMIT = 20;
export const AUTH_CALLBACK_RATE_LIMIT = 30;
export const USER_WRITE_RATE_LIMIT = 60;
export const USER_WRITE_RATE_LIMIT_WINDOW_MS = 60 * 1000;
export const PUBLIC_STATUS_RATE_LIMIT = 120;
export const PUBLIC_STATUS_RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Intervalo de atualização automática do painel e da página pública. */
export const LIVE_REFRESH_INTERVAL_MS = 60 * 1000;
/** Enquanto um monitor ainda aguarda a primeira verificação, atualiza mais rápido. */
export const FIRST_CHECK_REFRESH_INTERVAL_MS = 15 * 1000;

/** Tamanho e alfabeto do slug público gerado na criação do monitor. */
export const MONITOR_SLUG_LENGTH = 12;

/** Retenção de dados. */
export const CHECKS_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const DAILY_SUMMARIES_RETENTION_DAYS = 30;
export const RATE_LIMIT_RETENTION_MS = 60 * 60 * 1000;
