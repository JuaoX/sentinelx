import { SearchX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { ErrorState } from "@/client/components/error-state";
import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { PublicLayout } from "@/client/components/public-layout";
import { Button } from "@/client/components/ui/button";
import { Skeleton } from "@/client/components/ui/skeleton";
import { PublicStatusView } from "@/client/features/public-status/public-status-view";
import { usePublicStatus } from "@/client/features/public-status/queries";
import { ApiRequestError } from "@/client/lib/api";
import type { MonitorRange } from "@/shared/types";

function PublicPageBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="bg-dot-grid absolute inset-0 opacity-60" />
      <div className="hero-glow absolute -top-32 right-[-10%] size-[30rem] blur-2xl" />
    </div>
  );
}

function PublicPageFrame({ children }: { children: ReactNode }) {
  return (
    <PublicLayout variant="static">
      <div className="relative overflow-hidden">
        <PublicPageBackground />
        <div className="shell py-10 sm:py-14">{children}</div>
      </div>
    </PublicLayout>
  );
}

function PublicStatusSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-5xl space-y-8">
      <span className="sr-only">Carregando status público…</span>
      <div aria-hidden="true" className="space-y-8">
        <div className="space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-14 w-full" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    </div>
  );
}

function PublicStatusNotFound() {
  return (
    <PublicLayout variant="static">
      <div className="relative overflow-hidden">
        <PublicPageBackground />
        <div className="shell flex flex-col items-center py-20 text-center sm:py-28">
          <div className="border-border bg-card/70 relative w-full max-w-2xl px-6 py-12 sm:px-12 sm:py-16">
            <CornerAccents />
            <SectionLabel className="justify-center">Erro 404</SectionLabel>
            <span className="bg-muted text-muted-foreground border-border mx-auto mt-5 grid size-14 place-items-center border">
              <SearchX className="size-7" aria-hidden="true" />
            </span>
            <h1 className="font-heading mt-5 text-2xl font-medium tracking-tight text-balance sm:text-3xl">
              Status não encontrado
            </h1>
            <p className="text-muted-foreground mx-auto mt-4 max-w-md text-base leading-relaxed">
              Este endereço público não existe ou foi removido. Confira o link ou volte para o
              início.
            </p>
            <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link to="/">Voltar para o início</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link to="/#demonstracao">Ver demonstração</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

function RealPublicStatusContent({ slug }: { slug: string }) {
  const [range, setRange] = useState<MonitorRange>("24h");
  const statusQuery = usePublicStatus(slug, range);

  if (statusQuery.isPending) {
    return (
      <PublicPageFrame>
        <PublicStatusSkeleton />
      </PublicPageFrame>
    );
  }

  if (statusQuery.error instanceof ApiRequestError && statusQuery.error.status === 404) {
    return <PublicStatusNotFound />;
  }

  if (statusQuery.isError) {
    return (
      <PublicPageFrame>
        <div className="mx-auto max-w-3xl">
          <ErrorState
            title="Não foi possível carregar o status"
            description={
              statusQuery.error instanceof ApiRequestError
                ? statusQuery.error.message
                : "Algo deu errado ao buscar os dados. Verifique sua conexão e tente novamente."
            }
            onRetry={() => {
              void statusQuery.refetch();
            }}
            isRetrying={statusQuery.isFetching}
          />
        </div>
      </PublicPageFrame>
    );
  }

  async function handleRefresh() {
    const result = await statusQuery.refetch();
    if (!result.error) {
      toast.success("Dados atualizados.");
    }
  }

  return (
    <PublicPageFrame>
      <div className="mx-auto max-w-5xl">
        <PublicStatusView
          data={statusQuery.data}
          range={range}
          onRangeChange={setRange}
          onRefresh={handleRefresh}
        />
      </div>
    </PublicPageFrame>
  );
}

export function PublicStatusPage() {
  const { slug = "" } = useParams();

  return <RealPublicStatusContent slug={slug} />;
}
