/**
 * OQ-02 Identity & Access: the role/permission model that every admin action is
 * evaluated against. Permissions are granted, never inferred, and an unknown
 * role denies rather than defaults.
 */
export const ACCESS_ROLES = Object.freeze([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);

const GRANTS = Object.freeze({
  tenant_owner: Object.freeze([
    "module:read",
    "research:run",
    "paper:submit",
    "risk:evaluate",
    "config:write",
    "member:manage",
    "approval:decide",
    "billing:manage",
  ]),
  tenant_admin: Object.freeze([
    "module:read",
    "research:run",
    "risk:evaluate",
    "config:write",
    "member:manage",
    "approval:decide",
  ]),
  workspace_admin: Object.freeze(["module:read", "research:run", "config:write", "member:manage"]),
  workspace_member: Object.freeze(["module:read", "research:run", "paper:submit"]),
  workspace_viewer: Object.freeze(["module:read"]),
});

/** Permissions a role holds. Unknown roles hold nothing so callers fail closed. */
export function permissionsFor(role) {
  if (typeof role !== "string" || !Object.hasOwn(GRANTS, role)) return Object.freeze([]);
  return GRANTS[role];
}

/**
 * Decide a single action. Denials carry a machine-readable reason so audit
 * records can distinguish an unauthenticated caller from an unauthorised one.
 */
export function evaluateAccess({ role, action, actorTenantId, resourceTenantId } = {}) {
  if (typeof action !== "string" || action.length === 0 || action.length > 64) {
    throw new TypeError("action must be a non-empty permission string.");
  }
  const reasons = [];
  if (typeof role !== "string" || !Object.hasOwn(GRANTS, role)) reasons.push("unknown_role");
  if (!permissionsFor(role).includes(action)) reasons.push("permission_not_granted");

  if (resourceTenantId !== undefined) {
    if (typeof actorTenantId !== "string" || typeof resourceTenantId !== "string") {
      throw new TypeError("Tenant identifiers must be strings when a resource tenant is supplied.");
    }
    if (actorTenantId !== resourceTenantId) reasons.push("cross_tenant");
  }

  return Object.freeze({
    allowed: reasons.length === 0,
    role: typeof role === "string" ? role : null,
    action,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Refuse to hand out a permission set the actor does not already hold. This is
 * the control that stops a workspace administrator from minting a tenant owner.
 */
export function assertNoPrivilegeEscalation({ actorRole, assignedRole } = {}) {
  const actorGrants = permissionsFor(actorRole);
  const assignedGrants = permissionsFor(assignedRole);
  if (assignedGrants.length === 0) {
    throw new RangeError("The role being assigned is not in the access model.");
  }
  const escalated = assignedGrants.filter((grant) => !actorGrants.includes(grant));
  return Object.freeze({
    allowed: escalated.length === 0,
    escalated: Object.freeze(escalated),
    requiresApproval: assignedRole === "tenant_owner" || assignedRole === "tenant_admin",
  });
}

/** Bounded, deterministic description of the model for the module screen. */
export function describeAccessModel() {
  return Object.freeze(
    ACCESS_ROLES.map((role) =>
      Object.freeze({
        role,
        permissions: permissionsFor(role),
        permissionCount: permissionsFor(role).length,
      }),
    ),
  );
}
