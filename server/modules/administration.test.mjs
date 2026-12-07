import { describe, expect, it } from "vitest";
import {
  listWorkspaceStates,
  planRoleAssignment,
  planWorkspaceTransition,
  validateAccountPolicy,
} from "./administration.mjs";

describe("OQ-03 quant administration", () => {
  it("allows only the declared workspace lifecycle moves", () => {
    expect(planWorkspaceTransition({ from: "draft", to: "active", actorRole: "tenant_owner" }).allowed).toBe(
      true,
    );
    expect(
      planWorkspaceTransition({ from: "active", to: "draft", actorRole: "tenant_owner" }).reasons,
    ).toEqual(["illegal_transition"]);
    expect(
      planWorkspaceTransition({ from: "archived", to: "active", actorRole: "tenant_owner" }).allowed,
    ).toBe(false);
    expect(listWorkspaceStates()).toEqual(["draft", "active", "suspended", "archived"]);
  });

  it("requires the tenant owner to archive and an admin to reactivate", () => {
    expect(
      planWorkspaceTransition({ from: "active", to: "archived", actorRole: "tenant_admin" }).reasons,
    ).toEqual(["owner_required"]);
    expect(
      planWorkspaceTransition({ from: "suspended", to: "active", actorRole: "workspace_admin" }).reasons,
    ).toEqual(["admin_required"]);
    const archive = planWorkspaceTransition({
      from: "active",
      to: "archived",
      actorRole: "tenant_owner",
    });
    expect(archive.allowed).toBe(true);
    expect(archive.requiresApproval).toBe(true);
  });

  it("always routes privileged role assignments through approval", () => {
    const privileged = planRoleAssignment({
      actorRole: "tenant_owner",
      targetRole: "tenant_admin",
      targetUserId: "user-1",
    });
    expect(privileged.allowed).toBe(true);
    expect(privileged.requiresApproval).toBe(true);

    const delegated = planRoleAssignment({
      actorRole: "tenant_owner",
      targetRole: "workspace_viewer",
      targetUserId: "user-2",
    });
    expect(delegated.requiresApproval).toBe(false);

    const unauthorised = planRoleAssignment({
      actorRole: "workspace_member",
      targetRole: "workspace_viewer",
      targetUserId: "user-3",
    });
    expect(unauthorised.allowed).toBe(false);
    expect(unauthorised.reasons).toEqual(["admin_required"]);
  });

  it("rejects out-of-range account policy instead of clamping it", () => {
    const valid = validateAccountPolicy({
      maxOpenPositions: 20,
      maxDailyOrders: 500,
      maxNotionalMinorPerOrder: 1_000_000,
      sessionIdleTimeoutMs: 900_000,
    });
    expect(valid).toEqual({ valid: true, violations: [] });

    const invalid = validateAccountPolicy({
      maxOpenPositions: 0,
      maxDailyOrders: 500,
      maxNotionalMinorPerOrder: 1_000_000,
      sessionIdleTimeoutMs: 900_000.5,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.violations.map((violation) => violation.key)).toEqual([
      "maxOpenPositions",
      "sessionIdleTimeoutMs",
    ]);
  });
});
