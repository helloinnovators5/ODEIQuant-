import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RoleDashboard } from "./RoleDashboard";
import { destinationsFor, roleById } from "../data/roles";
import type { ModuleReportIndex } from "../lib/moduleReports";
import type { AdminModule, ChangeRequestSummary, DashboardSnapshot } from "../lib/adminApi";
import { modules } from "../data/modules";

const owner = roleById("tenant_owner");
const viewer = roleById("workspace_viewer");

if (!owner || !viewer) throw new Error("Expected built-in roles to be registered.");

const reportIndex: ModuleReportIndex = {
  summary: {
    totalModules: 24,
    implemented: 8,
    selfChecksPassing: 6,
    adapterInterfaces: 4,
    totalExports: 31,
  },
  modules: [],
};

const requests: ChangeRequestSummary[] = [
  {
    id: "request-1",
    requesterId: "member-1",
    operation: "configuration.sync",
    targetReference: "preview",
    requestFingerprint: "fingerprint-1",
    changeReason: "Rotate preview configuration.",
    state: "awaiting-approval",
    createdAt: "2026-12-12T00:00:00.000Z",
    updatedAt: "2026-12-12T00:00:00.000Z",
    approvalCount: 0,
  },
  {
    id: "request-2",
    requesterId: "member-2",
    operation: "demo-data.hide",
    targetReference: "fixtures",
    requestFingerprint: "fingerprint-2",
    changeReason: "Hide retired fixtures.",
    state: "awaiting-approval",
    createdAt: "2026-12-12T00:00:00.000Z",
    updatedAt: "2026-12-12T00:00:00.000Z",
    approvalCount: 0,
  },
  {
    id: "request-3",
    requesterId: "member-3",
    operation: "configuration.change",
    targetReference: "development",
    requestFingerprint: "fingerprint-3",
    changeReason: "Update development origin.",
    state: "approved",
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    approvalCount: 1,
    latestDecision: "approved",
  },
];

describe("RoleDashboard", () => {
  it("distinguishes unavailable evidence from zero and exposes only the viewer's destinations", async () => {
    const onNavigate = vi.fn();
    const availableDestinations = destinationsFor(viewer);

    render(
      <RoleDashboard
        role={viewer}
        reports={null}
        changeRequests={null}
        availableDestinations={availableDestinations}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByRole("region", { name: "Workspace Viewer dashboard" })).toBeInTheDocument();
    expect(screen.getAllByText("24")).toHaveLength(2);
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(screen.queryByText("Awaiting approval")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approvals/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Configuration/ })).not.toBeInTheDocument();

    const modulesButton = screen.getByRole("button", { name: /Module registry/ });
    expect(modulesButton).toBeInTheDocument();
    await userEvent.setup().click(modulesButton);
    expect(onNavigate).toHaveBeenCalledWith("modules");
  });

  it("renders authoritative module and self-check metrics and counts only requests awaiting approval", () => {
    render(
      <RoleDashboard
        role={owner}
        reports={reportIndex}
        changeRequests={requests}
        availableDestinations={destinationsFor(owner)}
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getAllByText("24")).toHaveLength(2);
    expect(screen.getByText("6/24")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Focus for this role")).toBeInTheDocument();
  });
  it("shows verified-built, remaining and the complete delivery-state distribution", () => {
    render(
      <RoleDashboard
        role={owner}
        reports={reportIndex}
        changeRequests={[]}
        availableDestinations={destinationsFor(owner)}
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Verified built").length).toBeGreaterThan(1);
    expect(screen.getByText("Modules remaining")).toBeInTheDocument();
    expect(screen.getByText("24 remaining")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Module delivery status summary" })).toBeInTheDocument();
    expect(screen.getByText("Not started")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText("In review")).toBeInTheDocument();
  });
  it("uses the authenticated registry snapshot instead of the local baseline for delivery totals", () => {
    const authoritativeModules: AdminModule[] = modules.map((module, index) => ({
      id: module.id as AdminModule["id"],
      name: module.name,
      status: (index < 2
        ? "Verified built"
        : index < 7
          ? "Not started"
          : index < 17
            ? "In progress"
            : index < 20
              ? "Blocked"
              : "In review") as AdminModule["status"],
    }));
    const snapshot: DashboardSnapshot = {
      totalModules: 24,
      verifiedBuilt: 2,
      remaining: 22,
      completionPercent: 8,
      generatedAt: "2026-12-13T00:00:00.000Z",
      source: "authoritative-registry",
    };

    render(
      <RoleDashboard
        role={owner}
        dashboardSnapshot={snapshot}
        serverModules={authoritativeModules}
        reports={reportIndex}
        changeRequests={[]}
        availableDestinations={destinationsFor(owner)}
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getAllByText("2").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("22 remaining")).toBeInTheDocument();
    expect(
      screen.getByText(/2 of 24 modules verified built · 8% complete · authoritative registry/),
    ).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("Authoritative registry · verified acceptance evidence")).toBeInTheDocument();
  });
});
