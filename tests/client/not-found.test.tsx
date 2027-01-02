import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createFetchMock, renderApp } from "./test-utils";

describe("NotFoundPage", () => {
  it("mostra a página 404 com caminhos de volta e sem chamar a API", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A página 404 não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);

    const { router } = renderApp(["/rota-que-nao-existe"]);

    expect(router.state.location.pathname).toBe("/rota-que-nao-existe");
    expect(
      screen.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Voltar para o início/i })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: /Ver demonstração/i })).toHaveAttribute(
      "href",
      "/#demonstracao",
    );
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "Entrar com GitHub" })).toHaveAttribute(
      "href",
      "/api/auth/github",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra a página 404 para a antiga rota /demo", () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A página 404 não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);

    renderApp(["/demo"]);

    expect(
      screen.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
