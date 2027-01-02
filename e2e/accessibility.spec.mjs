import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const targets = [
  { name: "public homepage", path: "/" },
  { name: "dashboard shell", path: "/#/dashboard" },
  { name: "knowledge base", path: "/#/knowledge-base" },
  { name: "module detail", path: "/#/modules/OQ-01" },
];

test.beforeEach(async ({ browserName }) => {
  test.skip(
    browserName !== "chromium",
    "Axe scans run in Chromium; responsive browser behavior runs in all engines.",
  );
});


test("axe WCAG scan: expanded mobile navigation states", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open public navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Public navigation" })).toBeVisible();

  const publicNavigationResult = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
    .analyze();
  expect(
    publicNavigationResult.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
    })),
    "Accessibility violations in expanded public mobile navigation",
  ).toEqual([]);

  await page.goto("/#/dashboard");
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  const mobileSidebar = page.getByRole("dialog", { name: "Main menu" });
  await expect(mobileSidebar).toBeVisible();

  const dashboardNavigationResult = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
    .analyze();
  expect(
    dashboardNavigationResult.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
    })),
    "Accessibility violations in expanded dashboard mobile sidebar",
  ).toEqual([]);
});

for (const target of targets) {
  test(`axe WCAG scan: ${target.name}`, async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(target.path);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
        .analyze();
      expect(
        result.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          description: violation.description,
          nodes: violation.nodes.map((node) => ({
            target: node.target,
            summary: node.failureSummary,
          })),
        })),
        `Accessibility violations on ${target.name} at ${width}px`,
      ).toEqual([]);
    }
  });
}
