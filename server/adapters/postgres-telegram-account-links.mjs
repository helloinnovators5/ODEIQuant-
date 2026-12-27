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

function requiredTimestamp(value, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 8_640_000_000_000_000) {
    throw new RangeError(`${label} must be a valid non-negative timestamp.`);
  }
  return value;
}

function telegramIdentity(value, label, maximum = 32) {
  if (typeof value !== "string" || value.length < 1 || value.length > maximum) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

/**
 * PostgreSQL persistence for one-time Telegram account-link challenges.
 * Raw tokens never reach this adapter; only SHA-256 digests are stored.
 */
export function createPostgresTelegramAccountLinkStore(pool) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL pool is required.");
  }

  return Object.freeze({
    async createChallenge(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram challenge persistence options",
        new Set([
          "challengeId",
          "tokenDigest",
          "tenantId",
          "workspaceId",
          "adminUserId",
          "createdAtMs",
          "expiresAtMs",
        ]),
      );
      const challengeId = requiredUuid(options.challengeId, "challengeId");
      if (typeof options.tokenDigest !== "string" || !/^[a-f0-9]{64}$/.test(options.tokenDigest)) {
        throw new TypeError("tokenDigest must be a SHA-256 hex digest.");
      }
      const tenantId = requiredUuid(options.tenantId, "tenantId");
      const workspaceId = requiredUuid(options.workspaceId, "workspaceId");
      const adminUserId = requiredUuid(options.adminUserId, "adminUserId");
      const createdAtMs = requiredTimestamp(options.createdAtMs, "createdAtMs");
      const expiresAtMs = requiredTimestamp(options.expiresAtMs, "expiresAtMs");
      if (expiresAtMs <= createdAtMs) throw new RangeError("expiresAtMs must be after createdAtMs.");

      const client = await pool.connect();
      let open = false;
      try {
        await client.query("BEGIN");
        open = true;
        const membership = await client.query(
          `SELECT membership.admin_user_id
             FROM control_plane.tenant_workspace_memberships AS membership
             JOIN control_plane.admin_users AS member
               ON member.id = membership.admin_user_id
              AND member.active = TRUE
            WHERE membership.tenant_id::text = $1
              AND membership.workspace_id::text = $2
              AND membership.admin_user_id = $3
              AND membership.state = 'active'
            FOR UPDATE OF membership`,
          [tenantId, workspaceId, adminUserId],
        );
        if (membership.rows.length === 0) {
          await client.query("ROLLBACK");
          open = false;
          return Object.freeze({ created: false, reason: "membership_inactive" });
        }
        const existingLink = await client.query(
          `SELECT id
             FROM control_plane.telegram_account_link_challenges
            WHERE tenant_id = $1
              AND workspace_id = $2
              AND admin_user_id = $3
              AND telegram_user_id IS NOT NULL
              AND revoked_at IS NULL
            LIMIT 1
            FOR UPDATE`,
          [tenantId, workspaceId, adminUserId],
        );
        if (existingLink.rows.length > 0) {
          await client.query("ROLLBACK");
          open = false;
          return Object.freeze({ created: false, reason: "account_already_linked" });
        }
        await client.query(
          `UPDATE control_plane.telegram_account_link_challenges
              SET revoked_at = to_timestamp($4 / 1000.0)
            WHERE tenant_id = $1
              AND workspace_id = $2
              AND admin_user_id = $3
              AND consumed_at IS NULL
              AND revoked_at IS NULL`,
          [tenantId, workspaceId, adminUserId, createdAtMs],
        );
        await client.query(
          `INSERT INTO control_plane.telegram_account_link_challenges
             (id, tenant_id, workspace_id, admin_user_id, token_digest, expires_at, created_at)
           VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), to_timestamp($7 / 1000.0))`,
          [challengeId, tenantId, workspaceId, adminUserId, options.tokenDigest, expiresAtMs, createdAtMs],
        );
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ created: true, challengeId });
      } catch (error) {
        if (open) await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async consumeChallenge(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram challenge consumption options",
        new Set(["tokenDigest", "telegramUserId", "telegramUsername", "consumedAtMs"]),
      );
      if (typeof options.tokenDigest !== "string" || !/^[a-f0-9]{64}$/.test(options.tokenDigest)) {
        throw new TypeError("tokenDigest must be a SHA-256 hex digest.");
      }
      const telegramUserId = telegramIdentity(options.telegramUserId, "telegramUserId", 20);
      if (!/^[1-9][0-9]{0,19}$/.test(telegramUserId)) {
        throw new TypeError("telegramUserId must be a positive decimal identifier.");
      }
      const telegramUsername =
        options.telegramUsername === null
          ? null
          : telegramIdentity(options.telegramUsername, "telegramUsername");
      if (telegramUsername !== null && !/^[A-Za-z0-9_]{5,32}$/.test(telegramUsername)) {
        throw new TypeError("telegramUsername is invalid.");
      }
      const consumedAtMs = requiredTimestamp(options.consumedAtMs, "consumedAtMs");
      try {
        const result = await pool.query(
          `WITH active_membership AS (
             SELECT membership.admin_user_id,
                    membership.tenant_id::text AS tenant_id,
                    membership.workspace_id::text AS workspace_id
               FROM control_plane.telegram_account_link_challenges AS pending
               JOIN control_plane.tenant_workspace_memberships AS membership
                 ON membership.admin_user_id = pending.admin_user_id
                AND membership.tenant_id::text = pending.tenant_id
                AND membership.workspace_id::text = pending.workspace_id
               JOIN control_plane.admin_users AS member
                 ON member.id = membership.admin_user_id
                AND member.active = TRUE
              WHERE pending.token_digest = $1
                AND pending.consumed_at IS NULL
                AND pending.revoked_at IS NULL
                AND pending.expires_at > to_timestamp($4 / 1000.0)
                AND membership.state = 'active'
              FOR UPDATE OF membership, member
           )
           UPDATE control_plane.telegram_account_link_challenges AS challenge
              SET telegram_user_id = $2,
                  telegram_username = $3,
                  consumed_at = to_timestamp($4 / 1000.0),
                  linked_at = to_timestamp($4 / 1000.0)
             FROM active_membership
            WHERE challenge.token_digest = $1
              AND challenge.admin_user_id = active_membership.admin_user_id
              AND challenge.tenant_id = active_membership.tenant_id
              AND challenge.workspace_id = active_membership.workspace_id
              AND challenge.consumed_at IS NULL
              AND challenge.revoked_at IS NULL
              AND challenge.expires_at > to_timestamp($4 / 1000.0)
            RETURNING challenge.id, challenge.tenant_id, challenge.workspace_id, challenge.admin_user_id,
                      challenge.telegram_user_id, challenge.telegram_username, challenge.linked_at`,
          [options.tokenDigest, telegramUserId, telegramUsername, consumedAtMs],
        );
        const row = result.rows[0];
        if (!row) return Object.freeze({ linked: false, reason: "invalid_expired_or_used_token" });
        return Object.freeze({
          linked: true,
          linkId: row.id,
          tenantId: row.tenant_id,
          workspaceId: row.workspace_id,
          adminUserId: row.admin_user_id,
          telegramUserId: row.telegram_user_id,
          telegramUsername: row.telegram_username,
          linkedAt: new Date(row.linked_at).toISOString(),
        });
      } catch (error) {
        if (error?.code === "23505") {
          return Object.freeze({ linked: false, reason: "account_already_linked" });
        }
        throw error;
      }
    },

    async getLinkedAccount(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram linked-account lookup options",
        new Set(["tenantId", "workspaceId", "adminUserId"]),
      );
      const tenant = requiredUuid(options.tenantId, "tenantId");
      const workspace = requiredUuid(options.workspaceId, "workspaceId");
      const admin = requiredUuid(options.adminUserId, "adminUserId");
      const result = await pool.query(
        `SELECT id, telegram_user_id, telegram_username, linked_at
           FROM control_plane.telegram_account_link_challenges
          WHERE tenant_id = $1
            AND workspace_id = $2
            AND admin_user_id = $3
            AND telegram_user_id IS NOT NULL
            AND revoked_at IS NULL
          ORDER BY linked_at DESC
          LIMIT 1`,
        [tenant, workspace, admin],
      );
      const row = result.rows[0];
      return row
        ? Object.freeze({
            linked: true,
            linkId: row.id,
            telegramUserId: row.telegram_user_id,
            telegramUsername: row.telegram_username,
            linkedAt: new Date(row.linked_at).toISOString(),
          })
        : Object.freeze({ linked: false });
    },

    async unlinkAccount(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Telegram account unlink options",
        new Set(["tenantId", "workspaceId", "adminUserId", "nowMs"]),
      );
      const tenant = requiredUuid(options.tenantId, "tenantId");
      const workspace = requiredUuid(options.workspaceId, "workspaceId");
      const admin = requiredUuid(options.adminUserId, "adminUserId");
      const now = requiredTimestamp(options.nowMs, "nowMs");
      const result = await pool.query(
        `UPDATE control_plane.telegram_account_link_challenges
            SET revoked_at = COALESCE(revoked_at, to_timestamp($4 / 1000.0))
          WHERE tenant_id = $1
            AND workspace_id = $2
            AND admin_user_id = $3
            AND telegram_user_id IS NOT NULL
            AND revoked_at IS NULL
          RETURNING id`,
        [tenant, workspace, admin, now],
      );
      return Object.freeze({ unlinked: result.rows.length > 0 });
    },
  });
}
