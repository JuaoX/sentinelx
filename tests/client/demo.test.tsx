import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createFetchMock, renderApp } from "./test-utils";

function monitorCard(name: string): HTMLElement {
  const card = screen.getByRole("heading", { level: 2, name }).closest("article");
  if (!(card instanceof HTMLElement)) {
    throw new Error(`Card do monitor "${name}" não encontrado`);
  }
  return card;
}

function statValue(label: string): string {
  const summary = screen.getByText("Monitores de exemplo").closest("dl");
  if (!(summary instanceof HTMLElement)) {
    throw new Error("Resumo da demonstração não encontrado");
  }
  const term = within(summary).getByText(label);
  return term.parentElement?.querySelector("dd")?.textContent ?? "";
}

describe("DemoPage", () => {
  it("mostra os três monitores de exemplo sem chamar a API", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A demonstração não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);

    renderApp(["/demo"]);

    expect(
      screen.getByRole("heading", { level: 1, name: "Painel de exemplo" }),
    ).toBeInTheDocument();

    const notice = screen.getByText("Dados de exemplo (somente leitura)").closest('[role="alert"]');
    expect(notice).toHaveTextContent("dados fictícios");
    expect(notice).toHaveTextContent(
      "congelados em 30 de dezembro de 2026, 11h32 (horário de Brasília)",
    );
    expect(notice).toHaveTextContent(
      "Nada aqui é criado, alterado ou enviado aos nossos servidores",
    );

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(statValue("Monitores de exemplo")).toBe("3");
    expect(statValue("No ar")).toBe("1");
    expect(statValue("Fora do ar")).toBe("1");
    expect(statValue("Pausados")).toBe("1");

    const upCard = monitorCard("Site institucional");
    expect(within(upCard).getByText("No ar")).toBeInTheDocument();
    expect(within(upCard).getByText("www.exemplo.com.br")).toBeInTheDocument();
    expect(within(upCard).getByText("100%")).toBeInTheDocument();
    expect(within(upCard).getByText("182 ms")).toBeInTheDocument();
    expect(within(upCard).getByText("Instabilidade momentânea")).toBeInTheDocument();
    expect(within(upCard).getByText("Resolvido")).toBeInTheDocument();
    expect(within(upCard).queryByText("Fora do ar")).not.toBeInTheDocument();
    expect(
      within(upCard).getByRole("link", { name: "Ver detalhes de Site institucional" }),
    ).toHaveAttribute("href", "/demo/monitors/site-institucional");
    expect(
      within(upCard).getByRole("link", { name: "Página pública de Site institucional" }),
    ).toHaveAttribute("href", "/status/demo-site-institucional");

    const downCard = monitorCard("Loja online");
    expect(
      within(downCard).getByText("Fora do ar", { selector: "span[data-status='down']" }),
    ).toBeInTheDocument();
    expect(within(downCard).getByText("loja.exemplo.com.br")).toBeInTheDocument();
    expect(within(downCard).getByText("96,4%")).toBeInTheDocument();
    expect(within(downCard).getByText("2,4 s")).toBeInTheDocument();
    expect(within(downCard).getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(within(downCard).getAllByText("Aberto").length).toBeGreaterThan(0);
    expect(within(downCard).getByText(/HTTP 503 Service Unavailable/)).toBeInTheDocument();

    const pausedCard = monitorCard("Blog");
    expect(within(pausedCard).getByText("Pausado")).toBeInTheDocument();
    expect(within(pausedCard).getByText("Monitoramento pausado")).toBeInTheDocument();
    expect(within(pausedCard).getByText("99,8%")).toBeInTheDocument();
    expect(within(pausedCard).getByText("310 ms")).toBeInTheDocument();
    expect(
      within(pausedCard).getByText(/o tempo de pausa não conta na disponibilidade/),
    ).toBeInTheDocument();
    expect(within(pausedCard).queryByText("Fora do ar")).not.toBeInTheDocument();
    expect(within(pausedCard).queryByText("No ar")).not.toBeInTheDocument();

    expect(screen.getAllByText("Exemplo")).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("é somente leitura: não tem formulários nem controles de escrita", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A demonstração não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);

    renderApp(["/demo"]);

    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(document.querySelectorAll("form")).toHaveLength(0);
    expect(
      screen.queryAllByRole("button", {
        name: /adicionar|editar|excluir|pausar|retomar|criar|novo monitor|salvar/i,
      }),
    ).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("DemoMonitorDetailPage (/demo/monitors/:demoId)", () => {
  it("mostra o detalhe de exemplo com gráfico, disponibilidade, incidentes e link público sem chamar a API", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A demonstração não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp(["/demo/monitors/loja-online"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Loja online" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Dados de exemplo (somente leitura)")).toBeInTheDocument();
    expect(screen.getByText("Fora do ar", { selector: "span[data-status='down']" })).toBeVisible();
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(screen.getByText("96,4%")).toBeInTheDocument();
    expect(screen.getByText("Em aberto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Abrir página pública de exemplo" })).toHaveAttribute(
      "href",
      "/status/demo-loja-online",
    );
    expect(screen.getByRole("link", { name: "Voltar para a demonstração" })).toHaveAttribute(
      "href",
      "/demo",
    );
    expect(screen.getByRole("figure")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ver dados em tabela" }));
    expect(screen.getByRole("table")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "30 dias" }));
    expect(
      await screen.findByText(/Tempo médio de resposta nos últimos 30 dias/),
    ).toBeInTheDocument();

    expect(document.querySelectorAll("form")).toHaveLength(0);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(
      screen.queryAllByRole("button", {
        name: /adicionar|editar|excluir|pausar|retomar|criar|novo monitor|salvar/i,
      }),
    ).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra o monitor pausado de exemplo com aviso e sem controles de escrita", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A demonstração não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/demo/monitors/blog"]);

    expect(screen.getByRole("heading", { level: 1, name: "Blog" })).toBeInTheDocument();
    expect(screen.getByText("Pausado", { selector: "span[data-status='paused']" })).toBeVisible();
    expect(screen.getByText("Monitor pausado")).toBeInTheDocument();
    expect(screen.queryByText(/Incidente aberto há/)).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra não encontrado para monitor de demonstração inexistente", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A demonstração não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/demo/monitors/nao-existe"]);

    expect(
      screen.getByRole("heading", { level: 1, name: "Monitor de exemplo não encontrado" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para a demonstração" })).toHaveAttribute(
      "href",
      "/demo",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
