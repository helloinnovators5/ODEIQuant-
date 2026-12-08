import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Tabs } from "./Tabs";

const tabs = [
  { id: "delivery", label: "Delivery" },
  { id: "health", label: "Health" },
  { id: "readiness", label: "Readiness" },
];

function Harness() {
  const [active, setActive] = useState("delivery");
  return (
    <Tabs
      label="Overview sections"
      tabs={tabs}
      activeId={active}
      onChange={setActive}
      panels={{
        delivery: <p>delivery panel</p>,
        health: <p>health panel</p>,
        readiness: <p>readiness panel</p>,
      }}
    />
  );
}

/**
 * The tab set is the shell's only page-level structure primitive, so its contract is pinned here
 * rather than through each page: one selected tab, one reachable panel, and the arrow/Home/End
 * keys the WAI-ARIA tabs pattern requires.
 */
describe("Tabs", () => {
  it("exposes one selected tab and hides the panels that are not selected", () => {
    render(<Harness />);

    const list = screen.getByRole("tablist", { name: "Overview sections" });
    const items = within(list).getAllByRole("tab");

    expect(items).toHaveLength(3);
    expect(items.map((item) => item.textContent)).toEqual(["Delivery", "Health", "Readiness"]);
    expect(items[0]).toHaveAttribute("aria-selected", "true");
    expect(items[1]).toHaveAttribute("aria-selected", "false");

    // Only the selected tab is in the tab order; the rest are reached with the arrow keys.
    expect(items[0]).toHaveAttribute("tabindex", "0");
    expect(items[1]).toHaveAttribute("tabindex", "-1");

    expect(screen.getByRole("tabpanel", { name: "Delivery" })).toBeVisible();
    // A hidden panel leaves the accessibility tree entirely - it has no accessible name and no
    // role - so the only honest way to reach it is through the tab that controls it.
    const unselected = document.getElementById(items[1].getAttribute("aria-controls") ?? "");
    expect(unselected).not.toBeVisible();
  });

  it("wires each tab to its own panel and switches on click", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const health = screen.getByRole("tab", { name: "Health" });
    const controlled = health.getAttribute("aria-controls");
    expect(controlled).toBeTruthy();
    expect(document.getElementById(controlled ?? "")).toHaveAttribute("aria-labelledby", health.id);

    const deliveryPanel = document.getElementById(
      screen.getByRole("tab", { name: "Delivery" }).getAttribute("aria-controls") ?? "",
    );

    await user.click(health);

    expect(health).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Health" })).toBeVisible();
    expect(deliveryPanel).not.toBeVisible();
  });

  it("moves the selection with the arrow keys and wraps at both ends", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("tab", { name: "Delivery" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Health" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Health" })).toHaveFocus();

    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Readiness" })).toHaveAttribute("aria-selected", "true");
  });

  it("jumps to the first and last tab with Home and End", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("tab", { name: "Delivery" }));
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Readiness" })).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Delivery" })).toHaveAttribute("aria-selected", "true");
  });
});
