import { describe, expect, it } from "vitest";
import {
  ACCESS_ROLES,
  assertNoPrivilegeEscalation,
  describeAccessModel,
  evaluateAccess,
  permissionsFor,
} from "./access-control.mjs";

describe("OQ-02 identity and access", () => {
  it("grants exactly the permissions a role holds and nothing to unknown roles", () => {
    expect(permissionsFor("workspace_viewer")).toEqual(["module:read"]);
    expect(permissionsFor("tenant_owner")).toContain("approval:decide");
    expect(permissionsFor("not-a-role")).toEqual([]);
    expect(permissionsFor(undefined)).toEqual([]);
  });

  it("allows a granted action and denies an ungranted one with a reason", () => {
    expect(evaluateAccess({ role: "workspace_member", action: "paper:submit" }).allowed).toBe(true);
    expect(evaluateAccess({ role: "workspace_viewer", action: "config:write" }).reasons).toEqual([
      "permission_not_granted",
    ]);
    expect(evaluateAccess({ role: "ghost", action: "module:read" }).reasons).toContain("unknown_role");
  });

  it("denies cross-tenant access even when the permission is held", () => {
    const decision = evaluateAccess({
      role: "tenant_owner",
      action: "module:read",
      actorTenantId: "tenant-a",
      resourceTenantId: "tenant-b",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reasons).toEqual(["cross_tenant"]);
  });

  it("blocks privilege escalation while allowing an owner to delegate", () => {
    const escalating = assertNoPrivilegeEscalation({
      actorRole: "workspace_admin",
      assignedRole: "tenant_owner",
    });
    expect(escalating.allowed).toBe(false);
    expect(escalating.escalated).toContain("approval:decide");
    expect(escalating.requiresApproval).toBe(true);

    const delegating = assertNoPrivilegeEscalation({
      actorRole: "tenant_owner",
      assignedRole: "workspace_admin",
    });
    expect(delegating.allowed).toBe(true);
    expect(delegating.requiresApproval).toBe(false);
  });

  it("describes the whole model and rejects invalid actions", () => {
    const model = describeAccessModel();
    expect(model).toHaveLength(ACCESS_ROLES.length);
    expect(model.every((entry) => entry.permissionCount > 0)).toBe(true);
    expect(() => evaluateAccess({ role: "tenant_owner", action: "" })).toThrow(/action must be/);
    expect(() => assertNoPrivilegeEscalation({ actorRole: "tenant_owner", assignedRole: "unknown" })).toThrow(
      /not in the access model/,
    );
  });
});
