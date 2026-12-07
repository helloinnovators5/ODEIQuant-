import { createHash } from "node:crypto";
import { isTrustedCoreDomainEvent } from "../modules/core-context.mjs";

function eventPayloadHash(payload) {
  return createHash("sha256").update(JSON.stringify(payload), "utf8").digest("hex");
}

function matchesPersistedEvent(row, event, payloadHash) {
  return row.event_type === event.type
    && Number(row.event_version) === event.version
    && row.aggregate_type === event.aggregateType
    && row.aggregate_id === event.aggregateId
    && row.tenant_id === event.tenantId
    && row.workspace_id === event.workspaceId
    && row.actor_id === event.actorId
    && row.membership_id === event.membershipId
    && row.correlation_id === event.correlationId
    && new Date(row.occurred_at).toISOString() === event.occurredAt
    && row.payload_sha256 === payloadHash;
}

/**
 * Persist only domain events branded by core-context. A new event is inserted
 * only while the actor's membership, tenant, workspace and admin account are
 * active. Event IDs are idempotency keys; replay with different content fails.
 */
export function createPostgresCoreDomainEventStore(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new TypeError("A PostgreSQL pool is required for the core domain event store.");
  }

  return Object.freeze({
    async append(event) {
      if (!isTrustedCoreDomainEvent(event)) {
        throw new TypeError("A trusted immutable core domain event is required.");
      }
      if (!event.membershipId) {
        throw new TypeError("A database-verified membership is required for persistent tenant events.");
      }
      const payload = JSON.stringify(event.payload);
      const payloadHash = eventPayloadHash(event.payload);
      const client = await pool.connect();
      let transactionOpen = false;
      try {
        await client.query("BEGIN");
        transactionOpen = true;
        const inserted = await client.query(
          `INSERT INTO control_plane.domain_events (
             event_id, event_type, event_version, aggregate_type, aggregate_id,
             tenant_id, workspace_id, actor_id, membership_id, correlation_id,
             occurred_at, payload, payload_sha256
           )
           SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13
             FROM control_plane.tenant_workspace_memberships AS membership
             INNER JOIN control_plane.tenants AS tenant
               ON tenant.id = membership.tenant_id AND tenant.state = 'active'
             INNER JOIN control_plane.workspaces AS workspace
               ON workspace.id = membership.workspace_id
              AND workspace.tenant_id = membership.tenant_id
              AND workspace.state = 'active'
             INNER JOIN control_plane.admin_users AS administrator
               ON administrator.id = membership.admin_user_id AND administrator.active = TRUE
            WHERE membership.id = $9
              AND membership.admin_user_id = $8
              AND membership.tenant_id = $6
              AND membership.workspace_id = $7
              AND membership.state = 'active'
           ON CONFLICT (event_id) DO NOTHING
           RETURNING event_id`,
          [
            event.eventId, event.type, event.version, event.aggregateType,
            event.aggregateId, event.tenantId, event.workspaceId, event.actorId,
            event.membershipId, event.correlationId, event.occurredAt, payload, payloadHash,
          ],
        );
        if (inserted.rowCount === 1) {
          await client.query("COMMIT");
          transactionOpen = false;
          return Object.freeze({ eventId: event.eventId, persisted: true, duplicate: false });
        }

        const existing = await client.query(
          `SELECT event_type, event_version, aggregate_type, aggregate_id,
                  tenant_id, workspace_id, actor_id, membership_id,
                  correlation_id, occurred_at, payload_sha256
             FROM control_plane.domain_events
            WHERE event_id = $1
            FOR SHARE`,
          [event.eventId],
        );
        if (existing.rowCount !== 1) {
          throw new Error("Active membership is required to persist a tenant domain event.");
        }
        if (!matchesPersistedEvent(existing.rows[0], event, payloadHash)) {
          throw new Error("Domain event idempotency key was reused with different content.");
        }
        await client.query("COMMIT");
        transactionOpen = false;
        return Object.freeze({ eventId: event.eventId, persisted: false, duplicate: true });
      } catch {
        if (transactionOpen) {
          try { await client.query("ROLLBACK"); } catch { /* preserve sanitized failure */ }
        }
        throw new Error("Core domain event persistence failed.");
      } finally {
        client.release();
      }
    },
  });
}
