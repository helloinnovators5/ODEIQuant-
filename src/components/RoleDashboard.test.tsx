import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoleDashboard } from "./RoleDashboard";
import { destinationsFor, roleById } from "../data/roles";

const owner = roleById("tenant_owner");
const viewer = roleById("workspace_viewer");

if (!owner || !viewer) throw new Error("Expected built-in roles to be registered.");

describe("RoleDashboard module delivery summary", () => {
  it("shows verified-built, remaining and all delivery states to the tenant owner", () => {
    render(
      <RoleDashboard
        role={owner}
        reports={null}
        changeRequests={[]}
        availableDestinations={destinationsFor(owner)}
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getByText("Verified built")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    expect(screen.getByText("Modules remaining")).toBeInTheDocument();
    expect(screen.getByText("24 remaining")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Module delivery status summary" })).toBeInTheDocument();
    expect(screen.getByText("Not started")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText("In review")).toBeInTheDocument();
  });

  it("shows the acceptance-based remaining count to read-only viewers", () => {
    render(
      <RoleDashboard
        role={viewer}
        reports={null}
        changeRequests={null}
        availableDestinations={destinationsFor(viewer)}
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getByText("Modules remaining")).toBeInTheDocument();
    expect(screen.getByText("24 remaining")).toBeInTheDocument();
    expect(screen.queryByText("Verified built")).not.toBeInTheDocument();
  });
});
