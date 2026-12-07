import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

/**
 * The shell renders both navigations so CSS can pick one per breakpoint, which means an
 * unscoped button query can match two elements. Each test names the navigation it drives.
 */
const sidebarNav = () => within(screen.getByRole("navigation", { name: "Main navigation" }));
const bottomNav = () => within(screen.getByRole("navigation", { name: "Primary" }));

/**
 * These tests pin the honest-baseline behaviour of the MAD/MAC shell: with no
 * identity provider configured the UI must stay in local, unverified mode, must
 * never call the administrative API and must never claim a verified module.
 */
describe("App shell", () => {
  it("renders the MAD overview with zero verified modules", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Platform overview" })).toBeInTheDocument();
    expect(screen.getByText("OQ-01 through OQ-24")).toBeInTheDocument();
    expect(screen.getByText("0 verified modules")).toBeInTheDocument();
    expect(screen.getByText("24 remaining")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("Local registry fallback · v0.1.0")).toBeInTheDocument();
  });

  it("stays in unverified local mode and never calls the API without an identity provider", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    render(<App />);

    expect(screen.getByText(/Only the local, unverified repository baseline is shown/i)).toBeInTheDocument();
    expect(screen.getByText("Services disconnected")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("names the missing public OIDC settings instead of only reporting that sign-in is unavailable", () => {
    render(<App />);

    const banner = screen.getByText(/Administrator sign-in needs these public OIDC SPA settings/i);
    for (const key of [
      "VITE_OIDC_AUTHORITY",
      "VITE_OIDC_CLIENT_ID",
      "VITE_OIDC_REDIRECT_URI",
      "VITE_OIDC_POST_LOGOUT_REDIRECT_URI",
    ]) {
      expect(banner).toHaveTextContent(key);
    }
    expect(banner).toHaveTextContent("npm run verify:oidc");
  });

  it("reports a configuration error instead of silently degrading when OIDC settings are incomplete", () => {
    vi.stubEnv("VITE_OIDC_AUTHORITY", "https://issuer.example");

    render(<App />);

    expect(screen.getByRole("alert")).toHaveTextContent("Identity configuration error");
  });

  it("lists all 24 blueprint modules in the registry", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
    expect(screen.getByText("24 of 24 modules")).toBeInTheDocument();
    expect(screen.getByText("Quant Core")).toBeInTheDocument();
    expect(screen.getByText("Institutional & White Label")).toBeInTheDocument();
    const registryTable = screen.getByRole("table");
    expect(within(registryTable).getAllByText("Not started")).toHaveLength(17);
    expect(within(registryTable).getAllByText("In progress")).toHaveLength(7);
  });

  it("filters the registry by search text and status", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.type(screen.getByLabelText("Search modules"), "backtest");
    expect(screen.getByText("1 of 24 modules")).toBeInTheDocument();
    expect(screen.getByText("Backtesting Engine")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by status"), "Verified built");
    expect(screen.getByText("0 of 24 modules")).toBeInTheDocument();
    expect(screen.getByText("No modules match the current filters.")).toBeInTheDocument();
  });

  it("keeps the approval queue read-only and unavailable", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();
    expect(screen.getByText("Approval queue unavailable")).toBeInTheDocument();
    expect(screen.getByText(/does not approve, reject, cancel or execute requests/i)).toBeInTheDocument();
  });

  it("keeps MAC configuration writes locked", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Configuration/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Configuration control" })).toBeInTheDocument();
    expect(screen.getByText("Configuration writes are locked")).toBeInTheDocument();
    expect(screen.getByText("Environment metadata unavailable")).toBeInTheDocument();
  });

  it("keeps demo data off and locked by default", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Demo data/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Demo data manager" })).toBeInTheDocument();
    expect(screen.getByText("Demo data is OFF by default")).toBeInTheDocument();
    expect(screen.getByText("UNAVAILABLE")).toBeInTheDocument();
    expect(screen.getAllByText("LOCKED")).toHaveLength(4);
  });
});

describe("Mobile bottom navigation", () => {
  it("offers every primary destination in the bottom bar", () => {
    render(<App />);

    const items = bottomNav().getAllByRole("button");
    expect(items).toHaveLength(5);
    expect(items.map((item) => item.textContent)).toEqual([
      "◫Overview",
      "▦Modules",
      "✓Approvals",
      "⚙Config",
      "◇Demo",
    ]);
  });

  it("moves between destinations and marks only the current one", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(bottomNav().getByRole("button", { name: /Overview/ })).toHaveAttribute("aria-current", "page");

    await user.click(bottomNav().getByRole("button", { name: /Modules/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
    expect(bottomNav().getByRole("button", { name: /Modules/ })).toHaveAttribute("aria-current", "page");
    expect(bottomNav().getByRole("button", { name: /Overview/ })).not.toHaveAttribute("aria-current");
    expect(
      bottomNav()
        .getAllByRole("button")
        .filter((item) => item.getAttribute("aria-current") === "page"),
    ).toHaveLength(1);
  });

  it("keeps the sidebar and the bottom bar on the same destination", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Demo data/ }));

    expect(bottomNav().getByRole("button", { name: /Demo/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { level: 1, name: "Demo data manager" })).toBeInTheDocument();
  });
});

/**
 * The rail is a width change driven by one class, and the frontend project runs with `css: false`,
 * so the stylesheet itself is never applied here. What is asserted instead is the contract the CSS
 * depends on: the toggle's state, the class that narrows the column, and the fact that clipping the
 * labels leaves both the glyph and the accessible name of every destination intact.
 */
describe("Collapsible sidebar", () => {
  const labels = ["Overview", "Module registry", "Approvals", "Configuration", "Demo data"];
  const collapseToggle = () => screen.getByRole("button", { name: "Collapse sidebar" });
  const expandToggle = () => screen.getByRole("button", { name: "Expand sidebar" });
  const sidebar = () => document.getElementById("app-sidebar");

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("starts expanded and narrows to an icon rail on demand", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(collapseToggle()).toHaveAttribute("aria-expanded", "true");
    expect(sidebar()).not.toHaveClass("is-collapsed");

    await user.click(collapseToggle());

    expect(expandToggle()).toHaveAttribute("aria-expanded", "false");
    expect(sidebar()).toHaveClass("is-collapsed");

    await user.click(expandToggle());

    expect(collapseToggle()).toHaveAttribute("aria-expanded", "true");
    expect(sidebar()).not.toHaveClass("is-collapsed");
  });

  it("keeps every destination glyph and its accessible name while collapsed", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(collapseToggle());

    const items = sidebarNav().getAllByRole("button");
    expect(items).toHaveLength(labels.length);
    labels.forEach((label, index) => {
      // One visible glyph per destination, and the label still present but clipped, which is what
      // keeps the accessible name available once the rail hides the text.
      const icon = items[index].querySelector(".nav-icon");
      expect(icon).not.toBeNull();
      expect(icon?.textContent?.trim()).toHaveLength(1);
      expect(items[index]).toHaveAccessibleName(new RegExp(label));
    });

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
  });

  it("remembers the collapsed rail across a remount", async () => {
    const user = userEvent.setup();
    const first = render(<App />);

    await user.click(collapseToggle());
    first.unmount();

    render(<App />);

    expect(expandToggle()).toHaveAttribute("aria-expanded", "false");
    expect(sidebar()).toHaveClass("is-collapsed");
  });

  it("stays expanded when the stored preference cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });

    render(<App />);

    expect(collapseToggle()).toHaveAttribute("aria-expanded", "true");
    expect(sidebar()).not.toHaveClass("is-collapsed");
  });
});
