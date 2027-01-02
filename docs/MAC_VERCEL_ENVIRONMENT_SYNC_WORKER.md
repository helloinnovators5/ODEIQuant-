# MAC Vercel sync — MongoDB-native migration addendum (1 January 2027)

## MongoDB job lease fencing — 2 January 2027

The MongoDB MAC operation-job primitive now issues a fresh opaque lease token on every atomic claim/reclaim. Lease renewal and completion both require the current worker identity **and** the current token, and also require the lease to remain unexpired. A worker holding a stale token cannot renew or complete a job after another worker has reclaimed it, including when a worker identity is accidentally reused. Replica-set integration coverage advances the clock past expiry, reclaims the job, verifies the stale token is rejected, renews the new lease and completes with the new token.

This hardens the generic MongoDB job queue only. It does **not** make it the approved Vercel sync request store: independent approval, expiry/scope, request payload-to-config version binding, partial-provider reconciliation and active MAC API cutover remain separate work.

The existing supervised worker is a useful implementation foundation, but it is **not yet MongoDB-native end-to-end**. It currently obtains approved requests and persists execution state through PostgreSQL-backed change-request and Vercel-sync adapters. This remains a transitional path under the MongoDB-native architecture decision.

## Already implemented

- Supervised polling loop with bounded batch size, graceful SIGTERM/SIGINT drain and aggregate-only logs.
- Independent approver, explicit `admin:configuration:sync` scope, expiry and development/preview-only project allowlist checks.
- Atomic request claim and lease renewal; retry cooldown/attempt cap; partial execution requires reconciliation and is not automatically replayed.
- Vault KV v2 opaque-reference resolver and server-only Vercel API client. Secret values are not persisted or logged by the worker.
- Runtime hooks and worker tests exist.

## Still required

- MongoDB-native durable change request, approval, configuration and execution repositories with transactionally consistent state transitions and append-only audit.
- Preserve idempotency, separation of duties, expiry/scope revalidation at claim time, fenced leases, crash recovery, partial-state reconciliation and redacted diagnostics.
- Configure a verified Vercel project allowlist and Vault/KMS secret policy through server-only deployment configuration; no such credentials or live preview sync are claimed here.
- Exercise the complete workflow against non-production credentials and verify the applied result, drift detection, retry and recovery.
- Surface measured queue depth, last success, failure/partial counts and reconciliation backlog in MAD.

Production environment mutation remains disabled; this worker intentionally supports only development and preview targets. Do not widen to production without a separate release and approval design.
# MAC — supervised Vault-to-Vercel environment sync worker

**Status:** implementation PR; requires credentials and deployment before operational acceptance.  
**Execution scope:** explicitly approved, allowlisted Vercel development and preview environments only.

## Included

- A server-only Vault KV v2 resolver for `vault://namespace/path` and `secret://namespace/path` references. Both map to the configured Vault KV mount and must resolve to a non-empty string in the configured KV field (default `value`).
- A supervised polling process that queries only independently approved, unexpired MAC sync requests for explicitly allowlisted project IDs and development/preview targets, then uses the existing atomic PostgreSQL claim/lease path before execution.
- The execution lease is renewed before each Vault resolution and each Vercel mutation; a worker that loses ownership stops before starting the next provider operation. The latest approval decision is authoritative, and partial executions requiring reconciliation are excluded from automatic replay. Transient failed requests use a 30-second cooldown and stop automatic retries after eight attempts; exhausted requests require operator review.
- A server-only Vercel API client that upserts one approved environment variable at a time, with the Vercel token held in a closure and never logged or returned.
- Aggregate-only worker logs; durable completion/failure state and audit writes; graceful SIGTERM/SIGINT drain.
- Runtime exposure of the audit writer and bounded approved-request polling method.

## Runtime configuration

Required server-side variables:

- `DATABASE_URL` and `DATABASE_SSL_MODE=verify-full` for remote PostgreSQL.
- `VERCEL_ACCESS_TOKEN`.
- `VERCEL_ALLOWED_PROJECT_IDS` — comma-separated exact Vercel project IDs.
- `VAULT_ADDR` — HTTPS Vault origin (HTTP is accepted only for localhost development).
- `VAULT_TOKEN` — server-only Vault token.

Optional:

- `VAULT_KV_MOUNT=secret`, `VAULT_KV_FIELD=value`.
- Exactly one of `VERCEL_TEAM_ID` or `VERCEL_TEAM_SLUG`.
- `VERCEL_SYNC_WORKER_ID=odei-vercel-sync-worker`.
- `VERCEL_SYNC_WORKER_INTERVAL_MS=15000`.
- `VERCEL_SYNC_WORKER_BATCH_SIZE=10`.

Run with `npm run worker:vercel-environment-sync` under a process supervisor. Deploy a single or multiple instances; request execution is guarded by the PostgreSQL claim lease and the approval record.

## Security and failure behavior

- No browser access to Vercel or Vault credentials; no Vite-prefixed secret variables.
- No production target support. The worker and Vercel API adapter reject production.
- `kms://` references are not resolved by the Vault adapter; add a separate approved KMS resolver before such references can execute.
- All secrets are resolved before the first Vercel mutation. If a later Vercel upsert fails after earlier mutations succeeded, the request is marked partial and requires reconciliation; no false all-or-nothing guarantee is made.
- The worker does not print variable values, provider response bodies or secret references.
- The Vercel team token, Vault token, project allowlist and Vault policy must be provisioned by an authorized operator. This code change does not create credentials or connect the external accounts.

## Acceptance still required

Run the worker only after Vercel project IDs and Vault policies are verified; exercise successful, expired, revoked, duplicate and partial-failure requests against non-production credentials; verify restart/retry behavior and audit visibility; provision process supervision and alerting; and confirm the authenticated ODEI Quant deployment. This PR does not establish a successful live sync until those checks are performed.
