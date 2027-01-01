import { destinationById, type DestinationId, type Permission, type UserRole } from "../data/roles";

export const SERVER_DESTINATION_GRANTS: Record<DestinationId, readonly string[]> = {
  dashboard: ["admin:read"],
  "knowledge-base": ["admin:read"],
  modules: ["admin:read"],
  notices: ["admin:read"],
  approvals: [
    "admin:change_request:read",
    "admin:change_request:create",
    "admin:change_request:decide",
    "admin:change_request:cancel",
  ],
  configuration: ["admin:configuration:read", "admin:configuration:sync", "admin:configuration:manage"],
  demo: ["admin:demo-data:read", "admin:demo-data:manage", "admin:demo-data:remove"],
  integrations: [
    "admin:developer-api-keys:read",
    "admin:developer-api-keys:manage",
    "admin:woocommerce:read",
    "admin:woocommerce:manage",
  ],
};

export function hasPageAccess(
  page: DestinationId,
  role: UserRole,
  authenticated: boolean,
  permissionKeys: readonly string[] | null,
  workspaceRole?: UserRole | null,
): boolean {
  if (!authenticated) {
    return role.permissions.includes(destinationById(page)?.permission ?? "module:read");
  }
  if (page === "dashboard" || page === "modules" || page === "knowledge-base") {
    return workspaceRole
      ? workspaceRole.permissions.includes("module:read")
      : permissionKeys?.includes("admin:read") === true;
  }
  if (!permissionKeys) return false;
  if (page === "notices") return permissionKeys.includes("admin:read");
  if (page === "approvals") {
    return (
      permissionKeys.includes("admin:change_request:read") ||
      permissionKeys.includes("admin:change_request:create")
    );
  }
  if (page === "configuration") {
    return (
      permissionKeys.includes("admin:configuration:read") ||
      permissionKeys.includes("admin:configuration:manage")
    );
  }
  if (page === "demo") return permissionKeys.includes("admin:demo-data:read");
  if (page === "integrations")
    return permissionKeys.some((key) =>
      [
        "admin:developer-api-keys:read",
        "admin:developer-api-keys:manage",
        "admin:woocommerce:read",
        "admin:woocommerce:manage",
      ].includes(key),
    );
  return false;
}

export function roleFromServerPermissions(permissionKeys: readonly string[]): UserRole {
  const knownPermissions = new Set<Permission>([
    "module:read",
    "research:run",
    "paper:submit",
    "risk:evaluate",
    "config:write",
    "member:manage",
    "approval:decide",
    "billing:manage",
  ]);
  const bridge: Record<string, Permission> = {
    "admin:read": "module:read",
    "admin:change_request:decide": "approval:decide",
    "admin:configuration:sync": "config:write",
    "admin:configuration:manage": "config:write",
    "admin:demo-data:manage": "member:manage",
    "admin:developer-api-keys:read": "config:write",
    "admin:developer-api-keys:manage": "config:write",
    "admin:woocommerce:read": "config:write",
    "admin:woocommerce:manage": "config:write",
  };
  const permissions: Permission[] = [];
  for (const key of permissionKeys) {
    const permission = knownPermissions.has(key as Permission) ? (key as Permission) : bridge[key];
    if (permission && !permissions.includes(permission)) permissions.push(permission);
  }
  return {
    id: "server-assigned",
    label: "Server-assigned access",
    short: "Server",
    mandate: "This view is derived from the authenticated administrator database-assigned permissions.",
    permissions: Object.freeze(permissions),
    focus: [
      {
        title: "Authoritative grants",
        detail: "The server permission catalog controls navigation and protected API operations.",
      },
    ],
    kpis: ["modules", "checks", "permissions"],
  };
}
