import { Gauge } from "lucide-react";

import { CornerAccents } from "@/client/components/frame";
import { formatRatio } from "@/client/lib/format";
import type { MonitorAvailabilityDto } from "@/shared/types";

const PERIODS = [
  { key: "day", label: "Últimas 24 h" },
  { key: "week", label: "Últimos 7 dias" },
  { key: "month", label: "Últimos 30 dias" },
] as const;

/**
 * Disponibilidade em 24 h (janela rolante sobre verificações) e 7 d/30 d (resumos
 * diários UTC). Sem verificações no período o valor é "-", nunca 100% artificial.
 */
export function AvailabilityCards({ availability }: { availability: MonitorAvailabilityDto }) {
  return (
    <section aria-labelledby="availability-title" className="space-y-4">
      <div className="flex items-center gap-2">
        <Gauge className="text-primary size-4" aria-hidden="true" />
        <h2
          id="availability-title"
          className="text-muted-foreground font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase"
        >
          Disponibilidade
        </h2>
      </div>
      <dl className="grid gap-4 sm:grid-cols-3">
        {PERIODS.map((period) => {
          const value = availability[period.key];
          return (
            <div key={period.key} className="bg-card/70 relative border p-5">
              <CornerAccents />
              <dt className="text-muted-foreground font-mono text-[0.625rem] tracking-wider uppercase">
                {period.label}
              </dt>
              <dd className="mt-2">
                <span className="font-heading block text-3xl font-medium tracking-tight tabular-nums">
                  {formatRatio(value)}
                </span>
                <span className="text-muted-foreground mt-2 block text-xs leading-relaxed">
                  {value === null ? "Sem verificações no período." : "Verificações registradas."}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
