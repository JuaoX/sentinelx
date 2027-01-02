import { Activity, Table2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { CornerAccents } from "@/client/components/frame";
import { Button } from "@/client/components/ui/button";
import { Skeleton } from "@/client/components/ui/skeleton";
import { formatResponseTime } from "@/client/lib/format";
import { cn } from "@/client/lib/utils";
import type { MonitorRange, MonitorSeriesDto, MonitorSeriesPointDto } from "@/shared/types";

const RANGE_OPTIONS: ReadonlyArray<{
  value: MonitorRange;
  label: string;
  summary: string;
  phrase: string;
}> = [
  { value: "24h", label: "24 h", summary: "últimas 24 h", phrase: "nas últimas 24 h" },
  { value: "7d", label: "7 dias", summary: "últimos 7 dias", phrase: "nos últimos 7 dias" },
  { value: "30d", label: "30 dias", summary: "últimos 30 dias", phrase: "nos últimos 30 dias" },
];

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
});

function rangeOption(range: MonitorRange) {
  return RANGE_OPTIONS.find((option) => option.value === range) ?? RANGE_OPTIONS[0]!;
}

function pointLabel(at: number, range: MonitorRange): string {
  return range === "24h" ? timeFormatter.format(at) : dayFormatter.format(at);
}

function formatAxisTick(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;
  }
  return `${value} ms`;
}

interface ChartDatum {
  at: number;
  label: string;
  value: number | null;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartDatum }>;
}) {
  const datum = payload?.[0]?.payload;
  if (!active || !datum) {
    return null;
  }

  return (
    <div className="bg-card border-border border px-3 py-2 font-mono text-xs shadow-sm">
      <p className="text-muted-foreground">{datum.label}</p>
      <p className="text-foreground mt-1 font-bold">
        {datum.value === null ? "Sem medição" : formatResponseTime(datum.value)}
      </p>
    </div>
  );
}

export interface ResponseTimeChartProps {
  /** Série do período selecionado; `null` enquanto o período novo ainda carrega. */
  series: MonitorSeriesDto | null;
  range: MonitorRange;
  onRangeChange: (range: MonitorRange) => void;
  isLoading?: boolean;
  /** Prefixo de ids para permitir mais de um gráfico na mesma página (padrão: "response-time"). */
  idPrefix?: string;
}

/**
 * Gráfico de tempo de resposta com seletor de período, resumo textual e
 * alternativa em tabela. A série de 24 h tem 48 blocos de 30 min; 7 d e 30 d
 * têm médias diárias. Animações respeitam `prefers-reduced-motion`.
 */
export function ResponseTimeChart({
  series,
  range,
  onRangeChange,
  isLoading = false,
  idPrefix = "response-time",
}: ResponseTimeChartProps) {
  const [showTable, setShowTable] = useState(false);
  const reduceMotion = useReducedMotion();
  const headingId = `${idPrefix}-title`;
  const summaryId = `${idPrefix}-summary`;
  const tableRegionId = `${idPrefix}-table`;
  const gradientId = `${idPrefix}-gradient`;
  const option = rangeOption(range);

  const points: MonitorSeriesPointDto[] = series?.points ?? [];
  const measured = points.filter(
    (point): point is MonitorSeriesPointDto & { avgResponseTimeMs: number } =>
      point.avgResponseTimeMs !== null,
  );
  const hasData = measured.length > 0;
  const averageMs = hasData
    ? Math.round(
        measured.reduce((sum, point) => sum + point.avgResponseTimeMs, 0) / measured.length,
      )
    : null;
  const unit = range === "24h" ? "blocos de 30 minutos" : "dias";
  const summary = hasData
    ? `Tempo médio de resposta ${option.phrase}: ${formatResponseTime(averageMs)} (média de ${measured.length} de ${points.length} ${unit} com medição).`
    : `Sem medições de tempo de resposta ${option.phrase}.`;

  const chartData: ChartDatum[] = points.map((point) => ({
    at: point.at,
    label: pointLabel(point.at, range),
    value: point.avgResponseTimeMs,
  }));
  const loading = isLoading || series === null;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Activity className="text-primary size-4" aria-hidden="true" />
          <h2
            id={headingId}
            className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
          >
            Tempo de resposta
          </h2>
        </div>

        <div
          role="group"
          aria-label="Período do gráfico"
          className="border-border bg-card/60 inline-flex w-fit border"
        >
          {RANGE_OPTIONS.map((item) => {
            const active = item.value === range;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => onRangeChange(item.value)}
                className={cn(
                  "font-mono inline-flex h-11 min-w-16 items-center justify-center border-r px-3 text-[0.6875rem] font-bold tracking-[0.1em] uppercase transition-colors last:border-r-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <figure
        aria-labelledby={headingId}
        aria-describedby={summaryId}
        className="bg-card/70 relative border p-5 sm:p-6"
      >
        <CornerAccents />
        <figcaption id={summaryId} className="text-muted-foreground text-sm leading-relaxed">
          {loading ? "Carregando tempo de resposta…" : summary}
        </figcaption>

        {loading ? (
          <div role="status" aria-live="polite" className="mt-5">
            <span className="sr-only">Carregando gráfico de tempo de resposta…</span>
            <Skeleton className="h-56 w-full" aria-hidden="true" />
          </div>
        ) : !hasData ? (
          <div className="text-muted-foreground mt-5 border border-dashed px-4 py-10 text-center text-sm">
            <p className="text-foreground font-medium">Sem dados para exibir neste período.</p>
            <p className="mt-1.5">
              O tempo de resposta é registrado nas verificações que recebem resposta HTTP.
            </p>
          </div>
        ) : (
          <>
            <div aria-hidden="true" className="mt-5 h-60 w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 640, height: 240 }}
              >
                <AreaChart
                  data={chartData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  accessibilityLayer={false}
                >
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    minTickGap={28}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{
                      fill: "var(--muted-foreground)",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)",
                    }}
                  />
                  <YAxis
                    width={56}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tickFormatter={formatAxisTick}
                    tick={{
                      fill: "var(--muted-foreground)",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)",
                    }}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--border)" }}
                    content={<ChartTooltip />}
                    isAnimationActive={!reduceMotion}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Tempo médio de resposta"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill={`url(#${gradientId})`}
                    connectNulls={false}
                    isAnimationActive={!reduceMotion}
                    dot={false}
                    activeDot={{ r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={showTable}
                aria-controls={tableRegionId}
                onClick={() => setShowTable((current) => !current)}
              >
                <Table2 aria-hidden="true" />
                {showTable ? "Ocultar tabela" : "Ver dados em tabela"}
              </Button>
              <p className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                {range === "24h" ? "48 blocos de 30 min" : `${points.length} médias diárias`}
              </p>
            </div>

            <div id={tableRegionId} hidden={!showTable} className="mt-4">
              <div className="max-h-80 overflow-auto border">
                <table className="w-full border-collapse text-left text-sm">
                  <caption className="sr-only">
                    Tempo médio de resposta por período: {option.summary}
                  </caption>
                  <thead className="bg-muted/60 sticky top-0">
                    <tr className="border-b">
                      <th
                        scope="col"
                        className="text-muted-foreground px-4 py-2.5 font-mono text-[0.625rem] font-bold tracking-wider uppercase"
                      >
                        {range === "24h" ? "Horário" : "Dia"}
                      </th>
                      <th
                        scope="col"
                        className="text-muted-foreground px-4 py-2.5 font-mono text-[0.625rem] font-bold tracking-wider uppercase"
                      >
                        Tempo médio
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((point) => (
                      <tr key={point.at} className="border-b last:border-b-0">
                        <th scope="row" className="px-4 py-2 font-mono text-xs font-normal">
                          <time dateTime={new Date(point.at).toISOString()}>
                            {pointLabel(point.at, range)}
                          </time>
                        </th>
                        <td className="px-4 py-2 font-mono text-xs tabular-nums">
                          {point.avgResponseTimeMs === null
                            ? "Sem medição"
                            : formatResponseTime(point.avgResponseTimeMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </figure>
    </section>
  );
}
