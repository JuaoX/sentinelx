import { Clock3, Globe, RefreshCw } from "lucide-react";

import { SectionLabel } from "@/client/components/frame";
import { RefreshButton } from "@/client/components/refresh-button";
import { StatusBadge } from "@/client/components/status-badge";
import { AvailabilityCards } from "@/client/features/monitors/availability-cards";
import { displayStatus } from "@/client/features/monitors/display";
import { IncidentsSection } from "@/client/features/monitors/incidents-history";
import { ResponseTimeChart } from "@/client/features/monitors/response-time-chart";
import { OpenIncidentAlert, PausedMonitorAlert } from "@/client/features/monitors/status-alerts";
import { formatDateTime, formatRelativeTime } from "@/client/lib/format";
import type { MonitorRange, PublicStatusResponse } from "@/shared/types";

export interface PublicStatusViewProps {
  data: PublicStatusResponse;
  range: MonitorRange;
  onRangeChange: (range: MonitorRange) => void;
  /** Atualização manual da página pública. */
  onRefresh?: () => Promise<unknown> | unknown;
}

/**
 * Conteúdo da página pública de status em `/status/:slug` (dados reais da API
 * pública). Exibe somente a projeção pública: nome, hostname, status,
 * disponibilidade, gráfico e incidentes. Nunca recebe URL completa, id interno,
 * dono ou webhook.
 */
export function PublicStatusView({ data, range, onRangeChange, onRefresh }: PublicStatusViewProps) {
  const { monitor } = data;
  const status = displayStatus({ isPaused: monitor.isPaused, lastStatus: monitor.status });
  const series = data.series.range === range ? data.series : null;
  const awaitingFirstCheck = monitor.lastCheckedAt === null && !monitor.isPaused;
  const refreshNote = awaitingFirstCheck ? "Atualiza a cada 15 s" : "Atualiza a cada 60 s";

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <SectionLabel>Status público</SectionLabel>
            <StatusBadge status={status} />
          </div>
          <h1 className="font-heading mt-3 text-3xl font-medium tracking-[-0.03em] break-words sm:text-4xl">
            {monitor.name}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Globe className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs break-all">{monitor.hostname}</span>
          </p>
        </div>

        {onRefresh ? (
          <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
            <RefreshButton onRefresh={onRefresh} />
            <p className="text-muted-foreground flex items-center gap-1.5 font-mono text-[0.625rem] tracking-wider uppercase">
              <RefreshCw className="size-3.5 shrink-0" aria-hidden="true" />
              {refreshNote}
            </p>
          </div>
        ) : null}
      </header>

      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Clock3 className="size-4 shrink-0" aria-hidden="true" />
        <span>
          Última verificação:{" "}
          {monitor.lastCheckedAt === null ? (
            <span className="text-foreground font-medium">aguardando a primeira verificação</span>
          ) : (
            <>
              <span className="text-foreground font-medium">
                {formatRelativeTime(monitor.lastCheckedAt)}
              </span>
              {" · "}
              <time dateTime={new Date(monitor.lastCheckedAt).toISOString()}>
                {formatDateTime(monitor.lastCheckedAt)}
              </time>
            </>
          )}
        </span>
      </p>

      {monitor.isPaused ? <PausedMonitorAlert /> : null}
      {monitor.openIncident ? <OpenIncidentAlert incident={monitor.openIncident} /> : null}

      <AvailabilityCards availability={monitor.availability} />

      <ResponseTimeChart series={series} range={range} onRangeChange={onRangeChange} />

      <IncidentsSection incidents={data.incidents} />
    </div>
  );
}
