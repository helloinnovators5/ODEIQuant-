/**
 * OQ-03 Quant Administration: workspace lifecycle and account policy. Every
 * privileged change is planned as an approval request rather than applied, so
 * an administrator cannot silently widen their own authority.
 */
const WORKSPACE_STATES = Object.freeze(["draft", "active", "suspended", "archived"]);
const TRANSITIONS = Object.freeze({
  draft: Object.freeze(["active", "archived"]),
  active: Object.freeze(["suspended", "archived"]),
  suspended: Object.freeze(["active", "archived"]),
  archived: Object.freeze([]),
});
const MEMBERSHIP_ROLES = new Set([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);
const PRIVILEGED_ROLES = new Set(["tenant_owner", "tenant_admin"]);

export function listWorkspaceStates() {
  return WORKSPACE_STATES;
}

/**
 * Validate a lifecycle move. Only the two forward-and-back pairs the blueprint
 * allows are legal; anything else is reported without mutating state.
 */
export function planWorkspaceTransition({ from, to, actorRole } = {}) {
  if (!WORKSPACE_STATES.includes(from) || !WORKSPACE_STATES.includes(to)) {
    throw new RangeError("Workspace transition states must be known lifecycle states.");
  }
  const reasons = [];
  if (!MEMBERSHIP_ROLES.has(actorRole)) reasons.push("membership_role_required");
  if (!TRANSITIONS[from].includes(to)) reasons.push("illegal_transition");
  if (to === "archived" && actorRole !== "tenant_owner") reasons.push("owner_required");
  if (to === "active" && from === "suspended" && !PRIVILEGED_ROLES.has(actorRole)) {
    reasons.push("admin_required");
  }
  return Object.freeze({
    allowed: reasons.length === 0,
    from,
    to,
    requiresApproval: reasons.length === 0 && to === "archived",
    reasons: Object.freeze(reasons),
  });
}

/**
 * A role assignment is always an approval request when it grants a privileged
 * role or when the actor is not the tenant owner.
 */
export function planRoleAssignment({ actorRole, targetRole, targetUserId } = {}) {
  if (
    typeof targetUserId !== "string" ||
    targetUserId.trim().length === 0 ||
    targetUserId.length > 200 ||
    /[\x00-\x1f\x7f]/.test(targetUserId)
  ) {
    throw new TypeError("A valid target user identifier is required.");
  }
  const reasons = [];
  if (!MEMBERSHIP_ROLES.has(actorRole)) reasons.push("membership_role_required");
  if (!MEMBERSHIP_ROLES.has(targetRole)) reasons.push("invalid_target_role");
  if (
    MEMBERSHIP_ROLES.has(targetRole) &&
    !PRIVILEGED_ROLES.has(targetRole) &&
    actorRole !== "workspace_admin" &&
    actorRole !== "tenant_owner"
  ) {
    reasons.push("admin_required");
  }
  const allowed = reasons.length === 0;
  const privileged = PRIVILEGED_ROLES.has(targetRole);
  return Object.freeze({
    allowed,
    targetRole,
    targetUserId,
    requiresApproval: allowed && (privileged || actorRole !== "tenant_owner"),
    reasons: Object.freeze(reasons),
  });
}

const POLICY_BOUNDS = Object.freeze({
  maxOpenPositions: Object.freeze([1, 500]),
  maxDailyOrders: Object.freeze([1, 100_000]),
  maxNotionalMinorPerOrder: Object.freeze([100, 10_000_000_000]),
  sessionIdleTimeoutMs: Object.freeze([60_000, 3_600_000]),
});

/** Reject out-of-range policy values instead of clamping them silently. */
export function validateAccountPolicy(policy) {
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) {
    throw new TypeError("An account policy is required.");
  }
  const violations = [];
  for (const [key, [minimum, maximum]] of Object.entries(POLICY_BOUNDS)) {
    const value = policy[key];
    if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
      violations.push({ key, minimum, maximum, received: value ?? null });
    }
  }
  for (const key of Object.keys(policy)) {
    if (!Object.hasOwn(POLICY_BOUNDS, key)) {
      violations.push({ key, reason: "unsupported_policy_field", received: policy[key] ?? null });
    }
  }
  return Object.freeze({
    valid: violations.length === 0,
    violations: Object.freeze(violations.map((violation) => Object.freeze(violation))),
  });
}

/**
 * Evaluate a privileged administrative approval without applying the change.
 * Requests are bound to a distinct approver, explicit scope and short expiry.
 */
export function evaluateAdministrativeApproval({
  requesterId,
  approverId,
  scope,
  expiresAtMs,
  nowMs = Date.now(),
} = {}) {
  for (const [label, value] of Object.entries({ requesterId, approverId, scope })) {
    if (
      typeof value !== "string" ||
      value.trim().length === 0 ||
      value.length > 200 ||
      [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
    ) {
      throw new TypeError(`${label} must be a valid bounded identifier.`);
    }
  }
  if (!Number.isSafeInteger(expiresAtMs) || !Number.isSafeInteger(nowMs)) {
    throw new RangeError("Approval expiry and current time must be integer timestamps.");
  }
  const reasons = [];
  if (requesterId === approverId) reasons.push("separation_of_duties_required");
  if (expiresAtMs <= nowMs) reasons.push("approval_expired");
  if (expiresAtMs > nowMs + 24 * 60 * 60 * 1000) reasons.push("approval_expiry_too_far");
  return Object.freeze({
    allowed: reasons.length === 0,
    requesterId,
    approverId,
    scope,
    expiresAtMs,
    reasons: Object.freeze(reasons),
  });
}
