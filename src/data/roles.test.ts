import { describe, expect, it } from "vitest";
import { DESTINATIONS, USER_ROLES, destinationsFor, roleById, type Permission, type UserRole } from "./roles";

/**
 * The grants published by server/modules/access-control.mjs, restated here as an independent
 * expectation. `server/roles-parity.test.mjs` compares the table itself with the engine, so the
 * two cannot drift apart in silence.
 */
const EXPECTED_GRANTS: Readonly<Record<string, readonly Permission[]>> = {
  tenant_owner: [
    "module:read",
    "research:run",
    "paper:submit",
    "risk:evaluate",
    "config:write",
    "member:manage",
    "approval:decide",
    "billing:manage",
  ],
  tenant_admin: [
    "module:read",
    "research:run",
    "risk:evaluate",
    "config:write",
    "member:manage",
    "approval:decide",
  ],
  workspace_admin: ["module:read", "research:run", "config:write", "member:manage"],
  workspace_member: ["module:read", "research:run", "paper:submit"],
  workspace_viewer: ["module:read"],
};

const EXPECTED_MENU: Readonly<Record<string, readonly string[]>> = {
  tenant_owner: [
    "dashboard",
    "knowledge-base",
    "modules",
    "notices",
    "approvals",
    "configuration",
    "integrations",
    "demo",
  ],
  tenant_admin: [
    "dashboard",
    "knowledge-base",
    "modules",
    "notices",
    "approvals",
    "configuration",
    "integrations",
    "demo",
  ],
  workspace_admin: [
    "dashboard",
    "knowledge-base",
    "modules",
    "notices",
    "configuration",
    "integrations",
    "demo",
  ],
  workspace_member: ["dashboard", "knowledge-base", "modules", "notices"],
  workspace_viewer: ["dashboard", "knowledge-base", "modules", "notices"],
};

function requireRole(id: string): UserRole {
  const role = roleById(id);
  if (!role) throw new Error(`Missing role ${id}`);
  return role;
}

describe("user categories", () => {
  it("defines exactly the five roles of the access engine, in order", () => {
    expect(USER_ROLES.map((role) => role.id)).toEqual([
      "tenant_owner",
      "tenant_admin",
      "workspace_admin",
      "workspace_member",
      "workspace_viewer",
    ]);
  });

  it("mirrors every grant the engine publishes", () => {
    for (const role of USER_ROLES) {
      expect(role.permissions).toEqual(EXPECTED_GRANTS[role.id]);
    }
    expect(USER_ROLES.map((role) => role.permissions.length)).toEqual([8, 6, 4, 3, 1]);
  });

  it("builds each role's sidebar from its own grants", () => {
    for (const role of USER_ROLES) {
      expect(destinationsFor(role).map((destination) => destination.id)).toEqual(EXPECTED_MENU[role.id]);
    }
  });

  it("gives every category a dashboard with focus items and KPIs", () => {
    for (const role of USER_ROLES) {
      expect(role.focus.length).toBeGreaterThanOrEqual(4);
      expect(role.kpis).toHaveLength(role.id === "tenant_owner" || role.id === "tenant_admin" ? 6 : 4);
      expect(role.mandate.length).toBeGreaterThan(20);
    }
  });

  it("keeps every destination behind a permission the model defines", () => {
    const known = new Set(USER_ROLES.flatMap((role) => role.permissions));
    for (const destination of DESTINATIONS) {
      expect(known.has(destination.permission)).toBe(true);
    }
  });

  it("keeps demo-data management inside the Master Admin Console", () => {
    const macDestinations = DESTINATIONS.filter((destination) => destination.mac).map((item) => item.id);
    expect(macDestinations).toEqual(["approvals", "configuration", "integrations", "demo"]);
    expect(DESTINATIONS.find((destination) => destination.id === "demo")?.description).toContain("MAC");
  });

  it("opens the console with the tenant owner, the one role that holds every destination", () => {
    const owner = requireRole("tenant_owner");
    expect(destinationsFor(owner)).toHaveLength(DESTINATIONS.length);
    expect(roleById("unknown_role")).toBeNull();
  });
});
