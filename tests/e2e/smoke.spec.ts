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

  await expect(page).toHaveURL(/\/#demonstracao$/);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: /Veja o painel por dentro, sem criar conta/,
    }),
  ).toBeVisible();
  expect(apiRequests).toEqual(["/api/auth/me"]);
});

test("demonstração fica na landing, é estática e somente leitura", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/")) {
      apiRequests.push(pathname);
    }
  });

  await page.goto("/");

  const demo = page.locator("#demonstracao");
  await demo.scrollIntoViewIfNeeded();
  await expect(
    demo.getByRole("heading", {
      level: 2,
      name: /Veja o painel por dentro, sem criar conta/,
    }),
  ).toBeVisible();
  await expect(demo.getByText("Dados de exemplo (somente leitura)")).toBeVisible();
  await expect(demo.getByRole("article")).toHaveCount(3);
  await expect(demo.getByRole("heading", { level: 3, name: "Site institucional" })).toBeVisible();
  await expect(demo.getByRole("heading", { level: 3, name: "Loja online" })).toBeVisible();
  await expect(demo.getByRole("heading", { level: 3, name: "Blog" })).toBeVisible();
  await expect(demo.getByText("Incidente aberto há 18 min")).toBeVisible();
  await expect(demo.getByText("Monitoramento pausado")).toBeVisible();
  await expect(demo.locator("form")).toHaveCount(0);
  await expect(
    demo.getByRole("button", { name: /adicionar|editar|excluir|pausar|retomar|criar/i }),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(apiRequests).toEqual(["/api/auth/me"]);
});

test("FAQ começa fechada e o rodapé mostra só o copyright", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("#perguntas details")).toHaveCount(4);
  await expect(page.locator("#perguntas details[open]")).toHaveCount(0);

  const footer = page.getByRole("contentinfo");
  const copyright = footer.getByText("©2026 SentinelX");
  await expect(copyright).toBeVisible();
  await expect(copyright).toHaveCSS("text-align", "left");
  const copyrightBox = await copyright.boundingBox();
  const introBox = await footer.getByText(/Fique de olho/).boundingBox();
  expect(copyrightBox).not.toBeNull();
  expect(introBox).not.toBeNull();
  if (copyrightBox && introBox) {
    expect(Math.abs(copyrightBox.x - introBox.x)).toBeLessThan(1);
  }
  await expect(footer.getByText(/Projeto de portfólio/i)).toHaveCount(0);
  await expect(footer.getByText(/Operação contínua/i)).toHaveCount(0);
});

test("a antiga página /demo não existe mais", async ({ page }) => {
  await page.goto("/demo");

  await expect(
    page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver demonstração" })).toHaveAttribute(
    "href",
    "/#demonstracao",
  );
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

test("painel mostra contagem e ações alinhadas ao título, do mesmo tamanho e com logo para a landing", async ({
  page,
}) => {
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "user-1", login: "maria", name: "Maria Silva", avatarUrl: null },
      }),
    });
  });

  let monitorCalls = 0;
  let releaseRefresh: (() => void) | undefined;
  await page.route("**/api/monitors", async (route) => {
    monitorCalls += 1;
    if (monitorCalls === 2) {
      await new Promise<void>((resolve) => {
        releaseRefresh = resolve;
      });
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        monitors: [
          {
            id: "m1",
            name: "Site principal",
            url: "https://www.exemplo.com.br",
            slug: "abc123def456",
            isPaused: false,
            lastStatus: "up",
            lastCheckedAt: Date.now() - 120_000,
            availability24h: 0.997,
          },
        ],
        limits: { perUser: 5, globalActive: 30 },
      }),
    });
  });

  await page.goto("/app");

  const title = page.getByRole("heading", { level: 1, name: "Seus monitores" });
  const count = page.getByText("1 de 5 monitores");
  await expect(title).toBeVisible();
  await expect(count).toBeVisible();
  await expect(page.getByText(/Limite do plano gratuito/i)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "SentinelX: página inicial" })).toHaveAttribute(
    "href",
    "/",
  );

  const footer = page.getByRole("contentinfo");
  await expect(footer.getByText("©2026 SentinelX")).toBeVisible();
  await expect(footer.getByText(/Projeto de portfólio/i)).toHaveCount(0);
  await expect(footer.getByRole("link", { name: "Página inicial" })).toHaveCount(0);

  const refresh = page.getByRole("button", { name: "Atualizar" });
  const create = page.getByRole("link", { name: "Novo monitor" });
  const countBox = await count.boundingBox();
  const refreshBox = await refresh.boundingBox();
  const createBox = await create.boundingBox();
  expect(countBox).not.toBeNull();
  expect(refreshBox).not.toBeNull();
  expect(createBox).not.toBeNull();
  if (countBox && refreshBox) {
    expect(Math.abs(countBox.width - refreshBox.width)).toBeLessThan(1);
    expect(countBox.x + countBox.width).toBeLessThanOrEqual(refreshBox.x + refreshBox.width + 1);
    expect(countBox.y + countBox.height).toBeLessThanOrEqual(refreshBox.y);
  }
  if (refreshBox && createBox) {
    expect(Math.abs(refreshBox.width - createBox.width)).toBeLessThan(1);
    expect(Math.abs(refreshBox.height - createBox.height)).toBeLessThan(1);
  }
  if (test.info().project.name === "desktop" && countBox) {
    const titleBox = await title.boundingBox();
    expect(titleBox).not.toBeNull();
    if (titleBox) {
      expect(Math.abs(countBox.y - titleBox.y)).toBeLessThan(2);
    }
  }

  await refresh.click();
  const refreshing = page.getByRole("button", { name: /Atualizando/ });
  await expect(refreshing).toBeVisible();
  await expect.poll(() => Boolean(releaseRefresh)).toBe(true);
  const refreshingBox = await refreshing.boundingBox();
  expect(refreshingBox).not.toBeNull();
  if (refreshingBox && refreshBox) {
    expect(Math.abs(refreshingBox.width - refreshBox.width)).toBeLessThan(1);
    expect(Math.abs(refreshingBox.height - refreshBox.height)).toBeLessThan(1);
  }
  releaseRefresh?.();
  await expect(page.getByText("Dados atualizados.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Atualizar" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("tema alterna entre claro e escuro e persiste ao recarregar", async ({ page }) => {
  await page.goto("/");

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
