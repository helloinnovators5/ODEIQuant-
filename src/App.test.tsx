import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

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

    await user.click(screen.getByRole("button", { name: /Module registry/ }));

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

    await user.click(screen.getByRole("button", { name: /Module registry/ }));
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

    await user.click(screen.getByRole("button", { name: /Approvals/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();
    expect(screen.getByText("Approval queue unavailable")).toBeInTheDocument();
    expect(screen.getByText(/does not approve, reject, cancel or execute requests/i)).toBeInTheDocument();
  });

  it("keeps MAC configuration writes locked", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /Configuration/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Configuration control" })).toBeInTheDocument();
    expect(screen.getByText("Configuration writes are locked")).toBeInTheDocument();
    expect(screen.getByText("Environment metadata unavailable")).toBeInTheDocument();
  });

  it("keeps demo data off and locked by default", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /Demo data/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Demo data manager" })).toBeInTheDocument();
    expect(screen.getByText("Demo data is OFF by default")).toBeInTheDocument();
    expect(screen.getByText("UNAVAILABLE")).toBeInTheDocument();
    expect(screen.getAllByText("LOCKED")).toHaveLength(4);
  });
});
