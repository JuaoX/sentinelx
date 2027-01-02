import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";

import { AppProviders } from "@/client/app-providers";
import type { ThemePreference } from "@/client/lib/theme-context";
import { routes } from "@/client/router";
import { CSRF_COOKIE_NAME } from "@/shared/constants";
import type { UserDto } from "@/shared/types";

export const TEST_USER: UserDto = {
  id: "user-1",
  login: "maria",
  name: "Maria Silva",
  avatarUrl: null,
};

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function renderApp(
  initialEntries: string[] = ["/"],
  options: { theme?: ThemePreference; queryClient?: QueryClient } = {},
) {
  const queryClient = options.queryClient ?? createTestQueryClient();
  const router = createMemoryRouter(routes, { initialEntries });
  const result = render(
    <AppProviders queryClient={queryClient} initialTheme={options.theme ?? "light"}>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return { ...result, router, queryClient };
}

export function jsonResponse(body: unknown, status = 200): Response {
  if (status === 204) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
): Response {
  return jsonResponse(
    { error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) } },
    status,
  );
}

type FetchHandler = (request: Request) => Response | Promise<Response>;

export type FetchMock = ReturnType<
  typeof vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>
>;

export function createFetchMock(handler: FetchHandler): FetchMock {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(new URL(String(input), "http://localhost"), init);
    return handler(request);
  });
}

/**
 * Substitui `fetch` por um roteador simples por `MÉTODO /caminho`.
 * Qualquer requisição não mapeada falha o teste, o que garante que o cliente
 * não chame endpoints inesperados (ex.: a demo não pode chamar a API).
 */
export function mockApi(handlers: Record<string, FetchHandler>) {
  const fetchMock = createFetchMock((request) => {
    const { pathname } = new URL(request.url);
    const handler = handlers[`${request.method} ${pathname}`];
    if (!handler) {
      throw new Error(`Requisição inesperada no teste: ${request.method} ${pathname}`);
    }
    return handler(request);
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Simula o cookie CSRF legível pelo JavaScript sem depender do cookie jar do jsdom. */
export function mockCsrfCookie(token = "csrf-token-teste") {
  return vi
    .spyOn(document, "cookie", "get")
    .mockReturnValue(`outro=1; ${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}`);
}

export function findRequest(fetchMock: FetchMock, method: string, path: string) {
  const call = fetchMock.mock.calls.find(([input, init]) => {
    const request = new Request(new URL(String(input), "http://localhost"), init);
    return request.method === method && new URL(request.url).pathname === path;
  });

  if (!call) {
    throw new Error(`Nenhuma requisição ${method} ${path} foi feita`);
  }

  const [input, init] = call;
  return { request: new Request(new URL(String(input), "http://localhost"), init), init };
}
