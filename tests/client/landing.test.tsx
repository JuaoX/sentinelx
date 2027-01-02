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
      "/demo",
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
      "/demo",
    );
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

    const howItWorks = document.getElementById("como-funciona");
    const features = document.getElementById("recursos");
    const telemetry = document.getElementById("telemetria");
    expect(howItWorks).not.toBeNull();
    expect(features).not.toBeNull();
    expect(telemetry).not.toBeNull();
    if (!howItWorks || !features || !telemetry) {
      return;
    }
    expect(howItWorks.compareDocumentPosition(features)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(features.compareDocumentPosition(telemetry)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
