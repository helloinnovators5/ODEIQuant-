# Current route-level authorization correction — 2 January 2027

A fresh source and test inspection confirms the public Developer workbench is already protected by the API-key service:

- `server/app.mjs` requires a Bearer token for `/v1/developer/workbench/*`.
- It calls `authorizeAndConsume` with required scope `workbench:read`.
- The route returns fail-closed responses for missing credentials, unavailable authorization, invalid/expired credentials, missing scope/context and exhausted quota.
- The service validates credential digest/prefix, revocation/expiry, scope, tenant/workspace context and durable quota admission.
- Route tests are in `server/app.test.mjs`; service credential/scope/quota tests are in `server/modules/developer-api-keys.test.mjs`.

Therefore, the earlier item 1 in the Remaining acceptance gaps section (“Verify complete API route/middleware enforcement for every protected resource…”) must not be interpreted as meaning that no public API-key middleware exists. A public workbench route is already protected and tested. The outstanding acceptance is to inventory every planned public Developer API route, prove each route's required scope and quota policy, and implement/verify missing route coverage where the API catalogue requires it.

This correction does not claim the entire Developer Platform is complete or production-ready. Entitlements, billing-grade metering, usage retention/analytics, developer portal, SDKs, OAuth/service accounts, webhook management and production end-to-end acceptance remain open.

---

# Developer Platform MongoDB API-key lifecycle

**Checkpoint:** 2 January 2027  
**Implementation PR:** [#861](https://github.com/helloinnovators5/ODEIQuant-/pull/861)  
**Merge commit:** `b245bfdc486d9746f869785b4dacd58967c0193a`

## Scope delivered

PR #861 adds a MongoDB-native repository for the existing Developer API-key lifecycle service and composes it into the server runtime whenever MongoDB is configured.

The repository supports:

- Create/issue persistence with a unique key ID and unique public prefix.
- Prefix and key-ID lookup.
- Tenant/workspace-scoped listing.
- Atomic key rotation: retire the prior key and insert its replacement in one replica-set transaction.
- Revocation with an append-only audit event in the same transaction.
- Durable quota consumption using the MongoDB fixed-window counter store.
- Workspace quota-usage listing from persisted counter records.

The service creates the credential and SHA-256 digest. The repository persists the digest only; it does not persist or return the raw bearer token. The service returns the secret once during issue/rotation. Prefixes are unique, and stored records are validated before use.

## Persistence and transaction boundaries

Collections:

- `developer_api_keys`: key identity, prefix, digest, environment, tenant/workspace, scopes, creator, timestamps and revocation state.
- `developer_api_quota_counters`: shared fixed-window usage/admission state.
- `admin_users`: active administrator check for lifecycle writes.
- `audit_events`: append-only lifecycle audit records.

Indexes are created by MongoDB runtime initialization. Key creation, rotation and revocation use MongoDB replica-set transactions. The audit writer participates in the same transaction so lifecycle state and its audit record commit or abort together. Rotation preserves environment, tenant, workspace and scopes; it does not silently broaden credentials.

Quota counters are atomic across application instances. The counter identity is tenant + API key + window duration; entitlement limit changes do not reset accumulated usage. The persisted per-request admission decision distinguishes the final permitted request from later denied requests. The replica-set integration test exercises concurrent admission, persisted usage, rotation, revocation and audit events.

## Runtime selection

When MongoDB is configured, `server/runtime.mjs` composes the MongoDB API-key repository and delegates lifecycle and quota operations to it. PostgreSQL remains a compatibility adapter only for deployments where MongoDB is not configured; MongoDB is the intended native persistence direction. This runtime selection does not itself prove a production MongoDB cutover or readiness.

## Validation

At the exact PR #861 head `9beabba690a728c94c30c907f5c299e7c3dba938`, all five required checks passed:

- Vite CI
- Browser E2E
- MongoDB replica-set integration tests
- PostgreSQL control-plane migration tests
- CodeQL

The PR was merged as `b245bfdc486d9746f869785b4dacd58967c0193a`. Post-merge workflows were still running at the time this document was authored; they must be checked separately.

## Remaining acceptance gaps

This slice does **not** make the Developer Platform fully operational. The following remain separate work:

1. Verify complete API route/middleware enforcement for every protected resource and ensure every protected request consumes the correct durable quota.
2. Configure and verify production `DEVELOPER_API_ALLOWED_SCOPES`, sandbox/production quota limits and quota-window policy through approved deployment configuration.
3. Implement product/plan entitlements, tenant-level policy, billing-grade metering, durable usage history, retention/cleanup and analytics.
4. Complete developer portal, onboarding, API catalogue, SDKs, OAuth/service accounts, webhook management and operational delivery.
5. Exercise end-to-end production acceptance with a configured MongoDB identity, authenticated administrator, representative clients, monitoring and abuse controls.
6. Verify fail-closed behavior, key expiry, tenant/workspace isolation, authorization revocation propagation, recovery and operational alerting.

Do not claim production quota enforcement solely from the merged repository or replica-set tests. Do not write raw credentials to logs, audit metadata, documentation or source control. No production credentials, live trading controls or production data were changed by this implementation.

## Related acceptance records

- `docs/FULL_FLEDGED_PLATFORM_EXPANSION.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/FRONTEND_BACKEND_RESPONSIVENESS_ACCEPTANCE.md`
- `docs/architecture/MONGODB_NATIVE_DATASTORE.md`
