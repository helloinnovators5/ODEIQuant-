# ODEI Quant — Vercel Environment Sync Approval Setup

## Current implementation boundary

The MAC can submit a governed environment-sync request to the PostgreSQL change-request queue. The request contains opaque secret-manager references only; it never accepts plaintext environment-variable values from the browser.

**The approval-request workflow now has a merged server-side execution boundary (PR #290), but it is not yet an automatic production sync.** The worker accepts only atomically claimed, independently approved, non-expired requests; revalidates the project allowlist; restricts targets to development/preview; resolves opaque references through an injected server-side resolver; and sends values to an injected Vercel client without exposing plaintext in audit/results. No real Vercel API mutation is performed until the required adapters and runtime composition below are provisioned and tested.

## Bootstrap configuration

Set `VERCEL_ALLOWED_PROJECT_IDS` in the server runtime environment to a comma-separated list of Vercel project IDs that administrators may target.

Example:

```dotenv
VERCEL_ALLOWED_PROJECT_IDS=prj_example_preview,prj_example_development
```

- Do not prefix this variable with `VITE_`; it must remain server-side.
- Only allow project IDs belonging to ODEI Quant environments that are approved for this workflow.
- The current request endpoint accepts `development` and `preview` only. Production is rejected.
- An empty allowlist rejects every sync request.

## Request and approval behavior

1. An authenticated administrator with `admin:configuration:sync` selects an allowlisted project, environment, opaque secret references and a change reason in MAC.
2. The browser sends only the secret references, never the referenced secret values.
3. The API verifies the browser session CSRF token, target allowlist, request shape and idempotency key.
4. The change-request service stores an `environment_variable.sync` request and an audit event.
5. The request appears in the MAC approval queue and must follow the existing independent-approval policy.

The request response means only that the approval request was recorded. It does not mean Vercel was contacted or that deployment variables changed.

## Requirements before automatic execution

The following must be implemented and verified before an approved request can mutate Vercel:

- A server-only Vercel API credential held by the approved secret manager; never expose it to Vite or browser code.
- A PostgreSQL adapter implementing atomic `claimApprovedSyncRequest`, `completeSyncRequest` and `failSyncRequest` transitions, including approval identity/scope/expiry and execution leases.
- A server-side resolver for `secret://`, `kms://` or `vault://` references.
- A Vercel API adapter implementing idempotent create/update, conflict reconciliation and target-specific deployment semantics.
- A worker that consumes only approved, non-expired change requests and revalidates target/environment allowlists.
- Idempotent Vercel environment-variable create/update behavior with drift detection.
- A verified deployment or redeployment step, with operation status, audit correlation and failure recovery.
- Runtime composition and a scheduled/queue worker with bounded concurrency, leases, retries and partial-batch recovery.
- Integration tests against a non-production Vercel project, including duplicate requests, rejected approvals, revoked permissions, missing secrets and provider failures.

Until those requirements pass, MAC must continue to describe sync requests as pending approval and must not display a successful Vercel sync state.
