import { expect, test } from "@playwright/test";

test("desktop shell renders the product and supports primary navigation", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/#/dashboard");
  await expect(page.getByText("ODEI Quant", { exact: true }).first()).toBeVisible();

  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(navigation).toBeVisible();
  const moduleLink = navigation.getByRole("button", { name: "Module registry" });
  await expect(moduleLink).toBeVisible();
  await moduleLink.click();
  await expect(moduleLink).toHaveAttribute("aria-current", "page");

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();

  expect(pageErrors).toEqual([]);
});

test("narrow viewport keeps the navigation usable without horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/dashboard");

  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(navigation).toBeVisible();
  const moduleLink = navigation.getByRole("button", { name: "Module registry" });
  await expect(moduleLink).toBeVisible();
  await moduleLink.click();
  await expect(moduleLink).toHaveAttribute("aria-current", "page");

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
});

test("all primary destinations support navigation and browser history", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/#/dashboard");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  const destinations = [
    "Overview",
    "Knowledge Base",
    "Module registry",
    "Approvals",
    "Configuration",
    "Demo data",
  ];

  for (const label of destinations) {
    const destination = navigation.getByRole("button", { name: label });
    await expect(destination).toBeVisible();
    await destination.click();
    await expect(destination).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  await page.goBack();
  await expect(navigation.getByRole("button", { name: "Configuration", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goForward();
  await expect(navigation.getByRole("button", { name: "Demo data", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  expect(pageErrors).toEqual([]);
});

test("primary destinations remain within the viewport at narrow and tablet widths", async ({ page }) => {
  for (const width of [320, 360, 390, 680, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#/dashboard");

    const navigation = page.getByRole("navigation", { name: "Main navigation" });
    await expect(navigation).toBeVisible();
    await navigation.getByRole("button", { name: "Module registry" }).click();

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(dimensions.document, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
  }
});

test("knowledge base searches the public index and keeps internal sources restricted", async ({ page }) => {
  await page.goto("/#/knowledge-base");
  await expect(page.getByRole("heading", { name: "Autonomous Knowledge Base" })).toBeVisible();

  const search = page.getByRole("textbox", { name: "Search public knowledge" });
  await expect(search).toBeVisible();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByText("PUBLIC DOCUMENTATION HANDBOOK", { exact: true })).toBeVisible();
  await search.fill("paper trading");
  await expect(page.getByRole("link", { name: "Open source document ↗" })).toBeVisible();

  await page.getByRole("tab", { name: /Private \/ internal/ }).click();
  await expect(page.getByText("Restricted knowledge access")).toBeVisible();
  await expect(page.getByText(/admin:knowledge:private:read/)).toBeVisible();
});
