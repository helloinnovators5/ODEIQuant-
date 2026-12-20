import { expect, test } from "@playwright/test";

test("desktop shell renders the product and supports primary navigation", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");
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
  await page.goto("/");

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
