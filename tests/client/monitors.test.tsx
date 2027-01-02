import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CSRF_HEADER_NAME } from "@/shared/constants";
import type {
  IncidentDto,
  MonitorDetailDto,
  MonitorDetailResponse,
  MonitorIncidentsResponse,
  MonitorMutationResponse,
} from "@/shared/types";

import {
  apiError,
  findRequest,
  jsonResponse,
  mockApi,
  mockCsrfCookie,
  renderApp,
  TEST_USER,
} from "./test-utils";

const WEBHOOK = "https://discord.com/api/webhooks/123456789012345678/TokenSecreto_AbC-123";
const NEW_WEBHOOK = "https://discord.com/api/webhooks/999888777/NovaChave_xyz";

function makeMonitor(overrides: Partial<MonitorDetailDto> = {}): MonitorDetailDto {
  const now = Date.now();
  return {
    id: "m1",
    name: "Site principal",
    url: "https://www.exemplo.com.br/status",
    slug: "abc123def456",
    webhook: { hasWebhook: false },
    isPaused: false,
    pausedAt: null,
    lastStatus: "up",
    lastHttpStatus: 200,
    lastResponseTimeMs: 182,
    lastErrorCode: null,
    lastCheckedAt: now - 2 * 60 * 1000,
    nextCheckAt: now + 3 * 60 * 1000,
    consecutiveFailures: 0,
    createdAt: now - 3 * 86_400_000,
    updatedAt: now - 60 * 60 * 1000,
    availability: { day: 0.997, week: 0.995, month: null },
    openIncident: null,
    ...overrides,
  };
}

function detailResponse(monitor: MonitorDetailDto): MonitorDetailResponse {
  return {
    monitor,
    series: {
      range: "24h",
      points: [
        { at: Date.now() - 30 * 60 * 1000, avgResponseTimeMs: 182 },
        { at: Date.now(), avgResponseTimeMs: null },
      ],
    },
  };
}

function mutationResponse(monitor: MonitorDetailDto): MonitorMutationResponse {
  return { monitor };
}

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

function emptyIncidents(): MonitorIncidentsResponse {
  return { incidents: [] };
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  return (await request.json()) as Record<string, unknown>;
}

describe("MonitorCreatePage", () => {
  it("valida os campos no cliente antes de chamar a API", async () => {
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/new"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Cadastrar monitor" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Criar monitor" }));

    expect(await screen.findByText("Revise os campos destacados")).toBeInTheDocument();
    expect(screen.getByText("Nome: Informe um nome para o monitor.")).toBeInTheDocument();
    expect(screen.getByText("URL: Informe a URL do site.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("URL do site")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);

    await user.type(screen.getByLabelText("URL do site"), "http://localhost");
    await user.type(screen.getByLabelText(/Webhook do Discord/), "https://evil.example/hook");
    await user.click(screen.getByRole("button", { name: "Criar monitor" }));

    expect(
      await screen.findByText("URL: Endereços locais não podem ser monitorados."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Webhook do Discord: Use a URL de um webhook do Discord: https://discord.com/api/webhooks/<id>/<token>.",
      ),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("cria o monitor com CSRF, normaliza os dados e navega para o detalhe", async () => {
    mockCsrfCookie("token-criar");
    const created = makeMonitor({
      id: "m-new",
      name: "Meu site",
      url: "https://exemplo.com.br/",
      slug: "newslug12345",
      webhook: { hasWebhook: true },
    });
    let sentBody: Record<string, unknown> | null = null;

    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "POST /api/monitors": async (request) => {
        sentBody = await readJson(request);
        return jsonResponse(mutationResponse(created), 201);
      },
      "GET /api/monitors/m-new": () => jsonResponse(detailResponse(created)),
      "GET /api/monitors/m-new/incidents": () => jsonResponse(emptyIncidents()),
    });
    const user = userEvent.setup();
    const { router } = renderApp(["/app/monitors/new"]);

    await screen.findByRole("heading", { level: 1, name: "Cadastrar monitor" });
    await user.type(screen.getByLabelText("Nome"), "  Meu site  ");
    await user.type(screen.getByLabelText("URL do site"), "https://Exemplo.com.br");
    await user.type(screen.getByLabelText(/Webhook do Discord/), WEBHOOK);
    await user.click(screen.getByRole("button", { name: "Criar monitor" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Meu site" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app/monitors/m-new");
    expect(sentBody).toEqual({
      name: "Meu site",
      url: "https://Exemplo.com.br",
      webhookUrl: WEBHOOK,
    });

    const { request } = findRequest(fetchMock, "POST", "/api/monitors");
    expect(request.headers.get(CSRF_HEADER_NAME)).toBe("token-criar");
    expect(JSON.stringify(created)).not.toContain("Webhook do Discord");
    expect(screen.getByText("Webhook configurado")).toBeInTheDocument();
  });

  it("mapeia fieldErrors do servidor para os campos e foca o primeiro inválido", async () => {
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "POST /api/monitors": () =>
        apiError(422, "validation_error", "Verifique os campos destacados.", {
          url: ["O servidor recusou esta URL."],
        }),
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/new"]);

    await screen.findByRole("heading", { level: 1, name: "Cadastrar monitor" });
    await user.type(screen.getByLabelText("Nome"), "Site");
    await user.type(screen.getByLabelText("URL do site"), "https://exemplo.com.br");
    await user.click(screen.getByRole("button", { name: "Criar monitor" }));

    expect(await screen.findByText("URL: O servidor recusou esta URL.")).toBeInTheDocument();
    const urlField = screen.getByLabelText("URL do site");
    expect(urlField).toHaveAttribute("aria-invalid", "true");
    expect(urlField).toHaveAccessibleDescription(/O servidor recusou esta URL\./);
    await waitFor(() => {
      expect(urlField).toHaveFocus();
    });
  });

  it("mostra erro geral quando o limite de monitores é atingido", async () => {
    const message =
      "Você já usa os 5 monitores do plano gratuito. Exclua um monitor para criar outro.";
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "POST /api/monitors": () => apiError(409, "monitor_limit_reached", message),
    });
    const user = userEvent.setup();
    const { router } = renderApp(["/app/monitors/new"]);

    await screen.findByRole("heading", { level: 1, name: "Cadastrar monitor" });
    await user.type(screen.getByLabelText("Nome"), "Sexto");
    await user.type(screen.getByLabelText("URL do site"), "https://sexto.example.com");
    await user.click(screen.getByRole("button", { name: "Criar monitor" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("Não foi possível criar o monitor")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app/monitors/new");
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  });
});

describe("MonitorDetailPage", () => {
  function detailHandlers(
    initial: MonitorDetailDto,
    incidents: IncidentDto[] = [],
  ): {
    current: () => MonitorDetailDto;
    setCurrent: (monitor: MonitorDetailDto) => void;
    handlers: Record<string, (request: Request) => Response | Promise<Response>>;
  } {
    let monitor = initial;
    return {
      current: () => monitor,
      setCurrent: (next) => {
        monitor = next;
      },
      handlers: {
        "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
        "GET /api/monitors/m1": () => jsonResponse(detailResponse(monitor)),
        "GET /api/monitors/m1/incidents": () =>
          jsonResponse({ incidents } satisfies MonitorIncidentsResponse),
      },
    };
  }

  it("mostra estado, disponibilidade, link público, incidente aberto e histórico", async () => {
    const openMonitor = makeMonitor({
      lastStatus: "down",
      lastHttpStatus: 503,
      lastResponseTimeMs: 2400,
      lastErrorCode: "http_status",
      consecutiveFailures: 2,
      webhook: { hasWebhook: true },
      openIncident: OPEN_INCIDENT,
    });
    const { handlers } = detailHandlers(openMonitor, [OPEN_INCIDENT, RESOLVED_INCIDENT]);
    mockApi(handlers);
    renderApp(["/app/monitors/m1"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Site principal" }),
    ).toBeInTheDocument();

    // Status nunca só por cor: texto e ícone.
    const badge = screen.getByText("Fora do ar", { selector: "span[data-status='down']" });
    expect(badge).toBeInTheDocument();

    expect(screen.getByRole("link", { name: openMonitor.url })).toHaveAttribute(
      "href",
      openMonitor.url,
    );
    expect(screen.getByText("HTTP 503")).toBeInTheDocument();
    expect(screen.getByText("2.400 ms")).toBeInTheDocument();
    expect(screen.getByText("Resposta HTTP fora de 2xx")).toBeInTheDocument();
    expect(screen.getByText("Webhook configurado")).toBeInTheDocument();
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    expect(screen.getByText(/Causa: Resposta HTTP 503\./)).toBeInTheDocument();

    expect(screen.getByText("99,7%")).toBeInTheDocument();
    expect(screen.getByText("99,5%")).toBeInTheDocument();
    expect(screen.getAllByText("-").length).toBeGreaterThan(0);

    const publicPath = "/status/abc123def456";
    expect(screen.getByText(publicPath)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute("href", publicPath);

    // Histórico: mais recente primeiro, causa legível e duração.
    expect(await screen.findByText("Em aberto")).toBeInTheDocument();
    expect(screen.getByText("Resposta HTTP 503")).toBeInTheDocument();
    expect(screen.getByText("Tempo limite esgotado")).toBeInTheDocument();
    expect(screen.getByText("12 min")).toBeInTheDocument();
    expect(screen.queryByText(/TokenSecreto/)).not.toBeInTheDocument();
  });

  it("atualiza os dados manualmente pelo botão Atualizar e mostra o estado ocupado", async () => {
    const before = makeMonitor({
      lastStatus: "unknown",
      lastHttpStatus: null,
      lastResponseTimeMs: null,
      lastCheckedAt: null,
      availability: { day: null, week: null, month: null },
    });
    const after = makeMonitor({
      lastStatus: "up",
      lastHttpStatus: 200,
      lastResponseTimeMs: 245,
    });
    let detailCalls = 0;
    let incidentCalls = 0;
    let resolveSecond: (response: Response) => void = () => {};
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/m1": () => {
        detailCalls += 1;
        if (detailCalls === 1) {
          return jsonResponse(detailResponse(before));
        }
        return new Promise<Response>((resolve) => {
          resolveSecond = resolve;
        });
      },
      "GET /api/monitors/m1/incidents": () => {
        incidentCalls += 1;
        return jsonResponse(emptyIncidents());
      },
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/m1"]);

    expect(await screen.findByText("Aguardando a primeira verificação")).toBeInTheDocument();
    expect(screen.getByText("Atualiza a cada 15 s")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Atualizar" }));
    const busyButton = screen.getByRole("button", { name: "Atualizando…" });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toHaveAttribute("aria-busy", "true");

    await act(async () => {
      resolveSecond(jsonResponse(detailResponse(after)));
    });

    expect(await screen.findByText("HTTP 200")).toBeInTheDocument();
    expect(screen.getByText("245 ms")).toBeInTheDocument();
    expect(screen.queryByText("Aguardando a primeira verificação")).not.toBeInTheDocument();
    expect(screen.getByText("Atualiza a cada 60 s")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Atualizar" })).toBeEnabled();
    expect(detailCalls).toBe(2);
    expect(incidentCalls).toBe(2);
    expect(await screen.findByText("Dados atualizados.")).toBeInTheDocument();
  });

  it("atualiza os dados automaticamente sem recarregar a página", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let current = makeMonitor({
        lastStatus: "unknown",
        lastHttpStatus: null,
        lastResponseTimeMs: null,
        lastCheckedAt: null,
        availability: { day: null, week: null, month: null },
      });
      mockApi({
        "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
        "GET /api/monitors/m1": () => jsonResponse(detailResponse(current)),
        "GET /api/monitors/m1/incidents": () => jsonResponse(emptyIncidents()),
      });
      renderApp(["/app/monitors/m1"]);

      expect(await screen.findByText("Aguardando a primeira verificação")).toBeInTheDocument();

      // Enquanto aguarda a primeira verificação, a atualização automática é a cada 15 s.
      current = makeMonitor({
        lastStatus: "up",
        lastHttpStatus: 200,
        lastResponseTimeMs: 245,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
      });
      expect(await screen.findByText("HTTP 200")).toBeInTheDocument();

      // Depois da primeira verificação, passa a atualizar a cada 60 s.
      current = makeMonitor({
        lastStatus: "down",
        lastHttpStatus: 503,
        lastResponseTimeMs: 2400,
        lastErrorCode: "http_status",
        consecutiveFailures: 1,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(await screen.findByText("HTTP 503")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("mostra o gráfico de tempo de resposta com resumo, seletor de período e tabela alternativa", async () => {
    const monitor = makeMonitor();
    const requestedRanges: string[] = [];
    const responseForRange = (range: string): MonitorDetailResponse => {
      if (range === "7d") {
        return {
          monitor,
          series: {
            range: "7d",
            points: Array.from({ length: 7 }, (_, index) => ({
              at: Date.now() - (6 - index) * 86_400_000,
              avgResponseTimeMs: index === 6 ? 250 : null,
            })),
          },
        };
      }
      if (range === "30d") {
        return {
          monitor,
          series: {
            range: "30d",
            points: Array.from({ length: 30 }, (_, index) => ({
              at: Date.now() - (29 - index) * 86_400_000,
              avgResponseTimeMs: null,
            })),
          },
        };
      }
      return detailResponse(monitor);
    };
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/m1": (request) => {
        const range = new URL(request.url).searchParams.get("range") ?? "24h";
        requestedRanges.push(range);
        return jsonResponse(responseForRange(range));
      },
      "GET /api/monitors/m1/incidents": () => jsonResponse(emptyIncidents()),
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/m1"]);

    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    const figure = screen.getByRole("figure");
    expect(
      within(figure).getByText(
        "Tempo médio de resposta nas últimas 24 h: 182 ms (média de 1 de 2 blocos de 30 minutos com medição).",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "24 h" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ver dados em tabela" }));
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Horário" })).toBeInTheDocument();
    expect(within(table).getByText("Sem medição")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ocultar tabela" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "7 dias" }));
    expect(
      await screen.findByText(
        "Tempo médio de resposta nos últimos 7 dias: 250 ms (média de 1 de 7 dias com medição).",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "7 dias" })).toHaveAttribute("aria-pressed", "true");
    expect(requestedRanges).toEqual(["24h", "7d"]);

    await user.click(screen.getByRole("button", { name: "30 dias" }));
    expect(
      await screen.findByText("Sem medições de tempo de resposta nos últimos 30 dias."),
    ).toBeInTheDocument();
    expect(screen.getByText("Sem dados para exibir neste período.")).toBeInTheDocument();
  });

  it("mostra estado vazio do histórico e ausência de incidentes", async () => {
    const monitor = makeMonitor({
      lastStatus: "unknown",
      lastHttpStatus: null,
      lastCheckedAt: null,
    });
    const { handlers } = detailHandlers(monitor, []);
    mockApi(handlers);
    renderApp(["/app/monitors/m1"]);

    expect(await screen.findByText("Aguardando a primeira verificação")).toBeInTheDocument();
    expect(screen.getByText("Sem webhook")).toBeInTheDocument();
    expect(await screen.findByText("Nenhum incidente registrado.")).toBeInTheDocument();
    expect(
      screen.getByText("Aguardando", { selector: "span[data-status='unknown']" }),
    ).toBeInTheDocument();
  });

  it("copia o link público para a área de transferência", async () => {
    const { handlers } = detailHandlers(makeMonitor());
    mockApi(handlers);
    const user = userEvent.setup();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    renderApp(["/app/monitors/m1"]);

    const copyButton = await screen.findByRole("button", { name: "Copiar link público" });
    await user.click(copyButton);

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/status/abc123def456`);
    expect(await screen.findByRole("button", { name: "Link copiado" })).toHaveTextContent(
      "Copiado",
    );
    expect(await screen.findByText("Link copiado.")).toBeInTheDocument();
  });

  it("mostra erro amigável quando não é possível copiar o link", async () => {
    const { handlers } = detailHandlers(makeMonitor());
    mockApi(handlers);
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    renderApp(["/app/monitors/m1"]);

    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    await user.click(screen.getByRole("button", { name: "Copiar link público" }));

    expect(
      await screen.findByText(
        "Não foi possível copiar o link. Selecione o endereço e copie manualmente.",
      ),
    ).toBeInTheDocument();
  });

  it("pausa e retoma o monitor atualizando o estado e preservando o incidente", async () => {
    const openMonitor = makeMonitor({ openIncident: OPEN_INCIDENT });
    const { handlers, setCurrent } = detailHandlers(openMonitor, [OPEN_INCIDENT]);
    const fetchMock = mockApi({
      ...handlers,
      "POST /api/monitors/m1/pause": () => {
        const paused = makeMonitor({
          isPaused: true,
          pausedAt: Date.now(),
          nextCheckAt: null,
          lastStatus: "down",
          openIncident: OPEN_INCIDENT,
        });
        setCurrent(paused);
        return jsonResponse(mutationResponse(paused));
      },
      "POST /api/monitors/m1/resume": () => {
        const resumed = makeMonitor({
          isPaused: false,
          pausedAt: null,
          nextCheckAt: Date.now() + 1000,
          lastStatus: "down",
          openIncident: OPEN_INCIDENT,
        });
        setCurrent(resumed);
        return jsonResponse(mutationResponse(resumed));
      },
    });
    mockCsrfCookie("token-acoes");
    const user = userEvent.setup();
    renderApp(["/app/monitors/m1"]);

    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    await user.click(screen.getByRole("button", { name: "Pausar" }));

    expect(await screen.findByText("Monitor pausado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar" })).toBeInTheDocument();
    expect(
      screen.getByText("Pausado", { selector: "span[data-status='paused']" }),
    ).toBeInTheDocument();
    // O incidente permanece aberto durante a pausa.
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    // Pausado aparece no badge e no campo "Próxima verificação".
    expect(screen.getAllByText("Pausado").length).toBeGreaterThanOrEqual(2);
    const pauseRequest = findRequest(fetchMock, "POST", "/api/monitors/m1/pause");
    expect(pauseRequest.request.headers.get(CSRF_HEADER_NAME)).toBe("token-acoes");

    await user.click(screen.getByRole("button", { name: "Retomar" }));

    await waitFor(() => {
      expect(screen.queryByText("Monitor pausado")).not.toBeInTheDocument();
    });
    expect(await screen.findByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(
      screen.getByText("Fora do ar", { selector: "span[data-status='down']" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Incidente aberto há 18 min")).toBeInTheDocument();
    findRequest(fetchMock, "POST", "/api/monitors/m1/resume");
  });

  it("exclui o monitor após confirmação no diálogo e volta ao painel", async () => {
    const { handlers } = detailHandlers(makeMonitor(), []);
    const fetchMock = mockApi({
      ...handlers,
      "DELETE /api/monitors/m1": () => jsonResponse(null, 204),
      "GET /api/monitors": () =>
        jsonResponse({ monitors: [], limits: { perUser: 5, globalActive: 30 } }),
    });
    mockCsrfCookie("token-excluir");
    const user = userEvent.setup();
    const { router } = renderApp(["/app/monitors/m1"]);

    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    await user.click(screen.getByRole("button", { name: "Excluir" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Excluir “Site principal”?")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/verificações, os resumos diários e o histórico/),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Excluir monitor" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Seus monitores" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Nenhum monitor por aqui ainda")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
    const { request } = findRequest(fetchMock, "DELETE", "/api/monitors/m1");
    expect(request.headers.get(CSRF_HEADER_NAME)).toBe("token-excluir");
  });

  it("mostra 404 para monitor inexistente ou de outro usuário", async () => {
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/missing": () => apiError(404, "not_found", "Monitor não encontrado."),
    });
    renderApp(["/app/monitors/missing"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Monitor não encontrado" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/app");
  });

  it("redireciona para a landing quando o detalhe responde 401", async () => {
    let meCalls = 0;
    mockApi({
      "GET /api/auth/me": () => {
        meCalls += 1;
        return jsonResponse({ user: meCalls === 1 ? TEST_USER : null });
      },
      "GET /api/monitors/m1": () => apiError(401, "unauthorized", "Sessão inválida ou expirada."),
    });
    const { router } = renderApp(["/app/monitors/m1"]);

    await waitFor(() => {
      expect(router.state.location.search).toBe("?erro=sessao");
    });
    expect(await screen.findByText("Sua sessão expirou")).toBeInTheDocument();
    expect(meCalls).toBeGreaterThanOrEqual(2);
  });

  it("mostra erro de carregamento e recupera ao tentar novamente", async () => {
    const monitor = makeMonitor();
    let detailCalls = 0;
    const base = detailHandlers(monitor).handlers;
    mockApi({
      ...base,
      "GET /api/monitors/m1": () => {
        detailCalls += 1;
        return detailCalls === 1
          ? apiError(500, "internal_error", "Erro interno do servidor.")
          : jsonResponse(detailResponse(monitor));
      },
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/m1"]);

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Não foi possível carregar o monitor",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Site principal" }),
    ).toBeInTheDocument();
    expect(detailCalls).toBe(2);
  });
});

describe("MonitorEditPage", () => {
  it("edita nome e URL sem alterar webhook quando o monitor não tem webhook", async () => {
    let current = makeMonitor();
    let patchBody: Record<string, unknown> | null = null;
    const fetchMock = mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/m1": () => jsonResponse(detailResponse(current)),
      "GET /api/monitors/m1/incidents": () => jsonResponse(emptyIncidents()),
      "PATCH /api/monitors/m1": async (request) => {
        patchBody = await readJson(request);
        current = { ...current, name: String(patchBody.name), url: String(patchBody.url) };
        return jsonResponse(mutationResponse(current));
      },
    });
    mockCsrfCookie("token-editar");
    const user = userEvent.setup();
    const { router } = renderApp(["/app/monitors/m1/edit"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Editar Site principal" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Site principal");
    expect(screen.getByLabelText("URL do site")).toHaveValue("https://www.exemplo.com.br/status");

    const name = screen.getByLabelText("Nome");
    await user.clear(name);
    await user.type(name, "Site novo");
    const url = screen.getByLabelText("URL do site");
    await user.clear(url);
    await user.type(url, "https://novo.exemplo.com.br");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Site novo" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app/monitors/m1");
    expect(patchBody).toEqual({ name: "Site novo", url: "https://novo.exemplo.com.br" });
    const { request } = findRequest(fetchMock, "PATCH", "/api/monitors/m1");
    expect(request.headers.get(CSRF_HEADER_NAME)).toBe("token-editar");
  });

  it("mantém o webhook por padrão, valida a substituição e permite removê-lo", async () => {
    let current = makeMonitor({ webhook: { hasWebhook: true } });
    const patchBodies: Array<Record<string, unknown>> = [];
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/m1": () => jsonResponse(detailResponse(current)),
      "GET /api/monitors/m1/incidents": () => jsonResponse(emptyIncidents()),
      "PATCH /api/monitors/m1": async (request) => {
        const body = await readJson(request);
        patchBodies.push(body);
        if (body.webhookUrl === null) {
          current = { ...current, webhook: { hasWebhook: false } };
        } else if (typeof body.webhookUrl === "string") {
          current = { ...current, webhook: { hasWebhook: true } };
        }
        current = {
          ...current,
          name: typeof body.name === "string" ? body.name : current.name,
          url: typeof body.url === "string" ? body.url : current.url,
        };
        return jsonResponse(mutationResponse(current));
      },
    });
    const user = userEvent.setup();
    renderApp(["/app/monitors/m1/edit"]);

    await screen.findByRole("heading", { level: 1, name: "Editar Site principal" });
    expect(screen.getByText("Webhook configurado")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Manter como está" })).toBeChecked();
    expect(screen.queryByText(WEBHOOK)).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue(/TokenSecreto/)).not.toBeInTheDocument();

    // 1) Mantém o webhook: nenhum campo webhookUrl é enviado.
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    expect(patchBodies[0]).toEqual({
      name: "Site principal",
      url: "https://www.exemplo.com.br/status",
    });

    // 2) Substituir: campo vazio/inválido bloqueia; URL válida envia a string.
    await user.click(screen.getByRole("link", { name: "Editar" }));
    await screen.findByRole("heading", { level: 1, name: "Editar Site principal" });
    await user.click(screen.getByRole("radio", { name: "Substituir webhook" }));
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(
      await screen.findByText("Webhook do Discord: Informe uma URL de webhook do Discord."),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Nova URL do webhook"), "https://evil.example/hook");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    expect(
      await screen.findByText(
        "Webhook do Discord: Use a URL de um webhook do Discord: https://discord.com/api/webhooks/<id>/<token>.",
      ),
    ).toBeInTheDocument();
    expect(patchBodies).toHaveLength(1);

    const webhookField = screen.getByLabelText("Nova URL do webhook");
    await user.clear(webhookField);
    await user.type(webhookField, NEW_WEBHOOK);
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    expect(patchBodies[1]).toMatchObject({ webhookUrl: NEW_WEBHOOK });

    // 3) Remover: envia webhookUrl null.
    await user.click(screen.getByRole("link", { name: "Editar" }));
    await screen.findByRole("heading", { level: 1, name: "Editar Site principal" });
    await user.click(screen.getByRole("radio", { name: "Remover webhook" }));
    expect(screen.getByText(/deixará de enviar alertas ao Discord/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await screen.findByRole("heading", { level: 1, name: "Site principal" });
    expect(patchBodies[2]).toMatchObject({ webhookUrl: null });
  });

  it("mostra 404 ao editar monitor de outro usuário", async () => {
    mockApi({
      "GET /api/auth/me": () => jsonResponse({ user: TEST_USER }),
      "GET /api/monitors/m1": () => apiError(404, "not_found", "Monitor não encontrado."),
    });
    renderApp(["/app/monitors/m1/edit"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Monitor não encontrado" }),
    ).toBeInTheDocument();
  });
});
