import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CirclePause,
  Clock3,
  Eye,
  Globe,
  Info,
} from "lucide-react";
import { Link } from "react-router";

import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { GithubIcon } from "@/client/components/icons/github-icon";
import { PublicLayout } from "@/client/components/public-layout";
import { StatusBadge } from "@/client/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { cn } from "@/client/lib/utils";

import { DEMO_MONITORS, DEMO_REFERENCE_LABEL, type DemoMonitor } from "./demo-data";

function DemoIncidentList({ monitor }: { monitor: DemoMonitor }) {
  return (
    <div className="mt-6">
      <h3 className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.14em] uppercase">
        Incidentes recentes (exemplo)
      </h3>
      <ul className="mt-3 space-y-2">
        {monitor.recentIncidents.map((incident) => {
          const isOpen = incident.status === "open";
          return (
            <li key={incident.id} className="bg-background/60 border-border border px-3.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <p className="text-sm font-semibold">{incident.title}</p>
                <span
                  className={cn(
                    "font-mono inline-flex items-center gap-1 border px-2 py-0.5 text-[0.5625rem] font-bold tracking-wider uppercase",
                    isOpen
                      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                      : "border-lime-300 bg-lime-50 text-lime-800 dark:border-primary/30 dark:bg-primary/10 dark:text-primary",
                  )}
                >
                  {isOpen ? (
                    <CircleAlert className="size-3" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                  )}
                  {isOpen ? "Aberto" : "Resolvido"}
                </span>
              </div>
              <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                {incident.detail}
              </p>
              <p className="text-muted-foreground mt-2 font-mono text-[0.625rem] tracking-wider uppercase">
                {incident.whenLabel} · duração: {incident.durationLabel}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DemoMonitorCard({ monitor }: { monitor: DemoMonitor }) {
  return (
    <article className="bg-card/70 relative flex h-full flex-col border p-5 sm:p-6">
      <CornerAccents />
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={monitor.status} />
        <Badge variant="muted">Exemplo</Badge>
      </div>

      <div className="mt-5">
        <h2 className="text-lg font-semibold tracking-tight">{monitor.name}</h2>
        <p className="text-muted-foreground mt-1 flex items-center gap-1.5 font-mono text-xs">
          <Globe className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{monitor.host}</span>
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px border bg-border">
        <div className="bg-background/80 px-3.5 py-3">
          <dt className="text-muted-foreground font-mono text-[0.625rem] leading-snug tracking-wider uppercase">
            Disponibilidade 24 h
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums">
            {monitor.availability24h}
          </dd>
        </div>
        <div className="bg-background/80 px-3.5 py-3">
          <dt className="text-muted-foreground font-mono text-[0.625rem] leading-snug tracking-wider uppercase">
            Tempo médio de resposta
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums">{monitor.avgResponse}</dd>
        </div>
      </dl>

      {monitor.openIncidentSummary ? (
        <Alert variant="destructive" className="mt-4 px-3.5 py-3 text-xs">
          <CircleAlert aria-hidden="true" />
          <AlertTitle className="text-xs">Incidente aberto há 18 min</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed">
            {monitor.openIncidentSummary}
          </AlertDescription>
        </Alert>
      ) : null}

      {monitor.pausedNote ? (
        <Alert className="mt-4 px-3.5 py-3">
          <CirclePause aria-hidden="true" />
          <AlertTitle className="text-xs">Monitoramento pausado</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed">
            {monitor.pausedNote}
          </AlertDescription>
        </Alert>
      ) : null}

      <DemoIncidentList monitor={monitor} />

      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline" className="flex-1">
          <Link to={`/demo/monitors/${monitor.id}`} aria-label={`Ver detalhes de ${monitor.name}`}>
            Ver detalhes
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="flex-1">
          <Link to={`/status/${monitor.slug}`} aria-label={`Página pública de ${monitor.name}`}>
            Página pública
          </Link>
        </Button>
      </div>

      <p className="text-muted-foreground mt-auto flex items-center gap-1.5 pt-5 font-mono text-[0.625rem] tracking-wider uppercase">
        <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
        Última verificação de exemplo: {monitor.lastCheckLabel}
      </p>
    </article>
  );
}

export function DemoPage() {
  const upCount = DEMO_MONITORS.filter((monitor) => monitor.status === "up").length;
  const downCount = DEMO_MONITORS.filter((monitor) => monitor.status === "down").length;
  const pausedCount = DEMO_MONITORS.filter((monitor) => monitor.status === "paused").length;

  const summary = [
    { label: "Monitores de exemplo", value: DEMO_MONITORS.length },
    { label: "No ar", value: upCount },
    { label: "Fora do ar", value: downCount },
    { label: "Pausados", value: pausedCount },
  ];

  return (
    <PublicLayout variant="static">
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-dot-grid absolute inset-0 opacity-60" />
          <div className="hero-glow absolute -top-32 right-[-10%] size-[30rem] blur-2xl" />
        </div>

        <div className="shell py-10 sm:py-14">
          <Link
            to="/"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 font-mono text-[0.6875rem] font-bold tracking-wider uppercase transition-colors"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar para o início
          </Link>

          <div className="mt-8 max-w-3xl">
            <SectionLabel>Demonstração</SectionLabel>
            <h1 className="font-heading mt-4 text-4xl leading-[0.98] font-medium tracking-[-0.04em] text-balance sm:text-5xl">
              Painel de exemplo
            </h1>
            <p className="text-muted-foreground mt-4 max-w-2xl text-base leading-relaxed sm:text-lg">
              É assim que um painel do SentinelX se parece: três monitores de exemplo, um deles no
              ar, outro fora do ar com incidente aberto e um pausado.
            </p>
          </div>

          <Alert variant="info" className="mt-7">
            <Info aria-hidden="true" />
            <AlertTitle>Dados de exemplo (somente leitura)</AlertTitle>
            <AlertDescription>
              Esta página é uma demonstração com dados fictícios, congelados em{" "}
              {DEMO_REFERENCE_LABEL}. Nada aqui é criado, alterado ou enviado aos nossos servidores,
              e nenhuma conta é necessária.
            </AlertDescription>
          </Alert>

          <dl className="mt-8 grid grid-cols-2 gap-px border bg-border lg:grid-cols-4">
            {summary.map((item) => (
              <div key={item.label} className="bg-card px-4 py-4 sm:px-5 sm:py-5">
                <dt className="text-muted-foreground font-mono text-[0.625rem] font-bold tracking-[0.14em] uppercase">
                  {item.label}
                </dt>
                <dd className="mt-2 font-mono text-3xl font-bold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>

          <ul className="mt-8 grid gap-4 lg:grid-cols-3">
            {DEMO_MONITORS.map((monitor) => (
              <li key={monitor.id} className="h-full">
                <DemoMonitorCard monitor={monitor} />
              </li>
            ))}
          </ul>

          <div className="border-border bg-card relative mt-10 flex flex-col gap-5 overflow-hidden border p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
            <CornerAccents />
            <div
              aria-hidden="true"
              className="bg-dot-grid pointer-events-none absolute inset-0 opacity-50"
            />
            <div className="relative max-w-xl">
              <Badge variant="outline" className="bg-background/60">
                <Eye aria-hidden="true" />
                Comece agora
              </Badge>
              <h2 className="font-heading mt-4 text-2xl font-medium tracking-[-0.03em] text-balance sm:text-3xl">
                Quer monitorar seus próprios sites?
              </h2>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed sm:text-base">
                Entre com o GitHub e cadastre até 5 endereços no plano gratuito. Você recebe os
                alertas no Discord e ainda ganha uma página pública de status.
              </p>
            </div>
            <div className="relative flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
              <Button asChild size="lg">
                <a href="/api/auth/github">
                  <GithubIcon className="size-4" />
                  Entrar com GitHub
                </a>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/">
                  Conhecer o SentinelX
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
