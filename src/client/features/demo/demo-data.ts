import type {
  IncidentDto,
  MonitorAvailabilityDto,
  MonitorRange,
  MonitorSeriesDto,
  PublicStatusResponse,
} from "@/shared/types";

/**
 * Dados estáticos da demonstração (`/demo`, `/demo/monitors/:demoId` e `/status/demo-*`).
 *
 * Regras desta demonstração:
 * - nada aqui vem da API nem é salvo em lugar nenhum;
 * - os horários são relativos a uma data fixa de referência, não ao relógio atual;
 * - o painel é somente leitura: não existem controles de criar/editar/pausar/excluir;
 * - os slugs começam com `demo-`, prefixo reservado que a API pública nunca aceita.
 */
export type DemoMonitorStatus = "up" | "down" | "paused";

export interface DemoIncident {
  id: string;
  title: string;
  status: "open" | "resolved";
  whenLabel: string;
  durationLabel: string;
  detail: string;
}

export interface DemoMonitor {
  id: string;
  /** Slug reservado da página pública de exemplo (`/status/<slug>`). */
  slug: string;
  name: string;
  url: string;
  host: string;
  status: DemoMonitorStatus;
  availability24h: string;
  avgResponse: string;
  lastCheckLabel: string;
  openIncidentSummary: string | null;
  pausedNote: string | null;
  recentIncidents: DemoIncident[];
  /** Projeção usada nas páginas de detalhe e pública de exemplo. */
  lastCheckedAt: number;
  availability: MonitorAvailabilityDto;
  series: Record<MonitorRange, MonitorSeriesDto>;
  openIncident: IncidentDto | null;
  incidents: IncidentDto[];
}

export const DEMO_REFERENCE_LABEL = "30 de dezembro de 2026, 11h32 (horário de Brasília)";

/** 30/12/2026 11h32 em Brasília (UTC-3) = 14h32 UTC. */
export const DEMO_REFERENCE_TIME = Date.UTC(2026, 11, 30, 14, 32, 0);
export const RESERVED_DEMO_SLUG_PREFIX = "demo-";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const SERIES_SLOT_MS = 30 * MINUTE_MS;
const SERIES_24H_POINTS = 48;

function build24hSeries(options: {
  base: number;
  amplitude: number;
  overrides?: Record<number, number | null>;
}): MonitorSeriesDto {
  const lastBucket = Math.floor(DEMO_REFERENCE_TIME / SERIES_SLOT_MS) * SERIES_SLOT_MS;
  const firstBucket = lastBucket - (SERIES_24H_POINTS - 1) * SERIES_SLOT_MS;
  return {
    range: "24h",
    points: Array.from({ length: SERIES_24H_POINTS }, (_, index) => {
      const override = options.overrides?.[index];
      const avgResponseTimeMs =
        override !== undefined
          ? override
          : Math.max(1, options.base + Math.round(options.amplitude * Math.sin(index / 3.1)));
      return { at: firstBucket + index * SERIES_SLOT_MS, avgResponseTimeMs };
    }),
  };
}

function buildDailySeries(
  range: "7d" | "30d",
  options: { base: number; amplitude: number },
): MonitorSeriesDto {
  const days = range === "7d" ? 7 : 30;
  const todayStart = Math.floor(DEMO_REFERENCE_TIME / DAY_MS) * DAY_MS;
  const firstDay = todayStart - (days - 1) * DAY_MS;
  return {
    range,
    points: Array.from({ length: days }, (_, index) => ({
      at: firstDay + index * DAY_MS,
      avgResponseTimeMs: Math.max(
        1,
        options.base + Math.round(options.amplitude * Math.sin(index / 2.3)),
      ),
    })),
  };
}

const SITE_OPEN: IncidentDto | null = null;
const SITE_RESOLVED: IncidentDto = {
  id: "demo-inst-1",
  startedAt: DEMO_REFERENCE_TIME - 4 * DAY_MS,
  openedAt: DEMO_REFERENCE_TIME - 4 * DAY_MS + MINUTE_MS,
  resolvedAt: DEMO_REFERENCE_TIME - 4 * DAY_MS + 6 * MINUTE_MS,
  causeCode: "http_status",
  causeHttpStatus: 502,
};

const STORE_OPEN: IncidentDto = {
  id: "demo-inst-2",
  startedAt: DEMO_REFERENCE_TIME - 18 * MINUTE_MS,
  openedAt: DEMO_REFERENCE_TIME - 17 * MINUTE_MS,
  resolvedAt: null,
  causeCode: "http_status",
  causeHttpStatus: 503,
};
const STORE_RESOLVED: IncidentDto = {
  id: "demo-inst-3",
  startedAt: DEMO_REFERENCE_TIME - 2 * DAY_MS - 20 * MINUTE_MS,
  openedAt: DEMO_REFERENCE_TIME - 2 * DAY_MS - 19 * MINUTE_MS,
  resolvedAt: DEMO_REFERENCE_TIME - 2 * DAY_MS - 6 * MINUTE_MS,
  causeCode: "timeout",
  causeHttpStatus: null,
};

const BLOG_RESOLVED: IncidentDto = {
  id: "demo-inst-4",
  startedAt: DEMO_REFERENCE_TIME - 6 * DAY_MS,
  openedAt: DEMO_REFERENCE_TIME - 6 * DAY_MS + MINUTE_MS,
  resolvedAt: DEMO_REFERENCE_TIME - 6 * DAY_MS + 12 * MINUTE_MS,
  causeCode: "http_status",
  causeHttpStatus: 503,
};

export const DEMO_MONITORS: DemoMonitor[] = [
  {
    id: "site-institucional",
    slug: "demo-site-institucional",
    name: "Site institucional",
    url: "https://www.exemplo.com.br",
    host: "www.exemplo.com.br",
    status: "up",
    availability24h: "100%",
    avgResponse: "182 ms",
    lastCheckLabel: "há 2 min",
    openIncidentSummary: null,
    pausedNote: null,
    recentIncidents: [
      {
        id: "demo-inst-1",
        title: "Instabilidade momentânea",
        status: "resolved",
        whenLabel: "há 4 dias",
        durationLabel: "6 min",
        detail:
          "Duas respostas HTTP 502 seguidas abriram o incidente; a verificação seguinte recebeu 200 e o fechou.",
      },
    ],
    lastCheckedAt: DEMO_REFERENCE_TIME - 2 * MINUTE_MS,
    availability: { day: 1, week: 1, month: 1 },
    series: {
      "24h": build24hSeries({ base: 180, amplitude: 18 }),
      "7d": buildDailySeries("7d", { base: 176, amplitude: 14 }),
      "30d": buildDailySeries("30d", { base: 184, amplitude: 20 }),
    },
    openIncident: SITE_OPEN,
    incidents: [SITE_RESOLVED],
  },
  {
    id: "loja-online",
    slug: "demo-loja-online",
    name: "Loja online",
    url: "https://loja.exemplo.com.br",
    host: "loja.exemplo.com.br",
    status: "down",
    availability24h: "96,4%",
    avgResponse: "2,4 s",
    lastCheckLabel: "há 1 min",
    openIncidentSummary:
      "Duas respostas HTTP 503 seguidas abriram o incidente. Um alerta de queda foi enviado ao Discord (exemplo).",
    pausedNote: null,
    recentIncidents: [
      {
        id: "demo-inst-2",
        title: "Fora do ar",
        status: "open",
        whenLabel: "aberto há 18 min",
        durationLabel: "18 min",
        detail:
          "Resposta HTTP 503 Service Unavailable em duas verificações consecutivas. O incidente fecha na primeira resposta 200 a 299.",
      },
      {
        id: "demo-inst-3",
        title: "Lentidão no checkout",
        status: "resolved",
        whenLabel: "há 2 dias",
        durationLabel: "14 min",
        detail:
          "Duas verificações estouraram o tempo limite de 10 segundos e abriram o incidente; a seguinte recebeu 200 e o encerrou.",
      },
    ],
    lastCheckedAt: DEMO_REFERENCE_TIME - 1 * MINUTE_MS,
    availability: { day: 0.964, week: 0.992, month: 0.998 },
    series: {
      "24h": build24hSeries({
        base: 420,
        amplitude: 55,
        overrides: { 44: 820, 45: 1460, 46: 2180, 47: 2400 },
      }),
      "7d": buildDailySeries("7d", { base: 410, amplitude: 46 }),
      "30d": buildDailySeries("30d", { base: 400, amplitude: 58 }),
    },
    openIncident: STORE_OPEN,
    incidents: [STORE_OPEN, STORE_RESOLVED],
  },
  {
    id: "blog",
    slug: "demo-blog",
    name: "Blog",
    url: "https://blog.exemplo.com.br",
    host: "blog.exemplo.com.br",
    status: "paused",
    availability24h: "99,8%",
    avgResponse: "310 ms",
    lastCheckLabel: "há 22 min (antes de pausar)",
    openIncidentSummary: null,
    pausedNote:
      "Nenhuma verificação é feita enquanto o monitor está pausado, e o tempo de pausa não conta na disponibilidade. Ao retomar, um incidente aberto só fecharia depois de uma verificação bem-sucedida.",
    recentIncidents: [
      {
        id: "demo-inst-4",
        title: "Atualização programada",
        status: "resolved",
        whenLabel: "há 6 dias",
        durationLabel: "12 min",
        detail:
          "Duas falhas durante a publicação de uma nova versão; o site voltou ao ar na verificação seguinte.",
      },
    ],
    lastCheckedAt: DEMO_REFERENCE_TIME - 22 * MINUTE_MS,
    availability: { day: 0.998, week: 0.999, month: 1 },
    series: {
      "24h": build24hSeries({ base: 300, amplitude: 24, overrides: { 47: null } }),
      "7d": buildDailySeries("7d", { base: 308, amplitude: 20 }),
      "30d": buildDailySeries("30d", { base: 302, amplitude: 28 }),
    },
    openIncident: null,
    incidents: [BLOG_RESOLVED],
  },
];

export function findDemoMonitorBySlug(slug: string): DemoMonitor | null {
  return DEMO_MONITORS.find((monitor) => monitor.slug === slug) ?? null;
}

export function findDemoMonitorById(id: string): DemoMonitor | null {
  return DEMO_MONITORS.find((monitor) => monitor.id === id) ?? null;
}

/**
 * Monta a mesma projeção pública usada em `/status/:slug` com os dados estáticos
 * da demonstração. Nunca chama a API; os slugs `demo-*` existem apenas no cliente.
 */
export function demoPublicStatus(monitor: DemoMonitor, range: MonitorRange): PublicStatusResponse {
  return {
    monitor: {
      name: monitor.name,
      hostname: monitor.host,
      status: monitor.status === "paused" ? "up" : monitor.status,
      isPaused: monitor.status === "paused",
      lastCheckedAt: monitor.lastCheckedAt,
      availability: monitor.availability,
      openIncident: monitor.openIncident,
    },
    series: monitor.series[range],
    incidents: monitor.incidents,
  };
}
