import { Clock3, Eye, Gauge, Globe, Plus, Radar } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";

import { ErrorState } from "@/client/components/error-state";
import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { RefreshButton } from "@/client/components/refresh-button";
import { StatusBadge } from "@/client/components/status-badge";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Skeleton } from "@/client/components/ui/skeleton";
import { SessionExpiredNotice } from "@/client/features/auth/session-expired-notice";
import { useHandleSessionExpiry } from "@/client/features/auth/session-expiry";
import { displayStatus } from "@/client/features/monitors/display";
import { useMonitors } from "@/client/features/monitors/queries";
import { ApiRequestError } from "@/client/lib/api";
import { formatHost, formatRatio, formatRelativeTime } from "@/client/lib/format";
import type { MonitorListItemDto } from "@/shared/types";

function lastCheckLabel(monitor: MonitorListItemDto): string {
  const when = monitor.lastCheckedAt === null ? null : formatRelativeTime(monitor.lastCheckedAt);

  if (monitor.isPaused) {
    return when ? `Pausado · última verificação ${when}` : "Pausado antes da primeira verificação";
  }

  return when ? `Última verificação ${when}` : "Aguardando a primeira verificação";
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Carregando seus monitores…</span>
      <div aria-hidden="true" className="space-y-8">
        <div className="space-y-2.5">
          <Skeleton className="h-8 w-56 max-w-full" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-48" />
          ))}
        </div>
      </div>
    </div>
  );
}

function MonitorCard({ monitor }: { monitor: MonitorListItemDto }) {
  return (
    <li className="bg-card/70 focus-within:border-primary/40 hover:border-primary/30 relative border p-5 transition-colors sm:p-6">
      <CornerAccents />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-tight">
            <Link
              to={`/app/monitors/${monitor.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none after:content-[''] focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-4"
            >
              {monitor.name}
            </Link>
          </h2>
          <p className="text-muted-foreground mt-1 flex items-center gap-1.5 font-mono text-xs">
            <Globe className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{formatHost(monitor.url)}</span>
          </p>
        </div>
        <StatusBadge status={displayStatus(monitor)} />
      </div>

      <dl className="mt-5 grid gap-4 border-t pt-4 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground flex items-center gap-1.5 font-mono text-[0.625rem] tracking-wider uppercase">
            <Gauge className="size-3.5 shrink-0" aria-hidden="true" />
            Disponibilidade 24 h
          </dt>
          <dd className="font-heading mt-1.5 text-lg font-medium tracking-tight tabular-nums">
            {formatRatio(monitor.availability24h)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground flex items-center gap-1.5 font-mono text-[0.625rem] tracking-wider uppercase">
            <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
            Verificação
          </dt>
          <dd className="text-muted-foreground mt-1.5 text-xs leading-relaxed font-medium">
            {lastCheckLabel(monitor)}
          </dd>
        </div>
      </dl>

      {monitor.isPaused ? (
        <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
          Enquanto o monitor está pausado, nenhuma verificação é feita e o tempo de pausa não conta
          na disponibilidade.
        </p>
      ) : null}
    </li>
  );
}

export function DashboardPage() {
  const monitorsQuery = useMonitors();
  const isUnauthorized = useHandleSessionExpiry(monitorsQuery.error);

  if (monitorsQuery.isPending) {
    return <DashboardSkeleton />;
  }

  if (isUnauthorized) {
    return <SessionExpiredNotice />;
  }

  if (monitorsQuery.isError) {
    return (
      <div className="space-y-8">
        <div>
          <SectionLabel>Painel</SectionLabel>
          <h1 className="font-heading mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">
            Seus monitores
          </h1>
        </div>
        <ErrorState
          title="Não foi possível carregar seus monitores"
          description={
            monitorsQuery.error instanceof ApiRequestError ? monitorsQuery.error.message : undefined
          }
          onRetry={() => {
            void monitorsQuery.refetch();
          }}
          isRetrying={monitorsQuery.isFetching}
        />
      </div>
    );
  }

  const { monitors, limits } = monitorsQuery.data;
  const atLimit = monitors.length >= limits.perUser;

  async function handleRefresh() {
    const result = await monitorsQuery.refetch();
    if (!result.error) {
      toast.success("Dados atualizados.");
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <SectionLabel>Painel</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="font-heading text-3xl font-medium tracking-[-0.03em] sm:text-4xl">
            Seus monitores
          </h1>
          <Badge variant="outline" className="shrink-0 px-3 py-1.5">
            <Gauge aria-hidden="true" />
            {monitors.length} de {limits.perUser} monitores
          </Badge>
        </div>

        <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-base">
            Acompanhe o status dos seus sites. As verificações acontecem a cada 5 minutos e a tela
            atualiza sozinha.
          </p>
          <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:items-end">
            <div className="grid w-full gap-2.5 sm:w-48">
              <RefreshButton onRefresh={handleRefresh} className="w-full" />
              {atLimit ? (
                <Button
                  type="button"
                  disabled
                  aria-describedby="monitor-limit-help"
                  className="w-full"
                >
                  <Plus aria-hidden="true" />
                  Novo monitor
                </Button>
              ) : (
                <Button asChild className="w-full">
                  <Link to="/app/monitors/new">
                    <Plus aria-hidden="true" />
                    Novo monitor
                  </Link>
                </Button>
              )}
            </div>
            {atLimit ? (
              <p
                id="monitor-limit-help"
                className="text-muted-foreground max-w-xs text-xs leading-relaxed sm:text-right"
              >
                Você atingiu o limite de {limits.perUser} monitores por conta. Exclua um monitor
                para criar outro.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {monitors.length === 0 ? (
        <section
          aria-labelledby="empty-monitors-title"
          className="bg-card/70 relative flex flex-col items-center gap-5 border border-dashed px-5 py-12 text-center sm:px-8"
        >
          <CornerAccents />
          <span className="bg-primary/10 text-primary border-primary/25 grid size-14 place-items-center border">
            <Radar className="size-7" aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <h2 id="empty-monitors-title" className="text-lg font-semibold tracking-tight">
              Nenhum monitor por aqui ainda
            </h2>
            <p className="text-muted-foreground mx-auto max-w-md text-sm leading-relaxed">
              Cadastre seu primeiro site para acompanhar o status, o tempo de resposta e a
              disponibilidade das últimas 24 horas. Você pode monitorar até {limits.perUser} sites
              por conta.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button asChild>
              <Link to="/app/monitors/new">
                <Plus aria-hidden="true" />
                Criar primeiro monitor
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/#demonstracao">
                <Eye aria-hidden="true" />
                Ver demonstração
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="monitors-list-title" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="monitors-list-title"
              className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
            >
              Monitores
            </h2>
            <p className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
              Limite do plano gratuito: {limits.perUser} monitores por conta.
            </p>
          </div>
          <ul className="grid gap-4 md:grid-cols-2">
            {monitors.map((monitor) => (
              <MonitorCard key={monitor.id} monitor={monitor} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
