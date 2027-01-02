import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type {
  IncidentDto,
  MonitorRange,
  MonitorSeriesDto,
  PublicStatusResponse,
} from "@/shared/types";

import {
  apiError,
  createFetchMock,
  findRequest,
  jsonResponse,
  mockApi,
  renderApp,
} from "./test-utils";

const SLUG = "abc123def456";

const OPEN_INCIDENT: IncidentDto = {
  id: "inc-open",
  startedAt: Date.now() - 18 * 60 * 1000,
  openedAt: Date.now() - 17 * 60 * 1000,
  resolvedAt: null,
  causeCode: "http_status",
  causeHttpStatus: 503,
};

const RESOLVED_INCIDENT: IncidentDto = {
  id: "inc-resolved",
  startedAt: Date.now() - 3 * 86_400_000,
  openedAt: Date.now() - 3 * 86_400_000 + 60_000,
  resolvedAt: Date.now() - 3 * 86_400_000 + 12 * 60_000,
  causeCode: "timeout",
  causeHttpStatus: null,
};

function seriesFor(range: MonitorRange): MonitorSeriesDto {
  if (range === "24h") {
    return {
      range,
      points: [
        { at: Date.now() - 30 * 60 * 1000, avgResponseTimeMs: 182 },
        { at: Date.now(), avgResponseTimeMs: null },
      ],
    };
  }
  const days = range === "7d" ? 7 : 30;
  return {
    range,
    points: Array.from({ length: days }, (_, index) => ({
      at: Date.now() - (days - 1 - index) * 86_400_000,
      avgResponseTimeMs: index === days - 1 ? 250 : null,
    })),
  };
}

function makePublicStatus(
  range: MonitorRange = "24h",
  overrides: Partial<PublicStatusResponse["monitor"]> = {},
): PublicStatusResponse {
  return {
    monitor: {
      name: "Meu site",
      hostname: "www.exemplo.com.br",
      status: "up",
      isPaused: false,
      lastCheckedAt: Date.now() - 2 * 60 * 1000,
      availability: { day: 0.997, week: 0.995, month: 0.99 },
      openIncident: null,
      ...overrides,
    },
    series: seriesFor(range),
    incidents: [RESOLVED_INCIDENT],
  };
}

describe("PublicStatusPage (/status/:slug)", () => {
  it("mostra a projeção pública com status, disponibilidade, gráfico, tabela e incidentes sem chamar /api/auth/me", async () => {
    const fetchMock = mockApi({
      [`GET /api/public/status/${SLUG}`]: () =>
        jsonResponse({
          ...makePublicStatus("24h", {
            status: "down",
            openIncident: OPEN_INCIDENT,
          }),
          incidents: [OPEN_INCIDENT, RESOLVED_INCIDENT],
        }),
    });
    const user = userEvent.setup();
    renderApp([`/status/${SLUG}`]);

    expect(await screen.findByRole("heading", { level: 1, name: "Meu site" })).toBeInTheDocument();
    expect(screen.getByText("www.exemplo.com.br")).toBeInTheDocument();
    expect(screen.getByText("Fora do ar", { selector: "span[data-status='down']" })).toBeVisible();
    expect(screen.getByText("Atualiza a cada 60 s")).toBeInTheDocument();
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(screen.getByText(/Causa: Resposta HTTP 503\./)).toBeInTheDocument();

    expect(screen.getByText("99,7%")).toBeInTheDocument();
    expect(screen.getByText("99,5%")).toBeInTheDocument();
    expect(screen.getByText("99%")).toBeInTheDocument();

    const figure = screen.getByRole("figure");
    expect(
      within(figure).getByText(
        "Tempo médio de resposta nas últimas 24 h: 182 ms (média de 1 de 2 blocos de 30 minutos com medição).",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ver dados em tabela" }));
    const table = screen.getByRole("table");
    expect(within(table).getByText("Sem medição")).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Horário" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar tabela" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    expect(await screen.findByText("Em aberto")).toBeInTheDocument();
    expect(screen.getByText("Tempo limite esgotado")).toBeInTheDocument();
    expect(screen.getByText("12 min")).toBeInTheDocument();

    const { request } = findRequest(fetchMock, "GET", `/api/public/status/${SLUG}`);
    expect(new URL(request.url).searchParams.get("range")).toBe("24h");
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes("/api/auth/me"))).toBe(
      false,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("troca o período do gráfico consultando ?range= e atualiza a série", async () => {
    const fetchMock = mockApi({
      [`GET /api/public/status/${SLUG}`]: (request) => {
        const range = (new URL(request.url).searchParams.get("range") ?? "24h") as MonitorRange;
        return jsonResponse(makePublicStatus(range));
      },
    });
    const user = userEvent.setup();
    renderApp([`/status/${SLUG}`]);

    await screen.findByRole("heading", { level: 1, name: "Meu site" });
    const weekButton = screen.getByRole("button", { name: "7 dias" });
    expect(weekButton).toHaveAttribute("aria-pressed", "false");

    await user.click(weekButton);
    expect(weekButton).toHaveAttribute("aria-pressed", "true");
    expect(
      await screen.findByText(
        "Tempo médio de resposta nos últimos 7 dias: 250 ms (média de 1 de 7 dias com medição).",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    expect(
      fetchMock.mock.calls.map(([input]) => new URL(String(input), "http://localhost").search),
    ).toEqual(["?range=24h", "?range=7d"]);

    await user.click(screen.getByRole("button", { name: "Ver dados em tabela" }));
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Dia" })).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(8);
  });

  it("atualiza manualmente a página pública pelo botão Atualizar", async () => {
    let current = makePublicStatus("24h", {
      status: "unknown",
      lastCheckedAt: null,
      availability: { day: null, week: null, month: null },
    });
    const fetchMock = mockApi({
      [`GET /api/public/status/${SLUG}`]: () => jsonResponse(current),
    });
    const user = userEvent.setup();
    renderApp([`/status/${SLUG}`]);

    expect(await screen.findByText("aguardando a primeira verificação")).toBeInTheDocument();
    expect(screen.getByText("Atualiza a cada 15 s")).toBeInTheDocument();

    current = makePublicStatus("24h", { status: "up", lastCheckedAt: Date.now() });
    await user.click(screen.getByRole("button", { name: "Atualizar" }));

    expect(await screen.findByText("No ar", { selector: "span[data-status='up']" })).toBeVisible();
    expect(screen.getByText("Atualiza a cada 60 s")).toBeInTheDocument();
    expect(await screen.findByText("Dados atualizados.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("mostra carregando e depois os dados", async () => {
    let resolveResponse: (response: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    mockApi({
      [`GET /api/public/status/${SLUG}`]: () => pending,
    });
    renderApp([`/status/${SLUG}`]);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando status público…");
    await act(async () => {
      resolveResponse(jsonResponse(makePublicStatus()));
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Meu site" })).toBeInTheDocument();
  });

  it("mostra estado vazio de gráfico e disponibilidade sem inventar dados", async () => {
    mockApi({
      [`GET /api/public/status/${SLUG}`]: () =>
        jsonResponse({
          monitor: {
            name: "Site novo",
            hostname: "novo.exemplo.com.br",
            status: "unknown",
            isPaused: false,
            lastCheckedAt: null,
            availability: { day: null, week: null, month: null },
            openIncident: null,
          },
          series: {
            range: "24h",
            points: Array.from({ length: 48 }, (_, index) => ({
              at: Date.now() - (47 - index) * 30 * 60 * 1000,
              avgResponseTimeMs: null,
            })),
          },
          incidents: [],
        } satisfies PublicStatusResponse),
    });
    renderApp([`/status/${SLUG}`]);

    expect(await screen.findByRole("heading", { level: 1, name: "Site novo" })).toBeInTheDocument();
    expect(
      screen.getByText("Aguardando", { selector: "span[data-status='unknown']" }),
    ).toBeVisible();
    expect(screen.getByText("aguardando a primeira verificação")).toBeInTheDocument();
    expect(screen.getAllByText("-")).toHaveLength(3);
    expect(screen.getAllByText("Sem verificações no período.")).toHaveLength(3);
    expect(screen.getByText("Sem dados para exibir neste período.")).toBeInTheDocument();
    expect(screen.getByText("Nenhum incidente registrado.")).toBeInTheDocument();
  });

  it("mostra 404 amigável para slug inexistente", async () => {
    mockApi({
      [`GET /api/public/status/${SLUG}`]: () =>
        apiError(404, "not_found", "Status não encontrado."),
    });
    renderApp([`/status/${SLUG}`]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Status não encontrado" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para o início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Ver demonstração" })).toHaveAttribute("href", "/demo");
  });

  it("mostra erro com tentar novamente e recupera", async () => {
    let calls = 0;
    mockApi({
      [`GET /api/public/status/${SLUG}`]: () => {
        calls += 1;
        return calls === 1
          ? apiError(500, "internal_error", "Erro interno do servidor.")
          : jsonResponse(makePublicStatus());
      },
    });
    const user = userEvent.setup();
    renderApp([`/status/${SLUG}`]);

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Não foi possível carregar o status",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Erro interno do servidor.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Meu site" })).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});

describe("DemoPublicStatusPage (/status/demo-*)", () => {
  it("renderiza a loja de exemplo com dados estáticos, sem nenhuma chamada à API", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A página pública de exemplo não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderApp(["/status/demo-loja-online"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Loja online" }),
    ).toBeInTheDocument();
    const notice = screen.getByText("Dados de exemplo (somente leitura)").closest('[role="alert"]');
    expect(notice).toHaveTextContent("congelados em 30 de dezembro de 2026, 11h32");
    expect(screen.getByText("Exemplo")).toBeInTheDocument();
    expect(screen.getByText("loja.exemplo.com.br")).toBeInTheDocument();
    expect(screen.getByText("Fora do ar", { selector: "span[data-status='down']" })).toBeVisible();
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(screen.getByText("96,4%")).toBeInTheDocument();
    expect(screen.getByText("99,2%")).toBeInTheDocument();
    expect(screen.getByText("99,8%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para a demonstração" })).toHaveAttribute(
      "href",
      "/demo",
    );
    expect(screen.getByRole("link", { name: "Ver no painel de exemplo" })).toHaveAttribute(
      "href",
      "/demo/monitors/loja-online",
    );
    expect(screen.getByText("Em aberto")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Atualizar" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "7 dias" }));
    expect(
      await screen.findByText(/Tempo médio de resposta nos últimos 7 dias/),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra o monitor pausado de exemplo com aviso e sem incidente aberto", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A página pública de exemplo não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/status/demo-blog"]);

    expect(await screen.findByRole("heading", { level: 1, name: "Blog" })).toBeInTheDocument();
    expect(screen.getByText("Pausado", { selector: "span[data-status='paused']" })).toBeVisible();
    expect(screen.getByText("Monitor pausado")).toBeInTheDocument();
    expect(screen.getByText(/o tempo de pausa não conta na disponibilidade/i)).toBeInTheDocument();
    expect(screen.queryByText(/Incidente aberto há/)).not.toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra status não encontrado para slug demo-* desconhecido sem chamar a API", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("A página pública de exemplo não pode chamar a API");
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp(["/status/demo-nao-existe"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Status não encontrado" }),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
