/**
 * Dados estáticos da demonstração exibida na seção `/#demonstracao` da landing.
 *
 * Regras desta demonstração:
 * - nada aqui vem da API nem é salvo em lugar nenhum;
 * - os horários são relativos a uma data fixa de referência, não ao relógio atual;
 * - o painel é somente leitura: não existem controles de criar/editar/pausar/excluir.
 */
export type DemoMonitorStatus = "up" | "down" | "paused";

export interface DemoIncident {
  id: string;
  title: string;
  status: "open" | "resolved";
  whenLabel: string;
  durationLabel: string;
}

export interface DemoMonitor {
  id: string;
  name: string;
  host: string;
  status: DemoMonitorStatus;
  availability24h: string;
  avgResponse: string;
  lastCheckLabel: string;
  openIncidentSummary: string | null;
  pausedNote: string | null;
  recentIncidents: DemoIncident[];
}

export const DEMO_REFERENCE_LABEL = "30 de dezembro de 2026, 11h32 (horário de Brasília)";

export const DEMO_MONITORS: DemoMonitor[] = [
  {
    id: "site-institucional",
    name: "Site institucional",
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
      },
    ],
  },
  {
    id: "loja-online",
    name: "Loja online",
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
      },
      {
        id: "demo-inst-3",
        title: "Lentidão no checkout",
        status: "resolved",
        whenLabel: "há 2 dias",
        durationLabel: "14 min",
      },
    ],
  },
  {
    id: "blog",
    name: "Blog",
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
      },
    ],
  },
];
