import type { ReactNode } from "react";

import { cn } from "@/client/lib/utils";

/** Marcas de canto técnicas usadas nos painéis (identidade inspirada no grid). */
export function CornerAccents({
  className,
  accent = false,
}: {
  className?: string;
  accent?: boolean;
}) {
  const border = accent ? "border-primary" : "border-foreground/35 dark:border-white/40";
  const positions = [
    "top-0 left-0 border-t border-l",
    "top-0 right-0 border-t border-r",
    "bottom-0 left-0 border-b border-l",
    "bottom-0 right-0 border-b border-r",
  ];

  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      {positions.map((position) => (
        <span key={position} className={cn("absolute size-2 border-0", border, position)} />
      ))}
    </span>
  );
}

/** Rótulo mono em maiúsculas das seções. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("label-mono text-primary inline-flex items-center", className)}>
      {children}
    </span>
  );
}

/** Cruzamento fino de linhas guia. */
export function Crosshair({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute size-4", className)}>
      <span className="bg-foreground/20 dark:bg-white/20 absolute top-1/2 right-0 left-0 h-px" />
      <span className="bg-foreground/20 dark:bg-white/20 absolute top-0 bottom-0 left-1/2 w-px" />
    </span>
  );
}
