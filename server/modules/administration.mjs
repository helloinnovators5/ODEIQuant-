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
  if (typeof targetUserId !== "string" || targetUserId.length === 0) {
    throw new TypeError("A target user identifier is required.");
  }
  const privileged = PRIVILEGED_ROLES.has(targetRole);
  const reasons = [];
  if (!privileged && actorRole !== "workspace_admin" && actorRole !== "tenant_owner") {
    reasons.push("admin_required");
  }
  return Object.freeze({
    allowed: reasons.length === 0,
    targetRole,
    targetUserId,
    requiresApproval: reasons.length === 0 ? privileged || actorRole !== "tenant_owner" : true,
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
  return Object.freeze({
    valid: violations.length === 0,
    violations: Object.freeze(violations.map((violation) => Object.freeze(violation))),
  });
}
