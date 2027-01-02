import { Eye, Home } from "lucide-react";
import { Link } from "react-router";

import { CornerAccents, SectionLabel } from "@/client/components/frame";
import { PublicLayout } from "@/client/components/public-layout";
import { Button } from "@/client/components/ui/button";

export function NotFoundPage() {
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
            <SectionLabel>Erro 404</SectionLabel>
            <p
              className="font-heading text-primary mt-4 text-7xl leading-none font-medium tracking-[-0.05em] sm:text-8xl"
              aria-hidden="true"
            >
              404
            </p>
            <h1 className="font-heading mt-5 text-2xl font-medium tracking-tight text-balance sm:text-3xl">
              Página não encontrada
            </h1>
            <p className="text-muted-foreground mx-auto mt-4 max-w-md text-base leading-relaxed">
              O endereço que você tentou abrir não existe ou foi movido. Confira o link ou volte
              para o início.
            </p>
            <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link to="/">
                  <Home aria-hidden="true" />
                  Voltar para o início
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link to="/#demonstracao">
                  <Eye aria-hidden="true" />
                  Ver demonstração
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
