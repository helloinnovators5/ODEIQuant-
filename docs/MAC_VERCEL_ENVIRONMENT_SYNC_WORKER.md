# MAC current production boundary — 2 January 2027, after PR #867

- Main is `f81974abf763baede947403a951e3e7dbf502781`; PR #867's exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge main checks were still running at this snapshot.
- Vercel production currently has `VERCEL_ALLOWED_PROJECT_IDS` configured (plain project allowlist), but the production environment inventory contains no hidden variables and no verified Vault/KMS connection settings or Vercel API credential. Secret values were not decrypted.
- Production still runs an earlier deployment from `b245bfdc486d9746f869785b4dacd58967c0193a`, not current main.
- The supervised sync worker remains a development/preview-only foundation. It still uses PostgreSQL-backed approved change requests and sync lifecycle storage; MongoDB MAC job leases do not make the complete approved Vercel sync flow MongoDB-native.
- No production sync, production environment mutation, credential rotation or automatic deployment promotion is claimed.
- Required next work: MongoDB-native durable configuration/request/approval repositories; version-bound payloads; independent approver and expiry/scope revalidation; secret-provider policy; provider-side idempotency and partial-state reconciliation; non-production end-to-end execution and read-back; MAD queue/last-success/drift/failure/reconciliation metrics.
- Keep production environment mutation disabled until those controls are implemented and independently accepted.

# Current-main and production checkpoint — 2 January 2027, after PR #847

This checkpoint supersedes older current-main and production observations below where they conflict. Historical records are retained for traceability.

- **Main:** PR #846 merged as `3d4142b8799f5395f5d1daaa11b289a33346b9e2` (API responsiveness warm-up integer validation and successful HTTP 200 warm-up assertions). PR #847 merged as `5db9418a3c975151c0edd7745cf9743298b48985` (reuse the existing Atlas tenant-membership index name and add a regression assertion).
- **Production deployment:** Vercel confirms READY deployment `dpl_7ksaYXU1LBbHDQvJdd4u7gHj4eXQ`, built from exact main SHA `5db9418a3c975151c0edd7745cf9743298b48985`, with canonical alias `https://odeiquant.vercel.app`. Project framework is Vite.
- **Direct production probes:** `/v1/health` HTTP 200; `/v1/module-reports` HTTP 200; `/v1/ready` HTTP 503 with `authentication=false`, `postgres=false`, `mongodb=true`, `application=false`.
- **MongoDB repair:** production logs previously identified MongoDB error 85 `IndexOptionsConflict`: Atlas already had `tenant_workspace_memberships` index `ix_workspace_members_state` for `{ tenantId: 1, workspaceId: 1, state: 1 }`, while the resolver requested the same key pattern as `ix_membership_workspace_state`. PR #847 aligned the name. Production readiness now reports MongoDB true. No Atlas index or production data was dropped, rebuilt or mutated.
- **Remaining production dependencies:** the read-only Vercel environment inventory contains `VERCEL_ALLOWED_PROJECT_IDS`, `ADMIN_ALLOWED_ORIGINS`, `MONGODB_URI` and `MONGODB_DATABASE`. It does not contain `DATABASE_URL` or production OIDC configuration. Secret values were not decrypted. PostgreSQL-backed MAC/Notice Board transitional paths and production identity configuration remain unaccepted; keep readiness fail-closed.
- **Post-merge CI:** PR #847 exact-head CodeQL, Vite validation, Chromium, MongoDB replica-set and PostgreSQL migration checks passed before merge. Post-merge main validation, CodeQL, Chromium, replica-set and migration workflows are tracked separately; replica-set and migration have passed at this checkpoint, with remaining mainline checks still running.
- **Frontend/backend responsiveness:** the existing merged matrix covers the homepage and all 24 OQ module routes across Chromium, Firefox and WebKit at 12 viewport widths. Automated axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. PR #846 repairs warm-up request parsing in the bounded GET-only API responsiveness harness. Manual screen-reader/real-device acceptance, representative authenticated load/concurrency, soak/failure testing and production SLO certification remain open.
- **Documentation inventory:** the live `/docs/library-manifest.json` returns 89 entries, 89 unique source paths and 89 unique generated HTML paths. The previous whole-inventory audit retrieved all 89 manifest-listed source files and performed structural/status-marker and cross-document consistency checks. This checkpoint does not claim legal review, external citation validation or paragraph-by-paragraph semantic proof.
- **Module acceptance:** production `/v1/module-reports` reports 24 modules, 24 implemented module engines, 24 passing self-checks, 16 adapter interfaces and 122 exports. All 24 delivery statuses remain `In progress`; therefore **24 In Progress / 0 Verified Built**. Self-checks and report endpoints are not end-to-end acceptance.
- **Trading/finance:** account-wide authoritative position inventory, sell/close/reduce reservations, complete settlement reconciliation, broker certification and realistic forward-performance evidence remain outstanding. Profitable autonomous trading and live-money readiness are not established. Live-money orders remain disabled.

## Current MAC sync boundary

MongoDB MAC metadata, provider bindings, durable jobs, per-claim fenced leases and deployment history exist. The existing Vercel sync worker still consumes PostgreSQL-backed independently approved change requests and persists its sync lifecycle through the transitional PostgreSQL store. It is not yet a MongoDB-native end-to-end worker and production sync remains disabled. Complete the MongoDB request/approval contract, preserve separation of duties and expiry/scope revalidation, bind approved payloads to configuration versions, resolve secrets server-side, reconcile partial provider mutation and prove non-production end-to-end sync before any broader release.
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
