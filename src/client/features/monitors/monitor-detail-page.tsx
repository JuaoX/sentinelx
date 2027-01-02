import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  Globe,
  LoaderCircle,
  Pause,
  Pencil,
  Play,
  RefreshCw,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { ErrorState } from "@/client/components/error-state";
import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { RefreshButton } from "@/client/components/refresh-button";
import { StatusBadge } from "@/client/components/status-badge";
import { Button } from "@/client/components/ui/button";
import { SessionExpiredNotice } from "@/client/features/auth/session-expired-notice";
import {
  useHandleSessionExpiry,
  useSessionExpiryNotifier,
} from "@/client/features/auth/session-expiry";
import { AvailabilityCards } from "@/client/features/monitors/availability-cards";
import { DeleteMonitorDialog } from "@/client/features/monitors/delete-monitor-dialog";
import {
  describeCheckError,
  displayStatus,
  publicStatusPath,
} from "@/client/features/monitors/display";
import { MonitorIncidentsSection } from "@/client/features/monitors/incidents-history";
import {
  MonitorNotFoundState,
  MonitorPageSkeleton,
} from "@/client/features/monitors/monitor-states";
import {
  monitorIncidentsQueryKey,
  useDeleteMonitor,
  useMonitor,
  usePauseMonitor,
  useResumeMonitor,
} from "@/client/features/monitors/queries";
import { ResponseTimeChart } from "@/client/features/monitors/response-time-chart";
import { OpenIncidentAlert, PausedMonitorAlert } from "@/client/features/monitors/status-alerts";
import { ApiRequestError } from "@/client/lib/api";
import { formatDateTime, formatRelativeTime, formatResponseTime } from "@/client/lib/format";
import type { MonitorRange } from "@/shared/types";

function timeIso(timestamp: number): string {
  return new Date(timestamp).toISOString();
}

export function MonitorDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [range, setRange] = useState<MonitorRange>("24h");
  const detailQuery = useMonitor(id, range);
  const pauseMutation = usePauseMonitor();
  const resumeMutation = useResumeMonitor();
  const deleteMutation = useDeleteMonitor();
  const notifySessionExpired = useSessionExpiryNotifier();
  const isUnauthorized = useHandleSessionExpiry(detailQuery.error);

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  if (detailQuery.isPending) {
    return <MonitorPageSkeleton />;
  }
  if (isUnauthorized) {
    return <SessionExpiredNotice />;
  }
  if (detailQuery.error instanceof ApiRequestError && detailQuery.error.status === 404) {
    return <MonitorNotFoundState />;
  }
  if (detailQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          to="/app"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase transition-colors"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar ao painel
        </Link>
        <ErrorState
          title="Não foi possível carregar o monitor"
          description={
            detailQuery.error instanceof ApiRequestError ? detailQuery.error.message : undefined
          }
          onRetry={() => {
            void detailQuery.refetch();
          }}
          isRetrying={detailQuery.isFetching}
        />
      </div>
    );
  }

  const { monitor } = detailQuery.data;
  const status = displayStatus(monitor);
  const publicPath = publicStatusPath(monitor.slug);
  const publicUrl = `${window.location.origin}${publicPath}`;
  const actionPending = pauseMutation.isPending || resumeMutation.isPending;

  function handleMutationError(error: unknown, fallback: string) {
    if (error instanceof ApiRequestError) {
      if (error.status === 401) {
        notifySessionExpired();
        return;
      }
      toast.error(error.message);
      return;
    }
    toast.error(fallback);
  }

  function handlePause() {
    pauseMutation.mutate(monitor.id, {
      onSuccess: () => toast.success("Monitor pausado."),
      onError: (error) => handleMutationError(error, "Não foi possível pausar o monitor."),
    });
  }

  function handleResume() {
    resumeMutation.mutate(monitor.id, {
      onSuccess: () => toast.success("Monitor retomado."),
      onError: (error) => handleMutationError(error, "Não foi possível retomar o monitor."),
    });
  }

  function handleDelete() {
    deleteMutation.mutate(monitor.id, {
      onSuccess: () => {
        toast.success("Monitor excluído.");
        navigate("/app", { replace: true });
      },
      onError: (error) => handleMutationError(error, "Não foi possível excluir o monitor."),
    });
  }

  async function handleRefresh() {
    const [detailResult] = await Promise.all([
      detailQuery.refetch(),
      queryClient.refetchQueries({ queryKey: monitorIncidentsQueryKey(monitor.id) }),
    ]);
    if (!detailResult.error) {
      toast.success("Dados atualizados.");
    }
  }

  const awaitingFirstCheck = monitor.lastCheckedAt === null && !monitor.isPaused;
  const refreshNote = awaitingFirstCheck ? "Atualiza a cada 15 s" : "Atualiza a cada 60 s";

  async function handleCopyPublicLink() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard_unavailable");
      }
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Link copiado.");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o link. Selecione o endereço e copie manualmente.");
    }
  }

  const checkErrorLabel = describeCheckError(monitor.lastErrorCode);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <Link
          to="/app"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase transition-colors"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar ao painel
        </Link>

        <div className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <SectionLabel>Monitor</SectionLabel>
              <StatusBadge status={status} />
            </div>
            <h1 className="font-heading mt-3 text-3xl font-medium tracking-[-0.03em] break-words sm:text-4xl">
              {monitor.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <Globe className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              <a
                href={monitor.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary font-mono text-xs break-all underline-offset-4 hover:underline"
              >
                {monitor.url}
              </a>
              <ExternalLink
                className="text-muted-foreground size-3.5 shrink-0"
                aria-hidden="true"
              />
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <RefreshButton onRefresh={handleRefresh} />

            <Button asChild variant="outline">
              <Link to={`/app/monitors/${monitor.id}/edit`}>
                <Pencil aria-hidden="true" />
                Editar
              </Link>
            </Button>

            {monitor.isPaused ? (
              <Button onClick={handleResume} disabled={actionPending}>
                {resumeMutation.isPending ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Play aria-hidden="true" />
                )}
                {resumeMutation.isPending ? "Retomando…" : "Retomar"}
              </Button>
            ) : (
              <Button variant="outline" onClick={handlePause} disabled={actionPending}>
                {pauseMutation.isPending ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Pause aria-hidden="true" />
                )}
                {pauseMutation.isPending ? "Pausando…" : "Pausar"}
              </Button>
            )}

            <DeleteMonitorDialog
              monitorName={monitor.name}
              isPending={deleteMutation.isPending}
              onConfirm={handleDelete}
            />
          </div>
        </div>
      </div>

      {monitor.isPaused ? <PausedMonitorAlert /> : null}

      {monitor.openIncident ? <OpenIncidentAlert incident={monitor.openIncident} /> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-labelledby="current-state-title"
          className="bg-card/70 relative border p-5 sm:p-6"
        >
          <CornerAccents />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock3 className="text-primary size-4" aria-hidden="true" />
              <h2
                id="current-state-title"
                className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
              >
                Estado atual
              </h2>
            </div>
            <p className="text-muted-foreground flex items-center gap-1.5 font-mono text-[0.625rem] tracking-wider uppercase">
              <RefreshCw className="size-3.5 shrink-0" aria-hidden="true" />
              {refreshNote}
            </p>
          </div>

          <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Última verificação
              </dt>
              <dd className="mt-1.5 text-sm font-medium">
                {monitor.lastCheckedAt === null ? (
                  "Aguardando a primeira verificação"
                ) : (
                  <>
                    <span>{formatRelativeTime(monitor.lastCheckedAt)}</span>
                    <span className="text-muted-foreground mt-0.5 block font-mono text-xs font-normal">
                      <time dateTime={timeIso(monitor.lastCheckedAt)}>
                        {formatDateTime(monitor.lastCheckedAt)}
                      </time>
                    </span>
                  </>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Próxima verificação
              </dt>
              <dd className="mt-1.5 text-sm font-medium">
                {monitor.isPaused ? (
                  "Pausado"
                ) : monitor.nextCheckAt === null ? (
                  "-"
                ) : (
                  <time dateTime={timeIso(monitor.nextCheckAt)}>
                    {formatDateTime(monitor.nextCheckAt)}
                  </time>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Código HTTP
              </dt>
              <dd className="mt-1.5 font-mono text-sm font-medium">
                {monitor.lastHttpStatus === null ? "-" : `HTTP ${monitor.lastHttpStatus}`}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Tempo de resposta
              </dt>
              <dd className="mt-1.5 font-mono text-sm font-medium">
                {formatResponseTime(monitor.lastResponseTimeMs)}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Falhas seguidas
              </dt>
              <dd className="mt-1.5 font-mono text-sm font-medium">
                {monitor.consecutiveFailures}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Último erro
              </dt>
              <dd className="mt-1.5 text-sm font-medium">{checkErrorLabel ?? "-"}</dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Alertas no Discord
              </dt>
              <dd className="mt-1.5 text-sm font-medium">
                {monitor.webhook.hasWebhook ? "Webhook configurado" : "Sem webhook"}
              </dd>
            </div>

            <div>
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                Monitor criado em
              </dt>
              <dd className="mt-1.5 text-sm font-medium">
                <time dateTime={timeIso(monitor.createdAt)}>
                  {formatDateTime(monitor.createdAt)}
                </time>
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="public-link-title"
          className="bg-card/70 relative border p-5 sm:p-6"
        >
          <CornerAccents />
          <div className="flex items-center gap-2">
            <Globe className="text-primary size-4" aria-hidden="true" />
            <h2
              id="public-link-title"
              className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
            >
              Página pública
            </h2>
          </div>
          <p className="text-muted-foreground mt-5 text-sm leading-relaxed">
            Compartilhe o status deste site publicamente. A página mostra apenas nome, domínio,
            status, disponibilidade e incidentes, nunca dados da sua conta, a URL completa nem o
            webhook.
          </p>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <code className="bg-background/60 border-input flex min-h-11 min-w-0 flex-1 items-center overflow-x-auto border px-3 font-mono text-xs whitespace-nowrap">
              {publicPath}
            </code>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleCopyPublicLink()}
                aria-label={copied ? "Link copiado" : "Copiar link público"}
              >
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? "Copiado" : "Copiar"}
              </Button>
              <Button asChild variant="outline">
                <a href={publicPath} target="_blank" rel="noopener noreferrer">
                  <ArrowUpRight aria-hidden="true" />
                  Abrir
                </a>
              </Button>
            </div>
          </div>
        </section>
      </div>

      <AvailabilityCards availability={monitor.availability} />

      <ResponseTimeChart
        series={detailQuery.data.series.range === range ? detailQuery.data.series : null}
        range={range}
        onRangeChange={setRange}
      />

      <MonitorIncidentsSection monitorId={monitor.id} />
    </div>
  );
}
