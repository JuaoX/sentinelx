import { ALERT_MAX_ATTEMPTS, ALERT_RETRY_BACKOFF_MS } from "@/shared/constants";

/** Resultado de uma tentativa de entrega ao Discord, já classificado. */
export type DiscordDeliveryOutcome =
  | { type: "sent" }
  | { type: "retry"; errorCode: string; retryAfterMs: number | null }
  | { type: "failed"; errorCode: string };

/**
 * Interpreta `Retry-After` do Discord: segundos (inclusive decimais) ou data HTTP.
 * Devolve a espera em milissegundos ou `null` quando o cabeçalho é inválido.
 */
export function parseRetryAfterMs(header: string | null, now: number): number | null {
  if (!header) {
    return null;
  }

  const value = header.trim();
  if (!value) {
    return null;
  }

  if (/^\d+(?:\.\d+)?$/u.test(value)) {
    const seconds = Number(value);
    if (!Number.isFinite(seconds) || seconds < 0) {
      return null;
    }
    return Math.ceil(seconds * 1000);
  }

  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}

/**
 * Backoff após uma tentativa falha: 1, 5, 15 e 60 min. Depois da 5ª tentativa
 * não há próxima espera: a notificação vira `failed`.
 */
export function alertBackoffMs(attemptsAfterFailure: number): number | null {
  if (attemptsAfterFailure <= 0 || attemptsAfterFailure >= ALERT_MAX_ATTEMPTS) {
    return null;
  }
  return ALERT_RETRY_BACKOFF_MS[attemptsAfterFailure - 1] ?? null;
}

/** Espera até a próxima tentativa, respeitando um `Retry-After` maior que o backoff. */
export function nextAlertDelayMs(
  attemptsAfterFailure: number,
  retryAfterMs: number | null,
): number | null {
  const backoff = alertBackoffMs(attemptsAfterFailure);
  if (backoff === null) {
    return null;
  }
  return Math.max(backoff, retryAfterMs ?? 0);
}

/**
 * Classifica a resposta HTTP do Discord:
 * - 2xx: entregue;
 * - 429: nova tentativa respeitando `Retry-After`;
 * - outros 4xx e 3xx: definitivos (não seguimos redirecionamentos nem repetimos
 *   payload rejeitado);
 * - 5xx: nova tentativa com backoff.
 */
export function classifyDiscordResponse(
  status: number,
  retryAfterHeader: string | null,
  now: number,
): DiscordDeliveryOutcome {
  if (status >= 200 && status <= 299) {
    return { type: "sent" };
  }
  if (status === 429) {
    return {
      type: "retry",
      errorCode: "http_429",
      retryAfterMs: parseRetryAfterMs(retryAfterHeader, now),
    };
  }
  if (status >= 300 && status <= 499) {
    return { type: "failed", errorCode: `http_${status}` };
  }
  return { type: "retry", errorCode: `http_${status}`, retryAfterMs: null };
}
