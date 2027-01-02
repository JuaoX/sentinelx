const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
});

/** "há 3 min", "há 2 h", "há 4 dias" ou data curta para timestamps antigos. */
export function formatRelativeTime(timestamp: number | null, now: number = Date.now()): string {
  if (timestamp === null) {
    return "ainda não verificado";
  }

  const diffMs = now - timestamp;
  if (diffMs < 0) {
    return dateTimeFormatter.format(timestamp);
  }

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) {
    return "agora mesmo";
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `há ${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `há ${hours} h`;
  }

  const days = Math.floor(hours / 24);
  if (days <= 7) {
    return days === 1 ? "há 1 dia" : `há ${days} dias`;
  }

  return dateTimeFormatter.format(timestamp);
}

/** Extrai apenas o hostname de uma URL para exibição; devolve a string original se falhar. */
export function formatHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Data e hora absolutas em pt-BR (usadas em `<time>` e detalhes de incidentes). */
export function formatDateTime(timestamp: number | null): string {
  return timestamp === null ? "-" : dateTimeFormatter.format(timestamp);
}

/** Percentual de disponibilidade (0 a 1); `null` vira "-" e nunca vira um 100% artificial. */
export function formatRatio(ratio: number | null): string {
  return ratio === null ? "-" : percentFormatter.format(ratio);
}

export function formatResponseTime(responseTimeMs: number | null): string {
  return responseTimeMs === null ? "-" : `${responseTimeMs.toLocaleString("pt-BR")} ms`;
}

/** Duração legível de um incidente (aberto usa o horário atual como fim). */
export function formatIncidentDuration(
  startedAt: number,
  resolvedAt: number | null,
  now: number = Date.now(),
): string {
  const diffMs = Math.max(0, (resolvedAt ?? now) - startedAt);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) {
    return "menos de 1 min";
  }
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
  }

  const days = Math.floor(hours / 24);
  return hours % 24 === 0 ? (days === 1 ? "1 dia" : `${days} dias`) : `${days} d ${hours % 24} h`;
}
