import { describe, expect, it } from "vitest";
import { USER_ROLES } from "../data/roles";
import { hasPageAccess, roleFromServerPermissions } from "./serverPermissions";

describe("server-authoritative frontend permissions", () => {
  it("uses local role previews only before authentication", () => {
    const viewer = USER_ROLES.find((role) => role.id === "workspace_viewer");
    if (!viewer) throw new Error("Workspace viewer role is missing.");
    expect(hasPageAccess("modules", viewer, false, null)).toBe(true);
    expect(hasPageAccess("approvals", viewer, false, null)).toBe(false);
  });

  it("uses the selected server membership role for module access and workbench capability", () => {
    const viewer = USER_ROLES.find((role) => role.id === "workspace_viewer");
    if (!viewer) throw new Error("Workspace viewer role is missing.");
    expect(hasPageAccess("modules", viewer, true, [], viewer)).toBe(true);
    expect(hasPageAccess("knowledge-base", viewer, true, [], viewer)).toBe(true);
    expect(hasPageAccess("dashboard", viewer, true, [], viewer)).toBe(true);
    expect(hasPageAccess("notices", viewer, true, [], viewer)).toBe(false);
    expect(hasPageAccess("notices", viewer, true, ["admin:read"], viewer)).toBe(true);
    expect(hasPageAccess("modules", viewer, true, null, undefined)).toBe(false);
    expect(hasPageAccess("modules", viewer, true, null, null)).toBe(false);
    expect(viewer.permissions).not.toContain("research:run");
  });

  it("fails closed until the authenticated permission snapshot has loaded", () => {
    expect(hasPageAccess("dashboard", USER_ROLES[0], true, null)).toBe(false);
    expect(hasPageAccess("modules", USER_ROLES[0], true, [])).toBe(false);
  });

  it("maps server read grants to destinations without inventing mutation grants", () => {
    const grants = ["admin:read", "admin:configuration:read", "admin:demo-data:read"];
    expect(hasPageAccess("dashboard", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("knowledge-base", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("modules", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("notices", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("configuration", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("demo", USER_ROLES[0], true, grants)).toBe(true);
    expect(hasPageAccess("approvals", USER_ROLES[0], true, grants)).toBe(false);

    const role = roleFromServerPermissions(grants);
    expect(role.label).toBe("Server-assigned access");
    expect(role.permissions).toContain("module:read");
    expect(role.permissions).not.toContain("config:write");
    expect(role.permissions).not.toContain("member:manage");
  });

  it("opens integrations only with an explicit Developer Platform or WooCommerce read/manage grant", () => {
    expect(hasPageAccess("integrations", USER_ROLES[0], true, ["admin:developer-api-keys:read"])).toBe(true);
    expect(hasPageAccess("integrations", USER_ROLES[0], true, ["admin:woocommerce:manage"])).toBe(true);
    expect(hasPageAccess("integrations", USER_ROLES[0], true, ["admin:configuration:read"])).toBe(false);
    expect(hasPageAccess("integrations", USER_ROLES[0], true, [])).toBe(false);
  });

  it("maps only explicit decision and write grants into the role summary", () => {
    const role = roleFromServerPermissions([
      "admin:read",
      "admin:change_request:decide",
      "admin:configuration:sync",
      "admin:demo-data:manage",
    ]);
    expect(role.permissions).toEqual(["module:read", "approval:decide", "config:write", "member:manage"]);
    expect(role.label).toBe("Server-assigned access");
  });

  it("allows create-only approval access but requires queue read access for decisions", () => {
    expect(hasPageAccess("approvals", USER_ROLES[0], true, ["admin:change_request:create"])).toBe(true);
    expect(hasPageAccess("approvals", USER_ROLES[0], true, ["admin:change_request:decide"])).toBe(false);
    expect(hasPageAccess("approvals", USER_ROLES[0], true, ["admin:change_request:cancel"])).toBe(false);
  });

  it("requires inventory read access before demo-data mutation pages can open", () => {
    expect(hasPageAccess("demo", USER_ROLES[0], true, ["admin:demo-data:manage"])).toBe(false);
    expect(hasPageAccess("demo", USER_ROLES[0], true, ["admin:demo-data:remove"])).toBe(false);
    expect(hasPageAccess("demo", USER_ROLES[0], true, ["admin:demo-data:read"])).toBe(true);
  });

  it("allows metadata management without inventory read but requires read for Vercel sync", () => {
    expect(hasPageAccess("configuration", USER_ROLES[0], true, ["admin:configuration:manage"])).toBe(true);
    expect(hasPageAccess("configuration", USER_ROLES[0], true, ["admin:configuration:sync"])).toBe(false);
  });

  it("exposes MAC configuration when the dedicated metadata-manage grant is present", () => {
    const grants = ["admin:configuration:manage"];
    expect(hasPageAccess("configuration", USER_ROLES[0], true, grants)).toBe(true);
    expect(roleFromServerPermissions(grants).permissions).toContain("config:write");
  });

  it("ignores unknown server permission names instead of treating them as capabilities", () => {
    const role = roleFromServerPermissions(["admin:read", "admin:root:everything"]);
    expect(role.permissions).toEqual(["module:read"]);
  });
});
