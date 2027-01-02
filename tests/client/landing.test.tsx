import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { jsonResponse, mockApi, renderApp, TEST_USER } from "./test-utils";

function heroSection(): HTMLElement {
  const hero = screen.getByRole("heading", { level: 1 }).closest("section");
  if (!(hero instanceof HTMLElement)) {
    throw new Error("Seção principal da landing não encontrada");
  }
  return hero;
}

function demoSection(): HTMLElement {
  const demo = document.getElementById("demonstracao");
  if (!(demo instanceof HTMLElement)) {
    throw new Error("Seção de demonstração não encontrada");
  }
  return demo;
}

function demoMonitorCard(name: string): HTMLElement {
  const card = within(demoSection()).getByRole("heading", { level: 3, name }).closest("article");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Card do monitor de exemplo "${name}" não encontrado`);
  }
  return card;
}

function demoStatValue(label: string): string {
  const summary = within(demoSection()).getByText("Monitores de exemplo").closest("dl");
  if (!(summary instanceof HTMLElement)) {
    throw new Error("Resumo da demonstração não encontrado");
  }
  const term = within(summary).getByText(label);
  return term.parentElement?.querySelector("dd")?.textContent ?? "";
}

describe("LandingPage", () => {
  it("mostra login e demonstração para quem ainda não entrou", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/"]);

    expect(screen.getByRole("heading", { level: 1, name: /Seu site caiu\?/ })).toBeInTheDocument();

    const banner = screen.getByRole("banner");
    const headerLogin = await within(banner).findByRole("link", {
      name: "Entrar com GitHub",
    });
    expect(headerLogin).toHaveAttribute("href", "/api/auth/github");
    expect(within(banner).queryByRole("link", { name: /Abrir painel/i })).not.toBeInTheDocument();

    const hero = heroSection();
    const heroLogin = within(hero).getByRole("link", { name: /Entrar com GitHub/i });
    expect(heroLogin).toHaveAttribute("href", "/api/auth/github");
    expect(within(hero).getByRole("link", { name: /Ver demonstração/i })).toHaveAttribute(
      "href",
      "/#demonstracao",
    );
    expect(within(hero).queryByRole("link", { name: /Abrir painel/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver página pública real/i })).toHaveAttribute(
      "href",
      "/status/m7aadnk7zhvs",
    );
  });

  it("troca o login por 'Abrir painel' quando já existe sessão", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }) });
    renderApp(["/"]);

    const banner = screen.getByRole("banner");
    const headerPanel = await within(banner).findByRole("link", { name: /Abrir painel/i });
    expect(headerPanel).toHaveAttribute("href", "/app");
    expect(
      within(banner).queryByRole("link", { name: "Entrar com GitHub" }),
    ).not.toBeInTheDocument();

    const hero = heroSection();
    expect(within(hero).getByRole("link", { name: /Abrir painel/i })).toHaveAttribute(
      "href",
      "/app",
    );
    expect(
      within(hero).queryByRole("link", { name: /Entrar com GitHub/i }),
    ).not.toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: /Ver demonstração/i })).toHaveAttribute(
      "href",
      "/#demonstracao",
    );
    expect(within(demoSection()).getByRole("link", { name: /Abrir painel/i })).toHaveAttribute(
      "href",
      "/app",
    );
  });

  it("mostra a demonstração estática na própria landing", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/"]);

    const demo = demoSection();
    expect(
      within(demo).getByRole("heading", {
        level: 2,
        name: /Veja o painel por dentro, sem criar conta/,
      }),
    ).toBeInTheDocument();

    const notice = within(demo).getByText("Dados de exemplo (somente leitura)").parentElement;
    expect(notice).toHaveTextContent(
      "Dados fictícios, congelados em 30 de dezembro de 2026, 11h32",
    );
    expect(notice).toHaveTextContent(
      "Nada aqui é criado, alterado ou enviado aos nossos servidores",
    );

    expect(within(demo).getAllByRole("article")).toHaveLength(3);
    expect(demoStatValue("Monitores de exemplo")).toBe("3");
    expect(demoStatValue("No ar")).toBe("1");
    expect(demoStatValue("Fora do ar")).toBe("1");
    expect(demoStatValue("Pausados")).toBe("1");

    const upCard = demoMonitorCard("Site institucional");
    expect(within(upCard).getByText("No ar")).toBeInTheDocument();
    expect(within(upCard).getByText("www.exemplo.com.br")).toBeInTheDocument();
    expect(within(upCard).getByText("100%")).toBeInTheDocument();
    expect(within(upCard).getByText("182 ms")).toBeInTheDocument();
    expect(within(upCard).getByText("Instabilidade momentânea")).toBeInTheDocument();
    expect(within(upCard).getByText("Resolvido")).toBeInTheDocument();

    const downCard = demoMonitorCard("Loja online");
    expect(
      within(downCard).getByText("Fora do ar", { selector: "span[data-status='down']" }),
    ).toBeInTheDocument();
    expect(within(downCard).getByText("loja.exemplo.com.br")).toBeInTheDocument();
    expect(within(downCard).getByText("96,4%")).toBeInTheDocument();
    expect(within(downCard).getByText("2,4 s")).toBeInTheDocument();
    expect(within(downCard).getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(within(downCard).getAllByText("Aberto").length).toBeGreaterThan(0);

    const pausedCard = demoMonitorCard("Blog");
    expect(within(pausedCard).getByText("Pausado")).toBeInTheDocument();
    expect(within(pausedCard).getByText("Monitoramento pausado")).toBeInTheDocument();
    expect(within(pausedCard).getByText("99,8%")).toBeInTheDocument();
    expect(within(pausedCard).getByText("310 ms")).toBeInTheDocument();
    expect(
      within(pausedCard).getByText(/o tempo de pausa não conta na disponibilidade/),
    ).toBeInTheDocument();

    expect(within(demo).getAllByText("Exemplo")).toHaveLength(3);
    expect(within(demo).queryAllByRole("textbox")).toHaveLength(0);
    expect(within(demo).queryAllByRole("combobox")).toHaveLength(0);
    expect(demo.querySelectorAll("form")).toHaveLength(0);
    expect(
      within(demo).queryAllByRole("button", {
        name: /adicionar|editar|excluir|pausar|retomar|criar|novo monitor|salvar/i,
      }),
    ).toHaveLength(0);
    expect(within(demo).getByRole("link", { name: /Ver página pública real/i })).toHaveAttribute(
      "href",
      "/status/m7aadnk7zhvs",
    );
  });

  it("mantém as perguntas frequentes fechadas por padrão", () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/"]);

    const details = document.querySelectorAll<HTMLDetailsElement>("#perguntas details");
    expect(details).toHaveLength(4);
    expect(Array.from(details).every((item) => !item.open)).toBe(true);
  });

  it("mostra apenas o copyright no rodapé público", () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/"]);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText("©2026 SentinelX")).toBeInTheDocument();
    expect(within(footer).queryByText(/Projeto de portfólio/i)).not.toBeInTheDocument();
    expect(within(footer).queryByText(/Operação contínua/i)).not.toBeInTheDocument();
    expect(within(footer).queryByText(/Sem cartão/i)).not.toBeInTheDocument();
  });

  it("mostra o aviso de erro do OAuth e permite dispensá-lo", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    const user = userEvent.setup();
    const { router } = renderApp(["/?erro=oauth"]);

    expect(await screen.findByText("Não foi possível entrar com o GitHub")).toBeInTheDocument();
    expect(
      screen.getByText(/A autorização foi cancelada ou expirou\. Tente novamente/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fechar aviso" }));

    expect(screen.queryByText("Não foi possível entrar com o GitHub")).not.toBeInTheDocument();
    expect(router.state.location.search).toBe("");
  });

  it("mostra o aviso de sessão expirada em ?erro=sessao", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/?erro=sessao"]);

    expect(await screen.findByText("Sua sessão expirou")).toBeInTheDocument();
    expect(
      screen.getByText("Entre novamente com o GitHub para acessar o painel."),
    ).toBeInTheDocument();
  });

  it("não mostra alerta para valores desconhecidos em ?erro=", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/?erro=qualquer"]);

    await within(screen.getByRole("banner")).findByRole("link", {
      name: "Entrar com GitHub",
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("alinha a ordem das seções com o menu principal", async () => {
    mockApi({ "GET /api/auth/me": () => jsonResponse({ user: null }) });
    renderApp(["/"]);

    const nav = within(screen.getByRole("banner")).getByRole("navigation", {
      name: "Navegação principal",
    });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent?.trim()),
    ).toEqual(["Como funciona", "Recursos", "Telemetria", "Demonstração"]);
    expect(within(nav).getByRole("link", { name: "Demonstração" })).toHaveAttribute(
      "href",
      "/#demonstracao",
    );

    const howItWorks = document.getElementById("como-funciona");
    const features = document.getElementById("recursos");
    const telemetry = document.getElementById("telemetria");
    const demo = document.getElementById("demonstracao");
    expect(howItWorks).not.toBeNull();
    expect(features).not.toBeNull();
    expect(telemetry).not.toBeNull();
    expect(demo).not.toBeNull();
    if (!howItWorks || !features || !telemetry || !demo) {
      return;
    }
    expect(howItWorks.compareDocumentPosition(features)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(features.compareDocumentPosition(telemetry)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(telemetry.compareDocumentPosition(demo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
