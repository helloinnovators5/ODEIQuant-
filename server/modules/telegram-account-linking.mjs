import { createHash, randomBytes, randomUUID } from "node:crypto";

const LINK_TOKEN_PREFIX = "odqlink_";
const LINK_TOKEN_BYTES = 32;
const LINK_TTL_MS = 10 * 60 * 1000;

function readOwnDataRecord(value, label, allowedKeys) {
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
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function requiredUuid(value, label) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw new TypeError(`${label} must be a UUID.`);
  }
  return value.toLowerCase();
}

function validNow(clock) {
  const value = clock();
  let nowMs;
  try {
    nowMs = Date.prototype.getTime.call(value);
  } catch {
    nowMs = Number.NaN;
  }
  if (!Number.isFinite(nowMs)) {
    throw new TypeError("clock must return a valid Date.");
  }
  return nowMs;
}

function digestToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function createTelegramAccountLinkService({ store, clock = () => new Date() } = {}) {
  if (!store || typeof store.createChallenge !== "function" || typeof store.consumeChallenge !== "function") {
    throw new TypeError("A durable Telegram account-link store is required.");
  }
  if (typeof clock !== "function") throw new TypeError("clock must be a function.");

  return Object.freeze({
    async createChallenge(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram link challenge options",
        new Set(["tenantId", "workspaceId", "adminUserId"]),
      );
      const tenantId = requiredUuid(options.tenantId, "tenantId");
      const workspaceId = requiredUuid(options.workspaceId, "workspaceId");
      const adminUserId = requiredUuid(options.adminUserId, "adminUserId");
      const nowMs = validNow(clock);
      const token = LINK_TOKEN_PREFIX + randomBytes(LINK_TOKEN_BYTES).toString("base64url");
      const expiresAtMs = nowMs + LINK_TTL_MS;
      const challengeId = randomUUID();
      const result = readOwnDataRecord(
        await store.createChallenge({
          challengeId,
          tokenDigest: digestToken(token),
          tenantId,
          workspaceId,
          adminUserId,
          createdAtMs: nowMs,
          expiresAtMs,
        }),
        "Telegram challenge creation result",
        new Set(["created", "reason", "challengeId"]),
      );
      if (typeof result.created !== "boolean") {
        throw new TypeError("Telegram challenge creation returned an invalid decision.");
      }
      if (!result.created) {
        const reason = result.reason ?? "membership_inactive";
        if (!["membership_inactive", "account_already_linked"].includes(reason)) {
          throw new TypeError("Telegram challenge creation returned an invalid reason.");
        }
        return Object.freeze({ created: false, reason });
      }
      if (result.challengeId !== undefined && result.challengeId !== challengeId) {
        throw new TypeError("Telegram challenge creation returned an unexpected challenge identifier.");
      }
      return Object.freeze({
        created: true,
        challengeId,
        token,
        expiresAt: new Date(expiresAtMs).toISOString(),
      });
    },

    async consumeChallenge(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram link consumption options",
        new Set(["token", "telegramUserId", "telegramUsername"]),
      );
      if (
        typeof options.token !== "string" ||
        !new RegExp(`^${LINK_TOKEN_PREFIX}[A-Za-z0-9_-]{43}$`).test(options.token)
      ) {
        throw new TypeError("A valid Telegram account-link token is required.");
      }
      if (typeof options.telegramUserId !== "string" || !/^[1-9][0-9]{0,19}$/.test(options.telegramUserId)) {
        throw new TypeError("telegramUserId must be a positive decimal identifier.");
      }
      let telegramUsername = null;
      if (options.telegramUsername !== undefined && options.telegramUsername !== null) {
        if (
          typeof options.telegramUsername !== "string" ||
          !/^[A-Za-z0-9_]{5,32}$/.test(options.telegramUsername)
        ) {
          throw new TypeError("telegramUsername must be a valid Telegram username.");
        }
        telegramUsername = options.telegramUsername;
      }
      const nowMs = validNow(clock);
      const result = readOwnDataRecord(
        await store.consumeChallenge({
          tokenDigest: digestToken(options.token),
          telegramUserId: options.telegramUserId,
          telegramUsername,
          consumedAtMs: nowMs,
        }),
        "Telegram challenge consumption result",
        new Set([
          "linked",
          "reason",
          "linkId",
          "tenantId",
          "workspaceId",
          "adminUserId",
          "telegramUserId",
          "telegramUsername",
          "linkedAt",
        ]),
      );
      if (typeof result.linked !== "boolean") {
        throw new TypeError("Telegram challenge consumption returned an invalid decision.");
      }
      if (
        !result.linked &&
        result.reason !== undefined &&
        !["invalid_expired_or_used_token", "account_already_linked"].includes(result.reason)
      ) {
        throw new TypeError("Telegram challenge consumption returned an invalid reason.");
      }
      if (!result.linked) {
        return Object.freeze({
          linked: false,
          ...(result.reason === undefined ? {} : { reason: result.reason }),
        });
      }
      const linkId = requiredUuid(result.linkId, "linkId");
      const tenantId = requiredUuid(result.tenantId, "linked tenantId");
      const workspaceId = requiredUuid(result.workspaceId, "linked workspaceId");
      const adminUserId = requiredUuid(result.adminUserId, "linked adminUserId");
      if (
        typeof result.telegramUserId !== "string" ||
        !/^[1-9][0-9]{0,19}$/.test(result.telegramUserId) ||
        result.telegramUserId !== options.telegramUserId
      ) {
        throw new TypeError("Telegram challenge consumption returned an inconsistent Telegram user.");
      }
      if (
        result.telegramUsername !== telegramUsername &&
        !(result.telegramUsername === null && telegramUsername === null)
      ) {
        throw new TypeError("Telegram challenge consumption returned an inconsistent Telegram username.");
      }
      if (
        typeof result.linkedAt !== "string" ||
        !Number.isFinite(new Date(result.linkedAt).getTime()) ||
        new Date(result.linkedAt).toISOString() !== result.linkedAt
      ) {
        throw new TypeError("Telegram challenge consumption returned an invalid linkedAt timestamp.");
      }
      return Object.freeze({
        linked: true,
        linkId,
        tenantId,
        workspaceId,
        adminUserId,
        telegramUserId: result.telegramUserId,
        telegramUsername: result.telegramUsername,
        linkedAt: result.linkedAt,
      });
    },
  });
}
