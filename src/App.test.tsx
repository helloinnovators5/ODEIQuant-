import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { ApiError } from "./lib/api";
import type {
  AdminModule,
  AdminPermissionSnapshot,
  ChangeRequestSummary,
  NoticeFeedItem,
  NoticeNotificationItem,
  DashboardSnapshot,
  DemoDataSnapshot,
  EnvironmentVariableMetadata,
  PlatformHealthSnapshot,
  WorkspaceDiscoverySnapshot,
} from "./lib/adminApi";

type MockIdentityUser = {
  profile: { name: string; sub: string; email?: string; preferred_username?: string };
  selectedWorkspaceId: string | null;
};

const { identityClient, adminApiMocks } = vi.hoisted(() => ({
  identityClient: {
    initialize: vi.fn(async (): Promise<MockIdentityUser | null> => null),
    refresh: vi.fn(async (): Promise<MockIdentityUser | null> => null),
    signIn: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
    getAccessToken: vi.fn(async () => null),
    loginAvailable: false as boolean | null,
  },
  adminApiMocks: {
    getAdminModules: vi.fn(async (): Promise<{ items: AdminModule[]; total: number }> => {
      throw new Error("unavailable");
    }),
    getAdminWorkspaces: vi.fn(
      async (): Promise<WorkspaceDiscoverySnapshot> => ({
        items: [],
        selectedWorkspaceId: null,
        selectedWorkspaceRole: null,
        hasMore: false,
        nextCursor: null,
      }),
    ),
    getAdminPermissions: vi.fn(async (): Promise<AdminPermissionSnapshot> => {
      throw new Error("unavailable");
    }),
    getDashboardSnapshot: vi.fn(async (): Promise<DashboardSnapshot> => {
      throw new Error("unavailable");
    }),
    getPlatformHealth: vi.fn(async (): Promise<PlatformHealthSnapshot> => {
      throw new Error("unavailable");
    }),
    getEnvironmentVariableMetadata: vi.fn(async (): Promise<{ items: EnvironmentVariableMetadata[] }> => {
      throw new Error("unavailable");
    }),
    getDemoDataSnapshot: vi.fn(async (): Promise<DemoDataSnapshot> => {
      throw new Error("unavailable");
    }),
    getChangeRequests: vi.fn(async (): Promise<{ items: ChangeRequestSummary[] }> => {
      throw new Error("unavailable");
    }),
    getNoticeFeed: vi.fn(async (): Promise<{ items: NoticeFeedItem[] }> => ({ items: [] })),
    getNoticeNotifications: vi.fn(async (): Promise<{ items: NoticeNotificationItem[] }> => ({ items: [] })),
    markNoticeNotificationRead: vi.fn(async () => ({
      item: {
        markedRead: true,
        notificationId: "00000000-0000-4000-8000-000000000001",
        readAt: "2026-12-28T00:00:00.000Z",
      },
    })),
    acknowledgeNotice: vi.fn(async () => ({
      item: {
        acknowledged: true,
        noticeId: "00000000-0000-4000-8000-000000000002",
        acknowledgedAt: "2026-12-28T00:00:00.000Z",
      },
    })),
  },
}));

vi.mock("./lib/identity", () => ({
  createServerSessionIdentityClient: () => identityClient,
}));

vi.mock("./lib/adminApi", () => ({
  getAdminModules: adminApiMocks.getAdminModules,
  getAdminWorkspaces: adminApiMocks.getAdminWorkspaces,
  getAdminPermissions: adminApiMocks.getAdminPermissions,
  getDashboardSnapshot: adminApiMocks.getDashboardSnapshot,
  getPlatformHealth: adminApiMocks.getPlatformHealth,
  getEnvironmentVariableMetadata: adminApiMocks.getEnvironmentVariableMetadata,
  getDemoDataSnapshot: adminApiMocks.getDemoDataSnapshot,
  getChangeRequests: adminApiMocks.getChangeRequests,
  getNoticeFeed: adminApiMocks.getNoticeFeed,
  getNoticeNotifications: adminApiMocks.getNoticeNotifications,
  markNoticeNotificationRead: adminApiMocks.markNoticeNotificationRead,
  acknowledgeNotice: adminApiMocks.acknowledgeNotice,
}));

/**
 * The shell renders both navigations so CSS can pick one per breakpoint, which means an
 * unscoped button query can match two elements. Each test names the navigation it drives.
 */
const sidebarNav = () => within(screen.getByRole("navigation", { name: "Main navigation" }));
const bottomNav = () => within(screen.getByRole("navigation", { name: "Primary" }));

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

/**
 * These tests pin the honest-baseline behaviour of the MAD/MAC shell: with no
 * identity provider configured the UI must stay in local, unverified mode, must
 * never call the administrative API and must never claim a verified module.
 */
describe("Client-side routes", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("restores a module screen from a direct URL on first render", () => {
    window.history.replaceState(null, "", "/#/modules/OQ-07");

    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Technical Analysis" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#/modules/OQ-07");
  });

  it("redirects direct links to destinations outside the selected role preview after identity resolves", async () => {
    window.localStorage.setItem("odei.role", "workspace_viewer");
    window.history.replaceState(null, "", "/#/approvals");

    render(<App />);

    await waitFor(() => expect(window.location.hash).toBe("#/dashboard"));
    expect(screen.getByRole("heading", { level: 1, name: "Platform overview" })).toBeInTheDocument();
    window.localStorage.removeItem("odei.role");
  });

  it("updates the URL for navigation and responds to browser history events", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    expect(window.location.hash).toBe("#/modules");

    await user.click(screen.getByRole("button", { name: "Open OQ-07 Technical Analysis" }));
    expect(window.location.hash).toBe("#/modules/OQ-07");

    act(() => {
      window.history.pushState(null, "", "/#/approvals");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(sidebarNav().getByRole("button", { name: /Approvals/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();
  });
});

describe("App shell", () => {
  beforeEach(() => {
    identityClient.initialize.mockResolvedValue(null);
    identityClient.refresh.mockResolvedValue(null);
    identityClient.loginAvailable = false;
    identityClient.signIn.mockClear();
    identityClient.signOut.mockClear();
    for (const mock of Object.values(adminApiMocks)) {
      mock.mockReset().mockRejectedValue(new Error("unavailable"));
    }
  });

  it("opens the first-class Notice Board workspace destination", async () => {
    const user = userEvent.setup();
    adminApiMocks.getNoticeFeed.mockResolvedValue({ items: [] });
    adminApiMocks.getNoticeNotifications.mockResolvedValue({ items: [] });
    render(<App />);
    await user.click(sidebarNav().getByRole("button", { name: /Notice Board/ }));
    expect(window.location.hash).toBe("#/notices");
    expect(await screen.findByRole("heading", { name: "Workspace Notice Board" })).toBeInTheDocument();
    expect(await screen.findByText("Your inbox is clear")).toBeInTheDocument();
  });

  it("does not restore privileged snapshots from an admin request that resolves after sign-out", async () => {
    const user = userEvent.setup();
    const administrator = {
      profile: { name: "Administrator", sub: "server-session" },
      selectedWorkspaceId: null,
    };
    identityClient.initialize.mockResolvedValue(administrator);
    identityClient.loginAvailable = true;

    let resolveModules!: (value: { items: AdminModule[]; total: number }) => void;
    adminApiMocks.getAdminModules.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveModules = resolve;
        }),
    );
    adminApiMocks.getDashboardSnapshot.mockResolvedValue({
      totalModules: 24,
      verifiedBuilt: 0,
      remaining: 24,
      completionPercent: 0,
      generatedAt: "2026-12-14T20:00:00.000Z",
      source: "authoritative-registry",
    });
    adminApiMocks.getAdminPermissions.mockResolvedValue({ permissionKeys: ["modules:read"] });

    render(<App />);

    const signOut = await screen.findByRole("button", { name: "Sign out" });
    await user.click(signOut);
    expect(identityClient.signOut).toHaveBeenCalledOnce();

    resolveModules({
      total: 24,
      items: Array.from({ length: 24 }, (_, index) => ({
        id: `OQ-${String(index + 1).padStart(2, "0")}`,
        name: `Module ${index + 1}`,
        status: "Not started" as const,
      })),
    });

    await waitFor(() => expect(screen.getByText("Services disconnected")).toBeInTheDocument());
    expect(
      screen.queryByText("Authoritative registry · verified acceptance evidence"),
    ).not.toBeInTheDocument();
  });

  it("removes authenticated workspace access immediately while sign-out is pending", async () => {
    const user = userEvent.setup();
    const administrator = {
      profile: { name: "Administrator", sub: "server-session" },
      selectedWorkspaceId: null,
    };
    identityClient.initialize.mockResolvedValue(administrator);
    identityClient.loginAvailable = true;
    let finishSignOut!: () => void;
    identityClient.signOut.mockImplementation(
      () =>
        new Promise<undefined>((resolve) => {
          finishSignOut = () => resolve(undefined);
        }),
    );
    adminApiMocks.getAdminModules.mockResolvedValue({
      total: 24,
      items: Array.from({ length: 24 }, (_, index) => ({
        id: `OQ-${String(index + 1).padStart(2, "0")}`,
        name: `Module ${index + 1}`,
        status: "Not started" as const,
      })),
    });
    adminApiMocks.getDashboardSnapshot.mockResolvedValue({
      totalModules: 24,
      verifiedBuilt: 0,
      remaining: 24,
      completionPercent: 0,
      generatedAt: "2026-12-14T20:00:00.000Z",
      source: "authoritative-registry",
    });
    adminApiMocks.getAdminPermissions.mockResolvedValue({
      permissionKeys: ["modules:read", "admin:configuration:manage"],
    });

    render(<App />);

    await screen.findByRole("button", { name: "Sign out" });
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(identityClient.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByText("Sign in to load memberships")).toBeInTheDocument();
    expect(sidebarNav().queryByRole("button", { name: "Configuration" })).not.toBeInTheDocument();
    expect(sidebarNav().queryByRole("button", { name: "Demo data" })).not.toBeInTheDocument();

    await act(async () => finishSignOut());
  });

  it("clears the previous administrator label when sign-out fails", async () => {
    const user = userEvent.setup();
    identityClient.initialize.mockResolvedValue({
      profile: { name: "Administrator", sub: "server-session", email: "admin@example.com" },
      selectedWorkspaceId: null,
    });
    identityClient.loginAvailable = true;
    identityClient.signOut.mockRejectedValue(new Error("logout unavailable"));

    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The identity provider could not complete the requested action.",
    );
    expect(screen.getByText("Platform Admin")).toBeInTheDocument();
    expect(screen.queryByText("admin@example.com")).not.toBeInTheDocument();
    expect(sidebarNav().queryByRole("button", { name: "Configuration" })).not.toBeInTheDocument();
  });

  it("reloads admin snapshots after a 401 when session revalidation succeeds without changing identity state", async () => {
    const user = { profile: { name: "Administrator", sub: "server-session" }, selectedWorkspaceId: null };
    identityClient.initialize.mockResolvedValue(user);
    identityClient.refresh.mockResolvedValue(user);

    adminApiMocks.getAdminModules
      .mockRejectedValueOnce(new ApiError("unauthorized", 401))
      .mockResolvedValueOnce({
        total: 24,
        items: Array.from({ length: 24 }, (_, index) => ({
          id: `OQ-${String(index + 1).padStart(2, "0")}`,
          name: `Module ${index + 1}`,
          status: "Not started" as const,
        })),
      });
    adminApiMocks.getDashboardSnapshot.mockResolvedValue({
      totalModules: 24,
      verifiedBuilt: 0,
      remaining: 24,
      completionPercent: 0,
      generatedAt: "2026-12-13T20:00:00.000Z",
      source: "authoritative-registry",
    });
    adminApiMocks.getAdminPermissions.mockResolvedValue({ permissionKeys: ["modules:read"] });

    render(<App />);

    await waitFor(() => expect(identityClient.refresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(adminApiMocks.getAdminModules).toHaveBeenCalledTimes(2));
  });

  it("requires an authenticated session before loading workspace memberships", () => {
    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent("Sign in to load memberships");
    expect(screen.queryByText("NOT CONNECTED")).not.toBeInTheDocument();
    expect(screen.getByText("ROLE PREVIEW")).toBeInTheDocument();
    expect(screen.getByText("Tenant Owner · UI preview only")).toBeInTheDocument();
    expect(screen.queryByText(/server-enforced/)).not.toBeInTheDocument();
  });

  it("shows the full module status distribution and labels local baseline data", () => {
    render(<App />);

    const summary = screen.getByRole("region", { name: "Overall module status" });
    expect(within(summary).getByText("Local baseline only")).toBeInTheDocument();
    expect(within(summary).getByText("24")).toBeInTheDocument();
    expect(within(summary).getAllByText("0")).toHaveLength(3);
    expect(within(summary).getByText("Blocked")).toBeInTheDocument();
    expect(within(summary).getByText("In review")).toBeInTheDocument();
    expect(within(summary).getByText("Verified built")).toBeInTheDocument();
  });

  it("renders the MAD overview with zero verified modules", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Platform overview" })).toBeInTheDocument();
    expect(screen.getByText("OQ-01 through OQ-24")).toBeInTheDocument();
    expect(screen.getByText("0 verified modules")).toBeInTheDocument();
    expect(screen.getAllByText("24 remaining")).toHaveLength(2);
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("Local registry fallback · v0.1.0")).toBeInTheDocument();
  });

  it("stays in unverified local mode and never calls the API without an identity provider", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    render(<App />);

    expect(
      await screen.findByText(/Only the local, unverified repository baseline is shown/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Services disconnected")).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("explains that administrator sign-in is configured on the server, not in public SPA variables", async () => {
    render(<App />);

    expect(await screen.findByText(/Configure the server-side OIDC issuer/i)).toBeInTheDocument();
    expect(screen.queryByText(/VITE_OIDC_AUTHORITY/)).not.toBeInTheDocument();
  });

  it("keeps sign-in disabled when the server reports OIDC or session storage is unavailable", async () => {
    render(<App />);

    expect(await screen.findByText("Server-managed sign-in not configured")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });

  it("lists all 24 blueprint modules in the registry", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
    expect(screen.getByText("24 of 24 modules")).toBeInTheDocument();
    expect(screen.getByText("24 modules in progress · 0 not started")).toBeInTheDocument();
    expect(screen.getByText("Quant Core")).toBeInTheDocument();
    expect(screen.getByText("Institutional & White Label")).toBeInTheDocument();
    const registryTable = screen.getByRole("table");
    expect(
      within(registryTable).queryByRole("columnheader", { name: "ACCEPTANCE EVIDENCE" }),
    ).not.toBeInTheDocument();
    expect(within(registryTable).queryAllByText("Not started")).toHaveLength(0);
    expect(within(registryTable).getAllByText("In progress")).toHaveLength(24);
  });

  it("does not leave implementation evidence in a loading state without an authenticated session", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("button", { name: /Open OQ-07 Technical Analysis/ }));

    expect(screen.getByText("Implementation evidence unavailable")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Sign in with an administrator session to load server-backed implementation evidence/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading implementation evidence")).not.toBeInTheDocument();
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

  it("keeps approval actions unavailable when the authenticated queue cannot be loaded", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();
    expect(screen.getByText("Queue details are not available")).toBeInTheDocument();
  });

  it("keeps MAC configuration provider actions unavailable", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Configuration/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Configuration control" })).toBeInTheDocument();
    expect(screen.getByText("Provider worker pending")).toBeInTheDocument();
  });

  it("shows local demo metadata as preview-only when the governed service is unavailable", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Demo data/ }));

    // Demo-data management is a MAC surface and nothing else; the page says so on arrival.
    expect(screen.getByText("MASTER ADMIN CONSOLE · MAC")).toBeInTheDocument();
    expect(screen.getByText("MAC only")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Demo data manager" })).toBeInTheDocument();
    expect(screen.getByText("Local synthetic preview only")).toBeInTheDocument();
    expect(screen.getByText("Local preview only")).toBeInTheDocument();
    expect(screen.getByText("PREVIEW")).toBeInTheDocument();
    expect(screen.getByText("LOCAL ONLY")).toBeInTheDocument();
    expect(screen.getByText(/not connected to module engines or tenant data/i)).toBeInTheDocument();
    expect(screen.getByText("mkt-eq-daily")).toBeInTheDocument();

    // Without an authenticated inventory, no local preview may be used to mutate demo data.
    await user.click(screen.getByRole("tab", { name: "Controls" }));
    expect(screen.getByRole("heading", { level: 2, name: "Governance controls · MAC" })).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Demo-data controls unavailable")).toBeInTheDocument();
  });
});

/**
 * Every destination is a tabbed, multi-card page, so the tab model is part of the contract: a
 * destination opens on the operational tab, a tab swap changes the visible panel, and returning
 * to a destination never leaves the operator on a stale tab.
 */
describe("Tabbed destinations", () => {
  it("gives every destination its own tab strip and opens on the operational tab", async () => {
    const user = userEvent.setup();
    render(<App />);

    const overview = screen.getByRole("tablist", { name: "Overview sections" });
    expect(within(overview).getAllByRole("tab")).toHaveLength(3);
    expect(within(overview).getByRole("tab", { name: "Delivery" })).toHaveAttribute("aria-selected", "true");

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    expect(screen.getByRole("tablist", { name: "Registry sections" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Registry" })).toHaveAttribute("aria-selected", "true");

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));
    expect(screen.getByRole("tablist", { name: "Approval sections" })).toBeInTheDocument();

    await user.click(sidebarNav().getByRole("button", { name: /Configuration/ }));
    expect(screen.getByRole("tablist", { name: "Configuration sections" })).toBeInTheDocument();

    await user.click(sidebarNav().getByRole("button", { name: /Demo data/ }));
    expect(screen.getByRole("tablist", { name: "Demo data sections" })).toBeInTheDocument();
  });

  it("labels readiness milestones as baseline, in progress, or pending", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("tab", { name: "Readiness" }));

    expect(screen.getAllByText("BASELINE", { exact: true })).toHaveLength(2);
    expect(screen.getAllByText("IN PROGRESS", { exact: true })).toHaveLength(2);
    expect(screen.getByText("PENDING", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("MAC Vercel environment sync")).toBeInTheDocument();
    expect(screen.getByText("Synthetic fixture seed and reset provider")).toBeInTheDocument();
  });

  it("shows live health and readiness states with a manual refresh control", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("tab", { name: "Health" }));

    expect(screen.getByRole("heading", { name: "Control plane health" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Refresh health" })).toBeInTheDocument();
    expect(screen.getByText("HTTP health endpoint")).toBeInTheDocument();
    expect(screen.getByText("Platform readiness")).toBeInTheDocument();
    expect(
      screen.getByText(/trusted OIDC\/session, PostgreSQL and mandatory MongoDB ping/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Authenticated admin API")).toBeInTheDocument();
  });

  it("swaps the visible panel and returns to the default tab when the destination is re-entered", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "Build progress" })).toBeVisible();

    await user.click(screen.getByRole("tab", { name: "Health" }));

    expect(screen.getByRole("heading", { name: "Control plane health" })).toBeVisible();
    // Hidden panels stay mounted but leave the accessibility tree, so a stale section is unreachable.
    expect(screen.queryByRole("heading", { name: "Build progress" })).not.toBeInTheDocument();

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(sidebarNav().getByRole("button", { name: /Overview/ }));

    expect(screen.getByRole("tab", { name: "Delivery" })).toHaveAttribute("aria-selected", "true");
  });

  it("summarises delivery per division as cards built from the same rows as the table", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("tab", { name: "Divisions" }));

    // Only the visible panel is exposed, so the card headings cannot be confused with table cells.
    const divisions = screen.getAllByRole("heading", { level: 3 });
    expect(divisions.length).toBeGreaterThan(1);
    expect(screen.getByRole("heading", { level: 3, name: "Platform foundation" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("Mobile bottom navigation", () => {
  it("offers every primary destination in the bottom bar", () => {
    render(<App />);

    const items = bottomNav().getAllByRole("button");
    expect(items).toHaveLength(8);
    expect(items.map((item) => item.textContent)).toEqual([
      "◫Overview",
      "⌕Knowledge",
      "▦Modules",
      "▤Notices",
      "✓Approvals",
      "⚙Config",
      "⌘Integrations",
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

describe("Module registry drill-down", () => {
  it("reaches the registry from the dashboard with its first tab selected", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /View full registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
    // A shared tab state with a stale id would hide every panel and select no tab at all.
    expect(screen.getByRole("tab", { name: "Registry", selected: true })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Open OQ-/ })).toHaveLength(24);
  });

  it("offers a screen for every one of the 24 modules", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));

    const openers = screen.getAllByRole("button", { name: /^Open OQ-/ });
    expect(openers).toHaveLength(24);
    expect(openers[0]).toHaveAccessibleName("Open OQ-01 Quant Core");
    expect(openers[23]).toHaveAccessibleName("Open OQ-24 Institutional & White Label");
  });

  it("opens a module, keeps the fail-closed statement, and returns to the registry", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("button", { name: "Open OQ-01 Quant Core" }));

    expect(screen.getByRole("heading", { level: 1, name: "Quant Core" })).toBeInTheDocument();
    expect(screen.getByText(/Module Registry \/ OQ-01/)).toBeInTheDocument();
    expect(screen.getByText("Reads only · every write still needs an approval path")).toBeInTheDocument();
    // Without a reachable report API the screen must degrade to the registry baseline.
    expect(screen.getByText("Implementation evidence unavailable")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Back to registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
  });

  it("leaves the opened module when another destination is chosen", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("button", { name: /^Open OQ-16/ }));
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent("Module registry");

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));
    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Module registry" })).toBeInTheDocument();
  });
});

/**
 * The rail is a width change driven by one class, and the frontend project runs with `css: false`,
 * so the stylesheet itself is never applied here. What is asserted instead is the contract the CSS
 * depends on: the toggle's state, the class that narrows the column, and the fact that clipping the
 * labels leaves both the glyph and the accessible name of every destination intact.
 */
describe("Collapsible sidebar", () => {
  const labels = [
    "Overview",
    "Knowledge Base",
    "Module registry",
    "Notice Board",
    "Approvals",
    "Configuration",
    "Developer & commerce",
    "Demo data",
  ];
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

/**
 * Below 680px the sidebar is a fixed rail with an overlay drawer, and jsdom has no layout, so the
 * viewport is stubbed through `matchMedia` - the one signal the component reads to decide what a
 * phone should be given. The rail opens by default there, a chosen destination closes the drawer,
 * and the scrim dismisses it, all while the bottom bar stays a second way in.
 */
describe("Phone sidebar", () => {
  const stubViewport = (narrow: boolean) => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: narrow,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
  };
  const sidebar = () => document.getElementById("app-sidebar");

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("opens as the icon rail so a phone lands on the dashboard, not on a menu", () => {
    stubViewport(true);

    render(<App />);

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    expect(sidebar()).toHaveClass("is-collapsed");
    expect(screen.getByRole("heading", { level: 1, name: "Platform overview" })).toBeInTheDocument();
    expect(sidebarNav().getAllByRole("button")).toHaveLength(8);
  });

  it("closes the drawer once a destination is chosen", async () => {
    const user = userEvent.setup();
    stubViewport(true);
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(sidebar()).not.toHaveClass("is-collapsed");

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();
    expect(sidebar()).toHaveClass("is-collapsed");
  });

  it("dismisses the drawer from the scrim and leaves the bottom bar working", async () => {
    const user = userEvent.setup();
    stubViewport(true);
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    await user.click(screen.getByRole("button", { name: "Close sidebar" }));

    expect(sidebar()).toHaveClass("is-collapsed");

    await user.click(bottomNav().getByRole("button", { name: /Demo/ }));

    expect(screen.getByRole("heading", { level: 1, name: "Demo data manager" })).toBeInTheDocument();
    expect(sidebar()).toHaveClass("is-collapsed");
  });

  it("opens the phone drawer as a modal, traps focus, and restores focus on Escape", async () => {
    const user = userEvent.setup();
    stubViewport(true);
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));

    expect(screen.getByRole("dialog", { name: "Main menu" })).toBeInTheDocument();
    expect(document.querySelector("main")).toHaveAttribute("inert");
    expect(document.querySelector(".bottom-nav")).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveFocus();

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(sidebarNav().getByRole("button", { name: /Demo data/ })).toHaveFocus();

    await user.keyboard("{Tab}");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(sidebar()).toHaveClass("is-collapsed");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveFocus();
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
    expect(document.querySelector(".bottom-nav")).not.toHaveAttribute("inert");
  });
});

/**
 * The five user categories each get their own dashboard and a sidebar built from the permissions
 * they hold. The menu is a convenience; the tests pin that it changes with the role and that the
 * console never strands an operator on a destination the new role cannot open.
 */
describe("Role dashboards and menus", () => {
  const roleSelect = () => screen.getByRole("combobox", { name: "Role preview (local UI only)" });

  it("gives each user category its own dashboard and a filtered sidebar", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    expect(screen.getByRole("heading", { level: 2, name: "Tenant Owner dashboard" })).toBeInTheDocument();
    expect(screen.getByText("8 permissions")).toBeInTheDocument();
    expect(sidebarNav().getAllByRole("button")).toHaveLength(8);

    await user.selectOptions(roleSelect(), "workspace_viewer");

    expect(screen.getByRole("heading", { level: 2, name: "Workspace Viewer dashboard" })).toBeInTheDocument();
    expect(screen.getByText("1 permission")).toBeInTheDocument();
    // A viewer holds `module:read` alone, so the menu is exactly the destinations that grant
    // it: overview, Knowledge Base, registry and the workspace Notice Board.
    expect(
      sidebarNav()
        .getAllByRole("button")
        .map((item) => item.textContent),
    ).toEqual(["◫Overview", "⌕Knowledge Base", "▦Module registry24", "▤Notice Board"]);
    expect(window.localStorage.getItem("odei.role")).toBe("workspace_viewer");
  });

  it("hides research workbenches from read-only viewer roles", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    await user.selectOptions(roleSelect(), "workspace_viewer");
    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("button", { name: "Open OQ-07 Technical Analysis" }));

    expect(screen.getByRole("heading", { level: 1, name: "Technical Analysis" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Live workbench" })).not.toBeInTheDocument();
  });

  it("returns to the dashboard when the new role cannot open the current page", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Approvals/ }));
    expect(screen.getByRole("heading", { level: 1, name: "Change-request queue" })).toBeInTheDocument();

    await user.selectOptions(roleSelect(), "workspace_member");

    expect(screen.getByRole("heading", { level: 1, name: "Platform overview" })).toBeInTheDocument();
    expect(sidebarNav().getAllByRole("button")).toHaveLength(4);
  });

  it("groups the MAC surfaces under one label and hides them from read-only categories", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    // Approvals, configuration and demo data are the Master Admin Console, and demo data is
    // reachable from nowhere else, so the group label is part of the demo-data boundary.
    expect(sidebarNav().getByText("MASTER ADMIN CONSOLE")).toBeInTheDocument();
    expect(sidebarNav().getByRole("button", { name: /Demo data/ })).toBeInTheDocument();

    await user.selectOptions(roleSelect(), "workspace_member");

    expect(sidebarNav().queryByText("MASTER ADMIN CONSOLE")).not.toBeInTheDocument();
    expect(sidebarNav().queryByRole("button", { name: /Demo data/ })).not.toBeInTheDocument();
  });

  it("offers a live workbench on every module screen", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<App />);

    await user.click(sidebarNav().getByRole("button", { name: /Module registry/ }));
    await user.click(screen.getByRole("button", { name: /Open OQ-07/ }));

    expect(screen.getByRole("heading", { name: "Deterministic workbench" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Calculate indicators" })).toBeInTheDocument();

    // OQ-16 needs a provider to trade, but its contract still answers from supplied inputs.
    await user.click(screen.getByRole("button", { name: /Back to registry/ }));
    await user.click(screen.getByRole("button", { name: /Open OQ-16/ }));

    expect(screen.getByRole("heading", { name: "Deterministic workbench" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resolve mode" })).toBeInTheDocument();
  });
});

describe("Official social links", () => {
  it("exposes the official Telegram, community, YouTube and GitHub destinations", () => {
    render(<App />);

    expect(screen.getAllByRole("link", { name: /Telegram channel/ })[0]).toHaveAttribute(
      "href",
      "https://t.me/+Udwu1KmAKqA0YmM0",
    );
    expect(screen.getAllByRole("link", { name: /Community chat/ })[0]).toHaveAttribute(
      "href",
      "https://t.me/+3uPmaDiI_iEzNjk0",
    );
    expect(screen.getAllByRole("link", { name: "YouTube" })[0]).toHaveAttribute(
      "href",
      "https://www.youtube.com/@ODEIQuant",
    );
    expect(screen.getAllByRole("link", { name: /GitHub repository/ })[0]).toHaveAttribute(
      "href",
      "https://github.com/helloinnovators5/ODEIQuant-",
    );
  });
});
