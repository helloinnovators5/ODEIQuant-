import { expect, test } from "@playwright/test";

test("public homepage is served at the root and links into the authenticated application", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Quantitative intelligence/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Public navigation" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Sign in/ })).toHaveAttribute("href", "/#/dashboard");
  await expect(page.getByRole("heading", { name: /A connected ecosystem/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "GITHUB REPOSITORY" })).toHaveAttribute(
    "href",
    "https://github.com/helloinnovators5/ODEIQuant-",
  );
});

test("public homepage remains responsive at mobile and desktop widths", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");

    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(dimensions.document, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
    await expect(page.getByRole("heading", { name: /Quantitative intelligence/ })).toBeVisible();
  }
});
