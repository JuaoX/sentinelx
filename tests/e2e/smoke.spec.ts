import { expect, test, type Page } from "@playwright/test";

/** Nenhuma página pode criar rolagem horizontal, mesmo a 360 px. */
async function expectNoHorizontalOverflow(page: Page) {
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasOverflow).toBe(false);
}

test("landing mostra a proposta, os CTAs e navega para a demonstração", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Seu site caiu?");
  const login = page.getByRole("banner").getByRole("link", { name: "Entrar com GitHub" });
  await expect(login).toBeVisible();
  await expect(login).toHaveAttribute("href", "/api/auth/github");
  await expect(page.getByRole("banner").getByRole("link", { name: "Abrir painel" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Ver página pública real/i })).toHaveAttribute(
    "href",
    "/status/m7aadnk7zhvs",
  );
  await expectNoHorizontalOverflow(page);

  await page
    .getByRole("link", { name: /Ver demonstração/ })
    .first()
    .click();

  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { level: 1, name: "Painel de exemplo" })).toBeVisible();
  expect(apiRequests).toEqual(["/api/auth/me"]);
});

test("demonstração é estática, somente leitura e não chama a API", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/demo");

  await expect(page.getByRole("heading", { level: 1, name: "Painel de exemplo" })).toBeVisible();
  await expect(page.getByText("Dados de exemplo (somente leitura)")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("heading", { level: 2, name: "Site institucional" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Loja online" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Blog" })).toBeVisible();
  await expect(page.getByText("Incidente aberto há 18 min")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /adicionar|editar|excluir|pausar|retomar|criar/i }),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(apiRequests).toEqual([]);
});

test("página pública de exemplo é estática, interativa e não chama a API", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/status/demo-loja-online");

  await expect(page.getByRole("heading", { level: 1, name: "Loja online" })).toBeVisible();
  await expect(page.getByText("Dados de exemplo (somente leitura)")).toBeVisible();
  await expect(page.locator("span[data-status='down']")).toContainText("Fora do ar");
  await expect(page.getByText("Incidente aberto há 18 min")).toBeVisible();
  await expect(page.getByText("96,4%")).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();

  await page.getByRole("button", { name: "7 dias" }).click();
  await expect(page.getByText(/Tempo médio de resposta nos últimos 7 dias/)).toBeVisible();
  await page.getByRole("button", { name: "Ver dados em tabela" }).click();
  await expect(
    page.getByRole("table", { name: /Tempo médio de resposta por período/ }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expect(apiRequests).toEqual([]);
});

test("detalhe de exemplo é somente leitura e aponta para a página pública de exemplo", async ({
  page,
}) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/demo/monitors/loja-online");

  await expect(page.getByRole("heading", { level: 1, name: "Loja online" })).toBeVisible();
  await expect(page.getByText("Dados de exemplo (somente leitura)")).toBeVisible();
  await expect(page.getByText("Incidente aberto há 18 min")).toBeVisible();
  await expect(page.locator("span[data-status='down']")).toContainText("Fora do ar");
  await expect(page.locator("form")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /adicionar|editar|excluir|pausar|retomar|criar/i }),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(apiRequests).toEqual([]);

  await page.getByRole("link", { name: "Abrir página pública de exemplo" }).click();
  await expect(page).toHaveURL(/\/status\/demo-loja-online$/);
  await expect(page.getByRole("heading", { level: 1, name: "Loja online" })).toBeVisible();
});

test("status público desconhecido consulta a API pública e mostra 404 amigável", async ({
  page,
}) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/status/slug-que-nao-existe");

  await expect(
    page.getByRole("heading", { level: 1, name: "Status não encontrado" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar para o início" })).toHaveAttribute(
    "href",
    "/",
  );
  await expectNoHorizontalOverflow(page);
  expect(apiRequests).toEqual(["/api/public/status/slug-que-nao-existe"]);
});

test("rota desconhecida mostra a página 404 com volta para o início", async ({ page }) => {
  await page.goto("/endereco-que-nao-existe");

  await expect(
    page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
  ).toBeVisible();
  const home = page.getByRole("link", { name: /Voltar para o início/i });
  await expect(home).toHaveAttribute("href", "/");
  await expectNoHorizontalOverflow(page);

  await home.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Seu site caiu?");
});

test("painel protegido redireciona para a landing com aviso sem sessão", async ({ page }) => {
  await page.goto("/app");

  await expect(page).toHaveURL(/\/\?erro=sessao$/);
  await expect(page.getByText("Sua sessão expirou")).toBeVisible();
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Entrar com GitHub" }),
  ).toBeVisible();
});

test("rotas de monitores também são protegidas sem sessão", async ({ page }) => {
  await page.goto("/app/monitors/new");

  await expect(page).toHaveURL(/\/\?erro=sessao$/);
  await expect(page.getByText("Sua sessão expirou")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Cadastrar monitor" })).toHaveCount(0);
});

test("tema alterna entre claro e escuro e persiste ao recarregar", async ({ page }) => {
  await page.goto("/demo");

  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Alternar para tema claro" }).click();

  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: "Alternar para tema escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Alternar para tema claro" })).toBeVisible();
});

test("alternar o tema não desloca o menu principal", async ({ page }) => {
  test.skip(test.info().project.name === "mobile-360", "menu horizontal aparece no desktop");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Entrar com GitHub" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const before = await nav.boundingBox();
  await page.getByRole("button", { name: "Alternar para tema claro" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  const after = await nav.boundingBox();

  expect(after).toEqual(before);
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarGutter),
  ).toBe("stable");
});
