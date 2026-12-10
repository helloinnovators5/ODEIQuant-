import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENT_TYPE = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){1,7}$/;
const AGGREGATE_TYPE = /^[A-Z][A-Za-z0-9]{1,63}$/;
const MAX_EVENT_BYTES = 64 * 1024;
const MEMBERSHIP_ROLES = new Set([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);
const trustedContexts = new WeakSet();
const trustedEvents = new WeakSet();

function canonicalizeJsonValue(value, depth = 0) {
  if (depth > 32) throw new RangeError("Event payload nesting exceeds 32 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Event payload numbers must be finite.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new TypeError("Event payload arrays must use the standard array prototype.");
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key !== "string")) {
      throw new TypeError("Event payload arrays cannot contain symbol properties.");
    }
    if (
      ownKeys.some(
        (key) =>
          key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length || String(Number(key)) !== key),
      )
    ) {
      throw new TypeError("Event payload arrays cannot contain extra properties.");
    }
    const entries = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Event payload arrays must be dense data arrays without accessors.");
      }
      entries.push(canonicalizeJsonValue(descriptor.value, depth + 1));
    }
    return `[${entries.join(",")}]`;
  }
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("Event payload must contain only plain JSON values.");
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string")) {
    throw new TypeError("Event payload cannot contain symbol keys.");
  }
  if (ownKeys.some((key) => ["__proto__", "prototype", "constructor"].includes(key))) {
    throw new TypeError("Event payload contains a forbidden object key.");
  }
  const entries = ownKeys.sort().map((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Event payload objects must contain enumerable data properties only.");
    }
    return `${JSON.stringify(key)}:${canonicalizeJsonValue(descriptor.value, depth + 1)}`;
  });
  return `{${entries.join(",")}}`;
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function requireUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a valid UUID.`);
  }
  return value.toLowerCase();
}

/**
 * Build an immutable tenant/workspace context exclusively from a verified
 * principal. Tenant and workspace identifiers are never accepted from an
 * untrusted request body or query string. When membership is supplied, its
 * database-derived identity is preserved for downstream audit and policy
 * evaluation; callers must still revalidate membership for each request.
 */
export function createCoreRequestContext({
  principal,
  membership,
  requestId = randomUUID(),
  now = () => new Date(),
} = {}) {
  if (!principal || typeof principal !== "object" || Array.isArray(principal)) {
    throw new TypeError("A verified principal is required.");
  }
  const actorId = requireUuid(principal.adminUserId, "principal.adminUserId");
  const tenantId = requireUuid(principal.tenantId, "principal.tenantId");
  const workspaceId = requireUuid(principal.workspaceId, "principal.workspaceId");
  const correlationId = requireUuid(requestId, "requestId");
  const instant = now();
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime())) {
    throw new TypeError("The request clock must return a valid Date.");
  }

  let membershipFields = {};
  if (membership !== undefined) {
    const membershipId = requireUuid(membership?.membershipId, "membership.membershipId");
    if (
      requireUuid(membership?.adminUserId, "membership.adminUserId") !== actorId ||
      requireUuid(membership?.tenantId, "membership.tenantId") !== tenantId ||
      requireUuid(membership?.workspaceId, "membership.workspaceId") !== workspaceId ||
      !MEMBERSHIP_ROLES.has(membership?.role)
    ) {
      throw new TypeError("Database-derived membership does not match the request context.");
    }
    membershipFields = { membershipId, role: membership.role };
  }

  const context = Object.freeze({
    actorId,
    tenantId,
    workspaceId,
    ...membershipFields,
    correlationId,
    receivedAt: instant.toISOString(),
  });
  trustedContexts.add(context);
  return context;
}

/**
 * Attach a fresh, branded tenant context to an authenticated request.
 * The selected workspace comes only from trusted session state; membership,
 * tenant and role are re-resolved from the database on every invocation.
 */
export async function attachCoreRequestContext(request, principal, resolveTenantWorkspace) {
  if (!request || typeof request !== "object") {
    throw new TypeError("An HTTP request object is required.");
  }
  if (
    !principal ||
    typeof principal !== "object" ||
    Array.isArray(principal) ||
    principal.selectedWorkspaceId === null ||
    principal.selectedWorkspaceId === undefined
  ) {
    request.coreContext = null;
    return null;
  }
  // Clear prior authorization state before asynchronous membership revalidation.
  // Resolver failure must not leave a stale trusted context on a reused request.
  request.coreContext = null;
  const context = await createCoreRequestContextForWorkspace({
    principal,
    workspaceId: principal.selectedWorkspaceId,
    resolveTenantWorkspace,
  });
  request.coreContext = context;
  return context;
}

/** Require a request context that was branded by the verified membership resolver. */
export function requireCoreRequestContext(request) {
  const context = request?.coreContext;
  if (!context || typeof context !== "object" || !trustedContexts.has(context)) {
    throw new Error("A database-verified tenant/workspace request context is required.");
  }
  return context;
}

/**
 * Construct a versioned, tenant-bound event envelope. The envelope is
 * immutable and payload size is bounded before an event can reach an adapter.
 */
export function createCoreDomainEvent({
  context,
  type,
  aggregateType,
  aggregateId,
  payload,
  eventId = randomUUID(),
  occurredAt = new Date(),
  version = 1,
} = {}) {
  if (
    !context ||
    typeof context !== "object" ||
    !trustedContexts.has(context) ||
    !UUID.test(context.actorId ?? "") ||
    !UUID.test(context.tenantId ?? "") ||
    !UUID.test(context.workspaceId ?? "") ||
    !UUID.test(context.correlationId ?? "")
  ) {
    throw new TypeError("A validated core request context is required.");
  }
  if (typeof type !== "string" || !EVENT_TYPE.test(type) || type.length > 96) {
    throw new TypeError("Event type is invalid.");
  }
  if (typeof aggregateType !== "string" || !AGGREGATE_TYPE.test(aggregateType)) {
    throw new TypeError("Aggregate type is invalid.");
  }
  const normalizedAggregateId = requireUuid(aggregateId, "aggregateId");
  const normalizedEventId = requireUuid(eventId, "eventId");
  if (!Number.isSafeInteger(version) || version < 1 || version > 1_000) {
    throw new RangeError("Event version must be a positive safe integer.");
  }
  if (!(occurredAt instanceof Date) || !Number.isFinite(occurredAt.getTime())) {
    throw new TypeError("Event timestamp must be a valid Date.");
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    Object.getPrototypeOf(payload) !== Object.prototype
  ) {
    throw new TypeError("Event payload must be a plain object.");
  }

  const serialized = canonicalizeJsonValue(payload);
  if (Buffer.byteLength(serialized, "utf8") > MAX_EVENT_BYTES) {
    throw new RangeError("Event payload exceeds the 64 KiB limit.");
  }
  const safePayload = JSON.parse(serialized);
  const event = Object.freeze({
    eventId: normalizedEventId,
    type,
    version,
    aggregateType,
    aggregateId: normalizedAggregateId,
    tenantId: context.tenantId,
    workspaceId: context.workspaceId,
    actorId: context.actorId,
    ...(context.membershipId ? { membershipId: context.membershipId } : {}),
    correlationId: context.correlationId,
    occurredAt: occurredAt.toISOString(),
    payload: deepFreeze(safePayload),
  });
  trustedEvents.add(event);
  return event;
}

/**
 * Persist a branded core event through the runtime's tenant-scoped event store.
 * The event must originate here and match the database-verified request context.
 */
export async function appendCoreDomainEvent({ context, event, eventStore } = {}) {
  if (
    !context ||
    !event ||
    !trustedContexts.has(context) ||
    !trustedEvents.has(event) ||
    event.tenantId !== context.tenantId ||
    event.workspaceId !== context.workspaceId ||
    event.actorId !== context.actorId ||
    event.correlationId !== context.correlationId ||
    event.membershipId !== context.membershipId
  ) {
    throw new Error("Only a trusted event matching the verified request context can be persisted.");
  }
  if (!eventStore || typeof eventStore.append !== "function") {
    throw new TypeError("A configured core domain event store is required.");
  }
  return eventStore.append(event);
}

/** Enforce tenant/workspace ownership before invoking a domain handler. */
export async function dispatchTenantScopedEvent({ context, event, handler } = {}) {
  if (typeof handler !== "function") throw new TypeError("A domain event handler is required.");
  if (!context || !event || !trustedContexts.has(context) || !trustedEvents.has(event)) {
    throw new Error("Cross-tenant dispatch requires a trusted request context and event.");
  }
  if (
    event.tenantId !== context.tenantId ||
    event.workspaceId !== context.workspaceId ||
    event.membershipId !== context.membershipId
  ) {
    throw new Error("Cross-tenant or cross-workspace event dispatch is not permitted.");
  }
  if (event.actorId !== context.actorId || event.correlationId !== context.correlationId) {
    throw new Error("Event dispatch requires the exact originating request context.");
  }
  return handler(event);
}

/**
 * Resolve a trusted principal's explicitly selected workspace before creating
 * a branded core context. The selector must come from trusted session state;
 * membership and tenant identity are always revalidated by the resolver.
 */
export async function createCoreRequestContextForWorkspace({
  principal,
  workspaceId,
  resolveTenantWorkspace,
  requestId = randomUUID(),
  now = () => new Date(),
} = {}) {
  if (!principal || typeof principal !== "object" || Array.isArray(principal)) {
    throw new TypeError("A verified administrator principal is required.");
  }
  const adminUserId = requireUuid(principal.adminUserId, "principal.adminUserId");
  if (typeof resolveTenantWorkspace !== "function") {
    throw new TypeError("A tenant/workspace membership resolver is required.");
  }
  const normalizedWorkspaceId = requireUuid(workspaceId, "workspaceId");
  const membershipPrincipal = { ...principal, adminUserId };
  const membership = await resolveTenantWorkspace(membershipPrincipal, normalizedWorkspaceId);
  if (!membership) return null;
  let membershipAdminUserId;
  let membershipTenantId;
  let membershipWorkspaceId;
  let membershipId;
  try {
    membershipAdminUserId = requireUuid(membership.adminUserId, "membership.adminUserId");
    membershipTenantId = requireUuid(membership.tenantId, "membership.tenantId");
    membershipWorkspaceId = requireUuid(membership.workspaceId, "membership.workspaceId");
    membershipId = requireUuid(membership.membershipId, "membership.membershipId");
  } catch {
    throw new Error("Tenant/workspace membership resolver returned an invalid identity binding.");
  }
  if (
    membershipAdminUserId !== adminUserId ||
    membershipWorkspaceId !== normalizedWorkspaceId ||
    !MEMBERSHIP_ROLES.has(membership.role)
  ) {
    throw new Error("Tenant/workspace membership resolver returned an invalid identity binding.");
  }
  return createCoreRequestContext({
    principal: {
      adminUserId: principal.adminUserId,
      tenantId: membershipTenantId,
      workspaceId: membershipWorkspaceId,
    },
    membership: {
      ...membership,
      adminUserId: membershipAdminUserId,
      tenantId: membershipTenantId,
      workspaceId: membershipWorkspaceId,
      membershipId,
    },
    requestId,
    now,
  });
}
