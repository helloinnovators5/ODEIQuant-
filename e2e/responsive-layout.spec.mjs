import { expect, test } from "@playwright/test";

const viewports = [
  { width: 320, height: 740 },
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 600, height: 900 },
  { width: 680, height: 900 },
  { width: 768, height: 1024 },
  { width: 900, height: 900 },
  { width: 1024, height: 900 },
  { width: 1280, height: 900 },
  { width: 1440, height: 1000 },
  { width: 1920, height: 1080 },
];

for (const viewport of viewports) {
  test(`all module routes stay within the viewport at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/#/modules/OQ-01");

    for (let number = 1; number <= 24; number += 1) {
      const moduleId = `OQ-${String(number).padStart(2, "0")}`;
      await page.evaluate((id) => {
        window.location.hash = `#/modules/${id}`;
      }, moduleId);

      await expect(page.locator(".module-screen .eyebrow")).toContainText(moduleId);
      const dimensions = await page.evaluate(() => {
        const selectors = [
          "html",
          "body",
          "#root",
          ".app-shell",
          ".main-area",
          ".page-content",
          ".workbench",
          ".workbench-grid",
        ];
        return {
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
          rootClientWidth: document.documentElement.clientWidth,
          bodyClientWidth: document.body.clientWidth,
          scrollers: [...document.querySelectorAll("body *")]
            .filter((element) => element.scrollWidth > element.clientWidth)
            .map((element) => ({
              tag: element.tagName.toLowerCase(),
              className: typeof element.className === "string" ? element.className : "",
              id: element.id,
              clientWidth: element.clientWidth,
              scrollWidth: element.scrollWidth,
            }))
            .slice(0, 20),
          pseudo: selectors.map((selector) => {
            const element = document.querySelector(selector);
            if (!element) return { selector, missing: true };
            const before = getComputedStyle(element, "::before");
            const after = getComputedStyle(element, "::after");
            return {
              selector,
              rect: element.getBoundingClientRect().toJSON(),
              before: {
                content: before.content,
                width: before.width,
                position: before.position,
                left: before.left,
                right: before.right,
              },
              after: {
                content: after.content,
                width: after.width,
                position: after.position,
                left: after.left,
                right: after.right,
              },
            };
          }),
          overflowers: [...document.querySelectorAll("body *")]
            .map((element) => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return {
                tag: element.tagName.toLowerCase(),
                className: typeof element.className === "string" ? element.className : "",
                id: element.id,
                left: Math.round(rect.left * 100) / 100,
                right: Math.round(rect.right * 100) / 100,
                width: Math.round(rect.width * 100) / 100,
                position: style.position,
                transform: style.transform,
                overflowX: style.overflowX,
              };
            })
            .filter((element) => element.right > window.innerWidth || element.left < 0)
            .sort((a, b) => b.right - a.right)
            .slice(0, 12),
        };
      });
      const diagnostics = JSON.stringify({
        overflowers: dimensions.overflowers,
        scrollers: dimensions.scrollers,
        pseudo: dimensions.pseudo,
        rootClientWidth: dimensions.rootClientWidth,
        bodyClientWidth: dimensions.bodyClientWidth,
      });
      expect(
        dimensions.document,
        `${moduleId} document width ${dimensions.document}px exceeds viewport ${dimensions.viewport}px; ${diagnostics}`,
      ).toBeLessThanOrEqual(dimensions.viewport);
      expect(
        dimensions.body,
        `${moduleId} body width ${dimensions.body}px exceeds viewport ${dimensions.viewport}px`,
      ).toBeLessThanOrEqual(dimensions.viewport);
    }
  });
}

test("mobile navigation remains visible and keyboard reachable at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#/dashboard");

  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNavigation).toBeVisible();
  const firstDestination = primaryNavigation.locator("button").first();
  await expect(firstDestination).toBeVisible();
  await firstDestination.focus();
  await expect(firstDestination).toBeFocused();

  const toggle = page.getByRole("button", { name: /sidebar/i });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-controls", "app-sidebar");
});

test("desktop navigation does not collapse the content into a narrow mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/dashboard");

  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
});

test("200% zoom-equivalent CSS viewports keep all module routes inside the viewport", async ({ page }) => {
  // At 200% browser zoom, a 1280px physical viewport exposes roughly 640 CSS pixels;
  // a 1920px viewport exposes roughly 960 CSS pixels. Exercise both effective widths.
  for (const viewport of [
    { width: 640, height: 900 },
    { width: 960, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/#/dashboard");

    for (let number = 1; number <= 24; number += 1) {
      const moduleId = `OQ-${String(number).padStart(2, "0")}`;
      await page.evaluate((id) => {
        window.location.hash = `#/modules/${id}`;
      }, moduleId);
      await expect(page.locator(".module-screen .eyebrow")).toContainText(moduleId);

      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(
        dimensions.document,
        `${moduleId} overflowed at zoom-equivalent width ${viewport.width}px`,
      ).toBeLessThanOrEqual(dimensions.viewport);
      expect(
        dimensions.body,
        `${moduleId} body overflowed at zoom-equivalent width ${viewport.width}px`,
      ).toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});

test("mobile sidebar traps keyboard focus and restores it when dismissed", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#/dashboard");

  const expand = page.getByRole("button", { name: "Expand sidebar" });
  await expand.click();
  const dialog = page.getByRole("dialog", { name: "Main menu" });
  await expect(dialog).toBeVisible();

  const focusable = dialog.locator(
    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const first = focusable.first();
  const last = focusable.last();
  await expect(first).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeFocused();
});

test("public homepage stays within mobile and desktop viewports", async ({ page }) => {
  for (const width of [320, 360, 390, 414, 560, 600, 768, 850, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator(".public-home")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(dimensions.document, `public homepage overflows at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewport,
    );
    expect(dimensions.body, `public homepage body overflows at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewport,
    );
    await expect(page.locator(".public-nav").getByRole("link", { name: /sign in/i })).toBeVisible();
  }
});

test("public mobile navigation opens, is keyboard accessible, and closes after navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");

  const navigation = page.getByRole("navigation", { name: "Public navigation" });
  const toggle = page.getByRole("button", { name: "Open public navigation" });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).toBeHidden();

  await toggle.focus();
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Close public navigation" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Ecosystem" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Capabilities" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Research" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Community" })).toBeVisible();

  await navigation.getByRole("link", { name: "Ecosystem" }).click();
  await expect(page).toHaveURL(/#ecosystem$/);
  await expect(navigation).toBeHidden();
  await expect(page.getByRole("button", { name: "Open public navigation" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});
