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
