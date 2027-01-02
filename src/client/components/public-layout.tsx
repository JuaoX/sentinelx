import { ArrowRight, Menu, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { GithubIcon } from "@/client/components/icons/github-icon";
import { Logo } from "@/client/components/logo";
import { ThemeToggle } from "@/client/components/theme-toggle";
import { Button } from "@/client/components/ui/button";
import { useMe } from "@/client/features/auth/queries";
import { cn } from "@/client/lib/utils";

export interface PublicLayoutProps {
  /**
   * `auth`: consulta `/api/auth/me` para alternar entre "Entrar" e "Abrir painel" (landing).
   * `static`: nunca chama a API (demo, status público e 404).
   */
  variant?: "auth" | "static";
  children: ReactNode;
}

const NAV_ITEMS = [
  { label: "Como funciona", to: "/#como-funciona" },
  { label: "Recursos", to: "/#recursos" },
  { label: "Telemetria", to: "/#telemetria" },
  { label: "Demonstração", to: "/demo" },
] as const;

function LoginLink() {
  return (
    <Button asChild size="sm" className="w-11 px-0 sm:w-auto sm:px-4">
      <a href="/api/auth/github" aria-label="Entrar com GitHub">
        <GithubIcon className="size-4" />
        <span className="sr-only sm:not-sr-only">Entrar com GitHub</span>
      </a>
    </Button>
  );
}

function PublicHeader({ variant }: { variant: "auth" | "static" }) {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const [menuOpenKey, setMenuOpenKey] = useState<string | null>(null);
  const menuOpen = menuOpenKey === location.key;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenKey(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || menuOpen
          ? "border-border bg-background/85 backdrop-blur-xl"
          : "border-transparent bg-background/40 backdrop-blur-sm",
      )}
    >
      <div className="shell flex h-16 items-center justify-between gap-3">
        <Logo />

        <nav aria-label="Navegação principal" className="hidden items-center gap-0.5 lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "font-mono rounded-none px-3 py-2 text-[0.6875rem] font-bold tracking-[0.12em] uppercase transition-colors",
                  isActive && item.to === "/demo"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {variant === "auth" ? <AuthHeaderAction /> : <LoginLink />}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            onClick={() =>
              setMenuOpenKey((current) => (current === location.key ? null : location.key))
            }
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="public-mobile-menu"
          className="border-border bg-background/95 border-t backdrop-blur-xl lg:hidden"
        >
          <nav aria-label="Navegação móvel" className="shell flex flex-col py-3">
            {NAV_ITEMS.map((item, index) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpenKey(null)}
                className="border-border/70 flex min-h-12 items-center justify-between border-b py-3 font-mono text-xs font-bold tracking-[0.12em] uppercase last:border-b-0"
              >
                <span>
                  <span className="text-muted-foreground mr-2">0{index + 1}</span>
                  {item.label}
                </span>
                <ArrowRight className="text-primary size-4" aria-hidden="true" />
              </NavLink>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

function AuthHeaderAction() {
  const meQuery = useMe();

  if (meQuery.isPending) {
    return (
      <div
        aria-hidden="true"
        className="bg-muted h-11 w-11 animate-pulse motion-reduce:animate-none sm:w-32"
      />
    );
  }

  if (meQuery.data?.user) {
    return (
      <Button asChild size="sm" className="w-11 px-0 sm:w-auto sm:px-4">
        <Link to="/app" aria-label="Abrir painel">
          <span className="sr-only sm:not-sr-only">Abrir painel</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    );
  }

  return <LoginLink />;
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-muted-foreground hover:text-foreground text-sm transition-colors">
      {children}
    </Link>
  );
}

function PublicFooter() {
  const bars = Array.from({ length: 28 }, (_, index) => index < 11);

  return (
    <footer className="bg-background relative overflow-hidden border-t">
      <div className="shell grid gap-12 pt-16 pb-10 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col items-start lg:col-span-5">
          <Logo />
          <p className="font-heading mt-5 text-3xl leading-[1.05] font-medium tracking-tight text-balance md:text-4xl">
            Fique de olho
            <br />
            <span className="text-primary">sem complicação.</span>
          </p>
          <p className="text-muted-foreground mt-5 max-w-sm text-sm leading-relaxed">
            Monitoramento de sites simples e gratuito. Verificações a cada 5 minutos, histórico de
            incidentes e alertas no Discord.
          </p>
          <Button asChild className="mt-7">
            <a href="/api/auth/github">
              <GithubIcon className="size-4" />
              Entrar com GitHub
            </a>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-8 lg:col-span-7 lg:pl-8">
          <nav aria-label="Links do produto">
            <h2 className="label-mono text-primary mb-4">Produto</h2>
            <ul className="space-y-3">
              <li>
                <FooterLink to="/#como-funciona">Como funciona</FooterLink>
              </li>
              <li>
                <FooterLink to="/#recursos">Recursos</FooterLink>
              </li>
              <li>
                <FooterLink to="/#telemetria">Telemetria</FooterLink>
              </li>
              <li>
                <FooterLink to="/demo">Demonstração</FooterLink>
              </li>
              <li>
                <FooterLink to="/#perguntas">Perguntas frequentes</FooterLink>
              </li>
            </ul>
          </nav>

          <nav aria-label="Links da conta">
            <h2 className="label-mono text-primary mb-4">Conta</h2>
            <ul className="space-y-3">
              <li>
                <FooterLink to="/app">Abrir painel</FooterLink>
              </li>
              <li>
                <a
                  href="/api/auth/github"
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  Entrar com GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/JuaoX/sentinelx"
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
                >
                  Código no GitHub
                  <ArrowRight className="size-3.5 -rotate-45" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <div className="border-border border-y">
        <div className="bg-dot-grid">
          <div className="shell flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="bg-primary animate-blink size-2 motion-reduce:animate-none"
              />
              <span className="font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase">
                Operação contínua · verificação a cada 5 min
              </span>
            </div>
            <div className="hidden items-center gap-[3px] lg:flex" aria-hidden="true">
              {bars.map((active, index) => (
                <span
                  key={index}
                  className={cn("h-3.5 w-1", active ? "bg-primary" : "bg-foreground/15")}
                />
              ))}
            </div>
            <span className="text-primary font-mono text-[0.6875rem] font-bold tracking-[0.14em]">
              [ SENTINELX ]
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ variant = "static", children }: PublicLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-none focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-bold focus:tracking-wider focus:uppercase"
      >
        Pular para o conteúdo
      </a>
      <PublicHeader variant={variant} />
      <main id="conteudo" tabIndex={-1} className="flex-1 pt-16 outline-none">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
