import { ChevronDown, LoaderCircle, LogOut } from "lucide-react";
import { Link, Outlet, useNavigate, useOutletContext } from "react-router";
import { toast } from "sonner";

import { Logo } from "@/client/components/logo";
import { ThemeToggle } from "@/client/components/theme-toggle";
import { Button } from "@/client/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/client/components/ui/dropdown-menu";
import type { ProtectedOutletContext } from "@/client/features/auth/protected-route";
import { useLogout } from "@/client/features/auth/queries";
import { UserAvatar } from "@/client/features/auth/user-avatar";

function UserMenu({ user }: { user: ProtectedOutletContext["user"] }) {
  const logout = useLogout();
  const navigate = useNavigate();

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => {
        toast.success("Você saiu da sua conta.");
        navigate("/", { replace: true });
      },
      onError: (error) => {
        toast.error(
          error instanceof Error
            ? error.message
            : "Não foi possível sair da conta. Tente novamente.",
        );
      },
    });
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-11 gap-2 px-2 text-foreground sm:px-3"
          aria-label={`Menu da conta de ${user.login}`}
        >
          <UserAvatar src={user.avatarUrl} login={user.login} className="size-7" />
          <span className="hidden max-w-28 truncate font-mono text-[0.6875rem] font-bold tracking-wider normal-case sm:inline">
            {user.login}
          </span>
          <ChevronDown className="text-muted-foreground size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <UserAvatar src={user.avatarUrl} login={user.login} className="size-9" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name ?? user.login}</p>
            <p className="text-muted-foreground truncate font-mono text-[0.625rem]">
              @{user.login}
            </p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={logout.isPending} onSelect={handleLogout}>
          {logout.isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          {logout.isPending ? "Saindo…" : "Sair"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Estrutura autenticada do painel: cabeçalho, menu do usuário e conteúdo. */
export function AppShell() {
  const { user } = useOutletContext<ProtectedOutletContext>();

  return (
    <div className="bg-background relative flex min-h-dvh flex-col">
      <div
        aria-hidden="true"
        className="bg-dot-grid pointer-events-none fixed inset-0 -z-10 opacity-40"
      />
      <a
        href="#conteudo"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-none focus:px-4 focus:py-2.5 focus:font-mono focus:text-xs focus:font-bold focus:tracking-wider focus:uppercase"
      >
        Pular para o conteúdo
      </a>

      <header className="border-border bg-background/85 sticky top-0 z-40 border-b backdrop-blur-xl">
        <div className="shell flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo to="/app" />
            <span className="bg-border hidden h-4 w-px sm:block" aria-hidden="true" />
            <span className="text-muted-foreground hidden font-mono text-[0.6875rem] font-bold tracking-[0.14em] uppercase sm:inline">
              Painel
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1} className="shell flex-1 py-8 outline-none sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="shell text-muted-foreground flex flex-col gap-1 py-5 font-mono text-[0.625rem] tracking-wider uppercase sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SentinelX · Projeto de portfólio</p>
          <p>
            <Link
              to="/"
              className="hover:text-foreground rounded-md transition-colors hover:underline"
            >
              Página inicial
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
