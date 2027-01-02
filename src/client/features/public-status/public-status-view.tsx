import { Clock3, Globe, Info, RefreshCw } from "lucide-react";
import { Link } from "react-router";

import { SectionLabel } from "@/client/components/frame";
import { RefreshButton } from "@/client/components/refresh-button";
import { StatusBadge } from "@/client/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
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
  /**
   * Identificador de demonstração (`/demo/monitors/:demoId`). Quando presente,
   * a página é identificada como exemplo e o link para o painel de exemplo aparece.
   */
  demo?: {
    monitorId: string;
    referenceLabel: string;
  };
  /** Relógio fixo para congelar durações e textos relativos nas páginas de exemplo. */
  now?: number;
  /** Atualização manual para páginas reais; ausente na demonstração estática. */
  onRefresh?: () => Promise<unknown> | unknown;
}

/**
 * Conteúdo da página pública de status, compartilhado entre `/status/:slug`
 * (dados reais da API pública) e `/status/demo-*` (dados estáticos). Exibe
 * somente a projeção pública: nome, hostname, status, disponibilidade, gráfico
 * e incidentes. Nunca recebe URL completa, id interno, dono ou webhook.
 */
export function PublicStatusView({
  data,
  range,
  onRangeChange,
  demo,
  now,
  onRefresh,
}: PublicStatusViewProps) {
  const { monitor } = data;
  const status = displayStatus({ isPaused: monitor.isPaused, lastStatus: monitor.status });
  const series = data.series.range === range ? data.series : null;
  const awaitingFirstCheck = monitor.lastCheckedAt === null && !monitor.isPaused;
  const refreshNote = awaitingFirstCheck ? "Atualiza a cada 15 s" : "Atualiza a cada 60 s";

  return (
    <div className="space-y-8">
      {demo ? (
        <Alert variant="info">
          <Info aria-hidden="true" />
          <AlertTitle>Dados de exemplo (somente leitura)</AlertTitle>
          <AlertDescription>
            Esta página pública é uma demonstração com dados fictícios, congelados em{" "}
            {demo.referenceLabel}. Nada aqui é criado, alterado ou enviado aos nossos servidores.
          </AlertDescription>
        </Alert>
      ) : null}

      <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <SectionLabel>Status público</SectionLabel>
            <StatusBadge status={status} />
            {demo ? <Badge variant="muted">Exemplo</Badge> : null}
          </div>
          <h1 className="font-heading mt-3 text-3xl font-medium tracking-[-0.03em] break-words sm:text-4xl">
            {monitor.name}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Globe className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs break-all">{monitor.hostname}</span>
          </p>
        </div>

        {demo ? (
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link to={`/demo/monitors/${demo.monitorId}`}>Ver no painel de exemplo</Link>
          </Button>
        ) : onRefresh ? (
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
                {formatRelativeTime(monitor.lastCheckedAt, now)}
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
      {monitor.openIncident ? (
        <OpenIncidentAlert incident={monitor.openIncident} now={now} />
      ) : null}

      <AvailabilityCards availability={monitor.availability} />

      <ResponseTimeChart series={series} range={range} onRangeChange={onRangeChange} />

      <IncidentsSection incidents={data.incidents} now={now} />
    </div>
  );
}
