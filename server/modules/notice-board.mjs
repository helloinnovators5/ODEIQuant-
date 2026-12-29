const STATUSES = new Set(["draft", "scheduled", "published", "expired", "archived"]);
const AUDIENCE_TYPES = new Set(["all", "roles", "users", "workspaces"]);

function readOwnDataRecord(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readNoticeAudience(value, label) {
  const audience = readOwnDataRecord(value, label);
  if (Object.keys(audience).some((key) => !["type", "ids"].includes(key))) {
    throw new TypeError(`${label} contains unsupported properties.`);
  }
  return audience;
}

function requiredString(value, name, maxLength) {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    throw new TypeError(`${name} must be a non-empty string of at most ${maxLength} characters.`);
  }
  return value.trim();
}

function parseDate(value, name) {
  if (value == null) return null;
  let date;
  if (typeof value === "string" || typeof value === "number") {
    date = new Date(value);
  } else {
    let timestamp;
    try {
      timestamp = Date.prototype.getTime.call(value);
    } catch {
      throw new TypeError(`${name} must be a string, numeric timestamp or Date instance.`);
    }
    date = new Date(timestamp);
  }
  if (!Number.isFinite(date.getTime())) {
    throw new TypeError(`${name} must be a valid date.`);
  }
  return date.toISOString();
}

function uniqueStrings(values, name, maxItems = 1000) {
  if (!Array.isArray(values) || values.length > maxItems) {
    throw new TypeError(`${name} must be an array of at most ${maxItems} items.`);
  }
  const keys = Reflect.ownKeys(values);
  if (
    keys.length !== values.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!Number.isSafeInteger(Number(key)) ||
            Number(key) < 0 ||
            Number(key) >= values.length ||
            String(Number(key)) !== key ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(values, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${name} must be dense and contain only data properties.`);
  }
  const normalized = [];
  for (let index = 0; index < values.length; index += 1) {
    normalized.push(requiredString(Object.getOwnPropertyDescriptor(values, String(index))?.value, name, 128));
  }
  return Object.freeze([...new Set(normalized)]);
}

/**
 * Validate and normalize a tenant/workspace-scoped notice draft.
 * Persistence, authorization and delivery are deliberately owned by adapters/workflows.
 */
export function createNoticeDraft(input = {}) {
  input = readOwnDataRecord(input, "notice draft");
  const tenantId = requiredString(input.tenantId, "tenantId", 128);
  const workspaceId = requiredString(input.workspaceId, "workspaceId", 128);
  const title = requiredString(input.title, "title", 180);
  const body = requiredString(input.body, "body", 20_000);
  const audience = input.audience ? readNoticeAudience(input.audience, "notice audience") : { type: "all" };

  if (!AUDIENCE_TYPES.has(audience.type)) {
    throw new TypeError("audience.type is unsupported.");
  }

  const isTargetedAudience = ["roles", "users", "workspaces"].includes(audience.type);
  const ids = isTargetedAudience ? uniqueStrings(audience.ids, "audience.ids") : Object.freeze([]);

  if (audience.type !== "all" && ids.length === 0) {
    throw new TypeError("Targeted audiences require at least one id.");
  }

  const publishAt = parseDate(input.publishAt, "publishAt");
  const expiresAt = parseDate(input.expiresAt, "expiresAt");

  if (publishAt && expiresAt && new Date(expiresAt) <= new Date(publishAt)) {
    throw new RangeError("expiresAt must be later than publishAt.");
  }

  const now = parseDate(input.now ?? Date.now(), "now");
  const status = publishAt && new Date(publishAt) > new Date(now) ? "scheduled" : "draft";

  return Object.freeze({
    tenantId,
    workspaceId,
    title,
    body,
    summary: typeof input.summary === "string" ? input.summary.slice(0, 500) : "",
    category: typeof input.category === "string" ? input.category.slice(0, 64) : "general",
    audience: Object.freeze({ type: audience.type, ids }),
    publishAt,
    expiresAt,
    pinned: input.pinned === true,
    requiresAcknowledgement: input.requiresAcknowledgement === true,
    status,
    createdBy: requiredString(input.createdBy, "createdBy", 128),
  });
}

/** Resolve lifecycle status at a supplied clock instant without mutating stored data. */
export function resolveNoticeStatus(notice, now = Date.now()) {
  notice = readOwnDataRecord(notice, "notice");
  if (!STATUSES.has(notice.status)) {
    throw new TypeError("A notice with a valid status is required.");
  }

  const normalizedNow = parseDate(now, "now");
  if (normalizedNow === null) {
    throw new TypeError("now must be a valid date or timestamp.");
  }
  const instant = new Date(normalizedNow).getTime();

  if (notice.status === "archived" || notice.status === "draft") {
    return notice.status;
  }
  const expiresAt = parseDate(notice.expiresAt, "notice.expiresAt");
  const publishAt = parseDate(notice.publishAt, "notice.publishAt");
  if (expiresAt && instant >= new Date(expiresAt).getTime()) {
    return "expired";
  }
  if (publishAt && instant < new Date(publishAt).getTime()) {
    return "scheduled";
  }
  return "published";
}

/** Audience matching is explicit and fail-closed for missing membership context. */
export function canViewNotice(notice, viewer, now = Date.now()) {
  if (!notice || !viewer) return false;
  try {
    notice = readOwnDataRecord(notice, "notice");
    viewer = readOwnDataRecord(viewer, "notice viewer");
  } catch {
    return false;
  }
  try {
    if (resolveNoticeStatus(notice, now) !== "published") return false;
  } catch {
    // Malformed persisted lifecycle fields or an invalid clock must never grant visibility.
    return false;
  }
  if (notice.tenantId !== viewer.tenantId || notice.workspaceId !== viewer.workspaceId) {
    return false;
  }

  let audience;
  try {
    audience = notice.audience
      ? readNoticeAudience(notice.audience, "notice audience")
      : { type: "all", ids: [] };
  } catch {
    return false;
  }
  if (audience.type === "all") return true;
  if (!AUDIENCE_TYPES.has(audience.type)) return false;
  let audienceIds;
  try {
    audienceIds = uniqueStrings(audience.ids, "audience.ids");
  } catch {
    return false;
  }
  if (audience.type === "roles") {
    try {
      return uniqueStrings(viewer.roles, "viewer.roles").some((role) => audienceIds.includes(role));
    } catch {
      return false;
    }
  }
  if (audience.type === "users") return audienceIds.includes(viewer.userId);
  if (audience.type === "workspaces") return audienceIds.includes(viewer.workspaceId);
  return false;
}

/** Stable acknowledgement identity allows idempotent read receipts. */
export function createNoticeAcknowledgement(input = {}) {
  const {
    noticeId,
    tenantId,
    workspaceId,
    userId,
    acknowledgedAt = new Date().toISOString(),
  } = readOwnDataRecord(input, "notice acknowledgement");
  return Object.freeze({
    noticeId: requiredString(noticeId, "noticeId", 128),
    tenantId: requiredString(tenantId, "tenantId", 128),
    workspaceId: requiredString(workspaceId, "workspaceId", 128),
    userId: requiredString(userId, "userId", 128),
    acknowledgedAt: parseDate(acknowledgedAt, "acknowledgedAt"),
  });
}

function readDenseArray(value, label) {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} must be an array.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= value.length ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain only data properties.`);
  }
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    result.push(Object.getOwnPropertyDescriptor(value, String(index)).value);
  }
  return result;
}

/**
 * Validate the durable lifecycle worker's committed batch result before reporting it.
 * Counts must reconcile exactly with the returned transition records.
 */
export function validateNoticeLifecycleBatchResult(input, { limit = 500 } = {}) {
  const result = readOwnDataRecord(input, "notice lifecycle batch result");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
    throw new RangeError("limit must be 1 to 500.");
  }
  for (const key of ["processedCount", "publishedCount", "expiredCount"]) {
    if (!Number.isSafeInteger(result[key]) || result[key] < 0 || result[key] > limit) {
      throw new TypeError(`${key} must be a non-negative safe integer within the batch limit.`);
    }
  }
  const transitions = readDenseArray(result.transitions, "notice lifecycle transitions").map(
    (transition, index) => readOwnDataRecord(transition, `notice lifecycle transition ${index}`),
  );
  const publishedCount = transitions.filter((item) => item.status === "published").length;
  const expiredCount = transitions.filter((item) => item.status === "expired").length;
  if (
    transitions.length !== result.processedCount ||
    publishedCount !== result.publishedCount ||
    expiredCount !== result.expiredCount ||
    publishedCount + expiredCount !== result.processedCount
  ) {
    throw new TypeError("Notice lifecycle batch counts do not reconcile with its transitions.");
  }
  return Object.freeze({ processedCount: result.processedCount, publishedCount, expiredCount });
}

/** Deterministic ordering: pinned first, then newest publication time. */
export function sortNoticesForFeed(notices = []) {
  const safeNotices = readDenseArray(notices, "notices").map((notice, index) =>
    readOwnDataRecord(notice, `notice feed item ${index}`),
  );
  const ordered = safeNotices.map((notice, index) => {
    const timestamp = parseDate(
      notice.publishAt ?? notice.createdAt ?? 0,
      `notice feed item ${index} timestamp`,
    );
    return {
      notice,
      pinned: notice.pinned === true,
      timestampMs: new Date(timestamp).getTime(),
    };
  });

  ordered.sort((a, b) => {
    const pinOrder = Number(b.pinned) - Number(a.pinned);
    if (pinOrder !== 0) return pinOrder;
    return b.timestampMs - a.timestampMs;
  });

  return ordered.map(({ notice }) => notice);
}
