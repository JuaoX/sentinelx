import { ArrowLeft, ArrowUpRight, Clock3, Globe, Info, SearchX } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { PublicLayout } from "@/client/components/public-layout";
import { StatusBadge } from "@/client/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { AvailabilityCards } from "@/client/features/monitors/availability-cards";
import { IncidentsSection } from "@/client/features/monitors/incidents-history";
import { ResponseTimeChart } from "@/client/features/monitors/response-time-chart";
import { OpenIncidentAlert, PausedMonitorAlert } from "@/client/features/monitors/status-alerts";
import { formatDateTime, formatRelativeTime } from "@/client/lib/format";
import type { MonitorRange } from "@/shared/types";

import { DEMO_REFERENCE_LABEL, DEMO_REFERENCE_TIME, findDemoMonitorById } from "./demo-data";

function DemoDetailNotFound() {
  return (
    <PublicLayout variant="static">
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-dot-grid absolute inset-0 opacity-60" />
          <div className="hero-glow absolute -top-24 left-1/2 size-[26rem] -translate-x-1/2 blur-2xl" />
        </div>
        <div className="shell flex flex-col items-center py-20 text-center sm:py-28">
          <div className="border-border bg-card/70 relative w-full max-w-2xl px-6 py-12 sm:px-12 sm:py-16">
            <CornerAccents />
            <SectionLabel className="justify-center">Erro 404</SectionLabel>
            <span className="bg-muted text-muted-foreground border-border mx-auto mt-5 grid size-14 place-items-center border">
              <SearchX className="size-7" aria-hidden="true" />
            </span>
            <h1 className="font-heading mt-5 text-2xl font-medium tracking-tight text-balance sm:text-3xl">
              Monitor de exemplo não encontrado
            </h1>
            <p className="text-muted-foreground mx-auto mt-4 max-w-md text-base leading-relaxed">
              Este monitor de demonstração não existe. Volte ao painel de exemplo para escolher um
              dos três monitores.
            </p>
            <div className="mt-8 flex justify-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link to="/demo">Voltar para a demonstração</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

/**
 * Detalhe de um monitor de exemplo em `/demo/monitors/:demoId`.
 *
 * Somente leitura: não há formulários, botões de editar/pausar/excluir nem
 * chamadas à API. Usa os mesmos componentes de disponibilidade, gráfico e
 * histórico do painel autenticado, com a data de referência congelada.
 */
export function DemoMonitorDetailPage() {
  const { demoId = "" } = useParams();
  const [range, setRange] = useState<MonitorRange>("24h");
  const monitor = findDemoMonitorById(demoId);

  if (!monitor) {
    return <DemoDetailNotFound />;
  }

  const displayStatus = monitor.status;
  const publicPath = `/status/${monitor.slug}`;

  return (
    <PublicLayout variant="static">
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-dot-grid absolute inset-0 opacity-60" />
          <div className="hero-glow absolute -top-32 right-[-10%] size-[30rem] blur-2xl" />
        </div>

        <div className="shell py-10 sm:py-14">
          <div className="mx-auto max-w-5xl space-y-8">
            <div>
              <Link
                to="/demo"
                className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase transition-colors"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Voltar para a demonstração
              </Link>

              <div className="mt-2">
                <SectionLabel>Demonstração</SectionLabel>
              </div>
            </div>

            <Alert variant="info">
              <Info aria-hidden="true" />
              <AlertTitle>Dados de exemplo (somente leitura)</AlertTitle>
              <AlertDescription>
                Este painel é uma demonstração com dados fictícios, congelados em{" "}
                {DEMO_REFERENCE_LABEL}. Nada aqui é criado, alterado ou enviado aos nossos
                servidores, e nenhuma conta é necessária.
              </AlertDescription>
            </Alert>

            <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={displayStatus} />
                  <Badge variant="muted">Exemplo</Badge>
                </div>
                <h1 className="font-heading mt-3 text-3xl font-medium tracking-[-0.03em] break-words sm:text-4xl">
                  {monitor.name}
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <Globe className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-xs break-all">{monitor.host}</span>
                </p>
              </div>

              <Button asChild variant="outline" className="w-fit">
                <Link to={publicPath}>
                  Abrir página pública de exemplo
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            </header>

            {monitor.pausedNote ? <PausedMonitorAlert /> : null}
            {monitor.openIncident ? (
              <OpenIncidentAlert incident={monitor.openIncident} now={DEMO_REFERENCE_TIME} />
            ) : null}

            <section
              aria-labelledby="demo-current-state-title"
              className="bg-card/70 relative border p-5 sm:p-6"
            >
              <CornerAccents />
              <div className="flex items-center gap-2">
                <Clock3 className="text-primary size-4" aria-hidden="true" />
                <h2
                  id="demo-current-state-title"
                  className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
                >
                  Estado atual
                </h2>
              </div>
              <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Última verificação
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium">
                    <span>{formatRelativeTime(monitor.lastCheckedAt, DEMO_REFERENCE_TIME)}</span>
                    <span className="text-muted-foreground mt-0.5 block font-mono text-xs font-normal">
                      <time dateTime={new Date(monitor.lastCheckedAt).toISOString()}>
                        {formatDateTime(monitor.lastCheckedAt)}
                      </time>
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Próxima verificação
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium">
                    {monitor.status === "paused" ? "Pausado" : "A cada 5 minutos"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Tempo médio de resposta
                  </dt>
                  <dd className="mt-1.5 font-mono text-sm font-medium">{monitor.avgResponse}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                    Página pública de exemplo
                  </dt>
                  <dd className="mt-1.5 font-mono text-xs break-all">{publicPath}</dd>
                </div>
              </dl>
            </section>

            <AvailabilityCards availability={monitor.availability} />

            <ResponseTimeChart
              series={monitor.series[range]}
              range={range}
              onRangeChange={setRange}
            />

            <IncidentsSection incidents={monitor.incidents} now={DEMO_REFERENCE_TIME} />
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
