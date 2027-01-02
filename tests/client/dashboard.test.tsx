import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { meQueryKey } from "@/client/features/auth/queries";
import { CSRF_HEADER_NAME } from "@/shared/constants";
import type { MonitorListItemDto, MonitorListResponse } from "@/shared/types";

import {
  apiError,
  findRequest,
  jsonResponse,
  mockApi,
  mockCsrfCookie,
  renderApp,
  TEST_USER,
} from "./test-utils";

const EMPTY_MONITORS: MonitorListResponse = {
  monitors: [],
  limits: { perUser: 5, globalActive: 30 },
};

function populatedMonitors(now: number): MonitorListResponse {
  return {
    monitors: [
      {
        id: "m1",
        name: "Site principal",
        url: "https://www.exemplo.com.br/status",
        slug: "abc123def456",
        isPaused: false,
        lastStatus: "up",
        lastCheckedAt: now - (3 * 60 + 5) * 1000,
        availability24h: 0.997,
      },
      {
        id: "m2",
        name: "Loja",
        url: "https://loja.exemplo.com.br",
        slug: "loja12345678",
        isPaused: false,
        lastStatus: "down",
        lastCheckedAt: now - (3 * 3600 + 5) * 1000,
        availability24h: 0.5,
      },
      {
        id: "m3",
        name: "Blog",
        url: "https://blog.exemplo.com.br",
        slug: "blog12345678",
        isPaused: true,
        lastStatus: "down",
        lastCheckedAt: now - (2 * 86400 + 5) * 1000,
        availability24h: null,
      },
      {
        id: "m4",
        name: "Novo site",
        url: "https://novo.exemplo.com.br",
        slug: "novo12345678",
        isPaused: false,
        lastStatus: "unknown",
        lastCheckedAt: null,
        availability24h: null,
      },
    ],
    limits: { perUser: 5, globalActive: 30 },
  };
}

function monitorCard(name: string): HTMLElement {
  const card = screen.getByRole("heading", { level: 2, name }).closest("li");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Card do monitor "${name}" não encontrado`);
  }
  return card;
}

describe("Rota protegida /app", () => {
  it("redireciona para a landing com aviso quando não há sessão", async () => {
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: null }),
    });
    const { router } = renderApp(["/app"]);

    expect(await screen.findByText("Sua sessão expirou")).toBeInTheDocument();
    expect(
      screen.getByText("Entre novamente com o GitHub para acessar o painel."),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toBe("?erro=sessao");
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes("/api/monitors"))).toBe(
      false,
    );
  });

  it("mostra erro com nova tentativa quando /api/auth/me falha", async () => {
    mockApi({
      "GET /api/auth/me": () => apiError(500, "internal_error", "Erro interno do servidor."),
    });
    renderApp(["/app"]);

    expect(await screen.findByText("Não foi possível verificar sua sessão")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("DashboardPage", () => {
  it("lista os monitores com status, host e última verificação", async () => {
    const now = Date.now();
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => jsonResponse(populatedMonitors(now)),
    });
    renderApp(["/app"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Seus monitores" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { level: 2, name: "Site principal" }),
    ).toBeInTheDocument();

    expect(screen.getByText("4 de 5 monitores")).toBeInTheDocument();
    const titleRow = screen.getByRole("heading", {
      level: 1,
      name: "Seus monitores",
    }).parentElement;
    if (!titleRow) {
      throw new Error("Linha do título não encontrada");
    }
    expect(within(titleRow).getByText("4 de 5 monitores")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menu da conta de maria" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(4);

    expect(screen.getByRole("link", { name: "Novo monitor" })).toHaveAttribute(
      "href",
      "/app/monitors/new",
    );

    const principal = monitorCard("Site principal");
    expect(within(principal).getByRole("link", { name: "Site principal" })).toHaveAttribute(
      "href",
      "/app/monitors/m1",
    );
    expect(within(principal).getByText("No ar")).toBeInTheDocument();
    expect(within(principal).getByText("www.exemplo.com.br")).toBeInTheDocument();
    expect(within(principal).getByText("Última verificação há 3 min")).toBeInTheDocument();
    expect(within(principal).getByText("99,7%")).toBeInTheDocument();
    expect(within(principal).queryByText(/Pausado/)).not.toBeInTheDocument();

    const store = monitorCard("Loja");
    expect(within(store).getByText("Fora do ar")).toBeInTheDocument();
    expect(within(store).getByText("loja.exemplo.com.br")).toBeInTheDocument();
    expect(within(store).getByText("Última verificação há 3 h")).toBeInTheDocument();
    expect(within(store).getByText("50%")).toBeInTheDocument();

    const blog = monitorCard("Blog");
    expect(within(blog).getByText("Pausado")).toBeInTheDocument();
    expect(within(blog).queryByText("Fora do ar")).not.toBeInTheDocument();
    expect(within(blog).getByText("blog.exemplo.com.br")).toBeInTheDocument();
    expect(within(blog).getByText("Pausado · última verificação há 2 dias")).toBeInTheDocument();
    expect(
      within(blog).getByText(/o tempo de pausa não conta na disponibilidade/),
    ).toBeInTheDocument();
    expect(within(blog).getByText("-")).toBeInTheDocument();

    const fresh = monitorCard("Novo site");
    expect(within(fresh).getByText("Aguardando")).toBeInTheDocument();
    expect(within(fresh).getByText("Aguardando a primeira verificação")).toBeInTheDocument();
    expect(within(fresh).getByText("-")).toBeInTheDocument();
  });

  it("atualiza a lista pelo botão Atualizar sem recarregar a página", async () => {
    const now = Date.now();
    let response = populatedMonitors(now);
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => jsonResponse(response),
    });
    const user = userEvent.setup();
    renderApp(["/app"]);

    expect(
      await screen.findByRole("heading", { level: 2, name: "Site principal" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Fora do ar")).toBeInTheDocument();

    response = {
      ...response,
      monitors: response.monitors.map((monitor): MonitorListItemDto => {
        if (monitor.id !== "m2") {
          return monitor;
        }
        return {
          ...monitor,
          lastStatus: "up",
          availability24h: 0.98,
          lastCheckedAt: now,
        };
      }),
    };
    await user.click(screen.getByRole("button", { name: "Atualizar" }));

    const store = monitorCard("Loja");
    await waitFor(() => {
      expect(within(store).getByText("No ar")).toBeInTheDocument();
    });
    expect(within(store).getByText("98%")).toBeInTheDocument();
    expect(await screen.findByText("Dados atualizados.")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([input]) => String(input).endsWith("/api/monitors")),
    ).toHaveLength(2);
  });

  it("mostra estado vazio com CTA para criar o primeiro monitor", async () => {
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => jsonResponse(EMPTY_MONITORS),
    });
    renderApp(["/app"]);

    expect(await screen.findByText("Nenhum monitor por aqui ainda")).toBeInTheDocument();
    expect(screen.queryByText("Cadastro de monitores em breve")).not.toBeInTheDocument();
    expect(screen.getByText("0 de 5 monitores")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver demonstração/i })).toHaveAttribute(
      "href",
      "/#demonstracao",
    );
    expect(screen.getByRole("link", { name: "Criar primeiro monitor" })).toHaveAttribute(
      "href",
      "/app/monitors/new",
    );
    expect(screen.getByRole("link", { name: "Novo monitor" })).toHaveAttribute(
      "href",
      "/app/monitors/new",
    );
  });

  it("desabilita novo monitor com explicação ao atingir o limite de 5 monitores", async () => {
    const base = populatedMonitors(Date.now()).monitors[0];
    if (!base) {
      throw new Error("Fixture sem monitor base");
    }
    const monitors = Array.from({ length: 5 }, (_, index) => ({
      ...base,
      id: `m${index + 1}`,
      name: `Monitor ${index + 1}`,
      url: `https://site-${index + 1}.example.com`,
      slug: `slug0000000${index + 1}`,
    }));

    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () =>
        jsonResponse({ monitors, limits: { perUser: 5, globalActive: 30 } }),
    });
    renderApp(["/app"]);

    expect(await screen.findByText("5 de 5 monitores")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Novo monitor" });
    expect(button).toBeDisabled();
    const helpId = button.getAttribute("aria-describedby");
    expect(helpId).toBe("monitor-limit-help");
    expect(document.getElementById(helpId ?? "")).toHaveTextContent(
      "Você atingiu o limite de 5 monitores por conta. Exclua um monitor para criar outro.",
    );
    expect(screen.queryByRole("link", { name: "Novo monitor" })).not.toBeInTheDocument();
  });

  it("mostra erro da listagem e recupera ao tentar novamente", async () => {
    const now = Date.now();
    let monitorCalls = 0;
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => {
        monitorCalls += 1;
        return monitorCalls === 1
          ? apiError(500, "internal_error", "Erro interno do servidor.")
          : jsonResponse(populatedMonitors(now));
      },
    });
    const user = userEvent.setup();
    renderApp(["/app"]);

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Não foi possível carregar seus monitores",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Erro interno do servidor.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "Site principal" }),
    ).toBeInTheDocument();
    expect(monitorCalls).toBe(2);
  });

  it("redireciona para o login quando a listagem responde 401", async () => {
    let meCalls = 0;
    mockApi({
      "GET /api/auth/me": () => {
        meCalls += 1;
        return jsonResponse({ user: meCalls === 1 ? TEST_USER : null });
      },
      "GET /api/monitors": () => apiError(401, "unauthorized", "Sessão inválida ou expirada."),
    });
    const { router } = renderApp(["/app"]);

    await waitFor(() => {
      expect(router.state.location.search).toBe("?erro=sessao");
    });
    expect(await screen.findByText("Sua sessão expirou")).toBeInTheDocument();
    expect(meCalls).toBeGreaterThanOrEqual(2);
  });

  it("leva da logo para a landing e mantém só o copyright no rodapé do painel", async () => {
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => jsonResponse(EMPTY_MONITORS),
    });
    renderApp(["/app"]);

    await screen.findByText("Nenhum monitor por aqui ainda");
    expect(screen.getByRole("link", { name: "SentinelX: página inicial" })).toHaveAttribute(
      "href",
      "/",
    );
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText("©2026 SentinelX")).toBeInTheDocument();
    expect(within(footer).queryByText(/Projeto de portfólio/i)).not.toBeInTheDocument();
    expect(within(footer).queryByRole("link", { name: "Página inicial" })).not.toBeInTheDocument();
  });

  it("sai da conta pelo menu, envia CSRF e limpa o cache privado", async () => {
    mockCsrfCookie("token-saida");
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors": () => jsonResponse(EMPTY_MONITORS),
      "POST /api/auth/logout": () => jsonResponse(null, 204),
    });
    const user = userEvent.setup();
    const { queryClient } = renderApp(["/app"]);

    await screen.findByText("Nenhum monitor por aqui ainda");
    await user.click(screen.getByRole("button", { name: "Menu da conta de maria" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sair" }));

    const { request, init } = findRequest(fetchMock, "POST", "/api/auth/logout");
    expect(request.headers.get(CSRF_HEADER_NAME)).toBe("token-saida");
    expect(init?.credentials).toBe("same-origin");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Seu site caiu\?/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Você saiu da sua conta.")).toBeInTheDocument();
    expect(queryClient.getQueryData(meQueryKey)).toEqual({ user: null });
    expect(queryClient.getQueryData(["monitors"])).toBeUndefined();
  });
});
