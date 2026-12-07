import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTION = /^[a-z][a-z0-9._:-]{1,127}$/;
const OUTCOMES = new Set(["success", "denied", "failure", "accepted"]);
const SENSITIVE_KEY =
  /(pass(word)?|secret|token|authorization|credential|private.?key|api.?key|cookie|session|dsn|connection.?string)/i;
const MAX_METADATA_BYTES = 8_192;

function sanitizeValue(value, depth, seen) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 500);
  if (typeof value === "number") return Number.isFinite(value) ? value : "[NON_FINITE]";
  if (typeof value !== "object") return "[UNSUPPORTED]";
  if (depth >= 4) return "[TRUNCATED]";
  if (seen.has(value)) return "[CIRCULAR]";

  if (Array.isArray(value)) {
    seen.add(value);
    const result = value.slice(0, 25).map((item) => sanitizeValue(item, depth + 1, seen));
    seen.delete(value);
    return result;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return "[UNSUPPORTED]";

  seen.add(value);
  const result = {};
  for (const [key, nested] of Object.entries(value).slice(0, 25)) {
    if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(key)) continue;
    result[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : sanitizeValue(nested, depth + 1, seen);
  }
  seen.delete(value);
  return result;
}

function validateInput(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new Error("Audit event input must be an object.");
  }
  const { actorId = null, action, targetReference, outcome, requestId = null, metadata = {} } = event;

  if (actorId !== null && (typeof actorId !== "string" || !UUID.test(actorId))) {
    throw new Error("Audit actor ID must be a UUID or null.");
  }
  if (typeof action !== "string" || !ACTION.test(action)) {
    throw new Error("Audit action is invalid.");
  }
  if (
    typeof targetReference !== "string" ||
    targetReference.length < 1 ||
    targetReference.length > 500 ||
    /[\u0000-\u001f]/.test(targetReference)
  ) {
    throw new Error("Audit target reference is invalid.");
  }
  if (!OUTCOMES.has(outcome)) {
    throw new Error("Audit outcome is invalid.");
  }
  if (
    requestId !== null &&
    (typeof requestId !== "string" ||
      requestId.length < 1 ||
      requestId.length > 128 ||
      !/^[a-zA-Z0-9._:-]+$/.test(requestId))
  ) {
    throw new Error("Audit request ID is invalid.");
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("Audit metadata must be an object.");
  }

  const safeMetadata = sanitizeValue(metadata, 0, new WeakSet());
  if (Buffer.byteLength(JSON.stringify(safeMetadata), "utf8") > MAX_METADATA_BYTES) {
    throw new Error("Audit metadata exceeds the permitted size.");
  }

  return { actorId, action, targetReference, outcome, requestId, safeMetadata };
}

async function insertPreparedAuditEvent(client, input) {
  const result = await client.query(
    `INSERT INTO control_plane.audit_events
       (id, actor_id, action, target_reference, outcome, request_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, occurred_at`,
    [
      randomUUID(),
      input.actorId,
      input.action,
      input.targetReference,
      input.outcome,
      input.requestId,
      JSON.stringify(input.safeMetadata),
    ],
  );
  const row = result.rows[0];
  if (!row?.id || !row?.occurred_at) {
    throw new Error("Audit insert returned no persisted event.");
  }
  return {
    auditEventId: row.id,
    occurredAt: new Date(row.occurred_at).toISOString(),
  };
}

/**
 * Append an audit event using a caller-owned transaction client. The caller
 * controls COMMIT/ROLLBACK so audit and the associated business mutation are atomic.
 */
export async function insertPostgresAuditEvent(client, event) {
  if (!client || typeof client.query !== "function") {
    throw new Error("A PostgreSQL transaction client with query() is required.");
  }
  const input = validateInput(event);
  try {
    return await insertPreparedAuditEvent(client, input);
  } catch {
    throw new Error("Audit event persistence failed.");
  }
}

export function createPostgresAuditWriter(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  return {
    async write(event) {
      const input = validateInput(event);
      let client;
      try {
        client = await pool.connect();
        return await insertPreparedAuditEvent(client, input);
      } catch {
        throw new Error("Audit event persistence failed.");
      } finally {
        client?.release();
      }
    },
  };
}
