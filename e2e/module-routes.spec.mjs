import { expect, test } from "@playwright/test";

test("all 24 module deep links render their matching module identity", async ({ page }) => {
  await page.goto("/#/modules/OQ-01");

  for (let number = 1; number <= 24; number += 1) {
    const moduleId = `OQ-${String(number).padStart(2, "0")}`;
    await page.evaluate((id) => {
      window.location.hash = `#/modules/${id}`;
    }, moduleId);

    await expect(page.locator(".module-screen .eyebrow")).toContainText(moduleId);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Back to registry" })).toBeVisible();
  }
});

test("overview tabs follow keyboard navigation semantics", async ({ page }) => {
  await page.goto("/#/dashboard");

  const tabs = page.getByRole("tablist", { name: "Overview sections" });
  const delivery = tabs.getByRole("tab", { name: "Delivery" });
  const health = tabs.getByRole("tab", { name: "Health" });
  const readiness = tabs.getByRole("tab", { name: "Readiness" });

  await expect(delivery).toHaveAttribute("aria-selected", "true");
  await delivery.focus();
  await page.keyboard.press("ArrowRight");
  await expect(health).toHaveAttribute("aria-selected", "true");
  await expect(health).toBeFocused();
  await page.keyboard.press("End");
  await expect(readiness).toHaveAttribute("aria-selected", "true");
  await expect(readiness).toBeFocused();
  await page.keyboard.press("Home");
  await expect(delivery).toHaveAttribute("aria-selected", "true");
});
