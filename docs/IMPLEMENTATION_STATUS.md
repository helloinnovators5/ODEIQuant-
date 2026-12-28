> **Parallel engineering checkpoint — 28 December 2026 (latest verified merges):**
>
> - **PR #593 merged** as `c1bb06c904b7caf3fc6aab88d39ca4033a59b945`: OQ-20 settlement worker distributed coordination. Adds a MongoDB lease store with atomic unique-key acquisition, periodic renewal, owner-checked release and monotonic fencing tokens; wires lease ownership into the supervised settlement worker; adds unit and real replica-set concurrency coverage. All five exact-head workflows passed (Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL). Post-merge main workflows are tracked separately.
> - **PR #592 merged** as `f3df94024e247648e67846681f920ad1e30021d3`: MongoDB Node.js driver upgraded to 8.0.0; package runtime floor aligned to Node.js >=22.24.0; Node.js 20 support removed. All five exact-head workflows passed.
> - **PR #591 merged** as `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: OQ-23 subscription/invoice input hardening. Exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed.
> - **PR #562 closed unmerged as superseded** by PR #592; its dependency-only update was not merged.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: supervised OQ-20 → OQ-19 settlement-ledger reconciliation worker. It posts only already-settled, provider-confirmed and independently approved records using explicit tenant/workspace scope and finance-approved currency-qualified accounts. It does not initiate transfers or payouts.
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: fixes MongoDB driver composition in the Vercel serverless API entrypoint.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Targeted domain hardening and green PR checks do not certify complete modules, provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (latest verified merges and active work):**
>
> - **PR #592 merged** as `f3df94024e247648e67846681f920ad1e30021d3`: MongoDB Node.js driver upgraded to 8.0.0; package runtime floor aligned to Node.js >=22.24.0; Node.js 20 support removed; Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL all passed on exact PR head. Post-merge main workflows are running separately.
> - **PR #593 open**: OQ-20 settlement worker distributed coordination. Adds a MongoDB lease store with atomic unique-key acquisition, renewal, owner-checked release and monotonic fencing tokens; wires lease ownership into the supervised settlement worker; adds unit and real replica-set concurrency coverage. Latest exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL are in progress. An initial Vite lint/format failure was corrected; the current exact head is `ef590dc58b4d67b49af0de578e570d0dc122b4af`. Do not merge until all required checks pass.
> - **PR #591 merged** as `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: OQ-23 subscription/invoice input hardening. Exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed.
> - **PR #562 closed unmerged as superseded** by PR #592; its dependency-only update was not merged.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: supervised OQ-20 → OQ-19 settlement-ledger reconciliation worker. It posts only already-settled, provider-confirmed and independently approved records using explicit tenant/workspace scope and finance-approved currency-qualified accounts. It does not initiate transfers or payouts.
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: fixes MongoDB driver composition in the Vercel serverless API entrypoint.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Targeted domain hardening and green PR checks do not certify complete modules, provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (active parallel PRs):**
>
> - **PR #593 open**: OQ-20 settlement worker distributed coordination. Adds a MongoDB lease store with atomic unique-key acquisition, renewal, owner-checked release and monotonic fencing tokens; wires lease ownership into the supervised settlement worker; adds unit and real replica-set concurrency coverage. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL are queued. Do not merge until all required checks pass.
> - **PR #592 open**: MongoDB 8.0.0 runtime compatibility. Sets the package runtime floor to Node.js >=22.24.0, removes the incompatible Node.js 20 range and pins the four runtime/browser CI workflows to Node.js 22.24.0. Exact-head Vite CI and MongoDB replica-set integration passed; Browser E2E, PostgreSQL migration and CodeQL were still running at the latest observation.
> - **PR #591 merged** as `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: OQ-23 subscription/invoice input hardening. Exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed.
> - **PR #562 closed unmerged as superseded** by PR #592; its dependency-only update was not merged.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: supervised OQ-20 → OQ-19 settlement-ledger reconciliation worker. It posts only already-settled, provider-confirmed and independently approved records using explicit tenant/workspace scope and finance-approved currency-qualified accounts. It does not initiate transfers or payouts.
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: fixes MongoDB driver composition in the Vercel serverless API entrypoint.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Targeted domain hardening and green PR checks do not certify complete modules, provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (latest verified source changes):**
>
> - **PR #591 merged** as `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: OQ-23 subscription/invoice input hardening. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed. Post-merge main workflows are tracked separately and are not treated as PR acceptance failures.
> - **PR #592 open**: reconciles MongoDB 8 with its actual Node.js support floor. It adopts MongoDB 8.0.0, changes the package engine requirement to Node.js >=22.24.0, removes the incompatible Node.js 20 range, and pins the four runtime/browser CI workflows to Node.js 22.24.0. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL are queued; do not merge until all required checks pass.
> - **PR #562 closed unmerged as superseded** by PR #592; its dependency-only update was not merged.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: supervised OQ-20 → OQ-19 settlement-ledger reconciliation worker. It posts only already-settled, provider-confirmed and independently approved records using explicit tenant/workspace scope and finance-approved currency-qualified accounts. It does not initiate transfers or payouts.
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: fixes MongoDB driver composition in the Vercel serverless API entrypoint.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Targeted domain hardening and green PR checks do not certify complete modules, provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PR #591 merged):**
>
> - **PR #591 merged** as `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: OQ-23 subscription/invoice domain input hardening. The merged change rejects accessor-backed, inherited, symbol-bearing and unsupported input records; validates subscription/approval state and timestamps; and requires dense, bounded invoice-line arrays with exact line-item records. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed.
> - **Post-merge main verification is running** on merge commit `0a0595e5ada76c0748c8a5fc750e0296daf0e8ea`: Vite CI and PostgreSQL migration tests are in progress; Browser E2E is pending; CodeQL is queued. Record post-merge outcomes only after completion.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: supervised OQ-20 → OQ-19 settlement-ledger reconciliation worker. It posts only already-settled, provider-confirmed and independently approved records using explicit tenant/workspace scope and finance-approved currency-qualified accounts. It does not initiate transfers or payouts.
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: fixes MongoDB driver composition in the Vercel serverless API entrypoint.
> - **PR #562 remains blocked**: MongoDB 8/BSON 8 require Node.js >=22.24.0, while repository engines permit Node.js >=22.12.0 and Node 20. Do not merge until the runtime compatibility contract is reconciled and tested.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Targeted domain hardening and green PR checks do not certify complete modules, provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (main `5872432e4181d2bcfcdccc93bccad31e21fe6885`):**
>
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: Vercel serverless API entrypoint injects the official MongoDB driver into the runtime. Exact-head Vite CI, Browser E2E and CodeQL passed.
> - **PR #590 merged** as `5872432e4181d2bcfcdccc93bccad31e21fe6885`: introduces the supervised OQ-20 → OQ-19 settlement ledger reconciliation process. It requires explicit tenant/workspace scope and finance-approved, currency-qualified account mappings; uses the existing retry-safe journal identity; logs aggregate results; and drains on shutdown. All five exact-head workflows passed (Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL). The worker does not initiate transfers or payouts.
> - **PR #591 remains open**: OQ-23 subscription/invoice/proration input hardening. The first test run exposed an index-validation defect in multi-line invoice arrays; the regex was corrected in the latest head `bb11992b47eeafb6820cb7e1735eac15048b3520`. Exact-head CI is pending; do not merge until the full suite passes.
> - **PR #562 remains blocked for changes**: MongoDB 8/BSON 8 require Node.js >=22.24.0, while repository engines permit Node.js >=22.12.0 and Node 20.
> - **Deployment remains unverified**: Vercel GitHub Login Connection is still required before linking the ODEI Quant project. Intended URL: `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** These targeted merges do not certify full modules, live provider operations, real-money execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (latest main `724d9967db65c13c02d70d30783402e31bfb24e3`):**
>
> - **PR #589 merged** as `724d9967db65c13c02d70d30783402e31bfb24e3`: Vercel serverless API entrypoint now injects the official MongoDB `MongoClient` into `createServerRuntime`, matching the normal Node entrypoint. Exact-head Vite CI, Browser E2E and CodeQL passed; post-merge Vite CI and Browser E2E passed.
> - **PR #590 open**: adds the supervised OQ-20 → OQ-19 settlement-ledger reconciliation process, strict one-tenant/one-workspace scope, operator-supplied currency-qualified debit/credit mapping, bounded polling and graceful shutdown. Exact-head Vite CI, PostgreSQL migration tests and MongoDB replica-set tests passed at `1120ecdc1161a6ca675b2ff074dfff68639eec7e`; Browser E2E and CodeQL remain in progress. This worker posts only already-settled records; it does not initiate payouts.
> - **PR #591 open**: hardens OQ-23 billing domain inputs against accessors, inherited records, sparse invoice arrays and unsupported fields. Formatting issues detected by CI were corrected; exact-head checks are running at `26a8c8f95aa8272d80c264be7e4b1f2b2099d56a`.
> - **PR #562 remains blocked for changes**: MongoDB 8/BSON 8 require Node.js >=22.24.0, while repository engines permit Node.js >=22.12.0 and Node 20. No dependency upgrade until runtime compatibility is reconciled.
> - **Deployment remains unverified**: the connected Vercel team still has no linked ODEI Quant project; GitHub Login Connection is required before project creation. Intended URL remains `https://odeiquant.vercel.app`.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** These merges and PRs are targeted engineering increments, not full-module acceptance or proof of provider-backed operations, live execution or profitability.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (continuation):**
>
> - **PR #539 merged** as `61d04bc51eafe95bd2b0961c1af93b30be549506`: global implementation-status reconciliation.
> - **PR #540 merged** as `7a34630483feae6bb26762a698031dcbd0613610`: WordPress plugin outbound API-origin validation requires HTTPS and an explicit normalized host allowlist, rejects unsafe URL components and constrains endpoint paths. WordPress OAuth/site linking remains outstanding.
> - **PR #541 merged** as `280d94fcd09b153307807588a49d15f1bbeb2de4`: Developer API key issuance/rotation rejects unsafe expiry coercion and accepts only Date, string or numeric expiry inputs.
> - **PR #563 merged** as `9218c4a8f47231906cdd94fa873c220351582ebf`: Vite development dependency updated from 8.4.5 to 8.4.6; exact-head Vite CI, Browser E2E, migration tests and CodeQL passed.
> - **PR #588 merged** as `b9487a53875d6c183e6cb666092b89045e32a56a`: MongoDB settlement persistence now rejects discontinuous/illegal transition histories, no-op transitions, action/event mismatches and aggregate/event final-state disagreement. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL passed.
> - **PR #562 remains blocked for changes:** MongoDB 8/BSON 8 require Node.js >=22.24.0, while the repository engine declaration permits Node.js >=22.12.0 and Node 20. The compatibility contract must be reconciled and tested before adoption.
> - **PR #542 documentation branch is stale/conflicted** after intervening status-file updates; its verified WordPress, Developer Platform, Notice Board, WooCommerce and Telegram status details are retained in the current register below and will be reconciled against the latest implementation evidence rather than force-merging a stale snapshot.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Focused merges and green CI do not certify complete modules, provider operations, profitability or live execution.
> - **Deployment remains unverified:** canonical target is `https://odeiquant.vercel.app`; no authenticated production lifecycle is claimed.
>
> ---
>
> **MongoDB-native engineering checkpoint — 28 December 2026:**
>
> - **PR #568 merged**: simulated-order fill aggregates enforce safe requested quantity, allowed fill-event fields, cumulative fill bounds and state/fill-history consistency.
> - **PR #573 merged**: MongoDB RBAC validates administrator, role-assignment, role-permission and permission-catalog records as own-data documents, with trusted-owner and grant cross-reference checks.
> - **PR #579 merged**: MongoDB settlement records validate nested reconciliation evidence, ledger-posting markers, bounded transition events/actions, legal state transitions and event/action consistency. Exact-head Vite, Browser E2E, PostgreSQL migration, MongoDB replica-set and CodeQL passed.
> - **PR #581 merged**: MongoDB account-reservation records are validated before replay/lifecycle transitions; expiry batches and worker account snapshots are validated; MongoDB `_id` is omitted from returned data. Exact-head Vite, Browser E2E, replica-set, migration and CodeQL passed.
> - **PR #586 merged** as `eff6680829a772c7e2e9abce9e5e3c646f3d6a70`: persisted MongoDB domain events are validated on duplicate replay, point reads and aggregate-history reads; event digest, schema, timestamp and tenant/workspace/aggregate scope are verified. Exact-head Vite, Browser E2E, replica-set, migration and CodeQL passed.
> - **Architecture boundary:** MongoDB is the native datastore platform-wide. PostgreSQL control-plane services remain transitional. These adapter merges do not mean production runtime cutover. No dual-write. Canonical identity/tenant/workspace/permission/configuration migration, reconciliation, replica-set crash/concurrency/recovery, backup/restore and operational monitoring remain acceptance gates.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Targeted adapter merges do not certify complete modules. Authenticated production deployment at `https://odeiquant.vercel.app`, production live execution and profitable autonomous trading remain unverified/gated.
>
> ---
>
> **MongoDB-native engineering checkpoint — 28 December 2026:**
>
> - **PR #568 merged** as `9d7e0579a037f04cfa69d44c159787df2c501b15`: simulated-order fill aggregates enforce safe requested quantity, allowed fill-event fields, cumulative fill bounds and state/fill-history consistency.
> - **PR #573 merged** as `5c8a24c0b80df98ef9d3479f39b28f48c0234594`: MongoDB RBAC validates administrator, role-assignment, role-permission and permission-catalog records as own-data documents, with trusted-owner and grant cross-reference checks.
> - **PR #579 merged** as `09e27735dc3f542b7ec322573808a3b9f6342559`: MongoDB settlement records validate nested reconciliation evidence, ledger-posting markers, bounded transition events/actions, legal state transitions and event/action consistency. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL all passed.
> - **PR #581 merged** as `c739d36025b065a388151b8790c9564f2df862a9`: MongoDB account-reservation persisted records are validated before idempotent replay and lifecycle transitions; expiry batches and expiry-worker account snapshots are validated; MongoDB-generated `_id` is accepted but omitted from returned data. Exact-head Vite CI, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL all passed.
> - Superseded PRs #569, #570, #572, #575 and #578 were closed unmerged after main advanced; their applicable changes are represented in merged #573/#579/#581.
> - **Architecture boundary:** MongoDB is the native datastore platform-wide. PostgreSQL control-plane services remain transitional. These adapter merges do not mean production runtime cutover. No dual-write. Canonical identity/tenant/workspace/permission/configuration migration, reconciliation, replica-set crash/concurrency/recovery, backup/restore and operational monitoring remain acceptance gates.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Targeted adapter merges do not certify complete modules. Authenticated production deployment at `https://odeiquant.vercel.app`, production live execution and profitable autonomous trading remain unverified/gated.
>
> ---
>
> **MongoDB-native engineering checkpoint — 28 December 2026:**
>
> - **PR #568 merged** as `9d7e0579a037f04cfa69d44c159787df2c501b15`: MongoDB simulated-order aggregate validation now requires a positive safe-integer requested quantity, allowed fill-event fields, cumulative fill bounds and exact agreement between recorded fills and `partially_filled`/`filled` state. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed.
> - **PR #573 merged** as `5c8a24c0b80df98ef9d3479f39b28f48c0234594`: MongoDB RBAC resolver validates administrator, role-assignment, role-permission and permission-catalog documents as own-data records; rejects accessors/unsupported fields; checks trusted administrator ownership and role-grant cross references. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed.
> - **PR #575 open**: MongoDB settlement adapter validates nested reconciliation evidence, ledger-posting markers, bounded transition events and actions, legal state transitions and event/action consistency. Regression tests cover hostile accessors, malformed nested state and inconsistent reconciliation/history. MongoDB replica-set integration checks are queued on the exact PR head.
> - Existing MongoDB foundations remain: #547/#551 durable simulation fills and paper workflow integration; #552 Notice Board persistence; #553 RBAC resolver foundation; #555 tenant/workspace resolver; #559 resolver record hardening; #561 Notice Board stored-record validation.
> - **Architecture boundary:** MongoDB is the native datastore platform-wide. PostgreSQL control-plane services remain transitional. Adapter merges do not mean production runtime cutover. No dual-write. Canonical identity/tenant/workspace/permission/configuration migration, reconciliation, replica-set crash/concurrency/recovery, backup/restore and operational monitoring remain acceptance gates.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Targeted adapter merges do not certify complete modules. Authenticated production deployment at `https://odeiquant.vercel.app`, production live execution and profitable autonomous trading remain unverified/gated.
>
> ---
>
> **MongoDB-native engineering checkpoint — 28 December 2026 (PR #561 merged):**
>
> - **PR #561 merged** as `a669c480fa08a9944652a3529e06f7c6c9eba310`: MongoDB Notice Board persisted records are validated as plain own-data documents before API-view mapping. Notice identity, creator, lifecycle status, version, audience, draft fields and timestamps are revalidated. Accessor-backed and inherited-property regression tests pass. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed.
> - **PR #559 remains merged**: MongoDB tenant/workspace resolver rejects malformed/accessor-backed/inherited admin, membership, tenant and workspace documents and confirms membership ownership against trusted admin identity.
> - **PR #553 remains merged**: MongoDB-native RBAC authorizer groundwork. Runtime wiring remains blocked on canonical identity/role/permission migration.
> - **PR #552 remains merged**: MongoDB-native Notice Board authoring/draft/publish/archive persistence foundation. It is not production-runtime-wired.
> - **PR #551/#547 remain merged**: durable MongoDB simulated fill recording and paper-workflow integration. Fill-to-position/cash/exposure projection and ledger reconciliation remain outstanding.
> - **Current parallel work:** PR #565 validates simulated-order aggregate fill invariants: safe requested quantity, allowed fill-event fields, cumulative fill arithmetic and consistency between requested quantity, fill history and `partially_filled`/`filled` states. Exact-head checks are pending.
> - **Architecture boundary:** MongoDB is the native datastore platform-wide. PostgreSQL control-plane services remain transitional. These adapter changes do not introduce dual-write or production cutover. Canonical migration, reconciliation, replica-set transaction/concurrency/recovery tests, backup/restore and health monitoring remain acceptance gates.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Targeted adapter merges do not certify complete modules. Authenticated production deployment at `https://odeiquant.vercel.app`, production live execution and profitable autonomous trading remain unverified/gated.
>
> ---
>
> **MongoDB-native parallel engineering checkpoint — 28 December 2026 (PR #555 merged):**
>
> - **PR #555 merged** as `aac18858e89234e30e7aeea94bd66d7ff94bce4d`: adds a MongoDB-native tenant/workspace resolver. It derives tenant and role from an active administrator, exactly one active membership, and active tenant/workspace records; rejects ambiguous or malformed membership data; and uses bounded lookups and unique/lookup indexes. The adapter is not yet wired into production runtime pending canonical identity, tenant, workspace and membership data migration.
> - **PR #553 remains merged**: MongoDB-native RBAC authorizer groundwork resolves trusted OIDC subject, active admin, role assignments and permission catalog. It is not yet runtime-wired pending identity/role/permission migration.
> - **PR #552 remains merged**: MongoDB-native Notice Board persistence slice provides transaction-backed authoring/draft/publish/archive and same-transaction audit. It is not yet runtime-wired.
> - **PR #551 remains merged**: paper execution persists fills through durable MongoDB simulated-order fill events; portfolio/cash/exposure projection and ledger reconciliation remain separate gaps.
> - **PR #547 remains merged**: durable MongoDB simulated fill recording supports idempotent partial/exact fills and optimistic version checks.
> - **Architecture boundary:** MongoDB is the native datastore platform-wide. PostgreSQL control-plane services remain transitional. No dual-write or production cutover is introduced by these adapter foundations; migrate, reconcile and validate canonical data before runtime replacement.
> - **Remaining acceptance:** canonical identity/admin/session, tenant/workspace/membership, roles/permissions, MAC configuration/approvals, demo-data governance, audit, Notice Board lifecycle, Developer Platform, integrations, schema validators/indexes, restartable migration/reconciliation, replica-set transaction/concurrency/recovery tests, backup/restore and production health/monitoring.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Targeted adapter merges do not certify complete modules. Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading and production live execution remain unverified/gated.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PRs #534–#538):**
>
> - **PR #534 merged** as `d91203917df35151e4abaf46b100d4fcaaa18420`: Developer API durable quota response validation now requires retry timing to agree with the quota reset timestamp and request clock. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact head.
> - **PR #535 merged** as `47926f9a1b844dc55bda89d749e996e049ef28f2`: implementation-status documentation checkpoint; Vite CI, Browser E2E and CodeQL passed.
> - **PR #536 merged** as `61bbaa2054635f22eab6b7470e1a01d1138abdb7`: MongoDB account-reservation date inputs now accept only Date instances, strings or numeric timestamps. Hostile object coercion is rejected before database access. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact head.
> - **PR #537 merged** as `9c3ebd67d878850766709ba56b9c1ce4245293bc`: WooCommerce webhook verifier deep-freezes the JSON payload tree after signature/source verification, preventing downstream mutation of nested event data. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact head.
> - **PR #538 merged** as `3024410ee013346f20e6818530f27d6d4aeab919`: Telegram webhook verifier deep-freezes parsed Bot API update payloads, preventing downstream mutation of nested updates. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact head.
> - **Notice Board remains partially operational:** authenticated member feed/inbox, read/acknowledgement flows, lifecycle processing, acknowledgement analytics and permission-gated authoring exist. Draft listing/editing, moderation queues, notification provider delivery/preferences/retries, attachments/export, publication-time audience snapshots and supervised production operations remain outstanding.
> - **Developer Platform remains partially operational:** API key lifecycle, version negotiation, authenticated read-only Workbench API, durable quota counter foundations and webhook/replay foundations exist. The public portal, SDKs, full usage analytics, trusted production entitlements, broader API catalog and complete webhook delivery operations remain outstanding.
> - **WooCommerce remains partially operational:** tenant/workspace-scoped store registry, host allowlisting, opaque secret references, signed webhook verification and immutable verified event envelopes exist. Secret-provider resolution/rotation, credential validation, sync lifecycle, reconciliation and complete workflows remain outstanding.
> - **Telegram remains partially operational:** webhook verification, durable inbox composition and account-link challenge foundations exist. Bot registration, worker supervision, full command routing, operational account-link flows and Mini App authentication remain outstanding. Keep command actions read-only until authorization/audit gates are verified.
> - **Global OQ end-to-end acceptance remains 24 modules In Progress / 0 Verified Built.** These focused hardening merges do not certify complete modules.
> - **Deployment remains unverified:** canonical target is `https://odeiquant.vercel.app`; authenticated production deployment and domain attachment remain blocked by GitHub Login Connection/Vercel project linking.
> - **Trading remains evidence-gated:** no profitable autonomous trading or production live execution is claimed. Sell/close/reduce lifecycle, durable partial-fill and cancel-race recovery, full portfolio/cash/exposure/ledger reconciliation, broker acceptance and independent unseen-data/forward-test evidence remain incomplete.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PRs #532–#534):**
>
> - **PR #532 merged** as `a6a0aa64d0a812ba83b008147981467dfe4ea958`: Notice Board create-and-publish frontend workflow. The authoring UI is gated by the server permission snapshot (`admin:notice:manage`), uses the existing authenticated create/publish endpoints, validates inputs, and reports publication success only when the server returns `published: true`. Exact-head Vite CI, Browser E2E and CodeQL passed.
> - **PR #533 merged** as `b42df147adcc3bc74b06fee1526dcccd5bd9fc27`: Notice Board feed ordering now validates publication/creation timestamps through the safe date parser before sorting. Malformed timestamps and attacker-controlled object coercion are rejected; pinned-first/newest-first ordering and Date support are covered. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed.
> - **PR #534 open** at `681d22a0d233e29048c89afba45ccea12ff9288a`: Developer API durable quota decisions now validate retry delay against the reset timestamp and request clock. Regression coverage checks inconsistent allow/deny retry metadata. Exact-head checks are queued; do not merge until all required checks pass.
> - **Notice Board remains partially operational:** authenticated member feed/inbox, read/acknowledgement flows, lifecycle processing, acknowledgement analytics and permission-gated immediate authoring now exist. Draft listing/editing, moderation queues, notification provider delivery/preferences/retries, attachments/export, publication-time audience snapshots and supervised production operations remain outstanding.
> - **Developer Platform remains partially operational:** API key lifecycle, version negotiation, authenticated read-only Workbench API, durable quota counter foundations and webhook/replay foundations exist. The public portal, SDKs, full usage analytics, trusted production entitlements, broader API catalog and complete webhook delivery operations remain outstanding.
> - **Global OQ end-to-end acceptance remains 24 modules In Progress / 0 Verified Built.** These focused merges do not certify complete modules.
> - **Deployment remains unverified:** canonical target is `https://odeiquant.vercel.app`; authenticated production deployment and domain attachment have not been verified because GitHub Login Connection/Vercel project linking remains a blocker.
> - **Trading remains evidence-gated:** no profitable autonomous trading or production live execution is claimed. Sell/close/reduce lifecycle, durable partial-fill and cancel-race recovery, full portfolio/cash/exposure/ledger reconciliation, broker acceptance and independent unseen-data/forward-test evidence remain incomplete.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PR #520 merged):**
>
> - **PR #520 merged** as `a2e86e099fd59b9b1ee2587391c9ad8c6fa36f32` after exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed on `1e8cdc1b75634b9be17012db8a60cff8527ff5c1`. OQ-14 qualification now separates numerical/consistency screening from paper qualification; caller-supplied metrics, evidence IDs and booleans cannot establish paper qualification or live-review eligibility without an independent trusted evidence verifier. `liveExecutionAuthorized` remains false.
> - **Trading evidence status:** metrics may be screened, but paper qualification and live-review eligibility remain unavailable until independent evidence verification is implemented. No profitability or live-execution claim is made.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** Focused PR merges do not certify whole modules.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PRs #512–#516 merged; PR #517 documentation checkpoint merged):**
>
> - **PR #512 merged** as `f90a9d325f1537814138a148867e2585ca2d1ca7`; API version negotiation documentation checkpoint, with Vite CI, Browser E2E and CodeQL passing.
> - **PR #513 merged** as `69e99aca2fd9ebc742880b72193335d474c3f498`; webhook inbox worker durable-store result validation, with Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passing.
> - **PR #514 merged** as `0416e22a2c465459455e25200e16a24fb073e71e`; Notice Board audience schema hardening, with all four checks passing.
> - **PR #515 merged** as `9aa363d3117c9e14d90dc976a2675765c4d4f3e6`; account reservation expiry worker result validation, with all four checks passing.
> - **PR #516 merged** as `bc8d360e4b21ddc93dc8889cf968ac8f5aa0f2b8`; authenticated workspace Notice Board feed and inbox UI. Exact-head Vite CI, Browser E2E and CodeQL passed on `402bcd7b93f020ec4532aa8126e1c16fdfe8a50b` before merge.
> - **PR #517 merged** as `9edfd82280d98aed708db2a5ba0580a363d9f9ae`; implementation-status documentation checkpoint. Its PR #516 note was stale at merge time and is superseded by this checkpoint.
> - **Trading status: autonomous profitability is NOT VERIFIED.** Buy-entry account reservation and expiry foundations, simulation-only execution orchestration, strict risk gates, strategy/backtest foundations and a fail-closed paper qualification evaluator exist. Sell/close/reduce lifecycle, durable partial-fill and cancel-race recovery, atomic fill-to-position projection, complete cash/exposure/ledger reconciliation, live broker connectivity, and independently reproduced unseen-data/forward-test performance remain incomplete or unverified.
> - **OQ acceptance remains 24 modules In Progress / 0 Verified Built.** A passing focused PR does not certify a whole OQ module. No profitability or production live-execution claim is made.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (latest verified merges #487–#489; PRs #490–#491 active):**
>
> - **PR #487 merged** as `eb65d3c40cd7f035bdbbd66a1b4683b1c7f2f6fa` after exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed. Durable Developer API-key repository records are validated before authorization, rotation and public projection; unsafe records fail closed.
> - **PR #488 merged** as `ca2cc6a146bf9b1ca5a905d8a62f65c1dc149959` after Vite CI, Browser E2E and CodeQL passed. This is the prior documentation checkpoint.
> - **PR #489 merged** as `60e66e14eb36bf70fa66e6b7f884ad6d8fefd139` after all four exact-head workflows passed. Notice Board inbox reads and read receipts require current active tenant/workspace membership and an active admin account.
> - **PR #490 open** at corrected head `1b8625a74d652caf3b61f0fb35a9b7cf9d9cff9b`. WooCommerce PostgreSQL store rows are validated as strict own-data records before mapping; validation covers identifiers, tenant/workspace, creator, HTTPS URL, opaque secret references, lifecycle status and timestamps. Its first Vite run found formatting-only differences, which were corrected; fresh exact-head checks are required.
> - **PR #491 open** at `4548f341e3b9b1f2d12f9dd9acb5ff4fa286f9a3`. Telegram successful account-link results now validate link and tenant/workspace/admin identities, ensure the returned Telegram identity matches the request, validate canonical timestamps, and return an allowlisted result shape. Exact-head checks are running.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** These changes are incremental security and reliability improvements, not complete module certifications.
> - **Outstanding cross-ecosystem acceptance remains:** real MongoDB replica-set durability/restart evidence; MAC/MAD production secret resolution, scheduled Vercel sync and drift/health operations; Notice Board delivery outbox, provider retries, moderation and full UI; Developer Platform public request middleware, trusted entitlement wiring, portal/SDKs and usage analytics; WooCommerce secret-provider resolution, provider connectivity checks, sync/reconciliation and retry/dead-letter lifecycle; Telegram bot registration, supervised delivery, authenticated command routing and Mini App integration; complete trading sell/close/fill/position/cash/exposure/ledger reconciliation; licensed market-data ingestion and reproducible out-of-sample AI/backtesting evidence; authenticated production deployment at `https://odeiquant.vercel.app`; and PQC/Solana implementation/interoperability verification.
>
> Engineering continues in parallel, dependency-aware workstreams. Exact-head checks and real integration evidence remain required before acceptance. Live-money execution remains gated; no profitability claim is made.
>
> ---
>
> **Parallel engineering checkpoint — 28 December 2026 (PRs #484–#486 merged; #487 in progress):**
>
> - **PR #484 merged** as `990bdd79629e8b362548df90b4ca70b6f7cba567` after exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL passed. Developer Platform durable quota decisions now validate strict own-data records and internally consistent usage, remaining, limit and window metadata.
> - **PR #485 merged** as `26eb91f15989d0df24a48175a2d46c40a2e53b86` after all four exact-head workflows passed. Telegram account-linking challenge store responses now reject unsafe/accessor-backed records and invalid decision/reason values.
> - **PR #486 merged** as `d5c88aeabe0c0b56bc212dc8412a8bda71c50b78` after Vite CI, Browser E2E and CodeQL passed. Notice Board lifecycle worker shutdown now interrupts an idle polling delay immediately while still waiting for an active batch before closing the runtime.
> - **PR #487 open** at corrected head `56d71e39eb02fc5136fbe836fd2b41fb3dc3bac9`. It validates durable Developer API-key repository results before authorization, rotation and public projection; accessor-backed result regressions are included. Its first CI attempt failed on a source syntax error; that source was repaired and the corrected head requires a fresh complete CI run. Do not treat the failed earlier run as evidence for the corrected head.
> - **Global OQ acceptance remains 24 modules In Progress / 0 Verified Built.** These are focused hardening increments, not full module certifications.
> - **Outstanding cross-ecosystem acceptance remains:** real MongoDB replica-set durability/restart evidence; MAC/MAD production secret resolution, scheduled Vercel sync and drift/health operations; Notice Board delivery outbox, provider retries, moderation and full UI; Developer Platform public request middleware, trusted entitlement wiring, portal/SDKs and usage analytics; WooCommerce provider credential validation, sync/reconciliation and retry/dead-letter lifecycle; Telegram bot registration, supervised delivery and authenticated command/account-link flows; complete trading sell/close/fill/position/cash/exposure/ledger reconciliation; licensed market-data ingestion and reproducible out-of-sample AI/backtesting evidence; authenticated production deployment at `https://odeiquant.vercel.app`; and PQC/Solana implementation/interoperability verification.
>
> Engineering continues in parallel, dependency-aware workstreams. Exact-head checks and real integration evidence remain required before acceptance. Live-money execution remains gated; no profitability claim is made.
>
> ---
>
> **Current parallel engineering checkpoint — 27 December 2026 (PRs #474–#482):**
>
> - **PR #474 merged** as `9de03866cf60f5808850f8c97ec99067c5e1b19e`. It adds the opt-in MongoDB replica-set harness for concurrent account reservations, idempotent replay and expiry recovery. All four exact-head workflows passed. A real replica-set run remains unverified because `MONGODB_REPLICA_SET_TEST_URI` is not configured.
> - **PR #475 merged** as `117e2da7a6c7cfcd4dc505024f3ae08d383c164a` after all four exact-head workflows passed. OQ-21 Strategy Marketplace now has own-data validation for entitlement/licence/risk/publication inputs and dense strategy-version arrays. Persistent licensing, billing, catalogue operations and production entitlement enforcement remain incomplete.
> - **PR #477 merged** as `626094f9304700ef34160f8159b6485dda9d0d55` after all four exact-head workflows passed. Notice Board lifecycle date parsing safely supports Date instances via the intrinsic timestamp getter, rejects arbitrary object coercion without invoking attacker-controlled getters, and validates stored publication/expiry timestamps.
> - **PR #478 merged** as `90f8b566c358ff418e1637844092b8befef72764` after all four exact-head workflows passed. OQ-13 candle backtesting validates options, candle records, timestamps and position arrays as own-data inputs, rejecting accessor-backed, sparse, extended and coercible inputs while preserving close-to-next-open execution semantics.
> - **PR #480 merged** as `a8e25e7a1fe93e044915504df190dbf4c232b2ef` after Vite CI, Browser E2E and CodeQL passed. It refreshed the global implementation tracker through PRs #474–#478.
> - **PR #481 merged** as `896b2aad5e94e5522822464439b32cbea7e28548` after all four exact-head workflows passed. OQ-18 risk proposals, autonomous risk-gate inputs, nested policy records and emergency-stop construction/observation/restart options now reject unsupported fields. The 15% drawdown, 3% daily-loss and three-position ceilings remain enforced. The emergency-stop latch remains in-memory/test-paper only.
> - **PR #482 merged** as `43869340457383725ee6f114f52418a4cbfc1c5f` after all four exact-head workflows passed. OQ-17 portfolio valuation/exposure/attribution/concentration entrypoints validate own-data options before destructuring, reject unsupported fields and validate current price tables consistently.
> - **PR #476 merged** as `78272eda559aa921a5454d818a91eba97913028e` after Vite CI, Browser E2E and CodeQL passed. It refreshed the cross-ecosystem implementation tracker.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built** under end-to-end acceptance. These PRs deliver focused capability increments, not full module certifications.
> - **MongoDB:** integration harness merged; no real replica-set durability/restart/failover run is verified yet.
> - **MAC/MAD:** durable environment-sync foundations and adapter hardening exist; approved secret resolution, production credentials/project linking, scheduled worker supervision, drift reconciliation and health presentation remain outstanding.
> - **Notice Board:** durable notice/acknowledgement/inbox foundations, feed safety and lifecycle date hardening exist; full UI, moderation, notification preferences/delivery/retries, attachments, export and supervised operations remain incomplete.
> - **Developer Platform:** API-key lifecycle, durable quota counter and service-level authorize-and-consume foundations exist; public middleware/routes, trusted production entitlement policy, portal, SDKs, usage analytics and webhook delivery operations remain incomplete.
> - **WooCommerce:** store registry, signed webhook ingress, authenticated management and audited secret-reference rotation exist; provider credential resolution/validation, dual-key overlap, full sync, retries/dead letters and reconciliation remain incomplete.
> - **Telegram:** webhook verification/inbox foundations and one-time account-link challenge storage exist; bot registration, supervised delivery worker, command routing, secure Mini App session exchange and production account-link flow remain incomplete.
> - **Trading/execution:** buy-entry account reservation foundation exists; sell/close semantics, fill/position projection, partial-fill/cancel-race recovery and complete order/position/cash/exposure/ledger reconciliation remain incomplete. Live-money execution remains gated.
> - **Market data/AI/backtesting:** deterministic normalization, freshness, regime, indicators and basic backtest foundations exist; licensed provider ingestion, source provenance, model calibration, reproducible multi-agent research, frozen datasets and out-of-sample validation remain incomplete.
> - **Frontend/deployment:** canonical target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified because GitHub Login Connection/Vercel project linking is not established.
> - **PQC/Solana:** research/readiness documentation only; implementation and interoperability remain unverified.
>
> Engineering continues in independent, dependency-aware branches. Required exact-head checks must pass before merge; skipped integration tests count as missing evidence. Live execution remains gated and no profitability claim is made.
>
> ---
>
> **Current parallel engineering checkpoint — 27 December 2026 (PRs #474–#478 merged):**
>
> - **PR #474 merged** as `9de03866cf60f5808850f8c97ec99067c5e1b19e`. It adds the opt-in MongoDB replica-set harness for concurrent account reservations, idempotent replay and expiry recovery. All four exact-head workflows passed. A real replica-set run remains unverified because `MONGODB_REPLICA_SET_TEST_URI` is not configured.
> - **PR #475 merged** as `117e2da7a6c7cfcd4dc505024f3ae08d383c164a` after all four exact-head workflows passed. OQ-21 Strategy Marketplace now has own-data validation for entitlement/licence/risk/publication inputs and dense strategy-version arrays. Persistent licensing, billing, catalogue operations and production entitlement enforcement remain incomplete.
> - **PR #477 merged** as `626094f9304700ef34160f8159b6485dda9d0d55` after all four exact-head workflows passed. Notice Board lifecycle date parsing safely supports Date instances via the intrinsic timestamp getter, rejects arbitrary object coercion without invoking attacker-controlled getters, and validates stored publication/expiry timestamps.
> - **PR #478 merged** as `90f8b566c358ff418e1637844092b8befef72764` after all four exact-head workflows passed. OQ-13 candle backtesting validates options, candle records, timestamps and position arrays as own-data inputs, rejecting accessor-backed, sparse, extended and coercible inputs while preserving close-to-next-open execution semantics.
> - **PR #476 merged** as `78272eda559aa921a5454d818a91eba97913028e` after Vite CI, Browser E2E and CodeQL passed. It refreshed the cross-ecosystem implementation tracker.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built** under end-to-end acceptance. These PRs deliver focused capability increments, not full module certifications.
> - **MongoDB:** integration harness merged; no real replica-set durability/restart/failover run is verified yet.
> - **MAC/MAD:** durable environment-sync foundations and adapter hardening exist; approved secret resolution, production credentials/project linking, scheduled worker supervision, drift reconciliation and health presentation remain outstanding.
> - **Notice Board:** durable notice/acknowledgement/inbox foundations and lifecycle date hardening exist; full UI, moderation, notification preferences/delivery/retries, attachments, export and supervised operations remain incomplete.
> - **Developer Platform:** API-key lifecycle, durable quota counter and service-level authorize-and-consume foundations exist; public middleware/routes, trusted production entitlement policy, portal, SDKs, usage analytics and webhook delivery operations remain incomplete.
> - **WooCommerce:** store registry, signed webhook ingress, authenticated management and audited secret-reference rotation exist; provider credential resolution/validation, dual-key overlap, full sync, retries/dead letters and reconciliation remain incomplete.
> - **Telegram:** webhook verification/inbox foundations and one-time account-link challenge storage exist; bot registration, supervised delivery worker, command routing, secure Mini App session exchange and production account-link flow remain incomplete.
> - **Trading/execution:** buy-entry account reservation foundation exists; sell/close semantics, fill/position projection, partial-fill/cancel-race recovery and complete order/position/cash/exposure/ledger reconciliation remain incomplete. Live-money execution remains gated.
> - **Market data/AI/backtesting:** deterministic normalization, freshness, regime, indicators and basic backtest foundations exist; licensed provider ingestion, source provenance, model calibration, reproducible multi-agent research, frozen datasets and out-of-sample validation remain incomplete.
> - **Frontend/deployment:** canonical target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified because GitHub Login Connection/Vercel project linking is not established.
> - **PQC/Solana:** research/readiness documentation only; implementation and interoperability remain unverified.
>
> Engineering continues in independent, dependency-aware branches. Required exact-head checks must pass before merge; skipped integration tests count as missing evidence. Live execution remains gated and no profitability claim is made.
>
> ---
>
> **Current parallel engineering checkpoint — 27 December 2026 (PR #474 merged; PR #475 open):**
>
> - **PR #474 merged** as `9de03866cf60f5808850f8c97ec99067c5e1b19e`. It consolidates the MongoDB replica-set integration harness, opt-in npm script and production-runtime test documentation. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. The harness covers concurrent account-capacity reservations, idempotent replay and expiry recovery using a disposable replica set. **No actual replica-set run is verified yet** because `MONGODB_REPLICA_SET_TEST_URI` is not configured; the test skips without it.
> - **PR #475 open**: OQ-21 Strategy Marketplace hardening validates entitlement options, nested licence records, risk-classification inputs and publication gates as plain own-data records before reading fields. It rejects inherited, accessor-backed and unsupported fields and validates dense data-only strategy-version arrays. Regression tests assert unsafe getters are not invoked. Exact-head CI is pending; this change is not yet merged.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built** under end-to-end acceptance. Incremental merged capabilities do not certify a complete module.
> - **MAC/MAD:** durable environment-sync foundations and adapter hardening exist; approved secret resolution, production credentials/project linking, scheduled worker supervision, drift reconciliation and health presentation remain outstanding.
> - **Notice Board:** durable notice/acknowledgement/inbox foundations and feed safety exist; full UI, moderation, notification preferences/delivery/retries, attachments, export and supervised operations remain incomplete.
> - **Developer Platform:** API-key lifecycle, durable quota counter and service-level authorize-and-consume foundations exist; public middleware/routes, trusted production entitlement policy, portal, SDKs, usage analytics and webhook delivery operations remain incomplete.
> - **WooCommerce:** store registry, signed webhook ingress, authenticated management and audited secret-reference rotation exist; provider credential resolution/validation, dual-key overlap, full sync, retries/dead letters and reconciliation remain incomplete.
> - **Telegram:** webhook verification/inbox foundations and one-time account-link challenge storage exist; bot registration, supervised delivery worker, command routing, secure Mini App session exchange and production account-link flow remain incomplete.
> - **Trading/execution:** buy-entry account reservation foundation exists; sell/close semantics, fill/position projection, partial-fill/cancel-race recovery and complete order/position/cash/exposure/ledger reconciliation remain incomplete. Live-money execution remains gated.
> - **Market data/AI/backtesting:** deterministic normalization, freshness, regime and technical-indicator foundations exist; licensed provider ingestion, source provenance, model calibration, reproducible multi-agent research, frozen datasets and out-of-sample validation remain incomplete.
> - **Frontend/deployment:** canonical target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified because GitHub Login Connection/Vercel project linking is not established.
> - **PQC/Solana:** research/readiness documentation only; implementation and interoperability remain unverified.
>
> Engineering continues in independent, dependency-aware branches. Required exact-head checks must pass before merge; skipped integration tests count as missing evidence. Live execution remains gated and no profitability claim is made.
>
> ---
>
> **Parallel engineering checkpoint — 27 December 2026 (PRs #471–#473):**
>
> - **PR #471 merged** as `1148e3d64ebb0c554f359ce85a713231bc3fa466` after exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. OQ-07 now includes the shared Money Flow Index (MFI) capability with aligned warm-up, strict OHLCV validation, overflow rejection and deterministic neutral/one-sided-flow behavior. This is an incremental indicator, not OQ-07 completion.
> - **MongoDB replica-set test harness added** at `server/adapters/mongodb-account-reservations.integration.mjs`, with `npm run test:mongodb-replica-set`. It exercises concurrent entry reservations, idempotent replay and expiry recovery against a real disposable replica set. The test is opt-in via `MONGODB_REPLICA_SET_TEST_URI`; when unset it is skipped, which is not integration acceptance evidence. It must never target production.
> - **PR #473 open**: documents the MongoDB replica-set integration harness and adds the dedicated npm script. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL are running; do not merge until all pass and the head remains unchanged.
> - **Repository workflow correction:** the new integration test file was initially created on the default branch because the file-creation call omitted its optional branch argument. The package script and documentation changes are on PR #473. No credentials, production database changes or broker actions were involved. Future file creation will explicitly target its feature branch; repository protection remains a separately tracked governance gap (#318).
>
> **Acceptance remains evidence-based:** all 24 OQ modules remain In Progress / 0 Verified Built. The opt-in MongoDB test harness is not evidence that a replica-set run has passed. Production deployment, live-money execution and profitable autonomous trading remain unverified/gated.
>
> ---
>
> **Parallel ecosystem engineering checkpoint — 27 December 2026 (PRs #470–#471):**
>
> - **PR #470 merged** as `8ff7ef0229eb11e50d5698b41a610cfa58336242` after exact-head Vite CI, Browser E2E and CodeQL all passed. It records the parallel ecosystem checkpoint through PRs #464–#469.
> - **PR #471 open**: adds the Money Flow Index (MFI) to OQ-07 shared technical analysis. The indicator aligns with candle input, preserves null warm-up values, requires complete finite non-negative OHLCV data, rejects numeric overflow, and defines neutral/positive-only/negative-only flow edge cases. Regression tests cover rising, falling, flat, missing-volume, accessor-backed and overflow inputs. Exact-head workflows have not yet appeared; do not merge until all required checks pass.
> - PR #468 post-merge Vite CI and PostgreSQL migration tests passed; Browser E2E and CodeQL were cancelled. PR #469 post-merge Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed.
>
> **Acceptance remains evidence-based:** all 24 OQ modules remain In Progress / 0 Verified Built. MFI is an incremental indicator capability, not OQ-07 completion. Provider provenance, broader indicator parity, strategy-consumer integration, market-data licensing and out-of-sample evidence remain outstanding. Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Live-money execution remains gated, and profitable autonomous trading is not claimed.
>
> ---
>
> **Parallel ecosystem engineering checkpoint — 27 December 2026 (PRs #464–#469):**
>
> - **PR #464 merged** as `f1f86f7b5af14cfdcd311f51855d12bb62763f8a` (OQ-19): hardened journal creation, reversal, trial-balance and reconciliation inputs against sparse arrays, accessors, inherited/unsupported fields and unsafe records. All four exact-head workflows passed; all four post-merge workflows subsequently passed.
> - **PR #465 merged** as `731fb1d05f188a46d6a64da826dcf0b4edce7186` (Notice Board): feed sorting validates dense arrays and notice records as own-data objects before reading sort fields. All four exact-head workflows passed and all four post-merge workflows passed.
> - **PR #466 merged** as `c3e447f3bf4a50654792981221afc1828f36c7f9`: global checkpoint documentation. Vite CI and Browser E2E passed after merge; post-merge CodeQL was cancelled.
> - **PR #467 merged** as `69135793259daae64892b7e6fc24feb7cc93f715` (Developer Platform): validates security-sensitive API-key authorization, webhook signing/verification, API-version negotiation, retry and replay-guard options as plain own-data records before use. All four exact-head workflows passed. Post-merge workflows were still running at this checkpoint.
> - **PR #468 merged** as `e1dc0cbaafe89a5a71f7db5b933b9e02f66530ac` (WooCommerce): validates verifier construction and webhook request options before reading secrets, configured source, headers or raw body; inherited/accessor-backed/unsupported fields fail closed without invoking getters. All four exact-head workflows passed at `a2c3c4d2ed01bfe1d7fb7dee452aa48710e012e7` (Vite CI, Browser E2E, PostgreSQL migration tests, CodeQL).
> - **PR #469 merged** as `0bd5c90f0ee6cf909dbb8caad1ba109f919560b2` (Telegram): validates verifier construction and webhook request options before reading the bot secret, body limit, headers or raw body; includes getter non-invocation regression coverage. All four exact-head workflows passed at `b83529a3179b54e87de00c737bf0485f90854b78` (Vite CI, Browser E2E, PostgreSQL migration tests, CodeQL).
>
> **Acceptance remains evidence-based:** all 24 OQ modules remain In Progress / 0 Verified Built. These increments are narrow trust-boundary and input-validation improvements, not module certification. Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Live-money execution remains gated, and profitable autonomous trading is not claimed.
>
> ---
>
> **Parallel engineering checkpoint — 27 December 2026 (PRs #464–#465):**
>
> - **PR #464 merged** as `f1f86f7b5af14cfdcd311f51855d12bb62763f8a`: OQ-19 core ledger journal hardening validates journal creation, reversal, trial-balance and reconciliation inputs as safe own-data records; requires dense bounded arrays and rejects accessors, inherited/unsupported fields and sparse postings. All four exact-head workflows passed at `c37e98170373a9b526f7508de7768a05a85d14b9` (Vite CI, Browser E2E, PostgreSQL control-plane migration tests, CodeQL).
> - **PR #465 merged** as `731fb1d05f188a46d6a64da826dcf0b4edce7186`: Notice Board feed sorting validates dense feed arrays and each notice as a plain own-data record before reading sort fields. Sparse arrays and accessor-backed notice records have regression tests proving getters are not invoked. All four exact-head workflows passed at `ba95ec8b35a2538130adc4a1c0b60e06927931c7` (Vite CI, Browser E2E, PostgreSQL control-plane migration tests, CodeQL).
> - These are focused safety increments, not full module acceptance. Notice Board delivery/moderation/attachments/UI and OQ-19 provider settlement evidence, full reconciliation and supervised recovery remain incomplete.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Live-money execution remains gated; profitable autonomous trading is not claimed.
>
> - **PR #467 open**: Developer Platform security entry points now reject inherited, accessor-backed and unsupported options before destructuring or use; exact-head CI is pending.
>
> This checkpoint records merged code and exact-head CI evidence only; it is not end-to-end module certification.
>
> ---
>
> **Parallel engineering checkpoint — 27 December 2026 (PRs #452–#462):**
>
> - **PR #452 merged** as `97bd715f325dea487fe5bd89d461a2ae01854068`: stochastic oscillator with aligned raw %K, smoothed %K and %D, warm-up handling, no-look-ahead behavior and regression tests. All four exact-head workflows passed.
> - **PR #454 merged** as `2ad8c1bee9f0bae02b5f8a7bb10942355ec05cf5`: shared technical-analysis module exports the stochastic oscillator with integration coverage. All four exact-head workflows passed.
> - **PR #455 merged** as `ac590a202b8fee64745df9501dc362e9ed998bab`: records stochastic-oscillator progress and remaining OQ-07 acceptance gaps. All applicable docs workflows passed.
> - **PR #456 merged** as `764b3ffff7077a133e96bcd8cd55c4bd0d666a63`: adds On-Balance Volume (OBV), requires finite non-negative volume, accumulates/subtracts volume by close direction, carries across equal closes and rejects overflow. All four exact-head workflows and all four post-merge workflows passed.
> - **PR #457 merged** as `5ef60a835acbd7272d999b31a8f9ba9aa3d2555f`: global OQ-07 checkpoint documentation. All three applicable workflows passed.
> - **PR #458 merged** as `d9cb189ce8468beaf4fec28d8524c34c061b82de`: hardens OQ-05/OQ-11 market-regime classifier options, thresholds and candles against inherited/accessor-backed/sparse input records. All four exact-head PR workflows passed.
> - **PR #459 merged** as `1861a6982814b2e2bbcdc7e2c83680f1e270d553`: global status checkpoint. All three applicable workflows passed.
> - **PR #460 merged** as `2d081e0c228ca0d93bb164fdc1e7c0f910669b78`: hardens OQ-22/OQ-23 webhook inbox worker configuration, dispatcher maps, run options and claimed event identity against accessors and inherited dispatcher records. All four exact-head PR workflows passed.
> - **PR #461 merged** as `c60c73fce7f4febf63d3ca1332344fab221569e5`: hardens OQ-19/OQ-20 settlement-to-ledger posting dependencies, nested reconciliation evidence and reconciliation worker options. All four exact-head PR workflows passed.
> - **PR #462 merged** as `3ce90d2c80f69703c0ddcfd7ea1801a11aba95c6`: hardens OQ-05 market-data freshness options against accessor-backed, inherited and unsupported fields. All four exact-head PR workflows passed.
>
> **Remaining acceptance gaps:** OQ-07 still requires broad indicator parity, consistent warm-up behavior, strategy-consumer integration, provider/data provenance and out-of-sample validation. OQ-05/OQ-11 still require licensed/provider-backed ingestion, calibration and complete risk/strategy integration. Webhook delivery still needs production worker supervision and full provider end-to-end evidence. OQ-19/OQ-20 still require provider-side settlement proof, complete financial reconciliation, transactional outbox/recovery and supervised operations.
>
> **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified. Live-money execution remains gated. Profitable autonomous trading is not claimed.
>
> This checkpoint records merged code and exact-head CI evidence only; it is not end-to-end module certification.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #452–#458):**
>
> - **PR #452 merged** as `97bd715f325dea487fe5bd89d461a2ae01854068`: stochastic oscillator with aligned raw %K, smoothed %K and %D, warm-up handling, no-look-ahead behavior and regression tests. All four exact-head workflows passed.
> - **PR #454 merged** as `2ad8c1bee9f0bae02b5f8a7bb10942355ec05cf5`: shared technical-analysis module exports the stochastic oscillator with an integration regression test. All four exact-head workflows passed.
> - **PR #455 merged** as `ac590a202b8fee64745df9501dc362e9ed998bab`: records the stochastic oscillator checkpoint and remaining OQ-07 acceptance gaps. All applicable docs workflows passed; the PostgreSQL migration workflow was not triggered for this documentation-only change.
> - **PR #456 merged** as `764b3ffff7077a133e96bcd8cd55c4bd0d666a63`: adds On-Balance Volume (OBV), requiring finite non-negative volume on every candle; cumulative volume increases/decreases with close direction and carries across unchanged closes. Numeric overflow fails closed. All four exact-head workflows passed.
> - **PR #458 open**: OQ-05/OQ-11 market-regime classifier now validates options, thresholds and candles as safe own-data records, rejects sparse arrays and unsafe getters, and preserves the existing three-bar confirmation and strategy routing. Exact-head workflows are running; do not merge until all required checks pass.
> - OQ-07 still requires broader indicator parity, volume-indicator coverage beyond OBV, standardized warm-up semantics, strategy-consumer integration, data provenance and out-of-sample validation. OQ-05/OQ-11 still require provider-backed evidence, regime calibration and full risk/strategy integration.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified. Live-money execution remains gated, and profitable autonomous trading is not claimed.
>
> This checkpoint records repository and CI evidence only; it does not certify end-to-end module completion.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #452–#456):**
>
> - **PR #452 merged** as `97bd715f325dea487fe5bd89d461a2ae01854068`: deterministic stochastic oscillator with aligned raw %K, smoothed %K and %D, warm-up handling, no-look-ahead behavior and regression tests. All four exact-head workflows passed.
> - **PR #454 merged** as `2ad8c1bee9f0bae02b5f8a7bb10942355ec05cf5`: shared technical-analysis module exports the stochastic oscillator and has a consumer-facing integration regression test. All four exact-head workflows passed.
> - **PR #455 merged** as `ac590a202b8fee64745df9501dc362e9ed998bab`: records the stochastic oscillator checkpoint and remaining OQ-07 acceptance gaps. Vite CI, Browser E2E and CodeQL passed; the PostgreSQL migration workflow was not triggered for this documentation-only change.
> - **PR #456 open**: adds On-Balance Volume (OBV) to the shared technical-analysis module. It requires finite non-negative volume on every candle, anchors the first value at zero, accumulates/subtracts volume according to close direction, carries values across equal closes, rejects numeric overflow, and includes validation tests. Exact-head workflows have not yet appeared; do not merge until all applicable required checks pass.
> - OQ-07 still requires broader indicator parity, volume-indicator coverage beyond OBV, standardized warm-up semantics across indicators, strategy-consumer integration, provider/data provenance and out-of-sample validation. These increments do not complete the module.
> - Other active ecosystem lanes remain tracked in issue #329 and their dedicated issues. Do not interpret focused code merges as module-level operational acceptance.
> - **Global acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment remains unverified. Live-money execution remains gated, and profitable autonomous trading is not claimed.
>
> This checkpoint records verified repository and CI evidence only; it does not certify end-to-end module completion.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #443–#449):**
>
> - **PR #443 merged** as `d9aec47969fac117da0c543360b53d3fcda21ee6`: durable tenant/workspace/user-scoped Notice Board in-app notifications; manual and scheduled publications enqueue eligible active members transactionally; authenticated inbox API added. All four exact-head workflows passed.
> - **PR #444 merged** as `dd507293cb3f1192027d8cfed6afe462986ace9d`: fail-closed Developer API `authorizeAndConsume` verifies key and scope, resolves a trusted injected quota policy and consumes the durable shared PostgreSQL counter. All four exact-head workflows passed. Runtime policy wiring and public API middleware remain.
> - **PR #445 merged** as `bc9384a5f9e2a06416bb5d783772eb021cd9712b`: adds aligned OHLC detection for doji, hammer, inverted hammer, bullish engulfing and bearish engulfing, with safe input validation. All four exact-head workflows passed.
> - **PR #446 merged** as `f8693d2e4d223219ac8132da63a1fef09e0b2e7e`: refreshes global implementation status documentation.
> - **PR #447 merged** as `96991ad8b42b3b7a98b2bf1118a86297fcb9d9a3`: classic strategy templates now reject unsafe/inherited/accessor-backed candle and parameter records, sparse arrays and unsupported overrides. All four exact-head workflows passed.
> - **PR #448 merged** as `0e1ed5328e4dacc8c4a1ed906bb7ed57908c1e6a`: adds idempotent recipient-scoped Notice Board notification read receipts through an authenticated, CSRF-protected endpoint. All four exact-head workflows passed.
> - **PR #449 merged** as `30cae6fe871e4dc67e08b2b14e7aa2e322e16770`: adds Wilder ATR and Bollinger Bands with aligned warm-up values, OHLC validation and numerical regression tests. All four exact-head workflows passed.
> - Notice Board now has durable in-app recipient notifications, inbox retrieval and read state. External email/push channels, preferences, moderation, export and supervised delivery operations remain.
> - Developer Platform has a durable quota counter and service-level trusted-policy authorization, but still needs production runtime entitlement resolution, public API middleware/routes, standard rate-limit headers, usage analytics, SDKs and portal.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #442–#445):**
>
> - **PR #442 merged** as `528aff842b0fcd82c2b3f858876d00ffcb54e03c`: records PR #439 durable quota merge and PR #441 Vercel sync adapter hardening.
> - **PR #443 merged** as `d9aec47969fac117da0c543360b53d3fcda21ee6`: adds durable tenant/workspace/user-scoped Notice Board in-app notifications. Manual publication and scheduled lifecycle publication enqueue eligible active workspace members in the same transaction. Adds authenticated `GET /v1/admin/notice-notifications`, bounded inbox reads and audit logging. All four exact-head workflows passed. External email/push, preferences, read-state mutation and moderation remain outstanding.
> - **PR #444 merged** as `dd507293cb3f1192027d8cfed6afe462986ace9d`: adds fail-closed Developer API `authorizeAndConsume`, authenticates credentials and scope before resolving a trusted server-side quota policy and consuming the durable shared counter. All four exact-head workflows passed. Runtime entitlement-policy wiring, public API middleware/routes, rate-limit headers, usage analytics, SDKs and portal remain outstanding.
> - **PR #445 open**: adds aligned OHLC detection for doji, hammer, inverted hammer, bullish engulfing and bearish engulfing, with safe input validation and regression coverage. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL are running.
> - Earlier PRs #427–#441 are recorded in the checkpoint immediately below.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427–#441):**
>
> - **PR #427 merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`: MAC Vercel project allowlist rejects sparse, accessor-backed, custom-property and duplicate IDs.
> - **PR #428 merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`: Developer Platform quota evaluator rejects inherited, accessor-backed, symbol and unknown option properties.
> - **PR #429 merged** as `da433e10929969aa3c20f52480b4179b932de89d`: global implementation-status checkpoint.
> - **PR #430 merged** as `efe4bb5b71c875aff3a05e08b4586de886323fbf`: MongoDB account-reservation lookup, reservation, transition and expiry APIs validate own data-property input records before database access.
> - **PR #431 merged** as `1f890ae976ffed14ab77a1cf0e8aca025eba9b9a`: status checkpoint refresh.
> - **PR #432 merged** as `c2052f00b9a3fb9f797ce1b829f73bb2067ede86`: Telegram provider configuration and worker-dispatch envelopes reject inherited, accessor-backed, symbol and unsupported fields; all four exact-head workflows passed.
> - **PR #433 merged** as `bc76b91d32bf785fa0c71fe67b1fa322254e5915`: WooCommerce registry configuration, registration, lookup, listing, status changes and secret-reference rotation validate own data records; all four exact-head workflows passed.
> - **PR #434 merged** as `6d20be99373c9028b6005a491b827df8da4d3bd7`: global implementation status refresh; all three exact-head documentation workflows passed.
> - **PR #435 merged** as `c5ff4236e38bd3e38100c7aeb122f374830fc0b0`: Notice Board draft, audience, lifecycle, viewer and acknowledgement domain inputs validate as own data records; unsafe stored audiences fail closed; all four exact-head workflows passed.
> - **PR #436 merged** as `6a92bd3703fea0411a6b2a878b8a69df863d12d7`: global implementation status refresh; all three exact-head documentation workflows passed.
> - **PR #437 merged** as `b2a51992511655de0e24eb06a65d03a01e34be95`: PostgreSQL Developer API-key repository creation, scope arrays, workspace listing, revocation and rotation validate own data records; all four exact-head workflows passed.
> - **PR #438 closed as superseded**; its durable quota changes were recreated on top of the merged API-key hardening in PR #439.
> - **PR #439 merged** as `5c4c230349bc5c61b12875bdb7e21ceaa99e3bc6`: migration 023 adds durable per-key quota usage; a single PostgreSQL upsert performs atomic fixed-window consumption, preserves usage across limit changes, resets only on a forward window, and rejects stale requests plus revoked/expired keys. Service delegation and unit regression coverage added. All four exact-head workflows passed. This is a shared counter foundation, not complete request enforcement.
> - **PR #440 merged** as `6bc544d4183a44b84498b32f11eda7addde724cc`: status checkpoint refresh.
> - **PR #441 merged** as `1d1d8081b03db882350573bb93f9d821fd607cb1`: hardens MAC/Vercel sync persistence boundaries by validating approved payload, target, variable arrays and sync-result records as own-data records; unsafe records fail closed without invoking getters. All four exact-head workflows passed.
> - These are bounded security/reliability and capability increments, not full module acceptance. Developer Platform still needs trusted plan/entitlement limit resolution, public API authentication/enforcement middleware, rate-limit headers, usage analytics, SDKs and portal. MAC still lacks approved secret resolution, scheduled sync, production Vercel project binding, reconciliation and MAD health. MongoDB execution still lacks replica-set recovery evidence, sell/close lifecycle support and financial reconciliation. Telegram still lacks account linking, command authorization, provider registration and supervised worker operations. WooCommerce still lacks provider credential validation, dual-key overlap, secret resolution, sync and reconciliation. Notice Board still lacks notifications, moderation, export and supervised production delivery.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427–#439):**
>
> - **PR #427 merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`: MAC Vercel project allowlist rejects sparse, accessor-backed, custom-property and duplicate IDs.
> - **PR #428 merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`: Developer Platform quota evaluator rejects inherited, accessor-backed, symbol and unknown option properties.
> - **PR #429 merged** as `da433e10929969aa3c20f52480b4179b932de89d`: global implementation-status checkpoint.
> - **PR #430 merged** as `efe4bb5b71c875aff3a05e08b4586de886323fbf`: MongoDB account-reservation lookup, reservation, transition and expiry APIs validate own data-property input records before database access.
> - **PR #431 merged** as `1f890ae976ffed14ab77a1cf0e8aca025eba9b9a`: status checkpoint refresh.
> - **PR #432 merged** as `c2052f00b9a3fb9f797ce1b829f73bb2067ede86`: Telegram provider configuration and worker-dispatch envelopes reject inherited, accessor-backed, symbol and unsupported fields; all four exact-head workflows passed.
> - **PR #433 merged** as `bc76b91d32bf785fa0c71fe67b1fa322254e5915`: WooCommerce registry configuration, registration, lookup, listing, status changes and secret-reference rotation validate own data records; all four exact-head PR workflows passed.
> - **PR #434 merged** as `6d20be99373c9028b6005a491b827df8da4d3bd7`: global implementation status refresh; all three exact-head documentation workflows passed.
> - **PR #435 merged** as `c5ff4236e38bd3e38100c7aeb122f374830fc0b0`: Notice Board draft, audience, lifecycle, viewer and acknowledgement domain inputs validate as own data records; unsafe stored audiences fail closed; all four exact-head workflows passed.
> - **PR #436 merged** as `6a92bd3703fea0411a6b2a878b8a69df863d12d7`: global implementation status refresh; all three exact-head documentation workflows passed.
> - **PR #437 merged** as `b2a51992511655de0e24eb06a65d03a01e34be95`: PostgreSQL Developer API-key repository creation, scope arrays, workspace listing, revocation and rotation validate own data records; all four exact-head workflows passed.
> - **PR #438 closed as superseded**; its durable quota changes were recreated on top of PR #437 in PR #439 to avoid overlapping adapter changes.
> - **PR #439 open**: adds a durable PostgreSQL Developer API quota-usage table, single-statement atomic per-key counter, service delegation and concurrency/window/revocation tests. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL are running.
> - These are bounded security/reliability and capability increments, not full module acceptance. Developer Platform still needs trusted plan/entitlement limit resolution, public API authentication/enforcement middleware, rate-limit headers, usage analytics, SDKs and portal. MAC still lacks approved secret resolution, scheduled sync, production Vercel project binding, reconciliation and MAD health. MongoDB execution still lacks replica-set recovery evidence, sell/close lifecycle support and financial reconciliation. Telegram still lacks account linking, command authorization, provider registration and supervised worker operations. WooCommerce still lacks provider credential validation, dual-key overlap, secret resolution, sync and reconciliation. Notice Board still lacks notifications, moderation, export and supervised production delivery.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427–#435):**
>
> - **PR #427 merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`: MAC Vercel project allowlist rejects sparse, accessor-backed, custom-property and duplicate IDs.
> - **PR #428 merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`: Developer Platform quota evaluator rejects inherited, accessor-backed, symbol and unknown option properties.
> - **PR #429 merged** as `da433e10929969aa3c20f52480b4179b932de89d`: global implementation-status checkpoint.
> - **PR #430 merged** as `efe4bb5b71c875aff3a05e08b4586de886323fbf`: MongoDB account-reservation lookup, reservation, transition and expiry APIs validate own data-property input records before database access.
> - **PR #431 merged** as `1f890ae976ffed14ab77a1cf0e8aca025eba9b9a`: status checkpoint refresh.
> - **PR #432 merged** as `c2052f00b9a3fb9f797ce1b829f73bb2067ede86`: Telegram provider configuration and worker-dispatch envelopes reject inherited, accessor-backed, symbol and unsupported fields; all four exact-head workflows passed.
> - **PR #433 merged** as `bc76b91d32bf785fa0c71fe67b1fa322254e5915`: WooCommerce registry configuration, registration, lookup, listing, status changes and secret-reference rotation validate own data records. All four exact-head PR workflows passed.
> - **PR #434 merged** as `6d20be99373c9028b6005a491b827df8da4d3bd7`: refreshed this global status checkpoint. Documentation PR Vite CI, Browser E2E and CodeQL passed before merge.
> - **PR #435 open**: Notice Board domain functions validate draft, audience, lifecycle, viewer and acknowledgement records; unsafe persisted audiences fail closed. Regression tests cover accessor side effects. Exact-head workflows have not yet appeared in the latest poll.
> - These are bounded security/reliability increments, not full module acceptance. MAC still lacks approved secret resolution, scheduled sync, production Vercel project binding, reconciliation and MAD health. Developer Platform still lacks durable shared usage counters, atomic enforcement, middleware, entitlements, analytics, portal and SDKs. MongoDB execution still lacks replica-set recovery evidence, sell/close lifecycle support and financial reconciliation. Telegram still lacks account linking, command authorization, provider registration and supervised worker operations. WooCommerce still lacks provider credential validation, dual-key overlap, secret resolution, sync and reconciliation. Notice Board still lacks notifications, moderation, export and supervised production delivery.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427–#432):**
>
> - **PR #427 merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`: MAC Vercel project allowlist rejects sparse, accessor-backed, custom-property and duplicate IDs.
> - **PR #428 merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`: Developer Platform quota evaluator rejects inherited, accessor-backed, symbol and unknown option properties.
> - **PR #429 merged** as `da433e10929969aa3c20f52480b4179b932de89d`: global implementation-status checkpoint.
> - **PR #430 merged** as `efe4bb5b71c875aff3a05e08b4586de886323fbf`: MongoDB account-reservation lookup, reservation, transition and expiry APIs validate own data-property input records before database access.
> - **PR #431 merged** as `1f890ae976ffed14ab77a1cf0e8aca025eba9b9a`: refreshed the status document with PR #430 and acceptance caveats.
> - **PR #432 merged** as `c2052f00b9a3fb9f797ce1b829f73bb2067ede86`: Telegram provider configuration and worker-dispatch envelopes reject inherited, accessor-backed, symbol and unsupported fields without invoking getters. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed on the exact PR head.
> - **PR #433 open**: WooCommerce registry configuration, registration, lookup, listing, status-change and secret-reference rotation inputs now use own-data-record validation. An initial formatter failure has been corrected; exact-head CI is running. This does not implement provider secret resolution, credential validation, dual-key overlap or sync/reconciliation.
> - These are bounded security/reliability increments, not full module acceptance. MAC still lacks approved secret resolution, scheduled sync, production Vercel project binding, reconciliation and MAD health. Developer Platform still lacks durable shared usage counters, atomic enforcement, middleware, entitlements, analytics, portal and SDKs. MongoDB execution still lacks replica-set recovery evidence, sell/close lifecycle support and financial reconciliation. Telegram still lacks account linking, command authorization, provider registration and supervised worker operations.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427–#430):**
>
> - **PR #427 merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`: MAC Vercel project allowlist rejects sparse, accessor-backed, custom-property and duplicate IDs.
> - **PR #428 merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`: Developer Platform quota evaluator rejects inherited, accessor-backed, symbol and unknown option properties.
> - **PR #429 merged** as `da433e10929969aa3c20f52480b4179b932de89d`: global implementation-status checkpoint.
> - **PR #430 merged** as `efe4bb5b71c875aff3a05e08b4586de886323fbf`: MongoDB account-reservation lookup, reservation, transition and expiry APIs validate own data-property input records before database access; regression tests prove getters are not invoked and invalid options do not start transactions.
> - These are bounded security/reliability increments, not full module acceptance. MAC still lacks approved secret resolution, scheduled sync, production Vercel project binding, reconciliation and MAD health. Developer Platform still lacks durable shared usage counters, atomic enforcement, middleware, entitlements, analytics, portal and SDKs. MongoDB execution still lacks replica-set recovery evidence, sell/close lifecycle support and financial reconciliation.
> - **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated; profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PRs #427 and #428 merged):**
>
> - **MAC Vercel allowlist hardening — PR [#427](https://github.com/helloinnovators5/ODEIQuant-/pull/427) merged** as `96864d53a5a6e1b30224c63cdb7f3d11ace4f5e9`. The worker now rejects sparse, accessor-backed, custom-property and duplicate project ID allowlists without invoking getters. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed on the exact PR head.
> - **Developer Platform quota-option hardening — PR [#428](https://github.com/helloinnovators5/ODEIQuant-/pull/428) merged** as `658659c7e60f4e9c3ef54c918e6aee1c0763af6b`. The deterministic fixed-window quota evaluator now requires own data properties and rejects inherited, accessor-backed, symbol and unknown option properties. Regression tests were added; all four exact-head checks passed.
> - **PR [#426](https://github.com/helloinnovators5/ODEIQuant-/pull/426) merged** as `903ea499cd5c99f274a1346cf1bc6894c449b836`; exact-head Vite CI, Browser E2E and CodeQL passed. Its documentation correction is now on main.
> - **PR #425 post-merge verification is complete:** Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed after merge.
> - MAC remains partially operational: approved secret resolution, scheduled worker, actual production Vercel project binding, sync reconciliation and MAD operational health are outstanding. PR #427 only hardens project allowlist input.
> - Developer Platform remains partially operational: durable shared usage counters, atomic concurrent enforcement, middleware, entitlements, analytics, portal, SDKs and full webhook management remain outstanding. PR #428 only hardens the pure quota evaluator input; durable metering and production enforcement remain outstanding.
> - Global acceptance remains **24 OQ modules In Progress / 0 Verified built**. The canonical production target is `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money trading remains gated and profitability is not claimed.
>
> This checkpoint supersedes earlier status statements below where they conflict. It records repository/CI evidence, not full module acceptance.
>
> ---
>
> **Superseding parallel engineering checkpoint — 27 December 2026 (PR #425 merged):**
>
> - **Notice Board audience acknowledgement coverage — PR [#425](https://github.com/helloinnovators5/ODEIQuant-/pull/425) merged** as `e5daf530d861b4ba2155cecbd97d87e36248b114`. The acknowledgement summary now includes the distinct current active eligible-recipient denominator for the notice audience and a coverage percentage only when acknowledgement is required and the denominator is valid. The response labels the basis `current_active_membership`; it is not a publication-time historical snapshot. No individual recipient identities are returned.
> - All four exact-head PR checks passed before merge: Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL. Post-merge push workflows were still running when this checkpoint was recorded; their completion must be verified separately.
> - **Notice Board remains partially operational.** Acknowledgement aggregation and current-audience coverage are implemented, but UI presentation, export, notification delivery, moderation, supervised production worker operation and end-to-end operational evidence remain outstanding.
> - **MongoDB production entrypoint correction:** the current mainline already includes the official `mongodb` driver dependency and lockfile, and `server/index.mjs` injects `MongoClient` into `createServerRuntime` (PR [#392](https://github.com/helloinnovators5/ODEIQuant-/pull/392), merge `9c0e04c1ca3bd9dd2bb29e33424419a5eae98f6c`). Issue [#307](https://github.com/helloinnovators5/ODEIQuant-/issues/307) is therefore no longer accurate in describing those entrypoint tasks as outstanding; replica-set integration, transaction/concurrency/restart evidence and production deployment validation remain open.
> - **Other incremental merges:** PRs [#399](https://github.com/helloinnovators5/ODEIQuant-/pull/399) (reservation expiry batch validation), [#411](https://github.com/helloinnovators5/ODEIQuant-/pull/411) (Developer Platform API-key record validation), [#422](https://github.com/helloinnovators5/ODEIQuant-/pull/422) (fixed-window quota evaluator), [#423](https://github.com/helloinnovators5/ODEIQuant-/pull/423) and [#424](https://github.com/helloinnovators5/ODEIQuant-/pull/424) (WooCommerce secret-reference rotation and regression tests), and [#421](https://github.com/helloinnovators5/ODEIQuant-/pull/421) (Telegram webhook header hardening) are merged. These are narrow capability increments, not full module acceptance.
> - The global acceptance register remains **24 OQ modules In Progress / 0 Verified built**. This measures end-to-end acceptance, not individual merged increments.
> - Canonical production target remains `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Vercel Git project linking remains blocked by the missing GitHub Login Connection.
> - Real-money execution remains gated. No claim of profitable autonomous trading is made without repeatable risk-adjusted net returns after costs on unseen data and realistic forward testing.
>
> This checkpoint supersedes earlier statements below where they conflict. It records repository/CI evidence only and does not certify full module acceptance or production readiness.
>
> ---
>
> **Superseding deployment and parallel-engineering checkpoint — 27 December 2026 (PR #394 merged):**
>
> - **Canonical Vercel production URL:** `https://odeiquant.vercel.app`. This is the intended URL, not a verified live deployment.
> - **Vercel linking blocker:** the authenticated Vercel team has no linked Git project for `helloinnovators5/ODEIQuant-`. Project creation was rejected because a GitHub Login Connection must first be added. Domain association returned access denied; do not claim domain attachment, deployment or authenticated production availability.
> - **MongoDB production entrypoint:** PR [#392](https://github.com/helloinnovators5/ODEIQuant-/pull/392) merged as `9c0e04c1ca3bd9dd2bb29e33424419a5eae98f6c`. The official `mongodb` driver (`^7.10.1`) is a production dependency, the npm lockfile is committed, and `server/index.mjs` injects `MongoClient` into `createServerRuntime`. Post-merge Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed.
> - **OQ-15/OQ-18 runtime and expiry worker:** PR [#391](https://github.com/helloinnovators5/ODEIQuant-/pull/391) merged as `033addee8926d6819cccd2d92dd317accf1cc17a`; PR [#394](https://github.com/helloinnovators5/ODEIQuant-/pull/394) merged as `ec3f7a9e2bda2c15706df33c5f9f2ceb89a6575b`. MongoDB account reservations are injected into the paper workflow; buy-entry reservations are wired and unsupported sell/close sides fail closed. The new `npm run worker:account-reservation-expiry` executable adds bounded polling, in-process overlap prevention, retry-on-next-poll and graceful shutdown. It is not yet installed under a production supervisor or verified against a production replica set.
> - **Documentation correction:** commit `4e87eaf4a0f5febee4b809bd2a14bf4ae1e061ca` corrected the OQ-11–OQ-16 workflow document so it no longer says the official MongoDB driver is local-only. Vite CI, Browser E2E and CodeQL all passed for that documentation commit.
> - **Local clean-install verification:** `npm ci` passed with zero reported vulnerabilities; the refreshed repository test suite passed all 114 files / 1,036 tests; typecheck and Vite production build passed; targeted Biome checks for the expiry worker files passed. This is repository validation, not a live MongoDB replica-set test or production deployment test.
> - **Remaining MongoDB/OQ-15 acceptance gaps:** configured server-side `MONGODB_URI` and `MONGODB_DATABASE`, supported replica-set deployment, transaction-backed integration/concurrency/crash tests, sell/close/reduce-position reservations, partial-fill and cancel-race handling, durable fill-to-portfolio projection, financial reconciliation, production supervisor deployment for expiry processing, multi-worker/crash-restart tests, backups/failover/monitoring and tenant-isolation evidence.
> - **OQ register:** 24 modules remain In progress and 0 are Verified built. Individual code increments and passing tests do not certify full module acceptance.
> - **Repository governance:** main branch protection remains disabled; issue [#318](https://github.com/helloinnovators5/ODEIQuant-/issues/318) remains open. Do not enable restrictive rules until required checks and merge access are verified.
>
> This checkpoint supersedes earlier status statements below where they conflict. It does not certify profitable autonomous trading, broker authorization, complete module acceptance or production readiness.
> ---
>
> **Superseding autonomous engineering checkpoint — 27 December 2026 (PR #384 merged):**
>
> - **OQ-13/OQ-14 profitability qualification update merged.** PR [#384](https://github.com/helloinnovators5/ODEIQuant-/pull/384) merged into main as `c08d67e5fa97658fb1c50bcaffa30323fa294390` after all five exact-head checks passed: CodeQL, Chromium, TypeScript/JavaScript analysis, validation and migration. It adds four-regime walk-forward evidence and at least 30 days of cost-inclusive, unseen and reconciled forward evidence requirements. PR #383 was closed as superseded after its old branch diverged from main.
> - The qualification evaluator checks declared evidence properties only. Synthetic self-check fixtures do not establish market performance, independently authenticated evidence, profitability or live readiness. The real backtest engine, regime-labelled data pipeline, immutable evidence store and forward-test operations remain outstanding.
> - **Current documentation update:** [PR #388](https://github.com/helloinnovators5/ODEIQuant-/pull/388) refreshes this status document from the post-#384 main tip. Its documentation-only checks are running; do not merge until required exact-head checks pass. Earlier PRs #347, #385, #386 and #387 were closed as superseded because their branches were stale or their status text was corrected.
> - **MongoDB production runtime remains blocked:** issue [#307](https://github.com/helloinnovators5/ODEIQuant-/issues/307) records that the official driver is absent from package metadata and the normal server entrypoint does not inject a MongoClient implementation. The lockfile must be regenerated by the package manager; do not hand-edit it.
> - **Vercel frontend deployment remains blocked by account linking:** the connected Vercel account has no GitHub namespace visible to this connection and no ODEI Quant project. Project creation requires the user to complete the GitHub Login Connection / Vercel GitHub App installation for this repository. No live preview or authenticated deployment is currently verified.
> - The evidence-based acceptance register remains **24 In Progress / 0 Not started / 0 Verified built**. This counts complete module acceptance, not individual code increments.
>
> This checkpoint records repository and CI state only; it does not certify profitable autonomy, production deployment, broker authorization or live-money readiness.
>
> ---
>
> **Profitability evidence gate CI correction — 27 December 2026:**
>
> - PR #383 initially failed the validation job only because Biome formatting was not applied to the new evidence fixtures and validator lines. I inspected the job log, corrected the formatting, and pushed the refreshed head `6148344e3e635dab52dbe483be75de041cabc79a`.
> - The refreshed exact-head checks have been queued; do not merge until every required check passes.
> - PR #383 tightens evidence acceptance; it does not generate or independently authenticate trading performance data. The real five-year walk-forward engine, regime labelling pipeline, immutable evidence store and scheduled forward-testing service remain outstanding.
>
> ---

> **Autonomous trading acceptance update — 27 December 2026:**
>
> - **PR [#382](https://github.com/helloinnovators5/ODEIQuant-/pull/382) merged** as `7a9e22192a68947833227cad88f574123c8edf67`. The MongoDB webhook inbox now atomically dead-letters an exhausted processing record when its final-attempt lease expires, preventing a worker crash from stranding it indefinitely. All five exact-head checks passed: CodeQL, validation, TypeScript/JavaScript analysis, Chromium and migration.
> - **PR [#383](https://github.com/helloinnovators5/ODEIQuant-/pull/383) opened** to tighten profitability qualification. It adds explicit calm/ranging/nervous/free-fall walk-forward benchmark evidence and at least 30 days of unseen, realistic, reconciled forward paper/live evidence with all costs included. CI has not yet reported results; do not merge or count as accepted until exact-head checks pass.
> - The profitability evaluator validates declared evidence structure and flags. It does not itself retrieve, authenticate or independently reproduce evidence; a trusted immutable evidence store, data pipeline, backtest runner and forward-test operations remain necessary.
> - **Execution status correction:** runtime source already composes MongoDB account reservations into `executePaperWorkflow`; this is implemented in the server runtime. It remains a buy-entry-only paper reservation path. Sell/close reservations, partial fills, durable fill/portfolio projection and reconciliation remain incomplete. The MongoDB production entrypoint still does not inject the official driver.
> - Autonomous execution and profitability remain separate gates. Neither the paper workflow nor qualification evaluator establishes production broker-connected autonomy or demonstrated profitable live trading.
>
> ---

> **Webhook inbox recovery PR refresh — 27 December 2026:**
>
> - The first lease-recovery branch, PR #381, passed all five checks but was behind the updated main branch. It was closed as superseded to avoid merging from a stale base.
> - The same two-file change is now proposed in [PR #382](https://github.com/helloinnovators5/ODEIQuant-/pull/382), based directly on current main (`0bf303de18ce1f2ae65fac4805bcd39087bd62b3`). The refreshed branch is ahead by two commits and behind by zero. Its own exact-head CI must pass before merge.
>
> ---

> **Merged OQ-22 hardening update — 27 December 2026:**
>
> - PR [#380](https://github.com/helloinnovators5/ODEIQuant-/pull/380) merged as `08cf48a7020f0b8a1ff5278e12d56a89d497c1c1` after all five exact-head checks passed: CodeQL, Chromium, validation, TypeScript/JavaScript analysis and migration.
> - The Developer Platform webhook verifier now rejects duplicate, unknown, malformed and incomplete signature header fields and enforces a 1 MB body limit during verification. Regression tests cover the malformed-header and size-boundary cases.
> - This is a security-hardening increment only; Developer Platform portal, full key/service-account lifecycle, usage metering, quotas, SDKs, webhook management and continuous operations remain incomplete.
> - PR [#381](https://github.com/helloinnovators5/ODEIQuant-/pull/381) remains open for expired final-attempt webhook lease recovery; do not count it as merged until all required exact-head checks pass.
>
> ---

> **Parallel engineering checkpoint — 27 December 2026 (OQ-22 follow-up):**
>
> - **PR [#380](https://github.com/helloinnovators5/ODEIQuant-/pull/380) — Developer Platform webhook signature hardening** is open at head `4b495a23950007c87c28eccc1df80ec1c7f22a4e`. It rejects duplicate/unknown/malformed signature fields and enforces the 1 MB verification-body ceiling. Exact-head CodeQL, validation and migration checks passed at this checkpoint; Chromium and TypeScript/JavaScript analysis remained in progress. Do not merge until all required checks pass.
> - **PR [#381](https://github.com/helloinnovators5/ODEIQuant-/pull/381) — durable webhook inbox exhausted-lease recovery** is open at head `418143a4f9643c857185d6eca9cee645579e9393`. It atomically dead-letters records whose final-attempt worker lease expires, avoiding permanently stranded `processing` records. Regression coverage simulates a worker crash before retry/acknowledgement. CI was still running at this checkpoint.
> - PRs #380 and #381 are independent OQ-22 reliability/security increments; neither is merged or module acceptance evidence yet.
>
> ---

> **Superseding repository checkpoint — 27 December 2026 (PR #379):**
>
> - **Notice Board lifecycle worker fix — PR [#379](https://github.com/helloinnovators5/ODEIQuant-/pull/379) merged** as `f64a1d1fe60187befef305c46b112a5ff5165e18`. Corrected positive-integer environment parsing and emitted actual newline characters in shutdown, batch and retry logs. All four required exact-head checks passed: CodeQL, Chromium, Vite CI validation and TypeScript/JavaScript analysis.
> - **Notice Board lifecycle worker — PR [#375](https://github.com/helloinnovators5/ODEIQuant-/pull/375) merged**. The supervised polling process and transactional lifecycle batch are present; deployment under a process supervisor and end-to-end operational evidence are still required. Notification delivery, moderation and complete admin/member UI remain incomplete.
> - **WooCommerce authenticated store management — PR [#376](https://github.com/helloinnovators5/ODEIQuant-/pull/376) merged**. Workspace-scoped store listing/registration/status APIs and server-side RBAC/CSRF are present. Secret-provider resolution/rotation, product/customer/order/refund synchronization, webhook dispatch, retries, idempotency, reconciliation and operations UI remain incomplete.
> - **Development tooling — PR [#378](https://github.com/helloinnovators5/ODEIQuant-/pull/378) merged** as `9ff475e1464fa49179055267e6cd0b3864a4b33e` after all five exact-head checks passed.
> - **Acceptance remains 24 In Progress / 0 Not started / 0 Verified Built.** This is a full-module acceptance count, not a count of code increments. No Notice Board, Developer Platform, WooCommerce, WordPress or OQ module is certified fully operational from these merges alone.
> - **Parallel work continues:** MongoDB production driver/entrypoint; OQ-15/OQ-18 sell-close and reconciliation; OQ-19/OQ-20 ledger/settlement reconciliation; OQ-22 continuous worker and provider idempotency; MAC secret-provider and Vercel reconciliation; authenticated frontend deployment; Developer Platform portal/SDK/metering/webhooks; WooCommerce sync; WordPress OAuth/integration; market-data/AI provenance; PQC/Solana test-cluster compatibility; Telegram and remaining OQ work.
>
> This checkpoint supersedes older statements below that describe PRs #375, #376 or #378 as open. It records repository/CI evidence only; it does not certify production deployment, profitability, broker authorization or live-money readiness.
>
> ---

> **Latest parallel engineering checkpoint — 27 December 2026 (follow-up):**
>
> - **Notice Board persistence — PR [#358](https://github.com/helloinnovators5/ODEIQuant-/pull/358) merged** as `62199154a0f0343171f34a847d73545f8050d131`. Added PostgreSQL notice/acknowledgement tables, transactional create/publish/archive and audit, tenant/workspace feed filtering, audience checks and idempotent acknowledgement receipts. Vite CI, migration tests, Browser E2E and CodeQL passed. Authenticated routes/RBAC, notifications, scheduling worker, moderation and full UI remain incomplete.
> - **Developer Platform durable keys — PR [#359](https://github.com/helloinnovators5/ODEIQuant-/pull/359) merged** as `ae1282b290fd3c019374110d5238115fb31402cb` after CodeQL, Vite CI, migration, Browser E2E and TypeScript/JavaScript analysis passed. Adds digest-only PostgreSQL persistence, tenant/workspace binding, sandbox/production separation, expiry, transactional revoke/rotate and audit.
> - **Developer Platform key-lookup correction — PR [#361](https://github.com/helloinnovators5/ODEIQuant-/pull/361) merged** as `2760afa6f6b36f77e10925b09dd7ea78da813a25`. Corrects the PostgreSQL `findById` projection so rotation retrieves tenant/workspace fields; regression test asserts those columns are selected. All five checks passed.
> - **Developer Platform workspace listing — PR [#362](https://github.com/helloinnovators5/ODEIQuant-/pull/362) merged** as `2c06d2362f85c1f082459b23aa8177c05d25b02b` after all five checks passed. Adds bounded tenant/workspace-filtered API-key listing and returns public metadata only.
> - **Notice Board authenticated APIs — PR [#371](https://github.com/helloinnovators5/ODEIQuant-/pull/371) merged** as `6a8c68d72f156ef409bf28d9ef3aed2fbdd7d947` after all five checks passed. Adds authenticated feed, draft creation, publish, archive and acknowledgement routes. All tenant/workspace/actor scope comes from a branded database-verified workspace context; mutations require dedicated RBAC and session CSRF. The collection endpoint supports GET and POST, and lifecycle endpoints accept POST only. Earlier draft PRs #364, #368 and #369 were closed as superseded after mainline integration changes. **Scheduled publication/expiry lifecycle worker — PR [#375](https://github.com/helloinnovators5/ODEIQuant-/pull/375) open.** Adds transactional due-state transitions with `FOR UPDATE SKIP LOCKED`, atomic audit events, a separately supervised polling process (`npm run worker:notice-board`) and operations documentation. Notification delivery, moderation and complete UI remain incomplete.
> - **Developer Platform authenticated key management — PR [#365](https://github.com/helloinnovators5/ODEIQuant-/pull/365) merged** as `0d21eec39c835c456619b8b777f7cea0bcad4074` after all five checks passed. Adds authenticated tenant/workspace-scoped list, one-time issue, rotation and revocation routes; explicit server-side `DEVELOPER_API_ALLOWED_SCOPES` allowlisting; dedicated RBAC; and session CSRF. API secrets are returned only at issue/rotation and excluded from audit metadata. Developer portal UI, SDKs, usage metering, quotas and webhook management remain incomplete.
> - **WooCommerce signed webhook verifier — PR [#357](https://github.com/helloinnovators5/ODEIQuant-/pull/357) merged** as `d90732bcf350e9aa630e5239c984204739c6c706`. Latest CodeQL, Vite CI, migration, and Browser E2E checks passed. Adds exact-raw-body HMAC-SHA256 verification, canonical signature parsing, delivery ID/event metadata validation, HTTPS store-source binding and an OQ-22 inbox envelope. Store credential management, connector registration, commerce sync and reconciliation remain incomplete.
> - **WooCommerce store registry — PR [#367](https://github.com/helloinnovators5/ODEIQuant-/pull/367) merged** as `faeb617123565b924044e9962c8ee1887cf998ec` after all five required checks passed. Adds a tenant/workspace-scoped PostgreSQL store registry, bounded listing, lookup and transactional status changes with audit. It persists opaque secret-provider references only, never raw consumer keys/secrets, and validates HTTPS store URLs while preserving WordPress subdirectory paths. The registry is composed into the runtime. Secret resolution/rotation, authenticated store-management routes/UI, REST product/order/customer synchronization, webhook dispatch, retries/idempotency and reconciliation remain incomplete.
> - **WooCommerce authenticated store management — PR [#376](https://github.com/helloinnovators5/ODEIQuant-/pull/376) open.** Adds verified-workspace list/register/status APIs, separate read/manage RBAC, session-bound CSRF for mutations and opaque secret-provider references only. CI is running. REST synchronization, secret resolution/rotation, webhook dispatch, retries/idempotency and reconciliation remain incomplete.
> - **WooCommerce store-host security hardening — PR [#373](https://github.com/helloinnovators5/ODEIQuant-/pull/373) merged** as `bbcd3af15717074355cb47201a6f7d1a58957416` after all five checks passed. Closes an SSRF exposure in store registration by requiring an exact `WOOCOMMERCE_ALLOWED_STORE_HOSTS` allowlist, rejecting wildcard/IP/local/internal hosts, and keeping registration fail-closed when no allowlist is configured.
> - **WordPress Connect** remains an installable PHP plugin foundation only; OAuth site linking and actual ecosystem integrations remain unimplemented.
> - **Acceptance baseline remains 24 modules / 24 In Progress / 0 Not started / 0 Verified Built.** Merged persistence and security foundations are not full platform acceptance.
> - **Production blockers remain:** MongoDB official driver provisioning/runtime injection; durable webhook and MAC sync worker lifecycle; KMS/Vault secret resolution and Vercel project binding; authenticated frontend deployment; external provider credentials/certification; and full end-to-end operational/security acceptance.
>
> This checkpoint records repository and CI evidence only. It does not certify profitability, regulatory readiness, custody, production trading or live deployment.
>
> ---
>
> **Latest parallel engineering checkpoint — 27 December 2026:** main was updated with the WordPress Connect runtime foundation in PR [#354](https://github.com/helloinnovators5/ODEIQuant-/pull/354), merged as `98d43a74ff31f4c97e3aa64c71bec8171773f245`. Its WordPress PHP lint, package metadata, Vite CI, CodeQL and Browser E2E checks all passed before merge. This is an installable plugin foundation only; OAuth site linking and actual ODEI service integrations remain unimplemented.
>
> - **Notice Board:** PR [#351](https://github.com/helloinnovators5/ODEIQuant-/pull/351) is merged as `7da8833d8a7241e3b3b3862e8a2c8738e40496f1`. Vite CI, migration tests, Browser E2E and CodeQL passed. It adds tenant/workspace-scoped notice lifecycle, audience visibility and acknowledgement domain logic. Durable persistence, authenticated routes, notifications, scheduling worker, moderation and UI remain incomplete.
> - **Developer Platform:** PR [#355](https://github.com/helloinnovators5/ODEIQuant-/pull/355) is merged as `4806eab4f7d68e1ee7fdc7f6a3df7cbce9981cfd`. Vite CI, migration tests, Browser E2E and CodeQL passed. It adds an API-key lifecycle service with one-time high-entropy secrets, digest-only persistence contract, scopes, environment separation, expiry, revocation, atomic rotation contract and audit events. The durable database adapter, authenticated routes, portal, metering, quotas and webhook operations remain incomplete.
> - **WooCommerce:** issue [#350](https://github.com/helloinnovators5/ODEIQuant-/issues/350) remains planned; no production connector is claimed.
> - **WordPress:** research PR [#353](https://github.com/helloinnovators5/ODEIQuant-/pull/353) is merged; plugin runtime foundation PR #354 is merged. The plugin reports `not_connected` until OAuth and tenant-scoped authorization are implemented.
> - **Acceptance baseline remains 24 modules / 24 In Progress / 0 Not started / 0 Verified Built.** No newly added domain layer, plugin foundation, screen, or passing CI suite is a substitute for full operational acceptance.
> - **Production blockers remain:** official MongoDB driver provisioning and runtime injection; durable worker lifecycle for webhook and MAC sync; KMS/Vault secret resolution and Vercel project binding; authenticated production frontend deployment; external market-data/AI/broker credentials and provider certification; and full end-to-end security/operational acceptance.
>
> This checkpoint records observed repository and CI evidence only. It does not certify profitability, regulatory readiness, custody, production trading, or live deployment.
>
> ---
>
> **Repository status reconciliation (25 December 2026):** The continuation checkpoint in [PR #324](https://github.com/helloinnovators5/ODEIQuant-/pull/324) is merged (merge commit `e3048ccce18e7c038912c2586d8b39ce20a44cb3`). Subsequent account-scoped idempotency and authoritative account-snapshot read changes are merged in [PR #316](https://github.com/helloinnovators5/ODEIQuant-/pull/316) and [PR #333](https://github.com/helloinnovators5/ODEIQuant-/pull/333); the whole-ecosystem audit refresh is merged in [PR #334](https://github.com/helloinnovators5/ODEIQuant-/pull/334). See the current global research and audit document for the latest verification snapshot. These merges do not make any OQ module verified built: the acceptance count remains 24 In Progress / 0 Not started / 0 Verified built until all six evidence categories are met.

# Engineering continuation — 25 December 2026

> Baseline reviewed: main `8618517ffa9091ddc5e08d785f4c71a176fa15ef`. This update records newly verified code-level gaps and PR #305; it does not change module acceptance totals.

## OQ-15 interrupted durable replay recovery — PR #305

- PR #305 adds an explicit `recovery_required` outcome when a durable idempotency reservation exists but the corresponding durable simulation-order record is missing. This covers the crash window between reservation and order creation.
- Non-terminal durable orders now require lifecycle reconciliation before retry; filled orders require portfolio reconciliation because the current paper workflow's virtual portfolio projection is not persisted by the order store.
- Regression tests cover the missing-order crash window and filled-order replay. The change remains simulation-only and never creates a second order or fill on replay.
- PR: https://github.com/helloinnovators5/ODEIQuant-/pull/305. CI is pending; do not merge or count this as accepted until required checks pass.

## Verified infrastructure gap — MongoDB driver provisioning

- `server/adapters/mongodb-runtime.mjs` and multiple MongoDB persistence adapters exist, and `server/runtime.mjs` accepts an injected `MongoClientClass`.
- The current `package.json` and `package-lock.json` do **not** declare the official `mongodb` driver. `server/index.mjs` calls `createServerRuntime()` without injecting a MongoDB driver class. Therefore setting `MONGODB_URI` in the current production entrypoint fails closed instead of connecting; the MongoDB adapter foundation is not a provisioned production runtime.
- Next work: add the official driver with a lockfile generated by the package manager, inject it from the server-only entrypoint, add replica-set integration tests and wire each adapter to its owning workflow. Do not hand-edit dependency lock metadata or claim production MongoDB readiness before these checks pass.

## MAC Vercel synchronization boundary

- The durable PostgreSQL execution store, server-side Vercel API client and injectable sync worker exist.
- Runtime composition still lacks the worker lifecycle, approved KMS/Vault secret resolver, real server-only Vercel credentials, ODEI project allowlist and trigger/recovery scheduling. No automatic environment synchronization is operational yet.
- Vercel environment mutation remains restricted to allowlisted Development/Preview environments. Production sync remains separately gated.

## Acceptance status

- 24 modules; 24 In Progress; 0 Not started; 0 Verified built.
- In Progress means engineering work exists. It is not a module completion claim.
- The existing frontend/API, deterministic quant engines, financial-domain foundations and CI suites remain substantial foundations; external market-data, AI and broker connectivity, authenticated production deployment and independent operational acceptance remain outstanding.

> **Authoritative continuation snapshot — main `97a2ef14444961fdf317903211eb9813c3b214e8` (21 December 2026):** PR #292 reconciled the whole-ecosystem research and implementation evidence; PR #293 corrected OQ-21 entitlement reporting so revoked licences have a distinct fail-closed denial reason; PR #295 added Uganda-first regulatory market-entry controls and preserved the separation between capital-markets, payment-services, broker-held assets and Quant Ledger; PR #297 hardened MAC sync by resolving and validating all secret references before the first Vercel mutation, with regression coverage for resolver failure. PR #293 passed CodeQL, PostgreSQL migration, TypeScript/JavaScript analysis, Chromium and validation checks before squash merge. PR #294 is merged and adds a server-only Vercel environment-variable API client for MAC. This is an adapter only: it does not yet compose the worker, durable request store, KMS/Vault secret resolver, runtime credentials, scheduler or allowlisted ODEI project. The existing MAC Vercel sync worker remains an injectable boundary, not an operational automatic-sync service. Earlier merged foundations include OQ-05 provenance safeguards, OQ-06 intelligence input validation, OQ-07 technical-analysis validation, OQ-08 research statistics/factor validation, OQ-09 immutable snapshots and advisory research council, OQ-10 strategy parser validation, OQ-12 arbitrage integrity, OQ-13 backtest validation, OQ-15 durable paper-order foundations, OQ-16 independent live-execution approval, OQ-17 portfolio snapshots, OQ-18 persistent emergency-stop foundations, OQ-19 append-only ledger, OQ-20 settlement-to-ledger posting and OQ-22 bounded webhook ingress. **Catalog acceptance remains 24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built.** This is workstream initiation status, not full implementation or acceptance. Vercel project search returned zero ODEI Quant projects at the last documented check. Production MongoDB driver/service provisioning, provider connectivity, broker certification, complete transactional settlement outbox/reconciliation, full MAC Vercel execution composition and live authenticated deployment remain outstanding.



# ODEI Quant — Current Implementation Status

## Current repository snapshot (21 December 2026 — parallel workstream expansion)

This section supersedes earlier dated counts and module-status tables below. The live catalog at [server/modules/catalog.mjs](../server/modules/catalog.mjs) is authoritative for delivery status.

- **24 total modules; 24 In progress; 0 Not started; 0 Verified built.** In progress: OQ-01, OQ-02, OQ-03, OQ-04, OQ-05, OQ-06, OQ-07, OQ-08, OQ-11, OQ-12, OQ-13, OQ-14, OQ-09, OQ-10, OQ-15, OQ-16, OQ-17, OQ-18, OQ-19, OQ-20, OQ-21, OQ-22, OQ-23 and OQ-24. Not started: none. No module has all six acceptance-evidence categories.
- OQ-03 now has a bounded administrative approval evaluator enforcing requester/approver separation, explicit scope and expiry; OQ-04 now validates attributed governance decisions, canonical timestamps, policy versions, HTTPS/opaque evidence references and independent reviewer sign-off; OQ-06 now normalizes provider-attributed news and economic calendar events and evaluates transparent category/impact/sentiment alert rules. These are deterministic domain foundations only; persistence, provider ingestion, delivery and deployed integration remain outstanding.\n- The six native strategy templates are implemented as deterministic completed-candle evaluators. Their signals are not broker orders and do not establish profitability or production readiness.
- OQ-17 now adds portfolio concentration/HHI diagnostics on top of exact long/short valuation and exposure; OQ-19 adds BigInt-backed trial-balance aggregation and account-level balance reporting; OQ-20 now requires provider, approval, value-time and reconciliation evidence before an approved settlement can transition to settled. These remain deterministic domain services without persistent account books, custody/payment-rail connections or production reconciliation.\n- OQ-05/OQ-11 now include a deterministic four-state market-regime classifier (calm, ranging, nervous, free fall), with three-consecutive-observation confirmation and conservative strategy routing. OQ-18 exposes a strict autonomous risk gate capped at 15% drawdown, 3% daily loss and three open positions, requiring protective stops and an emergency latch. The OQ-11/OQ-14/OQ-15 paper workflow uses this gate before intent reservation, risk approval, submission and fill. PR #267 adds a tenant/workspace/account-scoped MongoDB emergency-stop latch with monotonic revisions and manual compare-and-set restart; PR #269 wires an injected persisted-latch check at each paper-workflow authorization checkpoint and is merged. PR #270 is open with a tenant/workspace-scoped MongoDB simulation-order aggregate, atomic single-document state updates, optimistic versions and transition-event idempotency; runtime composition and adapter tests are included. The store is not yet called by the paper execution workflow, and external broker fills/reconciliation and account-wide reservations remain open. This is partially operational only: production MongoDB driver provisioning/injection, independently sourced account metrics, account-wide aggregation and broker-side kill/cancel controls remain outstanding.
- OQ-09 now rejects malformed or oversized citations, unsupported actions and invalid/missing paper-order notionals; OQ-10 rejects unknown fields throughout strategy/risk/rule/expression schemas; OQ-21 validates version lists, seat counts and expiry fields; OQ-22 includes signed-webhook validation, bounded in-process replay protection, a merged MongoDB durable replay adapter, and a merged provider-neutral ingress boundary (PR #265); provider-specific signature verification, HTTP route, durable inbox/outbox, retry worker and reconciliation remain outstanding; OQ-23 uses BigInt for exact proration rounding and invoice aggregation with safe-integer overflow rejection; OQ-24 rejects empty/duplicate/invalid mandate scopes and impossible approval thresholds. These are foundations, not complete integrations.\n- OQ-09/OQ-10/OQ-13 have a unit-tested MongoDB experiment-ledger adapter with immutable tenant/workspace-scoped records, frozen-dataset/code/configuration fingerprints, seeded runs, source references, metrics, replay/conflict detection and bounded history reads. A MongoDB runtime foundation now connects an injected driver, pings the database, prepares unique indexes for research experiments and execution idempotency, participates in readiness and closes its client during shutdown. This is **partially operational only**: `server/index.mjs` does not yet inject/provision the MongoDB driver, the adapters are not yet called by the owning research/execution workflows, and the control plane still persists to PostgreSQL. No production MongoDB service or live database integration test is claimed.
- OQ-08 now includes cross-sectional factor diagnostics (Spearman rank IC, quantile returns, top-minus-bottom spread and extreme-bucket turnover), Benjamini-Hochberg false-discovery-rate adjustment, and forecast-vs-naive error/directional metrics. OQ-13 signal-level backtests now report Sortino, annualized return, Calmar, positive-loss historical VaR/expected shortfall, absolute exposure and buy-and-hold comparison. These remain partial research/analytics functions: factor capacity/decay, point-in-time source coverage, complete rolling walk-forward and event-driven venue simulation remain outstanding.
- OQ-09 now includes a provider-neutral, four-role advisory research council with source-ID citation validation, bull/bear/analyst/quant-skeptic roles and a hard no-execution result. Model identifiers are configured from current provider catalogues; provider API adapters, credentials, production orchestration and live model calls are not connected. It also includes a bounded nightly-review selector that accepts at most three same-window, cost-aware, risk-adjusted backtest improvements and requires MFA plus distinct approvals before creating a pull-request approval record; it never edits or deploys code. The 02:00 scheduler, persistent review store and actual model-generated proposals are not connected.
- OQ-10/OQ-11 now also include deterministic market-making quote intents with inventory skew and post-only constraints, cash-bounded grid/DCA limit ladders with a protective-stop level, and volatility-adjusted momentum rotation across synchronised price histories. These are bounded strategy intents/rankings only; they do not place orders, reserve account-wide funds or establish profitability.
- OQ-14 now includes a fail-closed release-qualification evaluator requiring at least five years of point-in-time, survivorship-controlled walk-forward evidence, positive net out-of-sample returns that beat buy-and-hold, stronger benchmark Sharpe, max 15% drawdown, and 30 consecutive healthy paper days with every trade alert delivered through the configured Telegram channel. It only reports eligibility for separate human review; it cannot enable live execution. No five-year dataset, 30-day production paper record or Telegram delivery adapter is currently connected.
- OQ-15 now includes a deterministic pending-limit OMS aggregate for subsequent-bar touch, volume-capped partial fills, expiry and cancellation. It reserves buy cash locally within each order and releases the unused reservation as fills occur or the order terminates. The OQ-15 module report self-check exercises a subsequent-bar simulated fill. This remains in-memory: no durable order/fill persistence, account-wide cash/inventory reservation, atomic multi-order persistence or per-fill risk authorization is connected.
- Recent merged repository changes: PR #87/#88 (six versioned classic strategy templates); #96 (cash-reserving, volume-aware OQ-15 pending-limit OMS); #100/#101 (four-state regime classifier, strict autonomous risk policy and numeric-validator correction); #102 (four-provider advisory model council); #103 (external open-source stack and licence assessment); #104 (market-making, grid/DCA and momentum-rotation templates); #105 (mandatory OQ-18 gate through the paper execution workflow); and #106 (five-year walk-forward/30-day paper qualification evaluator and bounded nightly-review approval workflow). PR #106 head CI passed: 72 test files and 532 tests. PR #109 subsequently added OQ-08 factor/forecast diagnostics and OQ-13 risk/performance metrics; its CI passed lint, formatting, blueprint verification, type-check, all 537 tests across 72 files, Vite production build, dependency audit, CodeQL and database migration checks. Earlier CodeQL and PostgreSQL migration checks passed on the PR #102 main commit. PR #112 subsequently merged the MongoDB runtime lifecycle/readiness foundation. PR #113 reconciled implementation status documentation. PR #116 documented the VT Markets production execution programme with live activation gates. PR #117 merged authenticated, session-CSRF-protected governed change-request mutation routes; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #118 added an append-only MongoDB core domain-event ledger with tenant/workspace-scoped unique identity, canonical payload digests, replay/conflict handling and bounded aggregate history; all three CI workflows passed. PR #119 wired that store into MongoDB runtime startup/index preparation, exposed it through server runtime composition, and added branded core-context persistence; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #121 documented the OQ-01 trusted request-context boundary and its limits, including the need for transactional membership revalidation and the fact that the MongoDB event adapter is not full event sourcing. PR #122 bound event dispatch to the exact originating actor and request correlation context while preserving distinct cross-tenant/workspace rejection; Vite validation, PostgreSQL migration checks and CodeQL passed before merge. PR #123 reconciled the MAD/frontend module registry with the authoritative server catalog, restoring the correct 12 In progress / 12 Not started split; Vite validation, TypeScript/JavaScript analysis and CodeQL passed before merge. PR #124 reconciled implementation-status documentation with the merged OQ-01 and MAD changes; Vite validation and CodeQL passed. PR #125 normalized UUID identity comparisons returned by the trusted membership resolver and added mixed-case UUID regression coverage; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #126 and PR #127 hardened MongoDB execution-intent canonical JSON validation against non-JSON values, sparse/decorated/accessor-backed arrays, subclasses, symbols and unsafe object properties; their required CI checks passed. PR #128 hardened research-experiment ledger canonicalization, and PR #129 applied equivalent strict canonicalization to core domain-event payloads; their formatting corrections were validated and required checks passed before merge. PR #130 validates MongoDB persistence-envelope top-level records before reading fields, rejecting accessors, symbols, non-enumerable and unsupported properties for both research experiments and core domain events; Vite CI, PostgreSQL migration tests and CodeQL passed, and the PR was merged. PR #132 fixes CORS preflight handling for the contract-only configuration-sync and demo-data mutation routes, explicitly permits the documented CSRF/idempotency headers, and adds regression coverage; all four reported checks (validation, migration, TypeScript/JavaScript analysis and CodeQL) passed before the PR was squash-merged on 10 December 2026. The routes remain contract-only and return audited 501 responses; this merge does not implement secret management, Vercel synchronization or demo-data lifecycle mutations. These checks do not equal module acceptance: no module is Verified built.
PR #133 and PR #135 hardened OQ-16 live-approver identity validation (rejecting blank, padded, control-character and overlong approver identities); their required CI checks passed before squash merge. PR #134 recorded that targeted hardening without changing module acceptance counts. PR #136 hardened OQ-01 request-context attachment by clearing any previously branded context before asynchronous membership revalidation; a regression test proves resolver failure leaves no stale authorization context, and Vite CI, PostgreSQL migration tests and CodeQL passed before squash merge on 10 December 2026. These targeted security fixes do not complete OQ-01 or OQ-16 and do not enable live execution.
PR #139 hardened OQ-01 core-domain-event payload construction by recursively validating JSON values before serialization and event branding. It rejects accessor-backed and non-enumerable properties, symbol keys, sparse/decorated arrays, unsafe object keys, non-finite numbers, unsupported prototypes and excessive nesting; regression coverage verifies getters are not invoked. Vite CI, PostgreSQL migration tests and CodeQL all passed before squash merge on 10 December 2026. This remains a targeted event-integrity improvement: OQ-01 is not complete, and domain-event persistence is not yet adopted by all owning domain workflows.

- **MongoDB remains the accepted native datastore architecture, with a partially operational runtime foundation.** PR #112 adds an injected-driver MongoDB client lifecycle, startup ping, unique-index preparation for execution idempotency and research experiments, readiness integration, and shutdown. However, `server/index.mjs` does not yet provision/inject the official MongoDB driver, `mongodb` is not in the dependency lockfile, the execution-idempotency and research adapters are not yet called by their owning OQ workflows, and the control plane still uses PostgreSQL. PR #118 adds the append-only `core_domain_events` store and PR #119 initializes its indexes and exposes the store to trusted server composition. `appendCoreDomainEvent` accepts only branded events bound to the exact database-verified request context. The driver still must be provisioned in the production entrypoint, and domain mutations across modules still need to adopt the event persistence path. The new OQ-15 and risk workflows still use caller-supplied/in-memory state. Platform-wide MongoDB persistence is therefore not operational.
- MAC/Vercel synchronization and Demo Data lifecycle mutations remain incomplete. Existing admin API routes for configuration and demo-data are read-only; mutation contracts are explicitly not implemented. Do not treat the interface or ADR as an operational Vercel worker or secret manager.
- Live trading remains disabled. No credentials or live broker/exchange route are inferred from strategy templates or paper execution.


**Repository:** `helloinnovators5/ODEIQuant-`  
**Branch snapshot:** `main` includes PRs #116–#130 (VT Markets production execution programme, governed change-request mutations, MongoDB domain-event ledger/runtime integration, OQ-01 request-context and UUID hardening, MAD module-status reconciliation, and strict MongoDB persistence-envelope/canonical-data validation; merged 10 December 2026).  
**Status type:** Repository-verified feature-branch snapshot; not a production-readiness declaration.

## Source-of-truth requirements

The complete 39-page Version 1.0 + Version 2.0 blueprint is now preserved in [BLUEPRINT_SOURCE_TEXT.md](BLUEPRINT_SOURCE_TEXT.md). The [Server-Side Admin Foundation ADR](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md) is merged into `main` and defines the required trust boundaries, persistent records, approval controls, Vercel worker model, Demo Data isolation, MAD evidence rules and staged release gates. The new [master requirements and acceptance traceability register](REQUIREMENTS_TRACEABILITY_MASTER.md) maps the original platform scope, OQ-01–OQ-24, mandatory MAC/MAD controls, financial/security invariants and delivery gates. These documents preserve requirements; they do not change implementation status.

That preserved copy was cross-checked against the source blueprint word by word: both texts contain the same 11,209 words with identical counts, so nothing was dropped, duplicated or reordered except the cell order of wrapped table rows. One defect did surface and is fixed. Word writes list numbers at layout time, so the extraction had inherited a running sequence from earlier lists and started seven requirement lists above 1 (§22.1 at 9, §24.1 at 21, §29 at 31, §30 at 49, §32.1 at 52, §36.1 at 61, §39 at 70). Items are cited by number, so those lists now restart at 1 with their text untouched, and `npm run verify:blueprint` (wired into CI) fails if a future extraction renumbers a list or loses a page boundary.

One blueprint requirement is deliberately deviated from, and the deviation is recorded rather than left implicit in the [architecture decision record index](architecture/README.md): the browser client remains Vite + React rather than the blueprint's Next.js shell ([FRONTEND_FRAMEWORK_DECISION.md](architecture/FRONTEND_FRAMEWORK_DECISION.md)). MongoDB is the native datastore, restated platform-wide in [MONGODB_NATIVE_DATASTORE.md](architecture/MONGODB_NATIVE_DATASTORE.md); the control plane is implemented on PostgreSQL today and that layer is transitional, so [DATABASE_PLATFORM_DECISION.md](architecture/DATABASE_PLATFORM_DECISION.md) is superseded. Where a document and the repository disagree, the ADR index is the place that resolves it.

## Executive status

ODEI Quant currently has a working **Vite + React + TypeScript frontend foundation** with the MAC/MAD interface baseline, the OQ-01–OQ-24 registry, shared dashboard calculations, and a tested administrative API client contract.

It does **not** yet have the server-side platform required to operate privileged administration, persist authoritative module evidence, synchronize Vercel configuration, manage real demo-data jobs, or run the quant/trading services. The UI and API contract are foundations, not completed production services.

## OQ-01–OQ-24 implementation kickoff (5 December 2026)

All 24 module workstreams have now been opened in code through `server/modules/catalog.mjs`. The catalog contains the canonical module names, initial dependency graph, module-specific acceptance scope and graph validation. It distinguishes active workstreams from delivery status: 12 partial module slices are In progress, 12 remain Not started, and none is Verified built.

The first executable module slices are: OQ-07 Technical Analysis (deterministic SMA, EMA, Wilder RSI and MACD); OQ-13 Backtesting (lagged-signal simulation with fees/slippage, equity curve, drawdown and return metrics); OQ-08 Quant Research (statistics, covariance, correlation and OLS regression); OQ-01 Quant Core (verified-principal-derived tenant/workspace context, bounded immutable domain events, cross-tenant dispatch rejection and active-membership resolution); OQ-05 Market Data (exact-decimal OHLCV normalization, provenance and freshness); and OQ-18 Risk (deterministic fail-closed policy evaluation). These are partial slices, not complete modules.

OQ-02 Identity & Access has a separate, provider-neutral foundation: PostgreSQL-backed opaque admin sessions and workspace selection; KMS-encrypted OIDC transaction storage with hash-only state and one-time consumption; confidential authorization-code exchange and RS256 ID-token verification; browser-bound state-cookie callback; HttpOnly session and session-bound CSRF cookies; logout revocation; and explicit runtime composition hooks. The implementation notes are in [OQ02_OIDC_CALLBACK_BOUNDARY.md](OQ02_OIDC_CALLBACK_BOUNDARY.md), [OQ02_PERSISTENT_OIDC_TRANSACTIONS.md](OQ02_PERSISTENT_OIDC_TRANSACTIONS.md), [OQ02_OIDC_CODE_EXCHANGE.md](OQ02_OIDC_CODE_EXCHANGE.md) and [OQ02_HTTP_LOGIN_SESSION_ROUTES.md](OQ02_HTTP_LOGIN_SESSION_ROUTES.md). It is not operationally enabled: no approved ODEI ID issuer/client, concrete KMS or secret-provider adapter, deployed runtime injection, passkey lifecycle or controlled-provider evidence is present.

**Current acceptance boundary:** OQ-01, OQ-02, OQ-05, OQ-07, OQ-08, OQ-11, OQ-12, OQ-13, OQ-14, OQ-15, OQ-16 and OQ-18 have partial implementation and are In progress; no module is Verified built. OQ-01 now has database-derived tenant/workspace request context on authenticated browser-session requests and a protected workspace-selection route; full core orchestration, durable domain-event persistence, authoritative registry lifecycle and environment/feature-flag boundaries remain incomplete. OQ-02 has no approved/configured ODEI ID provider or concrete KMS/secret integration, deployed login runtime, passkeys, complete ABAC/delegation or API-credential lifecycle. OQ-05 has no licensed provider adapters or streaming/history persistence; OQ-18 is not yet a mandatory authorization gate in order paths. OQ-10 has no strategy persistence, sandbox runtime, review workflow or deployment authorization. OQ-15 is not connected to a persistent order store, OQ-16 gateway, fill reconciliation or any HTTP order route. OQ-07/OQ-08/OQ-13 are not yet connected to licensed market-data ingestion, full runtime deployment, security review or signed module acceptance. Other module-specific capabilities remain to be implemented in dependency order.

## OQ-01–OQ-24 deterministic engines, module reports and module screens (7 December 2026)

All 24 modules now have an executable deterministic slice, a public read-only evidence endpoint and a screen in the application. This is implementation evidence, not acceptance evidence: no module changed delivery status and none is Verified built.

- **Domain services.** `server/modules/` holds one engine per module. Eight existed (`core-context` OQ-01, `market-data` OQ-05, `technical-analysis` OQ-07, `research-statistics` OQ-08, `strategy-definition` OQ-10, `backtesting` OQ-13, `order-state-machine` OQ-15, `risk-engine` OQ-18); 16 were added for OQ-02, OQ-03, OQ-04, OQ-06, OQ-09, OQ-11, OQ-12, OQ-14, OQ-16, OQ-17 and OQ-19–OQ-24. Each is dependency-free and deterministic, performs no I/O and is covered by its own test file, so its output is reproducible without a network or a provider.
- **Provider seams, not simulated providers.** Live brokers/exchanges, KYC/KYB vendors, payment rails and AI model providers remain adapter interfaces — 16 are declared across the catalog. No credential for any of them exists in this repository, so the code names what is missing and refuses, rather than pretending a connection.
- **Fail-closed mutations.** Every mutation path requires an approval record carrying the exact operation scope, and approvals must be unexpired and attributable; tests assert that missing, expired, wrong-scope and unattributed approvals are rejected, including settlement and subscription cancellation. Nothing writes without an approval path.
- **Self-checking reports.** `server/modules/reports.mjs` assembles a report per module — engine path, exported functions, provider seams and a self-check recomputed on request. A check throws, and is reported as `fail`, when the property it claims no longer holds, so `pass` means the guard still works rather than that the function returned. `summarizeModuleReports()` currently reports 24 modules, 24 implemented, 24 self-checks passing, 16 adapter interfaces and 79 exported functions.
- **Public read-only API.** `GET /v1/module-reports` returns the index and `GET /v1/module-reports/{moduleId}` returns one report. They are unauthenticated because they expose no tenant data, credential or secret and carry no mutation, so there is no approval flow to bypass. Any other method answers `405 METHOD_NOT_ALLOWED` with `Allow: GET`; an id outside OQ-01–OQ-24 answers `404`.
- **Screens.** The module registry gained an IMPLEMENTATION column, an EVIDENCE column with one `Open` action per module and four evidence summary cards. `src/components/ModuleScreen.tsx` renders the engine path, exported functions, self-check facts, provider seams marked **Not connected**, upstream dependencies and the fail-closed notice. `src/lib/moduleReports.ts` rejects a payload that is not exactly 24 unique catalog reports and a report whose export count disagrees with its function list, so a proxy error or misconfiguration cannot make a module look implemented; when evidence is unavailable the screen says so instead of guessing.
- **Workbenches.** `server/workbench.mjs` now runs the real engine for all twenty-four modules, one entry per catalog id, and every module screen carries the form. Eight of them (`OQ-07`, `OQ-08`, `OQ-11`, `OQ-13`, `OQ-14`, `OQ-15`, `OQ-17`, `OQ-18`) calculate directly from user-supplied numbers. The other sixteen run the same engine against explicitly supplied inputs where a provider would otherwise supply them: OQ-01 binds an event envelope to a tenant context and demonstrates that a cross-tenant dispatch is refused, OQ-02 evaluates one permission against the role model, OQ-03 plans a workspace lifecycle move, OQ-04 judges jurisdiction admissibility and screens a counterparty, OQ-05 normalizes and ages a supplied OHLCV bar, OQ-06 classifies a headline, OQ-09 puts a proposal through the AI policy gate, OQ-10 statically validates a declarative strategy, OQ-12 prices a cross-venue basis against every explicit cost, OQ-16 resolves an execution mode and its retry ladder, OQ-19 posts and reverses a balanced journal entry, OQ-20 plans a settlement and reconciles it, OQ-21 labels risk and checks licence entitlement, OQ-22 negotiates an API version and authorizes a scoped key, OQ-23 prorates a period in integer minor units, OQ-24 enforces a desk mandate and refuses a cross-desk read. `GET /v1/workbench/{moduleId}` is stateless and unauthenticated for the same reason the reports are — it persists nothing, reads no tenant record and is a pure function of its query string — and it answers `405` with `Allow: GET` to any other verb, `404` for an id outside OQ-01–OQ-24, and `400 INVALID_INPUT` for a missing, malformed or over-budget parameter (a 24-parameter, 4096-character and 512-point cap). Every approval window is measured against a fixed clock, so the same query returns the same answer. Live orders stay refused: OQ-11 rejects `mode=live`, OQ-16 refuses live without a `live:execute` scope and OQ-18 applies its own policy, so the workbench cannot bypass a provider or an approval. `src/components/Workbench.tsx` renders one labelled field per parameter with working defaults; `src/lib/workbench.ts` rejects a payload that names a different module; and `server/roles-parity.test.mjs` sends every form's defaults through the engine, so a screen cannot ship a form that fails validation.
- **Role workspaces.** `src/data/roles.ts` mirrors the five user categories and their grants from `server/modules/access-control.mjs`, and `server/roles-parity.test.mjs` imports that table to compare it with the engine grant by grant, so the two cannot drift apart in silence. The topbar switcher (remembered in `localStorage`, unknown ids fall back to the first role) changes the dashboard, the KPI set and the sidebar menu through `src/components/RoleDashboard.tsx`, and a role change that cannot open the current page returns to the dashboard rather than stranding the console. A metric with no authoritative source shows a dash instead of a zero, so "not fetched" cannot be misread as "nothing there". The menu is a convenience and the API remains the authority.
- **Layout.** The header is sticky, the desktop sidebar is sticky at full viewport height, and the phone layout was reworked at 390 px: no horizontal page overflow, a scrollable registry table with a visible hint, wrapped panels and unchanged bottom navigation. Every destination is now split into tabbed, multi-card sections (`src/components/Tabs.tsx`: roving `tabindex`, arrow/Home/End keys, `aria-controls`/`aria-labelledby`, inactive panels kept mounted and `hidden`), so a page answers one question per tab instead of stacking every panel into one scroll. DM Sans and Manrope load from Google Fonts, preconnected and linked from `index.html`. Verified in a browser at 390×844 and 1440×900 — sticky header at `top: 0` while scrolled, sticky sidebar at `top: 0` at the bottom of a 2171 px page, 4 evidence cards, 24 self-check cells, engine path and two seams on OQ-16, and 11 list-valued self-check metrics on OQ-13.
- **Development default.** A committed `.env.development` sets `VITE_API_BASE_URL=same-origin` (plus the Vite proxy target), so a fresh checkout reaches the API through the dev proxy instead of the fail-closed 503. Vitest runs in `test` mode and never loads that file, so the client contract tests still prove the unconfigured client never calls the network.
- **Gates.** `biome check` clean across 141 files, `tsc -b` clean, 457 tests across 61 files (329 Node, 128 jsdom/RTL), production build and `verify:blueprint` pass.

**What this is not:** no licensed market-data feed, broker/exchange route, KYC/KYB vendor, payment rail, AI model or PostgreSQL-backed per-module persistence is connected, and no module has independent security review or signed acceptance. See [the module register](#module-by-module-register): 12 In progress, 12 Not started, 0 Verified built.

## Verified dashboard baseline

| Measure | Current value | Meaning |
|---|---:|---|
| Total core modules | 24 | OQ-01 through OQ-24 are registered |
| Verified built | 0 | No module has the required implementation, integration, security and acceptance evidence |
| Remaining | 24 | All 24 modules remain unverified |
| Verified completion | 0% | 0 ÷ 24 |
| Module registry state | 12 In progress, 12 Not started | Current canonical catalog delivery statuses; not a claim that any module is Verified built |

The shared MAD summary calculation counts only modules explicitly marked **Verified built**. Frontend scaffolds, documentation, API contracts and tests of shared foundations do not cause a quant module to count as complete.

## Post-quantum cryptography programme

A global standards and architecture investigation has been added in [POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md](POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md). It proposes an ODEI-wide PQC and cryptographic-agility programme aligned to NIST FIPS 203/204/205, NIST IR 8547 (October 2026), IETF TLS hybrid work, and relevant UK, US, EU, Canadian, Australian and Ugandan guidance.

**Implementation status: research/design only.** No PQC algorithm, hybrid TLS profile, certificate/signature format, KMS/HSM configuration, identity provider, cloud endpoint or production data-encryption setting has been changed. No production cryptographic inventory has yet been completed. Vendor support and deployed runtime capabilities remain unverified. Do not describe ODEI Quant as quantum-safe or PQC-enabled.

## Cross-cutting foundation status

| Area | Repository status | What exists | What is still missing |
|---|---|---|---|
| Frontend foundation | Implemented | Vite, React, TypeScript application and build configuration | Production deployment and full platform screens |
| MAD | Partial foundation | 24-module registry, dashboard summary calculations and tests | Authenticated authoritative backend data, per-module evidence, runtime health and operational telemetry |
| MAC | Partial foundation | Administrative interface/configuration surfaces, typed client contracts and transactional PostgreSQL change-request create/approve/reject/cancel service with immutable fingerprint and idempotency | Connected MAC routes/UI, configured identity/database, secret manager/KMS, Vercel worker, request executor/notification jobs and operational privileged controls |
| Module registry | Frontend baseline | OQ-01–OQ-24 records, unique sequential IDs and tests | Server-side system of record, ownership/dependency data and evidence-backed lifecycle workflow |
| Module evidence reports | Implemented (read-only, public) | `server/modules/reports.mjs` builds 24 reports with engine path, exports, provider seams and a self-check recomputed on request; `/v1/module-reports` and `/v1/module-reports/{id}`; strict client parser and one screen per module | Historical evidence, persistence, signed acceptance and any provider connection |
| Module workbenches | Implemented (read-only, public) for all 24 modules | `server/workbench.mjs` runs the real engine for every catalog id behind `GET /v1/workbench/{moduleId}`; bounded inputs, typed output and a run form on every module screen, with each form's defaults exercised by a parity test | Saved runs, any calculation that needs tenant data, and any result that would claim a live provider read |
| Admin API client | Client contract implemented | Typed dashboard/module/configuration/demo-data calls; safe request handling; CSRF and idempotency requirements for mutations | Connected authenticated API service and server-side CSRF enforcement |
| Admin API service | Partial server foundation | Node HTTP server factory, conditional PostgreSQL registry/RBAC/audit/configuration/demo-data/change-request adapters, OIDC RS256/MFA bearer verifier, provider-neutral browser login/callback/logout and session/CSRF route adapters, protected workspace-selection route, per-request membership context attachment, runtime OIDC composition hook, audited MAD/MAC/approval-queue read APIs and transactional change-request service source | Configured identity provider/KMS/secret providers, deployed runtime injection, ABAC and role-management runtime, remaining HTTP mutation routes, request executor/jobs/workers and deployment |
| Environment-variable governance | Partial read-only foundation | PostgreSQL metadata adapter and audited `GET /v1/admin/configuration/variables`; opaque `secret://` references only; no secret values returned | Vercel target mapping, owner catalogue, secret manager/KMS, metadata writes, approvals, synchronization worker, drift checks and rollback |
| Vercel synchronization | Not implemented | Contract for requesting governed sync | Worker, Vercel integration, allowlists, approvals, retries, drift checks, deployment verification and rollback |
| Demo Data | Partial read-only foundation | PostgreSQL adapter and audited `GET /v1/admin/demo-data`; the console opens with a labelled synthetic preview bundled in `src/data/demo.ts` (ON by default) and replaces it with the snapshot when the API answers. The demo page is a MAC surface and the only place demo data is read or managed | Governed ON/OFF, Hide/Show, Seed/Reset/Remove jobs, independent global control state, isolation enforcement, cleanup and operational audit evidence |
| Autonomous testing | Partial CI foundation | GitHub Actions type-check, Biome lint/format check, blueprint integrity check, test, build and npm audit gate (moderate+ threshold); 457 automated tests across 61 files in two Vitest projects (329 Node, 128 jsdom/RTL) | End-to-end orchestration, isolated test tenants, evidence ingestion and cleanup proof |
| OQ-02 OIDC login transactions | Partial implementation on feature branch | Migration 010; PostgreSQL store contract; KMS-encrypted nonce/PKCE payload; hashed state; expiry; atomic one-time consume; audit and replay tests; confidential OIDC code exchange/ID-token verifier; browser-bound login/callback/logout routes and CSRF cookie/header contract | Concrete KMS/secret provider, approved ODEI ID configuration, deployed runtime injection, controlled-provider acceptance and independent security review |
| OQ-02 Identity and privileged access | Partial OIDC/RBAC/session foundation | Browser Authorization Code + PKCE client, in-memory access-token storage, MFA ACR request, RS256 bearer verification, provider-neutral confidential OIDC code-exchange/ID-token verifier, PostgreSQL KMS-backed transaction-store contract, browser-bound OIDC start/callback/logout HTTP routes, HttpOnly session cookie, readable session-bound CSRF cookie/header, opaque backend session persistence and database-bound workspace selection | Concrete configured KMS/secret provider, approved ODEI ID metadata and client credentials, runtime OIDC factory composition with injected KMS/secret providers, approved ODEI ID metadata/credentials, controlled-provider E2E/security review, refresh-token lifecycle, passkey enrollment/recovery, ABAC, role-management workflows and explicit role grants/bootstrap |
| Quant/trading modules | Partial deterministic services | 24 dependency-free module engines with unit tests, fail-closed approval guards, recomputed self-checks, public read-only reports, a per-module screen and a read-only workbench on all 24 screens | Provider integrations, per-module persistence, independent risk controls, security review and signed acceptance evidence |
| Persistence, audit and observability | Partial repository foundation | PostgreSQL schema, registry/RBAC/audit adapters, transactional change-request/approval service, immutable fingerprint/idempotency and ephemeral PostgreSQL integration tests | Provisioned/configured database, HTTP-wired operations, request execution workers, durable metrics/logs/traces, alerting and recovery |
| Production release | Not deployed/verified | CI build validation | Hosting configuration, backend, deployment verification, security review and release acceptance |

## Engineering toolchain and quality gates

| Concern | Tooling | Command | Notes |
|---|---|---|---|
| Language/type gate | TypeScript 7 (`tsc -b`) | `npm run typecheck` | Strict project references over `src/` and the Vite config. |
| Lint + format | Biome 2 (`@biomejs/biome`) | `npm run lint`, `npm run format:check`, `npm run check` | One binary covers both linting and formatting. `typescript-eslint` cannot be used while `typescript` is pinned to `~7.0.2`, because its 8.x line peer-requires `<6.1.0`. |
| Test runner | Vitest 5, two projects | `npm test` | `server` project runs `server/**/*.test.mjs` under Node; `frontend` project runs `src/**/*.test.{ts,tsx}` under jsdom with Testing Library. |
| Unit/component tests | Node `node:test`-style suites + React Testing Library | `npx vitest run --project server` / `--project frontend` | `src/App.test.tsx` pins the honest baseline: 24 modules, 0 verified, no network call without an IdP, read-only approvals, demo data on by default with locked lifecycle controls. |
| Dependency integrity | Committed `package-lock.json` + `npm ci` | — | CI installs from the lockfile so a build cannot silently drift from the committed tree. |
| Runtime support | `engines` field | — | Node `>=20.19.0 <21 || >=22.12.0`, the range Vite 8 and Vitest 5 support. |

Lint policy notes: `noControlCharactersInRegex` is disabled because several security regexes deliberately reject control characters; a single file-scoped override disables `useArrowFunction` in `src/lib/identity-client.test.ts` because the mocked constructors are invoked with `new`. Both are recorded here rather than as comments inside `biome.json`, which must remain strict JSON.

**Known advisory:** none blocking. `biome lint` reports zero errors and zero warnings across 127 files as of 2026-12-07; the six `noDescendingSpecificity` warnings that previously appeared against the minified `src/styles.css` were fixed at the selector level (zero-specificity `:where()` wrappers plus two rule reorders) rather than suppressed, and each pair was checked against the component rules it could shadow.

## HTTP contract honesty

The published OpenAPI document previously described mutation routes that the service answered with `404`, which reads as "wrong URL" rather than "not built". The service now distinguishes the two:

- Paths published by contract but not implemented (`POST /v1/admin/configuration/sync-requests`, `POST /v1/admin/demo-data/operations`) answer **`501 NOT_IMPLEMENTED`**, and the refusal is written to the administrative audit trail before the response.
- Administrative read paths answer **`405 METHOD_NOT_ALLOWED`** with `Allow: GET` for any non-`GET` method.
- A `404` now means only "not part of this contract".

Both behaviours are covered by tests in `server/app.test.mjs` and described per operation by `x-implementation-status` in `docs/admin-api.openapi.yaml`. No state changes on either path.

## Server-side HTTP service foundation

A first server-side HTTP boundary is now implemented under `server/` and documented in [HTTP_SERVICE_FOUNDATION.md](architecture/HTTP_SERVICE_FOUNDATION.md). It uses Node's built-in HTTP module and does not change the existing Vite + React frontend architecture.

- Public liveness is separated from readiness. The standalone entrypoint binds to loopback by default; runtime conditionally wires PostgreSQL registry/RBAC/audit and OIDC bearer verification from server-only configuration. Readiness returns 503 until a configured database and complete identity/authentication path are available.
- Administrative dashboard and module reads require injected authentication plus an explicit `admin:read` authorization decision. Missing adapters, failed dependencies, malformed registries and adapter exceptions fail closed with sanitized responses.
- MAC configuration inventory (`GET /v1/admin/configuration/variables`) requires `admin:configuration:read` and returns allowlisted metadata plus validated opaque `secret://` references only. The SQL adapter never selects secret values; no Vercel target mappings are persisted yet.
- Demo Data inventory (`GET /v1/admin/demo-data`) requires `admin:demo-data:read` and reads only the isolated `demo_data.datasets` schema. The database constraint and adapter both require synthetic records; enabled/visible flags are derived from dataset states because no separate global control-state row exists. These endpoints are read-only and audit before returning data.
- The approval queue (`GET /v1/admin/change-requests`) requires `admin:change_request:read`, returns at most 100 sanitized summaries and excludes request payloads, secret references and idempotency keys. Queue listing is audited before response; the create/decision/cancellation service methods remain unavailable over HTTP.
- Migration `006_admin_permission_catalog` seeds the seven canonical administrative permission definitions used by MAD/MAC and change-request operations. It deliberately creates no roles or role assignments; an operator must explicitly provision role grants before an administrator can access the routes. CI asserts the catalog and absence of implicit grants.
- The registry response must contain the 24 unique canonical module IDs. A `Verified built` status is accepted only when the record contains all six required evidence categories with valid outcomes, references and timestamps. The HTTP layer allowlists response fields and does not serialize arbitrary adapter properties.
- Request correlation IDs, no-store caching, baseline security headers and exact CORS origin allowlisting are implemented.
- A read-only PostgreSQL adapter queries the module registry and current-version evidence in one repeatable-read transaction. Remote database connections require verified TLS. `server/runtime.mjs` wires the pool and adapter only when a server-only `DATABASE_URL` is configured; no database URL is configured in this repository environment.
- A PostgreSQL RBAC resolver maps a validated external identity subject to an active admin account, assigned roles and explicit permission rows; missing or malformed identity inputs deny access and database failures fail closed. Runtime wiring is conditional on database configuration. PostgreSQL CI verifies active assigned users are allowed, inactive users are denied and unassigned permissions are denied.
- A PostgreSQL audit writer inserts append-only events, validates actor/action/target/outcome/request identifiers, recursively redacts sensitive metadata keys and enforces an 8 KiB metadata limit. It returns the persisted event ID/time and fails closed on persistence errors. PostgreSQL integration CI verifies redaction and that database-level UPDATE is rejected. The runtime wires it only when a server-only database URL is configured.
- The browser retains its generic OIDC Authorization Code + PKCE client with tab-scoped transaction state and memory-only tokens. The server now also has a provider-neutral confidential code-exchange/RS256 ID-token verifier, KMS-backed OIDC transaction store, browser-bound callback, secure session-cookie/CSRF delivery and logout revocation. These are OQ-02 foundations only; no ODEI ID provider, KMS or client-secret provider is configured, and the default service entrypoint does not inject the login factory. The shell names every missing public setting in its unconfigured banner, and `npm run verify:oidc` replays the same validator against the values Vite will inline, so a wrong issuer or redirect URI is caught before a deploy; see [the administrator sign-in setup guide](operations/OIDC_ADMIN_SIGNIN_SETUP.md). `npm run dev:oidc` serves a real, loopback-only development issuer — discovery, JWKS, Authorization Code + PKCE, `acr`/`amr`/`auth_time` — so the browser path can be exercised locally against tokens the API verifier accepts; it refuses to start under `NODE_ENV=production`, binds `127.0.0.1` only and signs with an ephemeral key. Production still requires an operator-supplied tenant registration.
- The HTTP factory now requires an audit-writer adapter for admin reads and records successful reads plus denied/failed authentication and authorization attempts before responding. Audit failure returns `AUDIT_UNAVAILABLE` and no admin data is returned. The standalone entrypoint intentionally does not inject this adapter, so it remains unavailable.
- `server/runtime.mjs` conditionally wires the PostgreSQL pool, registry, RBAC resolver, audit writer and browser-session services when server-only database/origin configuration is supplied. It also accepts an explicit OIDC login factory, but the standalone entrypoint does not inject one. No database URL or approved identity/KMS providers are configured in this repository environment; readiness and administrative access therefore remain closed.
- A configurable OIDC bearer verifier checks RS256 signatures, issuer/audience/expiry/issued-at/authorized-party claims and MFA policy before mapping an external subject to an active administrator. The separate OQ-02 browser-login path now includes code exchange, ID-token verification, browser-bound state, secure session cookies, CSRF header delivery and logout revocation. No actual issuer/client credentials, concrete KMS/secret provider or deployed login factory is configured; passkeys, refresh-token lifecycle, ABAC and delegated/API credential management remain incomplete.
- A transactional change-request service creates requests with canonical SHA-256 fingerprints and per-requester idempotency keys, supports independent active-admin approval/rejection and requester cancellation, and records each transition in the same PostgreSQL transaction. Retries with the same key/fingerprint return the original request; key reuse with a different fingerprint fails closed. Raw secret/value fields are rejected; only opaque `secret://`, `kms://` or `vault://` references are accepted. A sanitized read-only approval-queue endpoint is now exposed; request creation, decisions and cancellation are not yet exposed through HTTP/MAC or connected to an executor. Every documented change-request mutation route is explicitly closed: it authenticates the caller, checks `admin:change_request:create`/`:decide`/`:cancel`, audits the attempt and then answers `503 MUTATION_SECURITY_NOT_CONFIGURED` without calling the domain service, because that service has no session-bound CSRF verifier wired through it (see [Administrative Backend Sessions and CSRF Design](architecture/ADMIN_SESSION_AND_CSRF.md)).
- PostgreSQL migration CI now runs the registry, RBAC, OIDC, audit and change-request adapters against the ephemeral PostgreSQL 16 database after applying all migrations. It verifies the 24 seeded module records, current-version evidence, active/inactive admin authorization, signed MFA token mapping, audit redaction/immutability, request idempotency, independent approval/rejection, cancellation and pooled-client release. It does not provision or contact an external database.
- Vitest integration tests exercise liveness, readiness, missing adapters, authentication, authorization, dashboard calculation, module filtering, evidence enforcement, response projection, error sanitization and origin allowlisting.

**Boundary:** these are repository-level HTTP/service foundations, not a deployed or operational admin backend. No database or identity provider is configured. OQ-02 session/login routes and CSRF enforcement exist as injectable code but remain disabled until approved ODEI ID, KMS and secret-provider dependencies are configured and deployed. Passkeys, refresh-token lifecycle, ABAC, full role/delegation management, request executor/queue/worker, Vercel integration and production deployment remain absent. Configuration, Demo Data and change-request queue routes are read-only; change-request creation, approval/rejection and cancellation answer `503 MUTATION_SECURITY_NOT_CONFIGURED` after authentication, authorization and audit, and no approved request is executed. The two mutation routes published by the OpenAPI contract answer `501 NOT_IMPLEMENTED` and are audited, rather than `404`.

## PostgreSQL control-plane schema foundation

The first PostgreSQL migration is merged into `main` at `database/migrations/001_control_plane_foundation.sql` (PR #11, merge commit `0fa9939377c30cc154e28538697c0e559df91787`). It defines the initial control-plane tables for administrators, roles/permissions, module registry and append-only evidence, environment-variable metadata with opaque secret references, change requests, separated approvals, idempotent jobs, audit events, and a separately namespaced synthetic Demo Data schema. It seeds the 24 canonical module IDs and names as **Not started**.

The migration adds database-level gates that reject self-approval, bind approval decisions to immutable request fingerprints, enforce legal change-request state transitions, and reject a **Verified built** transition unless all six evidence categories exist for the current module version. Approval, module-evidence and audit history reject row-level UPDATE/DELETE and statement-level TRUNCATE operations. PostgreSQL 16 regression tests cover these controls.

Follow-up hardening merged after the initial schema foundation:
- PR #12 hardened submitted change-request immutability and approval validation (merge commit `2db61e031bfd486d48b367530feaf6a46ddcc393`).
- PR #13 enforced the database state machine and approval-driven state changes (merge commit `574e329f829d8c313bbc77a6942d8f4d5b235f6b`).
- PR #14 added TRUNCATE protections for append-only evidence, approval and audit history (merge commit `9685ab1d6c52944b782abeb1a3cc32e381c2a169`).
- PR #16 merged `002_allow_approval_decision_transitions.sql` into `main` (merge commit `5eb0737dc6c78b3a986d8c7a3802c62581f5f5af`). It explicitly permits the approval-triggered `awaiting-approval → approved/rejected` transitions while still requiring the matching immutable decision row. It also adds a regression check against changing an approved request to rejected without a matching rejection record. The migration is present in the repository and passes PostgreSQL 16 CI; it has not been applied to any external database.
- Migration-integrity follow-up adds `003_migration_checksum_integrity.sql`: the ledger stores SHA-256 checksums for every numbered migration. The runner backfills checksums for already-recorded versions when this migration is first adopted, then fails closed if a previously stamped migration file changes. CI deliberately modifies an applied migration in a temporary regression fixture and requires the runner to reject it. The checksum baseline is established from the repository files present when migration 003 is first applied; it cannot prove that earlier historical files were never changed before that baseline existed.
- PR #23 merged migration 003, SHA-256 stamping and drift rejection (merge commit `b08320f5c82a8b1a4724fae0d624c767e829f2e0`). PostgreSQL 16 CI passed concurrent runner serialization, repeatability, the deliberate checksum-drift rejection fixture and the full control-plane invariant suite. Vite CI and CodeQL also passed. The exact runs are recorded in the automated verification section below.
- Migration 004 adds append-only protection to the migration ledger itself: UPDATE/DELETE and TRUNCATE are rejected, and the only permitted row update is the initial NULL-to-SHA-256 checksum stamp performed by the runner. Regression tests cover checksum mutation, row deletion and TRUNCATE attempts. This prevents a stamped checksum from being silently rewritten after its initial baseline is established.
- PR #25 merged migration 004 and its ledger immutability regression tests (merge commit `43de38a9d3fb736b354c9983dd0d01f9d4cc8e1e`). PostgreSQL 16 CI passed concurrent execution, repeatability, checksum-drift rejection, ledger mutation/deletion/TRUNCATE rejection and the full invariant suite. Vite CI and CodeQL also passed; exact runs are recorded below.
- Migration 005 adds a per-requester change-request idempotency key, a partial unique index and a validation constraint. The request immutability trigger now protects the key as well as the requester, operation, target, fingerprint, reason, payload and creation time. Existing rows remain compatible with NULL keys; new service-created requests require safe 16–128 character keys.

**Important boundary:** these are reviewed migration sources with passing PostgreSQL 16 CI; they have not been applied to a provisioned or production database. There is still no deployed API, configured identity provider, provisioned/external database instance, production runtime, request executor/worker, KMS, or Vercel integration. PostgreSQL registry/RBAC/audit/change-request adapters and the OIDC verifier are repository code only. PR #18 added `database/scripts/migrate.sh`, an ordered runner that skips versions already recorded in the migration ledger and verifies each migration records itself. PostgreSQL 16 CI applies all pending migrations, runs the runner a second time to verify repeatability, and executes the invariant tests. The runner is repository code only; it has not been pointed at an external or production database. PR #21 added a PostgreSQL session-level advisory lock held across the complete ordered migration scan, so concurrent runner invocations serialize rather than racing between separate connections. PostgreSQL 16 CI runs two runners concurrently against a fresh ephemeral database, then a third repeatability pass and the invariant suite; all passed. The schema is not yet an operational service and does not change any module's implementation status.

## Module-by-module register

Twelve modules have partial implementation slices and are **In progress**; the other 12 remain **Not started**. No module has complete acceptance evidence, so the Verified built count remains zero. These statuses describe delivery acceptance, not whether repository code exists: every row now has a deterministic engine, a passing self-check, a read-only report and a screen, and none of that is acceptance evidence.

| ID | Module | Current status |
|---|---|---|
| OQ-01 | Quant Core | In progress |
| OQ-02 | Identity & Access | In progress |
| OQ-03 | Quant Administration | Not started |
| OQ-04 | Compliance & Governance | Not started |
| OQ-05 | Market Data Engine | In progress |
| OQ-06 | Market Intelligence | Not started |
| OQ-07 | Technical Analysis | In progress |
| OQ-08 | Quant Research Lab | In progress |
| OQ-09 | AI Quant Engine | Not started |
| OQ-10 | Strategy Studio | Not started |
| OQ-11 | Algorithmic Trading Engine | In progress |
| OQ-12 | Arbitrage Engine | In progress |
| OQ-13 | Backtesting Engine | In progress |
| OQ-14 | Paper Trading | In progress |
| OQ-15 | Order Management System | In progress |
| OQ-16 | Exchange & Broker Gateway | In progress |
| OQ-17 | Portfolio Management | Not started |
| OQ-18 | Risk Management Engine | In progress |
| OQ-19 | Quant Ledger | Not started |
| OQ-20 | Treasury & Settlement | Not started |
| OQ-21 | Strategy Marketplace | Not started |
| OQ-22 | Developer Platform | Not started |
| OQ-23 | Subscription & Billing | Not started |
| OQ-24 | Institutional & White Label | Not started |

## Automated verification evidence

> **Read the run numbers below as history, not as the current pipeline.** They were produced
> before the lint, format and `npm ci` gates were added. The workflow now runs, in order:
> `npm ci` → `npm run lint` → `npm run format:check` → `npm run typecheck` → `npm test` →
> `npm run build` → `npm audit`. A run that predates this list passing does not prove the
> current gates pass; the first post-merge run is the baseline.
>
> The PostgreSQL workflow now also triggers on `server/**` (not just `server/adapters/**`)
> and on `package-lock.json`, because `server/app.mjs` and `server/runtime.mjs` wire the
> adapters together — a change there could break the suite with no adapter file touched.

Canonical administrative permission catalog is PR #58, head commit `431f87aceab8466142e0df506b4916105692c8a1` (merged to `main` as `2d7ddb96ea4a3463f65718e289e3c8498e9dfed7`):
- [Vite CI #47468807249](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807249) — **success**. Dependency audit, TypeScript checks, test suite and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47468807272](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807272) — **success**. Migration concurrency, repeatability, checksum/ledger integrity, permission catalog invariants, no-implicit-grants assertion and PostgreSQL adapter integration passed.
- [CodeQL #47468807260](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807260) — **success**.

Latest read-only change-request approval queue is PR #55, head commit `429393967b20abb63a8876cc695a569803dbb53a` (merged to `main` as `7febab23e556f553440497bf2d61d4ae3265a0be`):
- [Vite CI #47427415890](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415890) — **success**. All 118 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47427415384](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415384) — **success**. All migrations, concurrency/repeatability checks, schema invariants and change-request/registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47427415496](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415496) — **success**.

Latest opaque secret-reference compatibility verification is PR #53, head commit `ccf92d03dd2791a10e1b0b7fa3d999bfbf43c86c` (merged to `main` as `ffa91caa677e37fe92e62e4c6d55de5747c7e72e`):
- [Vite CI #47426016837](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426016837) — **success**. All 112 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47426016858](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426016858) — **success**. Migration serialization/repeatability, schema invariants and current change-request, configuration metadata and synthetic Demo Data adapter integration passed against ephemeral PostgreSQL.
- [CodeQL #47426017335](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426017335) — **success**.

Latest audited MAC configuration and Demo Data read APIs are PR #51, head commit `35b77ff4f76262182a7dd8f794d261467d7e2ad4` (merged to `main` as `1ef9deffc137be5626d1a48033760e2a00b0064d`):
- [Vite CI #47425035709](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035709) — **success**. All 111 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47425035571](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035571) — **success**. Migration serialization/repeatability, checksum/ledger invariants, current change-request service integration, configuration metadata adapter and synthetic demo-data adapter passed against ephemeral PostgreSQL.
- [CodeQL #47425035557](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035557) — **success**.

Latest idempotent transactional change-request verification is PR #48, head commit `66126e29e8aa014dc03acb1ac3aee1a683737e50` (merged to `main` as `bf33f9e87816dba79c06c884c2b6ff8347dcf087`):
- [Vite CI #47424049981](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049981) — **success**. All 96 tests across 13 files passed; npm audit, type-check and production build passed.
- [PostgreSQL 16 migration and control-plane integration #47424049836](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049836) — **success**. All five migrations applied; concurrent runner serialization, repeatability, checksum drift, schema invariants, OIDC/RBAC/audit integration, change-request approval/rejection/cancellation, idempotent replay and immutable-key enforcement passed.
- [CodeQL #47424049934](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049934) — **success**.

Latest strict CORS preflight support is PR #45, head commit `9cf7e362dd72499f8c8dc5951501a5462941adf6` (merged to `main` as `20d2040b2f314f2ade6d4eb127bd5b94d5b718e0`):
- [Vite CI #47422943741](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422943741) — **success**. All 86 tests across 12 files passed; npm audit, TypeScript checks and production frontend build passed.
- [CodeQL #47422943940](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422943940) — **success**.

Latest browser OIDC Authorization Code + PKCE client is PR #42, head commit `ff5c5e18d2f205617de566618c65026bf65ebe31` (merged to `main` as `37c94ee1d7372202bf99ce229753415acd98389b`):
- [Vite CI #47422426070](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426070) — **success**. All 83 tests across 12 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47422426188](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426188) — **success**. Migration serialization/repeatability, schema invariants and registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47422426088](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426088) — **success**.

Latest OIDC MFA bearer authentication is PR #39, head commit `9ccb47491aeb7acebb7c968c2a5f0b5b9754e9a4` (merged to `main` as `876d100ba7ea705babaf0d28b7dc4488e64770b8`):
- [Vite CI #47421084429](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084429) — **success**. All 69 tests across ten files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47421084441](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084441) — **success**. Migration serialization/repeatability, schema invariants, and live PostgreSQL registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47421084252](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084252) — **success**.

Latest conditional PostgreSQL runtime wiring is PR #37, head commit `5e6842026b300d686b9b108c88140e4ea4385fdd` (merged to `main` as `7be9d80044c7e690b1858c55430867d2d869189f`):
- [Vite CI #47419252736](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47419252736) — **success**. All 58 tests across nine files passed; npm audit, type-check and frontend production build passed.
- [CodeQL #47419252492](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47419252492) — **success**.

Latest mandatory HTTP audit verification is PR #36, head commit `1e49fb88c2be2c9bc776f7deb51877395b876058` (merged to `main` as `2de9d6a8d7ce2032103babb3317f7074f1b6e132`):
- [Vite CI #47418553912](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47418553912) — **success**. All 55 tests across eight files passed; npm audit, type-check and frontend production build passed.
- [CodeQL #47418553798](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47418553798) — **success**.

Latest PostgreSQL audit writer verification is PR #35, head commit `3ddf47ca0b438e705c9e5a301ce7356a7c2c7690` (merged to `main` as `c11e527606e1ea4671965e27c85df9fc46f9b9a3`):
- [PostgreSQL 16 migration, registry, RBAC and audit integration #47417914724](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914724) — **success**. The ephemeral database test wrote an audit event, verified recursive sensitive-field redaction, and confirmed database-level UPDATE rejection.
- [Vite CI #47417914856](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914856) — **success**. All 52 tests across eight files passed; npm audit, type-check and frontend build passed.
- [CodeQL #47417914837](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914837) — **success**.

Latest PostgreSQL RBAC resolver verification is PR #34, head commit `6033e71be38bbeafc2db168a87809761fae3f214` (merged to `main` as `78bd17f3031d527be726bfdbb168ee006c7612e8`):
- [PostgreSQL 16 migration, registry and RBAC integration #47417193704](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193704) — **success**. The live adapter test verified active role grants, inactive-account denial, unassigned-permission denial, and the registry integration against the ephemeral database.
- [Vite CI #47417193433](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193433) — **success**. All 47 tests across seven files passed; npm audit, type-check and frontend build passed.
- [CodeQL #47417193477](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193477) — **success**.

Latest PostgreSQL registry adapter integration verification is PR #32, head commit `c5604246f2adabdb848a132cce4ff654c3c6e771` (merged to `main` as `017dbb6bf53afbc3419edbcf37a83f153d70c3c7`):
- [PostgreSQL 16 migrations, schema invariants and live registry adapter integration #47416509479](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509479) — **success**. The workflow applied migrations concurrently, verified repeatability and checksum-drift rejection, ran schema invariants, then connected the adapter to the ephemeral database and verified all 24 seeded modules, deterministic ordering, current-version evidence filtering and pool-client release.
- [Vite CI #47416509288](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509288) — **success**.
- [CodeQL #47416509221](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509221) — **success**.

Latest PostgreSQL registry adapter verification is PR #30, head commit `1eeb873f168c8e5cf86c463d063df88e8edadbda` (merged to `main` as `d0d4be51baaba460f728c9a1f65b1b5b4bad01c1`):
- [Vite CI #47415732567](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415732567) — **success**. All 42 tests across six files passed, including PostgreSQL adapter tests; npm audit reported zero vulnerabilities, TypeScript checks and frontend production build passed.
- [CodeQL #47415732752](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415732752) — **success**.

Latest HTTP service foundation verification is PR #29, head commit `88eadbe39f34e06f38e1d84fc178bdd838dd1224` (merged to `main` as `a20d616e300ae60d2d11fa939c57fafa1bddd44f`):
- [Vite CI #47415093701](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415093701) — **success**. All 38 tests across five files passed, including the new HTTP security and readiness tests; npm audit, type-check and frontend production build passed.
- [CodeQL #47415093662](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415093662) — **success**.

Latest dependency audit CI is PR #27, head commit `f108e7aee18f5f603cfa514832b382e5c8c56d5d` (merged to `main` as `7e522581270457769400de37a7b0c775a5ce2a67`):
- [Vite CI with npm audit #47410703484](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410703484) — **success**. The resolved dependency tree reported **0 vulnerabilities**; type-check, all 27 tests and production build passed.
- [CodeQL #47410703554](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410703554) — **success**.

Latest immutable-ledger verification is PR #25, head commit `80988ef090618d27fc6c7c995fa1dbf068d95b61` (merged to `main` as `43de38a9d3fb736b354c9983dd0d01f9d4cc8e1e`):
- [PostgreSQL migration concurrency, checksum drift, ledger immutability and invariant tests #47410246562](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246562) — **success**.
- [Vite CI #47410246616](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246616) — **success**.
- [CodeQL #47410246541](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246541) — **success**.

Latest migration-integrity verification is PR #23, head commit `b509354e9a0c9347f64646ef8b6d73241646a557` (merged to `main` as `b08320f5c82a8b1a4724fae0d624c767e829f2e0`):
- [PostgreSQL migration concurrency, repeatability, checksum-drift and invariant tests #47409629401](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629401) — **success**. The drift fixture changed an already-applied migration file and the runner rejected it as expected.
- [Vite CI #47409629382](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629382) — **success**.
- [CodeQL #47409629397](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629397) — **success**.

Latest migration-runner verification is PR #21, head commit `9df77f634eb96d661f08ab5f58d9e31479a07032` (merged to `main` as `7eabc72cc7439d725e7b0d44f5ac0368151bc892`):
- [PostgreSQL migration concurrency, repeatability and invariant tests #47289529863](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47289529863) — **success**. Two concurrent runners serialized successfully; a third run skipped recorded migrations; invariant tests passed.
- [CodeQL #47289529881](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47289529881) — **success**.

The repository CodeQL workflow was upgraded to Actions v4 in PR #20 (merge commit `b6821dbeb6386a0de1053d80f44227123c9d9150`); its [CodeQL run](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288541635) and [Vite CI run](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288541634) both passed.

Earlier migration-runner baseline — PR #18, head commit `ec223bb9d17016d0e7a9cc6be7a471ed77f1a15a` (merged to `main` as `33fed87d1e954b9179670a816e6be636030206b3`):
- [PostgreSQL migration runner and invariant tests #47288106204](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106204) — **success**, including a second repeatability run.
- [Vite CI #47288106163](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106163) — **success**.
- [CodeQL #47288106198](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106198) — **success**.

These checks validate the PR head and migration runner against an ephemeral CI database. They are not a production deployment or an external database migration.

Latest observed successful GitHub Actions run for the prior `main` baseline:

- Commit: `347009a8a58405305e0bc54c63b0971f7a68a6a1` (PR #7 merge)
- PR validation: [GitHub Actions #47283310531](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283310531) — **success**
- CodeQL: [GitHub Actions #47283310620](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283310620) — **success**
- These checks validate the documentation update and security-analysis workflow. The prior application CI baseline remains recorded below; a fresh post-merge application CI run should be used as the current code baseline.

Additional passing checks previously recorded:

- [Run #47264232300](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47264232300) — CSRF mutation fixture and API response handling tests.
- [Run #47263992080](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47263992080) — unsafe administrative API path rejection tests.

These runs validate repository checks on their respective commits. The latest merged server-side administration architecture ADR was validated by PR #6: [CI run #47283009335](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283009335) and [CodeQL run #47283009372](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283009372) both completed successfully. These checks validate the documentation change and repository workflows; they do not demonstrate that a backend, Vercel worker, database, secret manager or trading service is deployed.

## Security and financial boundaries

- No secret values belong in browser code or `VITE_*` variables. MAC should handle metadata and opaque secret references; secret values belong in a server-side secret manager/KMS.
- Privileged MAC actions remain unavailable until server-side authentication, authorization, approvals, CSRF/origin validation, idempotency and audit are enforced.
- Demo data must remain synthetic and isolated from production users, financial records, customer funds, broker-held assets and live execution.
- ODEI Quant trading records/assets remain separate from ODELPay HUB payment and customer-funds systems.
- Live trading is not enabled by this frontend baseline.
- No production Vercel environment, credentials or financial systems were changed by the repository work recorded here.

## Next implementation sequence

1. Provision and approve the identity provider, relational database, secret manager/KMS, hosting target and isolated worker runtime required by [the server-side foundation ADR](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md).
2. Implement the server-side API, persistence and deployment environments without exposing secrets to the browser.
3. Implement ODEI ID, MFA, RBAC/ABAC, session management, approval workflows and immutable audit.
4. Build the authoritative module/evidence registry and connect MAD to it.
5. Complete the environment-variable catalogue and integrate the server-side secret manager/KMS.
6. Implement and verify Vercel sync in Development/Preview, including drift, retry, failure and rollback evidence.
7. Implement isolated Demo Data lifecycle jobs and cleanup verification.
8. Build autonomous test orchestration and publish evidence to MAD.
9. Deliver each OQ module against its original blueprint acceptance criteria; only then transition it to Verified built.

## Known residuals

These are open, deliberate and recorded. None is a silent gap.

| Residual | Detail |
|---|---|
| Database suite not executable on this workstation | No `psql`, `pg_ctl` or container runtime is installed locally, so the schema suite runs only in CI. `database/scripts/test.sh` was verified against a stubbed `psql` for its four decision paths (healthy, ledger mismatch, missing `DATABASE_URL`, propagating a suite failure) and syntax-checked with `bash -n`. The SQL itself is unvalidated locally. |
| Browser-level visual QA | Vitest/jsdom validates frontend state and DOM contracts, but component tests disable CSS and no real-browser or visual-regression pipeline is configured. Responsive layout and keyboard behavior still need browser-level acceptance evidence. |
| Administrative mutation integration | The current SPA uses direct OIDC bearer authentication; privileged mutation routes require a cookie-bound session and session-bound CSRF verification. The server runtime does not yet inject the production identity/session adapters. Approval actions therefore remain hidden, and the MAC configuration-sync and demo-data mutation routes remain audited 501 contract-only endpoints. |
| Workspace discovery | The server exposes a session-bound workspace-selection POST but no workspace-discovery GET for the browser. A workspace picker cannot be completed until a trusted membership-list endpoint and session bootstrap are integrated. |
| Branch backlog | Reduced from 81 to 20 remote heads on 2026-12-07 (61 merged branches deleted, 19 kept). [`docs/operations/BRANCH_PRUNE_RECORD_2026-12-07.md`](operations/BRANCH_PRUNE_RECORD_2026-12-07.md) lists every deleted tip SHA and the recovery command; the recurring procedure is [`docs/operations/BRANCH_PRUNE_RUNBOOK.md`](operations/BRANCH_PRUNE_RUNBOOK.md). |

## Status interpretation

This file is a point-in-time implementation report. Update it when repository evidence changes. Do not mark a capability complete solely because a screen, route, type, mock, contract or test fixture exists. A module is **Verified built** only after working functionality, integration tests, security review and acceptance evidence are recorded.

## Verified changes after the 10 December snapshot

- PR #133 and PR #135 hardened OQ-16 live-approval identity validation. `resolveExecutionMode` rejects missing, blank, padded, overlong and control-character approver identities. These are fail-closed validation improvements only; they do not enable live execution.
- PR #136 hardened OQ-01 request-context attachment by clearing stale trusted context before asynchronous workspace-membership revalidation. A resolver failure can no longer leave a previous request's context attached.
- PR #139 added canonical JSON validation for domain-event payloads, rejecting accessors, unsafe keys, sparse/decorated arrays, unsupported object types, non-finite numbers and excessive nesting before event branding. PR #140 recorded the evidence and limitations.
- PR #141 hardened browser-session authorization: a session without a database-resolved active workspace context is rejected for admin routes. This is targeted OQ-01 hardening, not full OQ-01 acceptance.
- PR #142 hardened CORS preflight handling for the contract-only configuration-sync and demo-data mutation paths. Those paths still return audited 501 responses; this did not implement either mutation.
- PR #143 connected the frontend Health panel to live `/v1/health` and `/v1/ready` probes, distinguishing process liveness from platform readiness.
- PR #146 made workstream labels derive from module delivery status and distinguished a missing self-check registration from a failed self-check.
- PR #147 added authenticated refresh for MAD/MAC snapshots, cancellable overlapping requests and clearing of cached administrative data on sign-out.
- PR #149 corrected demo-data presentation: bundled dataset metadata is labelled local preview only and is not reported as globally enabled or seeded into module engines.
- PR #150 added validated hash routing for all five destinations and OQ-01–OQ-24 detail screens, including direct links, refresh restoration, browser-history synchronization and role-aware destination redirects.
- PR #153 connected MAC inventory, distinct Vercel-target, pending-approval and latest-reported-sync metrics to the returned API metadata. Unavailable sources remain distinct from empty inventories and no sync-worker capability is implied.
- PR #155 removed the decorative workspace dropdown, labels workspace selection as not connected, and identifies the role selector as a local UI preview rather than an authorization grant. It also corrected the Health panel's readiness description to match the actual server probe (configured auth, PostgreSQL and optional MongoDB ping).
- PR #156 made module workbench requests abortable, prevents duplicate in-flight submissions, clears stale results when inputs change, and aborts requests when a module screen unmounts.
- PR #158 removed the misleading `server-enforced` identity-card label and states explicitly that the displayed role is a UI preview only.
- PR #160 labels local demo dataset rows as `Local bundle` / `Preview only`; service-provided scope and lifecycle state are shown only when a governed service snapshot exists.
- The merged PRs #141–#143, #146–#147, #149–#150, #153, #155–#156, #158 and #160 do **not** change module acceptance totals. The evidence-based registry remains **24 total, 12 In progress, 12 Not started and 0 Verified built**. No UI, route, workbench, local preview or targeted security fix alone satisfies a module's full acceptance criteria.
- Validation for the latest frontend route change: [Vite CI #49071882952](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49071882952) and [CodeQL #49071882961](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49071882961) both passed. MAC metrics validation: [Vite CI #49072328519](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072328519) and [CodeQL #49072328505](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072328505) both passed. Workspace/role preview validation: [Vite CI #49072644766](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072644766) and [CodeQL #49072644758](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072644758) both passed. Workbench lifecycle validation: [Vite CI #49072762954](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072762954) and [CodeQL #49072762969](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072762969) both passed. Role-card preview validation: [Vite CI #49072906522](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072906522) and [CodeQL #49072906548](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072906548) both passed. Local demo-table validation: [Vite CI #49073045712](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49073045712) and [CodeQL #49073045704](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49073045704) both passed.

### Frontend integration still blocked by backend capabilities

- MAC environment inventory is read-only. The Vercel sync mutation endpoint is contract-only and returns 501; no secret manager/KMS or Vercel sync worker is connected.
- Demo data in the frontend is local metadata for a MAC preview only. Enable/disable, hide/show, seed/reset and remove lifecycle operations are not connected; the mutation endpoint is contract-only and returns 501.
- The approvals queue is read-only. The browser's current direct OIDC bearer flow does not establish the cookie-bound session required by session-bound CSRF verification, and the production session adapter is not injected by the default server runtime.
- The workspace-selection POST is session-bound, but the browser has no trusted workspace-discovery endpoint or picker.
- These are explicit integration blockers, not frontend features to simulate. Do not enable buttons or show success until the corresponding server capability and acceptance evidence exist.


## Current snapshot correction — 14 December 2026

The catalog source still defines 24 modules with **12 In progress, 12 Not started and 0 Verified built**. The current main baseline is `1f14c79a8988334dfb4c0f186dfa6d3f1682a76f`. Frontend changes merged through PR #215 are recorded in [FRONTEND_COMPLETION_REGISTER.md](./FRONTEND_COMPLETION_REGISTER.md): PR #214 resets workbench state between modules; PR #215 corrects the false offline/network disclosure. Both PR Vite CI and CodeQL checks passed, and both post-merge main checks passed. PR #215 validation recorded 89 test files / 750 tests, successful production build and zero dependency-audit vulnerabilities.

**Do not interpret these frontend checks as module acceptance.** The default runtime still needs a trusted production OIDC login integration; browser-level Playwright acceptance is absent; the Vercel sync worker and secret resolver are not operationally verified; demo-data seed/reset is not implemented by the metadata lifecycle registry; and provider-backed module acceptance evidence remains outstanding. Enable/disable/show/hide/remove metadata operations and governed approval requests are not the same as Vercel execution or synthetic fixture creation.


## Frontend verification update — 14 December 2026

Main is at `36c669c4b59c9f2b3a5f51575e6056d79840a99f`. PR #218 and PR #219 are merged and their PR plus post-merge Vite CI and CodeQL checks passed. They prevent stale privileged admin snapshots and stale selected-workspace roles from being restored by delayed requests after sign-out/session change. Latest verified frontend test baseline: 89 test files / 757 tests, successful production build and zero dependency-audit vulnerabilities (PR #219 Vite CI [49215305815](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305815)); CodeQL [49215305791](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305791) passed. Post-merge main checks [49215507282](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507282) and [49215507246](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507246) passed.

The 24-module acceptance register remains 12 In progress, 12 Not started and 0 Verified built. Frontend route and workbench coverage is not equivalent to provider-backed module acceptance. Outstanding gates remain production OIDC/session deployment, tenant/workspace isolation verification, browser/mobile/accessibility acceptance, operational Vercel sync worker and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for each module, and deployed smoke/security/performance/rollback checks. Keep live trading disabled.


## Frontend verification update — PR #220 (14 December 2026)

Main includes merge commit `03e0f7784347f92eb162d29faee7079ced146fda`. PR #220 immediately revokes the authenticated frontend presentation when sign-out begins: in-flight admin reads are invalidated, permission and selected-workspace role state are cleared, privileged snapshots are removed, and navigation is restricted to the dashboard during the pending logout transition. Ordinary initial identity checks retain normal navigation behavior.

PR Vite CI [49218848864](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848864) passed (89 test files / 758 tests, production build, zero dependency vulnerabilities); PR CodeQL [49218848870](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848870) passed. Post-merge main Vite CI [49218993532](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993532) and CodeQL [49218993558](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993558) both passed.

The 24-module acceptance register remains 12 In progress, 12 Not Started and 0 Verified built. Outstanding gates remain production OIDC/session deployment, tenant/workspace isolation verification, browser/mobile/accessibility acceptance, operational Vercel sync worker and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for every module, and deployed smoke/security/performance/rollback checks. Keep live trading disabled.


## Frontend verification update — PR #223 (14 December 2026)

Main includes merge commit `bd4b7a8c76faed74bd9bbf8c45a4fc68a6e48ee6`. If server-managed logout fails, the frontend clears the prior administrator label and keeps privileged navigation locked; it does not fall back to a locally persisted, potentially privileged role-preview setting while the server session may still be active. A subsequent explicit sign-in begins a new transition.

PR Vite CI [49219467449](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467449) passed (89 test files / 759 tests, production build, zero dependency vulnerabilities); PR CodeQL [49219467480](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467480) passed. Post-merge main Vite CI [49219605183](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605183) and CodeQL [49219605188](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605188) are pending verification.

The 24-module acceptance register remains 12 In Progress, 12 Not Started and 0 Verified built. Existing production OIDC/session deployment, tenant/workspace isolation, browser/mobile/accessibility acceptance, Vercel sync execution and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for every module, and deployed smoke/security/performance/rollback gates remain open. Keep live trading disabled.


## Live authenticated deployment status — 14 December 2026

Production \`/v1/ready\` now fails closed unless PostgreSQL, trusted browser-session/CSRF security and a composed OIDC authorization-code browser login/callback adapter are all configured. This is enforced by merged PR #225 (\`9443334767a0ece665a4132aa46f69fa17edb851\`). PR checks passed: Vite CI [49220030113](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030113), PostgreSQL control-plane migration tests [49220030072](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030072), and CodeQL [49220030161](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030161). Post-merge main checks are pending verification.

**The ecosystem is not yet deployed as a live authenticated service.** Vercel reports no Git-linked projects, no Git origin connection and no deployment records for the team. Project creation failed because a Vercel GitHub Login Connection has not been added. The repository now contains a Vercel project configuration and Node.js API function entrypoint (merged PR #227), but the Vercel team still has no linked ODEI Quant project or deployment. A Vite static build does not serve the authenticated Node API.

Unblocker: add the GitHub Login Connection in Vercel. Engineering gates after that: create/link the Vite project; verify the already-implemented Vercel Node.js Function entrypoint and \`/v1/*\` routing in a live preview; configure production PostgreSQL, KMS, confidential OIDC client secret provider, trusted origins and MFA policy server-side; inject the complete OIDC browser-login adapter; perform real browser acceptance and verify the live health/readiness endpoints.

Other ecosystem gates remain: 24 OQ modules (12 In Progress, 12 Not Started, 0 Verified built), provider-backed acceptance, MAC Vercel sync worker and secret resolver, demo synthetic fixture seed/reset, tenant/workspace isolation, monitoring, rollback, accessibility/mobile and production smoke/security/performance testing. Live trading remains disabled.


## Vercel API hosting implementation update — 14 December 2026

PR #227 merged at \`0c1dd4e75cb408ed524f49f522be8f6a2073eb1d\`. A Vercel Node.js Function entrypoint now dispatches requests to the existing HTTP application; \`vercel.json\` rewrites \`/v1/*\` to the function, and the handler restores the canonical API URL while preserving query strings. The API client defaults to same-origin in production when no separate API base is configured. PR checks passed: 90 test files / 767 tests, production build, zero dependency vulnerabilities, PostgreSQL migration tests and CodeQL.

The Vercel GitHub Login Connection is still missing, so the project cannot yet be linked or deployed. Production browser authentication also remains blocked until approved PostgreSQL, KMS, confidential-client secret-provider, trusted-origin and OIDC adapter dependencies are supplied and verified. No live authenticated deployment is claimed.


## Vercel SPA routing update — 14 December 2026

Merged PR #230 (`4b9684ddd3fb15edebd72debf0f7372ba31dd0be`) adds the SPA fallback rewrite to `/index.html` after the `/v1/*` Node API rewrite and adds a regression test for rule ordering. Validation passed: 91 test files / 768 tests, production build, zero dependency vulnerabilities, PostgreSQL migration tests and CodeQL.

The API entrypoint and SPA fallback are now both present in the repository. Vercel GitHub Login Connection and a linked project are still absent, so live deployment, deep-link smoke tests, browser authentication and provider-backed ecosystem acceptance remain unverified.


## Frontend accessibility announcement checkpoint — 14 December 2026

PR #232 (`ef8cfa6b05bb5d7d110bcc5953b5277080999c55`) and PR #233 (`710b64b723ad11844e25e0d96613d40339f4eef7`) are merged. The workbench now announces its running/idle prompt and completed result through polite atomic live regions. PR #233 Vite CI [49237649636](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649636) and CodeQL [49237649593](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649593) passed. PR #232 post-merge main Vite CI [49237481154](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237481154) and CodeQL [49237480993](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237480993) passed. Full WCAG/axe, keyboard, focus, browser and deployed accessibility acceptance remains outstanding.

This checkpoint does not change module acceptance: 24 total, 12 In Progress, 12 Not Started, 0 Verified built. Live authenticated deployment remains blocked by the absent Vercel GitHub Login Connection and unconfigured production PostgreSQL/KMS/OIDC dependencies; provider-backed module integrations, Vercel sync execution and isolated demo fixture seed/reset also remain open.


## Mobile navigation accessibility update — 14 December 2026

PR #235 merged at `32e33475e78f9d6094766027c639ccedfd9e7287`. The phone navigation now uses a labelled modal dialog wrapper, focus entry/restoration, a Tab/Shift+Tab focus trap, Escape dismissal, and inert background content while open. Regression tests cover the keyboard flow. PR Vite CI [49242177521](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177521) and CodeQL [49242177553](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177553) passed; post-merge main Vite CI [49242397813](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397813) passed. Post-merge main CodeQL [49242397758](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397758) was still running at this checkpoint.

Full device/browser and WCAG acceptance remains outstanding. This change does not alter the module acceptance baseline (24 total, 12 In Progress, 12 Not Started, 0 Verified built) or the live deployment gates.


## Deployment environment indicator update — 14 December 2026

PR #237 (`4167654e0c3fce2b9faa3cc38bf2d98ee6d217e0`) replaces the hard-coded DEVELOPMENT badge with a validated environment label. PR #238 (`1fa8a1402d759503594a4ed1b25f46bc8436894a`) maps Vercel's built-in `VERCEL_ENV` into the public Vite environment value at build time, retaining `VITE_APP_ENV` as a fallback outside Vercel. Both PRs passed Vite CI and CodeQL. Post-merge main checks for PR #238 are still running at this checkpoint.

The label is public display metadata, not an authentication or deployment-health assertion. Vercel still has no linked ODEI project or deployment, and live authenticated provider acceptance remains outstanding.


## Continuation checkpoint — main ab103300c7e1900574b21e57981ea8abc246ea27

- Current main was re-inspected against the repository at this commit. The Vite CI, PostgreSQL control-plane migration tests, and CodeQL workflows for this exact push commit all completed successfully.
- The connected Vercel team `helloinnovators5-9220` still reports zero Git origin connections and zero linked projects. A fresh project search returned zero ODEI projects, and the deployment list returned zero deployment records. This is an account/deployment blocker, not a CI failure.
- The Vercel function entrypoint `api/[...path].mjs` still composes `createServerRuntime()` without injecting `createAdminOidcRuntimeLogin`. The OIDC factory requires approved server-side KMS encrypt/decrypt and confidential-client secret-provider capabilities, plus exact issuer/client/endpoint/origin/MFA configuration. These must not be guessed or moved into public Vite variables. Readiness must remain fail-closed until the trusted composition is configured.
- The last authoritative module acceptance register remains **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. No module status is promoted by this checkpoint. Deterministic calculations, UI coverage and CI success are not substitutes for provider-backed and deployed acceptance evidence.
- MAC Vercel sync execution/secret resolver, synthetic demo fixture seed/reset, real OIDC/browser and tenant-isolation acceptance, provider-backed acceptance for each applicable module, and deployment smoke/security/accessibility/performance/rollback evidence remain open. Live trading remains disabled pending its separate qualification and authorization gates.
- No open pull requests were returned by the repository's current open-PR search at this checkpoint.

**Next execution:** reconnect GitHub in Vercel Account Settings → Login Connections and authorize `helloinnovators5/ODEIQuant-`; then re-check the team context, create/link the Vercel project, deploy a preview, inject the approved server-only production dependencies, and run the real-browser and provider acceptance gates. Do not claim a live deployment before those steps are evidenced.


## Repository continuation checkpoint — 20 December 2026

- Main baseline after browser acceptance expansion: `719f3e6784461a82f5a36541f6eaa13ead31a1fd` (PR #245).
- PR #243 corrected the production readiness predicate for a composed browser OIDC/session lifecycle; PR #244 added real Chromium shell/responsive tests; PR #245 added browser coverage for all 24 module detail routes and keyboard navigation of the overview tabs. All PR-level Vite CI, Chromium browser, and CodeQL checks passed.
- The latest authoritative module acceptance counts remain **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. Browser route rendering, deterministic workbench tests and successful CI are not six-category module acceptance evidence.
- Production OIDC/KMS/client-secret composition, Vercel account GitHub connection and linked project, tenant/workspace isolation against real identities, MAC Vercel sync worker/secret resolver, synthetic demo fixture seed/reset, connected provider acceptance, and production smoke/security/accessibility/performance/rollback remain outstanding. No live deployment is claimed. Live broker execution remains disabled until its separate qualification and release gates pass.
- PR-level check evidence: PR #244 Browser E2E [50599547554](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547554), Vite CI [50599547493](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547493), CodeQL [50599547459](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547459); PR #245 Browser E2E [50599716366](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716366), Vite CI [50599716324](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716324), CodeQL [50599716322](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716322).
- PR #245 post-merge main workflows are pending at the time this checkpoint is drafted and must be reconciled after completion.


## Verified repository checkpoint — 20 December 2026

- Main commit: `cbc7602640bfe3d143b0330d05583b2507e3d1bc` (PR #247).
- Post-merge GitHub Actions checks on this exact main commit: production-build Chromium browser acceptance (`chromium`), repository validation (`validate`) and TypeScript/JavaScript CodeQL analysis all completed successfully.
- The Chromium suite now starts the Vite production build and serves it with `vite preview` at `http://127.0.0.1:4173`; it does not use the Vite development server for acceptance.
- The browser suite covers desktop navigation, sidebar interaction, a 390px viewport, all OQ-01–OQ-24 module deep links, module identity/headings, return navigation, and keyboard navigation across Overview tabs.
- This is frontend/build acceptance evidence only. It does not prove a live OIDC issuer, production KMS/client-secret integration, deployed tenant isolation, Vercel environment mutation, fixture seeding/reset, durable MongoDB workflows, or live broker execution.
- Module acceptance remains **24 total / 12 In progress / 12 Not started / 0 Verified built** until each module has its complete six-category acceptance evidence. Do not infer module completion from browser coverage.



## Post-merge verification — PR #248 (20 December 2026)

- PR #248 merged at `ea0fb53f4aa29869a888fdec66220153fe86dded`.
- PR-level Vite CI, production-build Chromium E2E and CodeQL all passed before merge.
- Post-merge main Vite CI run `50600871320`: success.
- Post-merge main production-build Chromium E2E run `50600871325`: success.
- Post-merge main CodeQL run `50600871324`: success.
- PR #248 reconciled documentation only; it did not change application code, module acceptance status, deployment readiness or provider integrations.
- Current module evidence count remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**.


## OQ-03 authorization hardening — PR #253 (20 December 2026)

- PR #253 merged to `main` at `953b6dd655ca74d6f210effa9e566df2769c14dd`.
- Workspace transition planning now fails closed for unknown membership roles. Role assignment rejects unsupported actor/target roles and malformed target-user identifiers (blank, overlong or control-character-containing values). Account-policy validation rejects unknown fields.
- Regression tests cover the unknown-role, malformed-identity and unsupported-policy cases.
- PR-level Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests passed on head `881da8722421f4a32831e82955f8c0ac49fa7014`.
- Post-merge main checks for Vite CI, Browser E2E, CodeQL and PostgreSQL migration tests were still in progress at the time of this checkpoint. No post-merge pass is claimed until those exact-commit runs finish.


## Primary-destination browser acceptance — PR #254 (20 December 2026)

- PR #254 merged to `main` at `ae70d66e66d7ba8be7fcf2ac28a768f3a0e3f8bc`.
- Expanded the production-build Chromium suite to exercise all five primary destinations, browser back/forward history, runtime page-error detection, and horizontal-overflow checks at 320, 360, 390, 680 and 768 CSS pixels.
- Corrected the Playwright locator to match the Module registry button's accessible name, which includes its module-count badge. The corrected PR-head Browser E2E run `50604084506`, Vite CI run `50604084517`, and CodeQL run `50604084510` all passed on head `7f840fae35cd951ad401ae28d19111cb9b2d90e5`.
- Post-merge main Vite CI `50604196882`, Browser E2E `50604196947`, and CodeQL `50604196933` were queued at this documentation checkpoint; do not claim those exact-main checks passed until verified.
- This is unauthenticated production-build frontend acceptance only. It does not verify deployed OIDC/session behavior, tenant isolation, MAC execution, Vercel sync, demo fixture seed/reset, provider acceptance, or live trading.
- The 24-module acceptance baseline remains 24 total / 12 In Progress / 12 Not Started / 0 Verified built. Live authenticated deployment remains blocked by the missing Vercel GitHub Login Connection and approved production-only OIDC/KMS/database dependencies.


## Reconciled main validation — 20 December 2026

- Current main documentation checkpoint: `a25cc003208287ea2df65012d3fa781d74dd12c9` (`docs: record PR 254 browser acceptance`).
- The exact main commit's Vite CI run `50604221960`, production-build Chromium Browser E2E run `50604221998`, and CodeQL run `50604221950` all completed successfully.
- PR #253 post-merge Vite CI run `50603408073` and PostgreSQL control-plane migration run `50603408040` passed. Its intermediate post-merge Browser E2E and CodeQL runs were cancelled when subsequent main commits superseded that revision; PR-head checks had passed, and the newer exact-main checks above passed.
- PR #254's corrected PR-head Vite CI `50604084517`, Chromium Browser E2E `50604084506`, and CodeQL `50604084510` all passed before merge. The later main commit above also passed all three workflows.
- These checks verify repository validation, production-build frontend behavior and static analysis. They do not establish a live Vercel deployment, configured production OIDC/KMS/database, tenant isolation in a deployed environment, automatic Vercel environment execution, demo fixture seed/reset, or provider-backed module acceptance.
- The authoritative module baseline remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**. No module is promoted by these frontend checks.
- Current external blocker is unchanged: the Vercel team still has no GitHub Login Connection, linked ODEI Quant project or deployment. The connected Vercel account must be linked before deployment verification can proceed.



## Emergency-stop recovery validation — PR #256 (20 December 2026)

- PR #256 merged to `main` at `f552cca9d37bd93a4bf00a0a1cd414b629ba901c`.
- The OQ-18 in-memory emergency-stop latch now validates restart drawdown and daily-loss fractions against finite 0–1 bounds, matching the observation-time validation. Negative and over-range recovery measurements are rejected and cannot clear the latch.
- Regression tests prove invalid recovery inputs throw while the latch remains engaged.
- PR-head Vite validation, production-build Chromium browser acceptance, CodeQL and PostgreSQL migration checks all passed on head `14d5aa2e6418e017c99840f1a0298fd55e5a833d`.
- Post-merge main checks were queued at the time of this checkpoint. This is a targeted fail-closed hardening change only: the latch remains in-memory and is not a durable production kill switch. Module acceptance remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**.


## Verified continuation checkpoint — 21 December 2026

- PR #262 merged to `main` at `f5bd3196465fedc91d3a94edb62c93634544afa5`. It adds the MongoDB-backed OQ-22 webhook replay guard with unique provider/event identity, TTL expiry, expired-identity reclamation, duplicate handling, fail-closed storage behavior, tests and integration documentation.
- PR-head checks passed on `068a738df0513f40917970e9e629203e6e67fc37`: Vite CI run 50723662151, Browser E2E run 50723662250, PostgreSQL migration run 50723662172 and CodeQL run 50723662119.
- Post-merge checks on the merge commit were still running: Vite CI 50723920744, Browser E2E 50723920746, CodeQL 50723920760 and PostgreSQL migration tests 50723920844.
- OQ-22 remains **Partially operational**: the durable adapter is merged but is not yet wired to the webhook receiver; production MongoDB driver/service provisioning and runtime injection remain absent.
- Current authoritative catalog: **24 active / 24 In Progress / 0 Not Started / 0 Verified built**. Earlier 12 In Progress / 12 Not Started counts in dated checkpoints are historical snapshots. Activation of every workstream is not completion or acceptance.
- Production blockers remain: Vercel GitHub Login Connection and project/deployment; approved production PostgreSQL/KMS/OIDC configuration; MAC secret resolution and Vercel sync worker; demo-data fixture lifecycle; provider-backed market data/AI/broker integrations; durable OMS and risk state; real tenant-isolation and deployed acceptance. Live broker execution remains disabled.


## OQ-22 durable replay runtime follow-through — 21 December 2026

- PR #262 merged the MongoDB-backed replay guard with unique provider/event identity, TTL expiry, expired-identity reclamation, duplicate rejection and fail-closed storage behavior. PR-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed. On the merge commit, Vite CI, Browser E2E and PostgreSQL migration tests passed; CodeQL was still running at last inspection.
- PR #264 is open and adds startup creation/index preparation for the `webhook_replay` collection, exposes the durable replay guard through MongoDB runtime and server runtime composition, and tests that wiring.
- PR #264 does not add a provider HTTP receiver. Production MongoDB remains optional and requires an injected driver, URI and database name. The runtime executable does not provision those dependencies. Receiver dispatch must verify signatures, await durable replay consumption and fail closed before side effects.
- No module is Verified built. Current catalog: 24 active / 24 In Progress / 0 Not Started / 0 Verified built.


## Latest verified repository continuation — OQ-22 runtime composition

- PR #264, **feat: compose durable webhook replay store into MongoDB runtime**, merged to `main` at `bb0e7c1ea5ca1398d5822aec89be1cf1a262f1e0`.
- MongoDB runtime now initializes the `webhook_replay` collection and its unique provider/event and TTL indexes, exposes the durable replay guard, and makes it available through server runtime composition.
- The corrected PR head was `6dc8f6a24a36e0af0029a790c1bbb052024bcce4`. Vite CI, production-build Browser E2E, CodeQL and PostgreSQL migration checks all passed on that PR head before merge.
- Exact post-merge main checks on `bb0e7c1ea5ca1398d5822aec89be1cf1a262f1e0` were queued at this checkpoint: Vite CI run 50724547113, Browser E2E run 50724547033, CodeQL run 50724547046 and PostgreSQL migration run 50724547076. Do not report post-merge checks as passed until each exact-commit run completes successfully.
- OQ-22 remains **partially operational**: the replay guard is now runtime-composed when MongoDB is configured, but the official MongoDB driver/service is not provisioned by the production entrypoint and no provider-facing signed webhook receiver is connected. Signature verification, provider event normalization, durable inbox/dispatch, retry/reconciliation and real MongoDB concurrency acceptance remain open.
- The authoritative catalog remains **24 active workstreams / 24 In Progress / 0 Not Started / 0 Verified built**. Workstream activation is not module completion. No module currently has all required acceptance evidence.
- Live authenticated deployment remains blocked by the Vercel GitHub Login Connection/project, approved production database/KMS/OIDC dependencies and deployed browser acceptance. MAC Vercel secret synchronization, demo-data fixture seed/reset, provider-backed market data/AI/broker integrations, durable OMS/risk state and live execution qualification remain outstanding. Live broker execution remains disabled.


## Parallel continuation — OQ-12 and OQ-15 (21 December 2026)

- **OQ-15 PR #270** adds tenant/workspace-scoped MongoDB simulation-order aggregates, unique order identity, optimistic version checks, transition-event idempotency and runtime composition. CI exposed a test-fixture mismatch in the cross-workspace write assertion; the fixture has been corrected and checks are rerunning. The adapter remains simulation-only and is not yet composed into paper execution.
- **OQ-12 PR #271** strengthens cross-venue arbitrage screening: rejects duplicate venue legs, inconsistent instrument or quote-currency metadata, zero liquidity and excessive fee inputs. Regression tests added. Initial formatter failure corrected; updated-head checks are pending/running.
- Neither PR is merged or counted as accepted completion. Both remain simulation/domain foundations, not live execution authorization.

- **OQ-09 PR #272** now adds a defensive deep copy and freeze of research market snapshots, canonical UTC timestamps, bounded source/snapshot complexity and rejection of cycles, accessors, sparse arrays and non-JSON values. Regression tests cover nested mutation attempts and malformed snapshots. Provider/model IDs remain subject to live provider catalogue and entitlement verification. PR checks are pending/running; this work is not merged.


### Verified OQ-15 simulation order aggregate — PR #270

Merged at `62a71666d00d7faa97f239a01cf5d6217306008e`. The MongoDB simulation order aggregate has unique tenant/workspace/order identity, optimistic version transitions, idempotent transition-event recording and runtime exposure. Its tests and all four required CI workflows passed. It is not yet composed into paper execution and does not complete broker order/fill persistence, account-wide reservations or reconciliation.


### Verified OQ-12 cross-venue market integrity — PR #271

Merged at `9341be38f07ab588a79f9b0576116c49b26408d7`. The arbitrage detector rejects duplicate venues, inconsistent instrument/currency metadata, zero liquidity and excessive venue fees. Regression tests and all four required CI workflows passed. This is simulation-only screening, not broker execution or proof of executable arbitrage.

### OQ-09 immutable research snapshot — PR #272

Open. The current branch adds deep defensive cloning/freezing, canonical UTC timestamp validation, source-count and snapshot complexity bounds, and rejects cycles, repeated references, accessors, sparse arrays and non-JSON data. The first Vite CI failure was a formatting issue and has been corrected on the branch. The corrected head's CI has not yet been observed; do not treat this PR as merged or passed.


## Continuation checkpoint — 21 December 2026 (verified repository state)

- **OQ-09 PR #272 merged:** `d3ff394a598102a1b2605d2b7fc911b9934941e8`. All four required checks passed (Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests). Research snapshots are now defensively copied/frozen, timestamped with canonical UTC timestamps, complexity bounded and validated against cycles, accessors, sparse arrays and non-JSON values.
- **OQ-15 PR #273 open:** [connect durable simulated orders to paper execution](https://github.com/helloinnovators5/ODEIQuant-/pull/273). The proposed runtime entry point composes MongoDB execution idempotency, emergency-stop and simulated-order stores; persists order lifecycle transitions with optimistic versions and deterministic transition IDs; and returns the durable order on replay without applying a second fill. All four PR checks were still running at this checkpoint. Not merged or accepted yet.
- OQ-15 remains simulation-only. Atomic persistence of order, portfolio, cash/inventory reservation and fill is not yet implemented; external broker reconciliation remains outstanding.
- Current module catalog remains 24 In Progress / 0 Verified Built. This is an activation register, not a claim that every module is implemented.
- Production MongoDB provisioning, authenticated Vercel deployment, MAC-to-Vercel environment sync, production OIDC/MFA/KMS, independent account-wide risk aggregation and broker certification remain blockers.


## Authoritative continuation — 21 December 2026 (main `e9c75c2beec8de09bd3a24a1314459c179327496`)

- **OQ-09 PR #272 merged:** `d3ff394a598102a1b2605d2b7fc911b9934941e8`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. Model research snapshots are defensively cloned/frozen, canonical-UTC timestamped and complexity-bounded.
- **OQ-15 PR #273 merged:** `e9c75c2beec8de09bd3a24a1314459c179327496`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. The runtime now composes MongoDB execution-idempotency, emergency-stop and simulated-order stores into a paper-execution entry point; order creation and lifecycle transitions are persisted, version-checked and idempotent. Replays return the durable order without applying another paper fill.
- OQ-15 is still a simulation workflow, not a complete live OMS. Portfolio/fill/cash reservations are not transactionally committed with the order aggregate; account-wide atomic reservations and external broker reconciliation remain open.
- **OQ-22 next parallel task:** a bounded HTTP webhook ingress route is being added to compose injected provider signature verifiers and dispatchers with the durable MongoDB replay guard. No provider-specific signature implementation or production webhook provider has been certified.
- Module catalog remains 24 active / 24 In Progress / 0 Verified Built. This activation count is not completion evidence.
- Production MongoDB driver/service provisioning, live authenticated Vercel deployment, MAC-to-Vercel secret sync, production OIDC/MFA/KMS, provider-backed market data, independent account-wide risk aggregation and broker certification remain blockers.


## OQ-22 webhook HTTP ingress — parallel implementation (21 December 2026)

PR #274 is open: [bounded provider webhook HTTP ingress](https://github.com/helloinnovators5/ODEIQuant-/pull/274). It adds a POST-only `/v1/webhooks/:providerId` route, exact raw-body pass-through for injected provider verifiers, a 1 MiB request limit, sanitized handler failures, provider allowlisting, and runtime composition with MongoDB durable replay protection. Runtime rejects webhook provider configuration when durable MongoDB replay storage is absent. The PR also preserves the merged OQ-15 runtime paper-execution composition. Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks were queued at the time of this update; PR #274 is not merged.

Provider-specific signature implementations, real provider configuration, durable inbox/outbox, retry processing and reconciliation after dispatch failure remain outstanding. The replay guard consumes an event identity before dispatch, so a dispatch failure requires an explicit recovery/reconciliation workflow rather than blind replay.


> **OQ-22 PR #274 CI correction — 21 December 2026:** An initial Vite CI run found formatting-only issues in the new webhook route and tests; those were corrected. On corrected head `ea58536ea7caf055187a1fc5dcd088bb2b921be3`, Vite CI, Browser E2E and PostgreSQL migration tests passed; CodeQL remained in progress at the latest check. Do not merge until CodeQL also completes successfully.


## Verified OQ-22 webhook ingress merge — 21 December 2026

PR #274 merged to main at `164e598e9702684a0dddbf0012b852a8dc56a025`. Its corrected PR head `ea58536ea7caf055187a1fc5dcd088bb2b921be3` passed all four required checks: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests. The merged change adds the POST-only bounded raw-body webhook HTTP ingress, provider-keyed verifier/dispatcher injection and MongoDB durable replay-guard composition. The immediate post-merge main checks were queued at the latest observation and still require verification.

The OQ-22 webhook path is **partially operational as a generic server ingress foundation**, not a production provider integration. Provider-specific signature algorithms/configuration, durable inbox/outbox, retries and reconciliation after dispatch failure remain outstanding. MongoDB driver/service provisioning remains a deployment dependency. Do not claim any provider is certified or connected.


## OQ-19 durable ledger continuation — 21 December 2026

PR #275 is open: [append-only tenant/workspace-scoped MongoDB ledger store](https://github.com/helloinnovators5/ODEIQuant-/pull/275). It adds balanced-entry validation before persistence, unique scoped journal identity, chronological listing, idempotent retry/conflict detection, exact-original reversal validation, bounded reads and a create/get/list-only API. The ledger collection is composed into MongoDB and server runtime. Adapter/runtime tests cover indexes, isolation, reversals and persistence errors. CI was queued at this checkpoint; the PR is not merged. This does not yet automatically post OMS fills, coordinate journal/portfolio/treasury transactions, run financial reconciliation or enforce database-level immutability through production roles.


## 25 December 2026 — post-merge ecosystem checkpoint

Repository baseline: main `f454c8a928dafb0889ece40bc8e841ed3e8563cd` (OQ-15 recovery fix merged).

### Verified delivery in this continuation

- PR #305 merged after all four required checks passed: Vite CI, PostgreSQL control-plane migration tests, CodeQL and Browser E2E. It hardens OQ-15 durable idempotency replay: missing durable orders, non-terminal orders and filled orders awaiting portfolio reconciliation return `recovery_required`; replay cannot silently claim success or create duplicate orders/fills.
- This is an OQ-15 safety improvement, not full OMS acceptance. Account-wide reservations, lifecycle reconciliation, broker-side order/fill reconciliation and durable portfolio projection remain open.

### Cross-ecosystem blockers confirmed from source

- **MongoDB:** adapters and runtime abstraction exist, but `package.json` does not declare the official `mongodb` driver and `server/index.mjs` does not inject `MongoClientClass`. With `MONGODB_URI` configured, the current entrypoint fails closed. Add the driver using the package manager, wire shutdown/readiness, then test against a supported replica-set deployment before claiming production readiness.
- **MAC / Vercel:** PostgreSQL durable execution state, a Vercel API client and an injectable worker boundary exist. Worker lifecycle composition, approved KMS/Vault secret resolution, server-only credentials, actual ODEI project binding, scheduling/recovery and drift/deployment-health reconciliation remain incomplete. Automatic Vercel environment synchronization is not yet operational.
- **Authenticated production lifecycle:** OIDC/session foundations exist, but a real issuer/client configuration, trusted origins, production secret provisioning, live deployment smoke tests and end-to-end browser-session verification remain to be demonstrated.
- **Execution and risk:** OQ-15 replay recovery is improved; account-wide reservations, independent account metrics, persistent portfolio reconciliation, broker reconciliation and independently enforced live kill/cancel controls remain open. No live-money readiness claim is made.
- **Provider connectivity:** licensed market-data, AI model providers and certified broker/venue connections require actual credentials, entitlement and integration tests; provider-neutral interfaces are not evidence of live connectivity.

### Acceptance ledger

The module catalogue currently reports 24 active workstreams, 24 In Progress, 0 Not started and 0 Verified built. In Progress denotes active engineering foundations, not end-to-end operational completion. Module acceptance still requires traceable evidence across implementation, tests, integration, security, deployment and operational monitoring.

### Parallel engineering critical path

1. Provision the official MongoDB driver and compose it in the server entrypoint; add replica-set integration coverage.
2. Complete MAC Vercel worker composition with a real secret-provider abstraction, scoped project binding, safe scheduling, retries and reconciliation; keep production mutation gated.
3. Finish OQ-15/OQ-18 account-scoped reservations, risk checkpoints, durable portfolio projection and broker reconciliation.
4. Validate the authenticated Vite + API production lifecycle with configured OIDC, trusted origins, session bootstrap, CSRF protections and deployment smoke tests.
5. Continue provider/data/AI adapters, compliance controls, ledger/settlement outbox and PQC migration work in parallel, each with explicit acceptance evidence.

No credentials, production environment mutations or live trading were enabled by this documentation update.


## 26 December 2026 — autonomous continuation checkpoint

**Repository evidence reviewed:** module catalogue, package manifest, production server entrypoint, global research register, requirements traceability, PQC/Solana programme and VT Markets execution programme. This is a continuation note on the research branch; it does not promote any module's acceptance state.

### Current implementation classification

- **Module catalogue:** 24 active workstreams; 24 In Progress; 0 Not started; 0 Verified built. The catalog's In Progress state means work has started, not that each module is fully implemented. The acceptance standard still requires implementation, automated tests, security review where applicable, integration evidence and runtime/operational proof.
- **Implemented foundations:** Vite/React/TypeScript frontend; Node.js API foundation; PostgreSQL control-plane persistence and migration tests; OIDC/session building blocks; MAC approval and environment governance; deterministic technical-analysis and strategy evaluators; backtest metrics and validation; paper-order lifecycle foundations; risk gates and emergency-stop persistence; portfolio and append-only ledger primitives; settlement evidence checks; webhook ingress/replay controls; marketplace entitlement and institutional mandate validation; PQC and Solana research documentation.
- **Partially operational / not yet end-to-end:** OQ-09 advisory research council and experiment-ledger adapters; OQ-11/OQ-14/OQ-15 paper workflow; OQ-18 risk/emergency stop; OQ-19/OQ-20 ledger and settlement; MAC Vercel sync worker boundary; MongoDB runtime/adapters; OIDC production identity composition. Each still lacks one or more provider, persistence, deployment, reconciliation or independent acceptance links.
- **Not integrated / blocked by external prerequisites:** production MongoDB driver and entrypoint composition; real licensed market-data feeds; actual AI model-provider calls; broker certification/credentials/API entitlements; live authenticated production deployment; KMS/Vault-backed MAC secret resolution and scheduled Vercel worker; production settlement/payment provider reconciliation; five-year point-in-time dataset and 30-day healthy paper evidence; Solana PQC protocol/wallet readiness.

### Directly re-verified blockers

1. package.json still does not declare the official mongodb Node driver.
2. server/index.mjs still calls createServerRuntime() without injecting a MongoDB driver class. The existing runtime/adapters are not a provisioned production MongoDB service.
3. MAC has a durable request store, server-side Vercel API client and injectable worker boundary, but worker composition, KMS/Vault resolver, server-only credentials, ODEI project binding, scheduler, retries and drift reconciliation are not all evidenced as operational. The previous Vercel account check found zero ODEI Quant projects.
4. PR #310 research refresh is open. On latest head c6f8a20ade270f0e9cc397552fe25753bdb46528, Vite CI and Browser E2E are in progress and CodeQL is queued (runs 51742118880, 51742118887 and 51742119012). Do not merge until all required checks complete successfully on this exact head.
5. OQ-15 replay recovery was merged in PR #305, but account-wide reservations, durable portfolio projection and broker reconciliation remain outstanding. OQ-18 must be independently enforced using authoritative account state, not only caller-supplied snapshots.

### Parallel remediation register

- #307 MongoDB driver/runtime composition: https://github.com/helloinnovators5/ODEIQuant-/issues/307
- #308 MAC durable Vercel worker lifecycle: https://github.com/helloinnovators5/ODEIQuant-/issues/308
- #309 OQ-15/OQ-18 account reservations and reconciliation: https://github.com/helloinnovators5/ODEIQuant-/issues/309
- #311 authenticated production frontend lifecycle: https://github.com/helloinnovators5/ODEIQuant-/issues/311
- #312 licensed market-data and AI provider ingestion: https://github.com/helloinnovators5/ODEIQuant-/issues/312
- #313 cryptographic inventory and Solana PQC readiness: https://github.com/helloinnovators5/ODEIQuant-/issues/313
- #314 ledger, settlement and treasury reconciliation: https://github.com/helloinnovators5/ODEIQuant-/issues/314

### Acceptance guardrails

- Keep the 24-module catalog as the only source of module totals; never infer completion from issue count, commits or code volume.
- Report fully operational, partially operational, not integrated, blocked and not implemented separately.
- No live-money order transmission, production secret mutation, custody/payment operation or regulated service activation without the required legal, security, provider, account and operational release gates.
- No profitability, production readiness, regulatory compliance or PQC protection claim without independently reviewable evidence.

## 26 December 2026 — post-merge verification and execution findings

- Global research refresh PR #310 was merged into main as `e04f7c1d25422ddb27eeb34fd6ad90b5e7f7ba73`.
- On PR #310 head `cc8c36e7e3ff78cd8f7b58c344a0d3a9f42a5ce7`, Vite CI, Browser E2E and CodeQL all completed successfully (runs 51742170010, 51742169975 and 51742169972). These are PR-head checks; do not interpret them as a deployed production verification.
- A direct code review of `server/adapters/mongodb-execution-idempotency.mjs` found the current unique idempotency scope is tenant + workspace + idempotency key, without account ID. `server/modules/execution-workflow.mjs` derives exposure from caller-provided risk-policy data. Issue #309 has been updated with this concrete gap and the required account-scoped, concurrency-safe reservation design.
- `package.json` and `package-lock.json` still do not declare the official `mongodb` driver, and `server/index.mjs` still does not inject a driver into `createServerRuntime`. Issue #307 remains open. Do not edit the manifest without regenerating and testing the lockfile with the package manager.
- PR #310's earlier pending-check note is historical; the checks later passed and the PR was merged. The main branch now includes the updated global research and implementation status documents.

### Next code-first execution sequence

1. Provision MongoDB driver and lockfile using the package manager, then wire conditional driver composition and replica-set integration tests.
2. Implement account-scoped idempotency and atomic exposure reservations with concurrency tests before broadening the execution workflow.
3. Complete MAC's secret-provider and durable worker composition with project/environment allowlists and reconciliation.
4. Integrate authenticated frontend/API lifecycle, licensed data/model providers, and financial outbox/reconciliation in parallel where dependencies allow.

Status classifications remain evidence-based: module count and workstream progress do not equal completed or production-ready modules.

## 24 December 2026 — current-main verification and active remediation

- Current `main`: `d5cb4b2643173cfcfebde17b849cea63a6f95017` (PR #315 merge).
- Catalog: 24 active workstreams; 24 In Progress; 0 Not started; 0 Verified built. No module should be marked complete from domain functions or unit tests alone.
- PR #310 global research refresh and PR #315 post-merge evidence update are merged. Earlier OQ-15 replay recovery fix PR #305 remains merged.
- Direct source audit found that MongoDB idempotency used tenant/workspace/key scope only. PR #316 proposes requiring accountId, adding an account-scoped unique index, updating paper workflow/test fixtures and moving new reservations into `execution_idempotency_v2`. Legacy account-less records are retained; no automatic account assignment is performed. At this checkpoint PR #316 is open and Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks are in progress. Do not count the proposed change as merged or verified until all checks pass.
- MongoDB production remains blocked: the official `mongodb` driver is absent from package manifests/lockfile and `server/index.mjs` does not inject a driver. Use the package manager to create lockfile changes; never hand-edit lockfile metadata.
- MAC Vercel synchronization remains an injectable boundary pending worker composition, secret resolver, real server-only credentials, project allowlist and scheduler. The connected Vercel team previously returned no ODEI Quant project.
- Account-wide risk/exposure reservations, authoritative account snapshots, atomic portfolio projection and broker reconciliation remain outstanding even after the proposed idempotency-scope fix.
- Production OIDC, live authenticated deployment, licensed market-data/AI providers, broker certification, complete ledger/treasury reconciliation and Solana transaction-v2 production support remain unverified.
- Current research additions: ESMA Article 17 controls; NIST FIPS 203/204/205 and IR 8547 migration; Solana transaction-v2 ML-DSA-44 roadmap; MongoDB transactions/change streams; point-in-time quant validation; Uganda activity-specific regulatory and data-protection review. See [WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_REFRESH_2026-12-24.md](./WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_REFRESH_2026-12-24.md).


## Current verified continuation — 25 December 2026

This section supersedes earlier pending-state notes above where the same PRs or checks are discussed. It records the latest connected GitHub evidence available during this update.

### Newly merged repository work

- **PR #316 — account-scoped OQ-15 idempotency:** merged as `ab0b671e2d58f224cb5a786585cbab9761ef0be8`. The exact PR head `bcf383f64cd0f90ea3c23b84e42d41d505770e62` passed Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL. New idempotency reservations require accountId and use tenant/workspace/account/idempotency-key uniqueness in `execution_idempotency_v2`. Legacy account-less records remain in the legacy collection. This does not implement atomic account-wide exposure/cash/position reservations or fill-to-portfolio reconciliation.
- **PR #319 — whole-ecosystem research refresh:** merged as `e92d27cefcb311a37aabae6fd6ea28a612e97a29`. Vite CI, Browser E2E and CodeQL passed on its exact PR head. It updates ESMA Article 17 controls, FIX interoperability, NIST IR 8547, Solana transaction-v2, MongoDB transaction design, quantitative validation and parallel workstream priorities.
- **PR #305 — OQ-15 replay recovery:** previously merged; its recovery_required behavior prevents a durable idempotency replay from claiming success if the durable order is missing or still requires lifecycle/portfolio reconciliation.

### Post-merge main checks

For merge commit `e92d27cefcb311a37aabae6fd6ea28a612e97a29`, the latest observed push checks are: Vite CI passed; Browser E2E and CodeQL were still in progress at the time of this snapshot. These main-branch checks must be rechecked before treating the merge as fully validated on main.

### OQ-15/OQ-18 — current partial state

- Account-scoped idempotency is merged and tested.
- Durable simulated order state and interrupted-replay recovery foundations exist.
- Remaining: atomic account-wide reservations for cash, exposure and open positions; authoritative server-side account state; immutable intent binding across order identity; independent risk checkpoints at every transition; durable fill-to-position projection; broker/exchange acknowledgement and partial-fill reconciliation; crash/restart convergence tests.
- Paper workflow remains simulation-only. No live broker transmission is enabled by this work.

### Verified production integration gaps

- **MongoDB:** adapters and runtime composition exist, but `package.json`/lockfile do not provision the official `mongodb` driver and `server/index.mjs` does not inject a driver class. A configured MongoDB URI therefore fails closed at the current production entrypoint. Install through the package manager and generate the lockfile; do not hand-edit lock metadata. Add replica-set integration tests and compose stores into their owning workflows.
- **MAC/Vercel:** a server-side Vercel API client, durable store and injectable worker foundations exist. Worker lifecycle, approved AEAD KMS/Vault secret resolver, runtime credentials, ODEI project binding, scheduler, retry/reconciliation and health monitoring remain outstanding. No automatic Vercel environment sync is operational until these are composed and tested.
- **Authenticated production frontend:** Vite SPA/API routing and OIDC/session foundations exist. The connected Vercel team previously reported no linked ODEI Quant project or deployment; GitHub-to-Vercel connection, PostgreSQL, production KMS/secret providers and complete OIDC login factory remain deployment blockers.
- **External integrations:** licensed market data, AI model providers, broker connectivity/certification, payment/settlement rails and external account reconciliation remain unverified.

### Parallel remediation queue

1. OQ-15/OQ-18 transactional account reservation and portfolio reconciliation (issue #309).
2. MongoDB driver provisioning, server entrypoint injection and replica-set tests (issue #307).
3. MAC Vercel durable worker lifecycle, secret resolution and reconciliation (issue #308).
4. Authenticated production frontend lifecycle and Vercel project linkage (issue #311; related integration issue #163).
5. Market-data/AI provider ingestion and provenance (issue #312).
6. PQC cryptographic inventory and Solana v2 test-cluster compatibility (issue #313).
7. Ledger, settlement and treasury reconciliation (issue #314).
8. Main branch protection and required CI/security checks (issue #318).
9. VT Markets production adapter due diligence and implementation, with live-order transmission disabled until legal, broker, account, security, risk and operational gates are evidenced (issue #115).

### Module acceptance remains unchanged

The module catalog remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified built**. This is workstream status, not completion. Each module must separately satisfy deployed implementation, unit tests, integration tests, security review, acceptance sign-off and runtime-health evidence before it can be called fully operational.


## Verified checkpoint — 25 December 2026, after PR #320

- Current main commit: `cd3126cdaeba06719787a2ccc8909a5f85b056be` (PR #320).
- **Post-merge main checks have now all completed successfully:** Vite CI, Browser E2E and CodeQL. This supersedes the earlier note above that these checks were still running.
- PR #316 is merged with account-scoped idempotency. PR #319 is merged with the ecosystem research refresh. PR #320 is merged with this implementation-status reconciliation.
- The only open pull request observed in the connected repository search is PR #298, a Dependabot development-tooling update (Biome 2.6.11, React types 19.3.4, jsdom 31.3.0, TypeScript 7.1.2 and Vite 8.4.4). Its branch has diverged from current main and is behind; do not merge until Dependabot rebases it and all exact-head checks pass.

### Additional OQ-15/OQ-18 code-review findings

- The MongoDB idempotency adapter now has a unique tenant/workspace/account/idempotency-key index and atomic upsert arbitration. This protects key reuse across accounts.
- The MongoDB simulated-order aggregate currently has a tenant/workspace/orderId unique key and immutable order terms, but it is not yet a transactionally coordinated account reservation or portfolio projection. It must not be mistaken for atomic cash, exposure or position control.
- The paper workflow checks caller-supplied risk inputs before reservation and again at the risk-approved transition. It still needs an authoritative account-state provider and a reservation service that serializes competing orders against the same account limits.
- The current MongoDB runtime prepares stores for idempotency, simulated orders, snapshots, emergency stops, ledger and settlements, but the production entrypoint still does not provision/inject the official driver. The MongoDB service therefore remains unverified in production.

### Current next actions

1. Rebase and validate PR #298; merge only if all required checks pass and the update is compatible with the current toolchain.
2. Implement account-level reservation as a distinct durable aggregate with transaction/session support, bounded idempotency, expiry/release rules, and concurrency tests; then integrate it into the simulation workflow and reconcile fills to portfolio projections.
3. Provision the official MongoDB Node.js driver using the package manager and regenerate the lockfile; wire it into the server-only entrypoint and add replica-set integration tests.
4. Compose MAC's durable Vercel sync worker and authenticated production frontend only after KMS/Vault, PostgreSQL, OIDC and Vercel project linkage are verified.

No live broker order transmission or funded-account action is enabled by these changes.


## Parallel execution update — 25 December 2026

- The latest main commit `a1aa2b230a631cd5095e3ceb9ea1d61b36ba8c65` has completed Vite CI, Browser E2E and CodeQL successfully.
- A new feature branch, `feat/oq15-oq18-account-entry-reservations`, adds a transaction-backed MongoDB account entry reservation adapter and unit tests. It atomically reserves account cash, exposure and open-position capacity with a versioned account-state update and reservation insert; includes idempotency, commit/release and expiry-worker primitives; and rechecks risk/capacity at commit.
- The adapter is composed into the MongoDB runtime and exposed from the server runtime, but **is not yet called by `executePaperWorkflow`**. No account-state reconciliation writer currently populates its authoritative account snapshot. It is therefore a code foundation, not operational OQ-15/OQ-18 completion.
- The adapter requires MongoDB multi-document transaction support (replica set or sharded cluster). It remains simulation/control-plane infrastructure and does not transmit broker orders.
- Required before acceptance: package-manager provisioning of the official MongoDB driver, replica-set integration tests, trusted account-state reconciliation, workflow integration, partial-fill/reversal handling, concurrency/crash-recovery tests, and runtime deployment evidence.
- This feature branch has not yet passed CI and must not be merged until exact-head Vite CI, Browser E2E, CodeQL and relevant tests pass.


### Reservation expiry hardening — 25 December 2026

- The feature branch now releases reserved cash, exposure and open-position capacity in the same MongoDB transaction when a commit attempt discovers that the reservation has expired. The reservation transitions to `expired`; a new unit assertion verifies the account counters and reservation state.
- This closes the previously identified stranded-capacity path for an expired commit. The change is on the feature branch and is not yet merged or production-verified.
- The in-memory test harness does not prove replica-set rollback, transaction retry semantics or multi-process serialization. Those remain mandatory integration tests before acceptance.


### Expiry-worker correctness follow-up — 25 December 2026

- Exact-head CI on the preceding reservation branch revision found one remaining Biome formatting failure in `server/adapters/mongodb-account-reservations.mjs`; the failure was formatter-only, while Browser E2E, CodeQL and PostgreSQL migration tests passed on that prior revision.
- The expiry scanner previously routed due reservations through the ordinary release transition, which freed capacity but recorded the lifecycle state as `released`. The latest branch revision now routes due reservations through an explicit `expired` transition and atomically decrements reserved cash, exposure and open-position capacity.
- Added a regression test for the expiry sweep and its account-capacity release. The adapter and test formatting findings from the exact CI log have also been corrected.
- The follow-up commit is `cdaed7001e86b95616efa084b11615b9d84dac6b`. No CI run is yet visible for this exact commit; do not merge or count it as verified until fresh exact-head checks pass.


### Runtime fixture correction — 25 December 2026

- The exact-head Vite run for `8111177b5e0c485319c3e3b4c783b02fe6647293` passed lint, formatting, blueprint-text verification and type-check, then failed one server runtime wiring test because its fake MongoDB client did not implement the transaction session API required by the newly composed reservation adapter.
- All 12 focused account-reservation tests passed on that run.
- Updated the runtime test fake to provide `startSession()`, `withTransaction()` and `endSession()`. Follow-up commit: `778b6afcdc674176264fe7e4572b84dd495db183`.
- Fresh exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL have been triggered for the follow-up commit and are queued/in progress. Acceptance remains pending.


## Authoritative checkpoint — 25 December 2026 (PR #322 merged)

This section supersedes earlier notes in this file that describe PR #322 as open, pending, cancelled or unmerged.

- PR #322, `feat(oq15/oq18): add transactional account entry reservations`, was squash-merged to `main`.
- Merge commit: `786e4fa43718c395917094402041a0743b76dbef`.
- The final pre-merge PR head was `68d50943f61ba2e20d36029d09583e9509001dfb`; exact-head Vite CI, PostgreSQL control-plane migration tests, Browser E2E and CodeQL all completed successfully.
- The implementation adds transaction-backed account-entry reservations scoped by tenant/workspace/account, optimistic account-version checks, cash/exposure/open-position capacity reservation, expiry transitions, capacity release and regression coverage.
- This is a merged simulation-side foundation, **not full OQ-15/OQ-18 acceptance**. It is not yet integrated into `executePaperWorkflow`; trusted authoritative account-state writing/reconciliation, replica-set transaction/rollback coverage, multi-process concurrency tests, sell/close allocation, partial fills, durable fill-to-position projection and broker reconciliation remain open.
- The PR's earlier cancelled workflow run was superseded by the successful exact-head runs above. Do not use the cancelled intermediate run as the current acceptance result.
- Module catalogue remains 24 In Progress / 0 Verified built until each module's full acceptance evidence is met.

### Parallel blockers still open

- **MongoDB production driver (#307):** `package.json` does not declare the official `mongodb` package; `server/index.mjs` does not inject `MongoClientClass`. Generate lock metadata with the package manager, not by hand.
- **MAC/Vercel (#308):** durable worker lifecycle, approved KMS/Vault resolver, allowlisted ODEI project binding, trigger/retry/reconciliation and verified deployment consumption remain outstanding. Vercel inventory previously returned no ODEI Quant project/deployment.
- **Authenticated frontend (#311 / #163):** live OIDC login, session lifecycle, tenant/role isolation, protected deployment and complete frontend-to-backend lifecycle remain unverified.
- **OQ-19/OQ-20 (#314):** append-only MongoDB ledger and durable settlement stores plus retry-safe settlement-to-ledger posting exist. The cross-store posting remains a retryable handoff, not a transactional outbox; worker retry, settlement/ledger reconciliation and replica-set recovery tests remain outstanding.
- **Provider ingestion (#312):** real licensed market-data and AI provider credentials, provider adapters, provenance/freshness operations and failure/recovery evidence remain outstanding.
- **PQC/Solana (#313):** cryptographic inventory and transaction-v2 compatibility testing remain outstanding.
- **Governance (#318):** required branch protection/status checks remain an open repository-level control.



## OQ-19/OQ-20 settlement-to-ledger recovery work — 25 December 2026

- Added a durable `ledgerPosting` marker to the MongoDB settlement aggregate. A settled record can now be marked with its deterministic SHA-256 journal entry ID, with idempotent replay and conflicting-entry detection.
- Added a bounded `listSettledUnposted` query scoped by tenant and workspace so a worker can discover settled records whose ledger marker is not yet present.
- Updated the settlement-to-ledger posting boundary to persist the marker after either a new ledger entry or an identical ledger replay. If the ledger write succeeds but marker persistence fails, the operation returns a retry-required error; the next reconciliation pass replays the deterministic ledger identity and then marks the settlement.
- Added `reconcileSettledLedgerPostings` and exposed it through the MongoDB-backed server runtime. Account mapping remains an explicit injected resolver; no debit/credit mapping is guessed.
- Added adapter, posting and runtime tests for pending-settlement discovery, marker idempotency, conflict handling, replay recovery and MongoDB-disabled fail-closed behavior.
- This is a durable polling/recovery pattern, not a multi-document atomic outbox transaction. A scheduled worker, replica-set/crash integration tests, provider-statement reconciliation, fills/fees/funding mappings and operational exception handling remain outstanding.
- Work is on branch `feat/oq19-oq20-settlement-ledger-reconciliation`; exact-head CI must pass before merge. It does not establish custody, payment-rail operation or regulatory authorization.



## Authoritative checkpoint — 25 December 2026 (PR #323 merged)

- PR #323, `feat(oq19/oq20): add durable settlement ledger reconciliation recovery`, was squash-merged.
- Merge commit: `e89bc54711443944cb7b9e3e9eb95a2be660a772`.
- Exact-head `3cca4e3e098985a140415a559768cca9c3f86b2b` passed Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL.
- MongoDB settlement records now support bounded tenant/workspace-scoped discovery of settled records without a ledger-posting marker, durable idempotent posting markers and conflicting-journal detection.
- The settlement-to-ledger recovery function retries deterministic journal identity and records the marker after either a new ledger write or an identical replay. It is exposed through the MongoDB-backed runtime; account mappings remain explicit.
- This is a durable polling/recovery pattern, **not an atomic transactional outbox**. A scheduled worker, replica-set crash/retry integration, provider-statement reconciliation, fill/fee/funding posting, exception queues and full financial reconciliation remain outstanding.
- This does not change the module acceptance count: 24 In Progress / 0 Verified Built.



## Post-merge audit refresh — 25 December 2026

**Verified main:** `e3048ccce18e7c038912c2586d8b39ce20a44cb3` (PR #324).  
**Push CI on this exact main commit:** Vite CI, Browser E2E and CodeQL all completed successfully (workflow runs 51790657038, 51790657003 and 51790656909 respectively). These results do not establish a production deployment or live authenticated runtime.

### Reconfirmed OQ-15/OQ-18 integration boundary

A fresh source read of `server/runtime.mjs`, `server/modules/execution-workflow.mjs` and `server/adapters/mongodb-account-reservations.mjs` confirms:

- The MongoDB runtime exposes `accountReservations`, but the runtime's `executePaperWorkflow` composition passes only `executionIdempotency`, `emergencyStop` and `simulatedOrders`. The reservation store is not injected into the workflow.
- `executePaperWorkflow` still requires and uses caller-provided `riskPolicy.currentExposure` to compute projected exposure. It does not obtain exposure, available cash or open-position counts from an authoritative account snapshot.
- The reservation adapter has transaction-backed reserve/commit/release/expiry primitives, version checks, tenant/workspace/account scoping and idempotency. Its contract requires a trusted account-state record; no verified production reconciliation writer currently supplies that state.
- Therefore, account-wide capacity enforcement is **not operational**. Do not wire a caller-supplied account version or risk snapshot as if it were authoritative. The next integration must define trusted account-state ownership and a crash-safe order/reservation/fill/cancel/expiry lifecycle, then test concurrency and transaction rollback on a replica set.

### MongoDB production entrypoint

The current `package.json` does not declare the official `mongodb` Node.js driver. `server/runtime.mjs` requires an injected `MongoClientClass` when `MONGODB_URI` is configured, while `server/index.mjs` calls `createServerRuntime()` without injecting one. MongoDB-backed production startup therefore remains unproven and fails closed when configured. Add the driver through the package manager and regenerate the lockfile; do not hand-edit dependency lock metadata.

### Status and acceptance

The module catalogue remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built**. This is a work-progress classification, not a completion percentage. The merged PR #322 reservation adapter and PR #323 settlement recovery remain partial foundations; neither closes the integration and production verification gaps listed above.

### Parallel next actions

1. OQ-15/OQ-18: authoritative account-state reconciliation, workflow composition, transactional reservation lifecycle and replica-set concurrency/crash tests.
2. MongoDB: official driver dependency, server entrypoint injection, supported service provisioning, replica-set integration tests and backup/restore verification.
3. OQ-19/OQ-20: scheduled settlement recovery, operational leases, provider statement reconciliation, fills/fees/funding mappings and exception handling.
4. MAC: secret-provider/KMS integration, allowlisted ODEI Vercel project binding, worker scheduler, retry/drift reconciliation and redacted health evidence.
5. Authenticated frontend: deployed OIDC/PKCE and MFA lifecycle, session refresh/revocation, CSRF, tenant isolation and end-to-end health evidence.
6. Market data/AI: licensed provider connections, point-in-time ingestion, provenance/freshness/backfill and model baseline/drift evaluation.
7. Demo data: OFF-by-default isolated seed/test/reset/hide/remove lifecycle with account/ledger/broker separation tests.
8. PQC/Solana: crypto inventory and test-cluster compatibility prototypes; no production or mainnet cryptographic switch without protocol and security review.
9. Repository governance: main remains reported unprotected in the prior repository inspection; required checks and branch rules must be configured and re-read before claiming protection.

No runtime code changes are represented by this audit update. Paper execution remains separate from broker order transmission. No live broker operation, production deployment, regulatory authorization or profitability is claimed.


## Source-level continuation audit — 25 December 2026 (webhook and account-reservation boundaries)

This section records a fresh inspection of the current source files. It does not change the module acceptance count.

### OQ-15/OQ-18 — account reservations

- The MongoDB account-reservation adapter now provides transaction-backed, tenant/workspace/account-scoped **buy-side entry** reservations, atomic cash/exposure/open-position capacity checks, account-version checks, replay/conflict handling, and commit/release/expiry transitions. Its adapter tests cover the core lifecycle and capacity conditions.
- This is a substantive persistence primitive, not end-to-end execution acceptance. `server/runtime.mjs` exposes the adapter, but the `executePaperWorkflow` composition does not inject it. `server/modules/execution-workflow.mjs` still derives proposed exposure from caller-supplied `riskPolicy.currentExposure`, rather than making the reservation service authoritative.
- Required integration sequence: read a trusted account snapshot; evaluate the versioned risk policy; atomically reserve capacity; persist the order intent; submit to the paper adapter; commit/release the reservation against durable order/fill outcomes; reconcile crashes and partial transitions. Sell/close, partial-fill and reversal semantics require explicit design before broadening this primitive.
- Do not count adapter unit tests as concurrency-safe end-to-end account risk or live OMS acceptance.

### OQ-22 — webhook dispatch recovery

- `server/modules/webhook-ingress.mjs` verifies the provider request, consumes durable replay identity, then dispatches. If dispatch fails, the event remains consumed and a provider retry is rejected as duplicate.
- This is intentionally duplicate-safe but leaves a delivery/recovery gap. Do not fix it by moving replay consumption after dispatch: that can repeat downstream side effects when dispatch partially completed.
- Required architecture: durable inbox record with verified event identity and payload reference; atomic claim/lease; idempotent outbox or downstream effect key; bounded retry/backoff; dead-letter state; operator replay and provider reconciliation. Acceptance must cover crash-before-dispatch, crash-after-partial-dispatch, lease expiry and duplicate deliveries across workers.

### Production runtime boundary

- The current `package.json` still has no official `mongodb` dependency, and `server/index.mjs` calls `createServerRuntime()` without a `MongoClientClass`. MongoDB production startup therefore remains unavailable when `MONGODB_URI` is set; the runtime fails closed as designed.
- No claim of a live authenticated Vercel deployment or operational automatic MAC environment sync is made by this audit.

### Acceptance register

- 24 modules; 24 In Progress; 0 Not started; 0 Verified built.
- The reservation adapter and webhook ingress are partial foundations with the integration/recovery gaps above. This audit is evidence reconciliation, not a module completion event.


## Authoritative parallel engineering checkpoint — 26 December 2026

- PR #376, `feat(woocommerce): add authenticated workspace store management APIs`, was squash-merged to `main` after all five exact-head checks passed (CodeQL, TypeScript/JavaScript analysis, Chromium, migration and validate).
- Merge commit: `a766feb735130f8e5c5c66d8e74db00259994676`.
- The authenticated WooCommerce store-management API now exposes workspace-scoped list/register/status operations. It enforces dedicated read/manage permissions, session-bound CSRF on mutations, server-derived tenant/workspace/actor identity, and opaque secret references only.
- This is an API/control-plane milestone, not full WooCommerce integration. Credential resolution/rotation, product/customer/order synchronization, webhook delivery/retry, idempotent mapping, reconciliation and operational UI remain outstanding.
- PR #378 (Dependabot development tooling) had one exact-head validation failure: Biome 2.6.12 formatting differences in `src/data/roles.ts` and `src/lib/adminApi.ts`. The two formatter-only corrections have been committed to its branch; fresh exact-head CI is queued. It is not merged.
- PR #347 is an older documentation reconciliation branch and is not treated as current evidence; newer status reconciliation is already on main.
- No change to module acceptance: 24 active workstreams remain in progress until their individual end-to-end acceptance evidence is satisfied. No live broker execution, profitable-live-trading claim, or production authenticated deployment is certified by this checkpoint.


### Dependabot formatting follow-up — 26 December 2026

- The first formatter-only remediation for PR #378 exposed an escaping regression in the secret-reference URL regular expression in `src/lib/adminApi.ts`.
- Corrected the regex to preserve the original literal-scheme validation and pushed follow-up commit `2377622a760cda23ca1509f60f431b28908c1267` to the Dependabot branch.
- The prior validation failure is not considered resolved until fresh exact-head validation, TypeScript analysis, Chromium, migration and CodeQL checks complete successfully. PR #378 remains open.


## Autonomous trading acceptance clarification — 26 December 2026

The trading programme now has two explicitly separate acceptance gates, defined in `docs/OQ_REGIME_AWARE_AUTONOMOUS_TRADING.md`:

- **Autonomous capability:** research markets, generate traceable signals, manage risk, place authorized orders, monitor positions and reconcile executions without constant manual intervention.
- **Demonstrated profitability:** positive, repeatable, risk-adjusted net performance after fees, spreads, slippage, funding/borrow costs and losses, on genuinely unseen data and in live or sufficiently realistic forward testing.

Passing either gate alone is insufficient. No in-sample/backtest-only, simulated, paper-only or model-generated result proves profitable live autonomous trading. The current repository evidence does not pass both gates; live-money activation remains separately gated by legal, provider, security and operational readiness.

## Current parallel checkpoint — 26 December 2026

- PR #376 remains merged; authenticated workspace-scoped WooCommerce store-management APIs are present on main. Connector synchronization and reconciliation remain incomplete.
- PR #378 latest inspected exact head: `6c6b80b1eced40cc76e197b491351adfd13432ae`. Validation and migration passed; TypeScript analysis and Chromium were still running at the latest check. It remains open and must not be merged until both finish successfully.
- MongoDB production startup remains blocked: official driver dependency and lockfile are absent, and normal server entrypoint does not inject a MongoDB client class. Issue #307 records why lockfile generation must use npm and why account-state ownership/reconciliation must precede reservation workflow integration.
- The 24 OQ modules remain 24 In Progress / 0 Not started / 0 Verified Built. No completion count is changed by documentation or foundation merges.


### Dependency maintenance merge — 26 December 2026

- PR #378, development-tooling dependency group update, merged after exact-head CodeQL, TypeScript/JavaScript analysis, validate, Chromium and migration checks all succeeded.
- Merge commit: `9ff475e1464fa49179055267e6cd0b3864a4b33e`.
- Formatter fixes were applied to `src/data/roles.ts` and `src/lib/adminApi.ts`; the secret-reference URL validation regex was checked after remediation.
- The merge updates development tooling only. It does not close the MongoDB production-driver blocker or establish any module's end-to-end acceptance.
- The autonomous execution and profitability gates are now explicitly documented in `docs/OQ_REGIME_AWARE_AUTONOMOUS_TRADING.md`; both remain unpassed on current evidence.


## Parallel engineering checkpoint — 27 December 2026 (superseding)

### Verified repository changes

- **PR #409 — WooCommerce webhook header hardening:** merged as `87788b285341d73d839a77442ab813dc2517a3a2`. Sensitive headers are read through own data-property descriptors; accessor-backed values are rejected without invoking getters. The four required PR checks passed, and the four post-merge push workflows passed.
- **PR #410 — Notice Board expiry precedence:** merged as `3e7f886edf16d36912eece8509f79b0ea6940e92`. Delayed worker processing now expires a notice whose deadline has passed instead of transiently publishing it. Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed on the exact PR head.
- Earlier merged security/correctness increments remain as previously recorded (including API-key tenant/expiry/scope validation, Notice Board audience validation, Telegram provider composition, Paper Trading collection validation, and reservation expiry worker validation).

### Validation evidence and delivery boundary

- The local engineering workspace completed `npm test`: **114 test files and 1,048 tests passed**. `npm run typecheck`, `npm run build` and `git diff --check` also passed. The build emitted a non-fatal Vite configuration warning concerning an extensionless `deploymentEnvironment` import.
- Additional uncommitted changes were observed locally across Developer Platform API-key validation, Notice Board validation and Paper Trading valuation. They are **not included in this repository checkpoint** and must not be counted as remotely delivered: the attempted contents-API transfer produced an empty draft PR #412, which was closed without merging. These local edits require a working authenticated Git transfer, reviewable diff and CI before they can be accepted.

### Current acceptance status — unchanged

- All 24 OQ modules remain **In Progress**; **0 are Verified built** under the evidence-based acceptance rules.
- WooCommerce and Notice Board remain partially operational; the merged changes are focused hardening, not completion of their full integrations or production operations.
- OQ-15/OQ-18 still require sell/close/reduce-position reservation semantics, partial-fill/cancel-race handling, durable fill-to-position projection, end-to-end financial reconciliation, replica-set concurrency/crash tests and supervised production worker operation.
- MAC/MAD still require approved secret resolution, production project/credential binding, scheduled Vercel sync, drift reconciliation and health visibility.
- Developer Platform, WordPress, Telegram, PQC/Solana, market-data/AI ingestion, ledger/settlement and the full authenticated frontend retain the gaps described in the module tracker and linked issues.
- **Production deployment is not verified.** Canonical target remains `https://odeiquant.vercel.app`; Vercel Git project linking remains blocked until the GitHub Login Connection is established. Do not describe the target URL as live or authenticated until a real deployment and smoke test prove it.
- Real-money execution remains gated. Do not claim autonomous profitability without repeatable risk-adjusted net returns after costs on unseen data and realistic forward testing.

This checkpoint records verified deltas and explicit non-completion. It does not change module acceptance status or authorize live-money execution.


## Parallel engineering checkpoint — 27 December 2026 (PRs #451–#452)

- **PR #451 merged** as `9600a72c64e6311d0e3e600d46a3ac99b6024fa5`: adds a durable Telegram account-linking foundation. Challenges use 256-bit random tokens, persist only SHA-256 digests, expire after ten minutes, are consumed once, and recheck active tenant/workspace membership. Duplicate active account links are rejected; lookup and unlink are tenant/workspace/user scoped. All four exact-head workflows passed (Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL).
- This is not a complete Telegram integration. An authenticated challenge-creation API, Telegram bot `/start` consumption, command authorization, account-link UI, provider registration and supervised worker/monitoring remain outstanding. Trading actions through Telegram remain disabled until authorization and audit controls are complete.
- **PR #452 open**: adds a deterministic OQ-07 stochastic oscillator with raw %K, smoothed %K and %D, aligned null warm-up values, no-look-ahead behavior, a neutral 50 convention for zero-width ranges, strict OHLC/options validation and regression tests. Exact-head workflow results were not yet available at this checkpoint; do not merge until all required checks pass and the head SHA remains unchanged.
- OQ-07 now has additional merged candlestick-pattern, ATR and Bollinger Band primitives, but technical-analysis parity, indicator coverage, strategy integration and out-of-sample validation remain incomplete.
- **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target remains `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated, and profitable autonomous trading is not demonstrated.

This checkpoint records bounded repository changes and validation evidence, not full module acceptance.


## OQ-07 stochastic oscillator checkpoint — 27 December 2026

- **PR #452 merged** as `97bd715f325dea487fe5bd89d461a2ae01854068` after all four exact-head workflows passed (Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL).
- Adds the stochastic oscillator primitive with raw %K, smoothed %K and %D, aligned null warm-up values, a neutral 50 convention for zero-width high/low ranges, and strict OHLC/options input validation. Regression tests cover calculation, warm-up, no-look-ahead behavior and unsafe records.
- **PR #454 open**: integrates the stochastic oscillator through the shared `server/modules/technical-analysis.mjs` entry point and adds an integration test. Its exact-head CI is running; do not merge until all required checks pass and the head SHA remains unchanged.
- OQ-07 now has SMA, EMA, RSI, MACD, candlestick patterns, ATR, Bollinger Bands and stochastic oscillator foundations. Full indicator parity, volume-based indicators, warm-up consistency across every indicator, strategy-consumer integration, dataset/provider provenance and out-of-sample validation remain incomplete.
- This is incremental OQ-07 progress only. The global module acceptance remains **24 OQ modules In Progress / 0 Verified Built**; production deployment at `https://odeiquant.vercel.app` and profitable autonomous trading remain unverified.


## Parallel engineering checkpoint — 28 December 2026 (superseding)

### Verified merges

- **PR #490 merged** as `ff8e41cdb7a72bb2385863e2e70d6e9cf45aee91`: WooCommerce persisted PostgreSQL store rows are validated as strict own-data records before registry projection. Identity, tenant/workspace, creator, HTTPS URL, opaque secret reference, lifecycle status and timestamps are validated.
- **PR #491 merged** as `787b2ef5f7ad2659134892049c6ec3576eed0737`: Telegram successful account-link results validate link and tenant/workspace/admin identities, match the returned Telegram user identity to the request and validate the canonical linked timestamp.
- **PR #492 merged** as `b3dacf6ccaa82db4a8a50c6e30853bcb6d13968a`: global implementation-status checkpoint refreshed. The PR #490/#491 open-state notes in earlier dated sections above are historical and superseded by this checkpoint.

### Active parallel pull requests — not yet accepted

- **PR #493 merged** as `9e27579f867eb5abf1b17aa8e9747abacb78b1b2` from exact head `9f1a837c069ee5c297936b319918baed6201f17a`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. The change rejects accessor-backed, inherited, extra-field and malformed notification rows and validates identifiers, flags and timestamps before API projection.
- **PR #494 merged** as `faa7e9d98582b3aeeb4582fd45c39271953970d6` from exact head `ae92ea0217ed8dd4b8a5497092bbbfeab4e8d4c1`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. The change rejects inherited, symbol-keyed and accessor-backed MongoDB account snapshots before risk/capacity decisions.

### Execution integration status correction

Current source composition in `server/runtime.mjs` passes the MongoDB `accountReservations` store into `executePaperWorkflow`. The workflow reads the authoritative account snapshot, builds the risk input from persisted exposure, reserved exposure, open positions, daily loss, drawdown and emergency-stop state, then reserves and commits buy-side paper-entry capacity. Earlier dated audit statements in this document saying the runtime did not inject account reservations are superseded by the later source composition and this checkpoint.

This is still **partial OQ-15/OQ-18 capability**, not end-to-end account-wide execution acceptance:
- Authoritative account-state population/reconciliation and a successful production-like MongoDB replica-set run remain unverified.
- Reservation semantics are buy-side paper entries only; sell, close, reduce-position, short and reversal allocation remain fail-closed/not implemented.
- Partial fills, cancel races, durable fill-to-position/portfolio projection, account cash/exposure reconciliation, ledger reconciliation, multi-process crash recovery and supervised production worker operation remain open.
- No broker order is submitted by `executePaperWorkflow`; it remains a paper workflow. Live-money execution stays separately gated.

### Global acceptance and deployment

- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Focused security, persistence and input-validation merges do not certify a module as fully operational.
- Notice Board, Developer Platform, WooCommerce and Telegram have additional verified foundations, but full UI, provider delivery/synchronization, operational supervision and end-to-end acceptance remain incomplete.
- MAC/MAD still require approved production secret resolution, production project/credential binding, scheduled Vercel synchronization, drift reconciliation and health visibility.
- The canonical production target remains `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Do not treat the target URL as live until project linking, deployment and authenticated smoke tests succeed.
- Profitable autonomous trading is not demonstrated. It requires repeatable risk-adjusted net returns after all costs on unseen data and realistic forward/live testing. No live-money activation is inferred from this engineering authorization.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Verified settlement and risk increments

- **PR #497 merged** as `d980774a77e79f23509561e2160c1760e507958d` from exact head `796d3b13d60ae30dbad155b511a0e2e51cc0be7e`. Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. MongoDB settlement documents, nested settlement aggregates and transition histories are validated as own-data records/dense arrays before fields are read.
- **PR #495 merged** as `68f4130f6bb577f58467075df6fe6a09feaac239`, reconciling prior global status and correcting stale account-reservation runtime-composition notes.

### Active PRs — not yet accepted

- **PR #496 merged** as `16c1d9a8b366ba655b29e4f3f8350a06e1e077b3` from exact head `4807e514acfbf02d6eb16ce84d284541c94ea831`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. It adds a bounded single-flight settlement-to-ledger reconciliation worker and MongoDB runtime factory. The worker requires explicit tenant/workspace scope and an injected account-mapping resolver, returns aggregate-only counts and supports retry after failure. It is an invocable worker primitive, not a distributed lease, scheduled worker or production supervisor.
- **PR #498 merged** as `b0ec4b43418274f652fe8b8cdf722cb677e82acc` from exact head `361e6ad8af9b9b4dd50b0f0186c1206cc7199e2a`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. It rejects accessor-backed/inherited/unsupported persisted latch records, verifies tenant/workspace/account scope and validates operation options before reading them.
- **PR #500** — OQ-17 MongoDB portfolio snapshot persistence validation. Latest observed exact head: `7ef05bef51d449f5439be2ab3f0f13cfeb2c12e7`; PostgreSQL control-plane migration tests were queued at the latest poll. It validates stored snapshot documents/aggregates, identity/scope and bounded dense list results before projection.

### OQ-18 emergency-stop acceptance

- The MongoDB emergency-stop store is durable and account-scoped, with monotonic latch revision and compare-and-set restart requiring manual confirmation and recovered risk metrics.
- PR #498 is an additional persistence-boundary hardening increment; until it merges, this new validation is not part of main.
- Full OQ-18 acceptance still requires demonstrated end-to-end risk-engine integration, durable kill-switch behavior under concurrent processes/restarts, operational alerting and verified production deployment. The existing 15% drawdown and 3% daily-loss ceilings remain unchanged.

### OQ-20 settlement-to-ledger acceptance

- The existing settlement lifecycle requires provider confirmation, reconciliation and independent approval before settlement; deterministic ledger entry identity makes the cross-store posting retry-safe.
- PR #496 adds a bounded worker wrapper, but no scheduler/distributed lease/production supervision is claimed. Account mapping must be explicitly supplied by a trusted resolver.
- Provider integration, real MongoDB replica-set execution, durable outbox/worker supervision, settlement-provider reconciliation and end-to-end operational evidence remain outstanding.

### Global acceptance

- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Focused security/persistence improvements do not certify full modules.
- Production authenticated deployment at `https://odeiquant.vercel.app` remains unverified; repository project linking, deployment and authenticated smoke tests are still required.
- Profitable autonomous trading is not demonstrated; it requires repeatable risk-adjusted net returns after costs on unseen data and realistic forward/live testing. No live-money activation is inferred from routine engineering authorization.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Newly verified merges

- **PR #500 merged** as `4d61abd39d62ad75649fd918f6ab0ff2dea76324`: OQ-17 MongoDB portfolio snapshot reads, duplicate replay handling and bounded history projection now validate persisted document/aggregate own-data shape and identity/scope before projection. All four exact-head workflows passed.
- **PR #501 merged** as `f8060c9b39f3738caa1db0ae231be8043f93ef48`: OQ-09/OQ-10/OQ-13 persisted research experiment records are validated as own-data records; canonical experiment digests are recomputed and payload tampering/accessors rejected. All four exact-head workflows passed. This is lineage integrity, not evidence that strategies were run or predictive performance validated.
- **PR #502 merged** as `8d72cbecef0234b1c21adff1a3d7943d4f24563c`: MongoDB-backed runtime exposes a factory for the existing bounded account-reservation expiry worker. All four exact-head workflows passed. It remains an invocable worker primitive; host scheduling, distributed leases and production supervision are not added.
- **PR #499 merged** as `b28a1242e55680cead1bf4c9e541c5f9d8b0f4fc`: prior settlement/risk checkpoint and evidence caveats recorded.

### Active PR — not yet accepted

- **PR #503** — OQ-19 MongoDB persisted journal record validation. Latest observed exact head: `325b4771c12b31139def3b79921a50feee34915c`. It validates stored journal documents and nested entries, checks scope/identity/timestamp/reversal metadata, and validates dense history batches. Exact-head workflows have not yet appeared; do not merge until all applicable checks pass.

### Remaining operational acceptance

- OQ-17 still needs complete live account reconciliation, cash/exposure source-of-truth integration, continuous valuation and end-to-end operational evidence.
- OQ-19 still needs provider/bank reconciliation, audited settlement lifecycle, recovery evidence and complete financial controls.
- OQ-09/OQ-10/OQ-13 still need licensed point-in-time market data, actual experiment execution, walk-forward/out-of-sample evaluation, reproducibility evidence and controlled strategy promotion.
- Account-reservation expiry worker and settlement-ledger reconciliation worker are callable from MongoDB-backed runtime, but scheduled host invocation, distributed coordination/leases, alerting and supervised production operation remain outstanding.
- OQ-15/OQ-18 remain partial: buy-side paper reservations only; sell/close/partial-fill reconciliation and production broker execution are not established. Emergency-stop persistence hardening does not certify complete risk-engine integration.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Targeted PR merges do not promote a module to fully operational.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated and requires unseen-data plus realistic forward/live net-performance evidence after all costs.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Newly verified OQ-15/OQ-19 merges

- **PR #503 merged** as `436ebfb961018e9e6c1887a1ad3f3b2524e50aac`: OQ-19 MongoDB ledger reads now validate persisted document scope, entry identity, posting timestamp and reversal metadata; ledger history batches are dense own-data arrays. All four exact-head workflows passed.
- **PR #505 merged** as `04a640cae7e308ed5e33339d578b48f6b3df1b9e`: OQ-15 simulation-order aggregates, nested fill events, persisted tenant/workspace/order identity, version and transition-event history are validated before use. All four exact-head workflows passed. This remains simulation-only and does not add broker execution or sell/close/partial-fill reconciliation.
- **PR #504 merged** as `48b61e1d0a4e9c380deba4f4c78e38dd29a90bf6`: prior cross-module status checkpoint.

### Active PR — not yet accepted

- **PR #506** — OQ-11 MongoDB execution-idempotency reservation validation. Latest observed exact head: `ef106c7ebaa8920bfe5bb403ee61d0552910459c`. It validates stored reservation records, recomputes canonical intent digests, rejects tampered intent/scope and accessor-backed data, and validates reservation request records. At the latest poll Browser E2E was running, Vite CI and PostgreSQL migration tests were queued, and CodeQL was pending. Do not merge until all exact-head checks pass.

### Execution and financial-control boundaries

- OQ-11 remains intent-reservation only; atomic order/fill/position/cash/exposure/ledger persistence and crash-safe reconciliation remain open.
- OQ-15 remains simulation-only; live broker execution, sell/close/reduce-position paths, partial fills, cancellation races and end-to-end account reconciliation remain unverified.
- OQ-19 append-only ledger storage is hardened at the persistence boundary, but provider/bank reconciliation, audited settlement lifecycle and full financial controls remain incomplete.
- OQ-20 settlement-to-ledger posting has an invocable bounded worker; production scheduling, distributed lease/coordination, provider integration and supervised operations remain outstanding.
- OQ-09/OQ-10/OQ-13 research experiment lineage is digest-validated, but licensed point-in-time market data, actual experiment runs, walk-forward/out-of-sample evidence and controlled strategy promotion remain outstanding.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted merges do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated and requires unseen-data plus realistic forward/live net-performance evidence after all costs.


## Developer Platform integration checkpoint — 28 December 2026

### Verified quota-policy composition

- **PR #508 merged** as `7916925dbc36dd18417f3ae41a66259432723892`: the MongoDB/PostgreSQL-backed Developer API-key service now receives a trusted runtime quota resolver when all three explicit environment settings are configured: `DEVELOPER_API_SANDBOX_QUOTA_LIMIT`, `DEVELOPER_API_PRODUCTION_QUOTA_LIMIT` and `DEVELOPER_API_QUOTA_WINDOW_MS`. Partial, malformed or unsafe settings fail startup. No default quotas are invented; without settings, quota consumption remains unavailable and protected requests fail closed.

### Active Developer API endpoint PR — not yet accepted

- **PR #509 merged** as `b0fffcd636b3cf2d08de065fa8484cd8ceb77a02` from exact head `35df84b9f50a439c47c7876092f4f0fe1fdaa71c`; Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed. It adds a public read-only Developer Workbench API at `/v1/developer/workbench/:moduleId`, protected by bearer API keys, credential-bound tenant/workspace identity and durable quota consumption. It requires `workbench:read` in the configured allowed scopes and all three quota settings above.

### Remaining Developer Platform acceptance

- PR #509 exposes deterministic, synthetic, read-only workbench calculations only; it does not expose tenant business data or trading/order mutation.
- Production API-key quota values, entitlement/tier policy, public API authentication middleware for broader resources, usage analytics, webhook management and public SDKs remain outstanding.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. The quota-policy foundation and pending endpoint do not certify the Developer Platform as fully operational.


## Developer API versioning checkpoint — 28 December 2026

- **PR #511 merged** as `1a81e509d02f4b043054c37299690c8cc8129985`: the public Developer Workbench API now negotiates `X-ODEI-API-Version` against the supported-version registry, defaults unversioned requests to the latest supported version, echoes the selected version, rejects unsupported versions before quota consumption, and permits the header in CORS preflight. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed.
- The current public Developer API surface remains a **read-only deterministic workbench**. Broader tenant-data resources, mutation APIs, public SDKs, usage analytics, webhook management and entitlement tiers remain outstanding.
- Production API-key requests still require the operator to configure `DEVELOPER_API_ALLOWED_SCOPES`, sandbox and production quota limits, and the quota window. No production quota values are assumed or invented.
- Developer Platform remains **partially operational**; this API integration does not certify the full module.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**.



## Parallel Notice Board and worker checkpoint — 28 December 2026

### Newly verified merges

- **PR #513 merged** as `69e99aca2fd9ebc742880b72193335d474c3f498`: OQ-22 webhook inbox worker validates durable retry and acknowledgement result records as strict own-data records, rejects unsupported statuses/fields and validates retry timestamps. All four exact-head workflows passed.
- **PR #514 merged** as `0416e22a2c465459455e25200e16a24fb073e71e`: Notice Board creation and persisted visibility evaluation now enforce a closed `type`/`ids` audience schema and fail closed on unsupported stored audience properties. All four exact-head workflows passed.
- **PR #515 merged** as `9aa363d3117c9e14d90dc976a2675765c4d4f3e6`: OQ-18 account-reservation expiry worker accepts only adapter-defined lifecycle outcomes and rejects unknown statuses, accessors and unsupported persisted result fields. All four exact-head workflows passed. This remains paper-reservation lifecycle hardening.

### Workspace frontend — merged

- **PR #516 merged** as `bc8d360e4b21ddc93dc8889cf968ac8f5aa0f2b8`: first-class authenticated workspace Notice Board frontend with published feed, durable inbox, mark-as-read and acknowledgement actions, route permission mapping, responsive UI and component/navigation tests. This is the initial read/inbox surface only; authoring/moderation UI, delivery preferences, attachments, export and production worker supervision remain outstanding.

### Remaining operational acceptance

- OQ-22 still requires supervised production dispatch, provider command routing, delivery preferences, bounded retry operations, dead-letter review/replay UI and verified provider credentials.
- Notice Board still requires authoring/moderation UI, preferences, attachment/export workflows and production delivery supervision. Persisted inbox/read receipts do not certify the full Notice Board.
- OQ-18 account reservation remains paper-only; production broker execution, sell/close/partial-fill reconciliation and end-to-end account/ledger consistency remain unverified.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted merges do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified pending GitHub Login Connection and Vercel project linking.


## Global implementation follow-up — 28 December 2026

### Verified merges since the prior checkpoint

- **PR #520 merged** as `a2e86e099fd59b9b1ee2587391c9ad8c6fa36f32`: OQ-15 paper qualification separates numerical `metricsQualified` screening from `paperQualified` and `liveReviewEligible`; both remain false until independent evidence verification exists. `liveExecutionAuthorized` remains false.
- **PR #521 merged** as `7b5b8195e56b2de138cdfe242fc2c4d744ad133c`: global implementation-status checkpoint and tracker reconciliation.
- **PR #522 merged** as `7e93dbb9f5ab91a83cfe58c15a58155aeaac5db0`: simulated-fill notional arithmetic must equal quantity multiplied by price, with safe-integer overflow rejected.
- **PR #524 merged** as `90d04186f3faddf45cc8123952dca60e6ca16d2d`: Notice Board lifecycle worker validates bounded counts and reconciles published/expired transitions before reporting success.
- **PR #526 merged** as `8402310243b67c0972a5270ed5f57422a5712138`: persisted WooCommerce store hostnames are revalidated against the current explicit host allowlist across lookup, listing, status and secret-reference rotation paths.
- **PR #527 merged** as `0b02e4d9779de6049c14cc4f547bd064c1ba5ece`: Developer API quota metering validates persisted counters and rejects malformed non-boolean database decision flags.

### Active Notice Board authoring work

- **PR #531** adds a permission-gated create-and-publish UI, using the existing authenticated server endpoints and their workspace, CSRF, permission and audit checks. It adds client-side content/date validation and tests for publication failure handling. It remains under exact-head CI review and is not merged.
- Immediate authoring does not yet provide draft listing/editing, a moderation queue, external email/push delivery, preferences or supervised retry operations.

### Remaining acceptance boundaries

- WooCommerce credential resolution/rotation and store synchronization/reconciliation remain incomplete.
- Developer Platform portal, public SDKs, production entitlement/tier policy, usage analytics and broader API resource coverage remain incomplete.
- OQ-15 remains simulation/paper evidence only; position projection, partial fills, sell/close paths, broker execution and full account/ledger reconciliation remain unverified.
- The global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted changes do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated.

## Notice Board draft lifecycle checkpoint — 28 December 2026

- **PR #543 merged** as `e29533e4c086df13d94211669cfbec1cf86ff1eb`: PostgreSQL Notice Board draft/scheduled listing is strictly scoped to the active tenant, workspace and administrator, with bounded pagination and deterministic ordering.
- **PR #544 merged** as `7983ef65703d0f2e586a3ae6b822ff9f94381851`: authenticated `GET /v1/admin/notices/drafts` route enforces `admin:notice:manage`, verified active tenant/workspace context, bounded limits and audit-on-read. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed on exact head.
- **PR #545 merged** as `134eb5398a0749fe5ac4939c94c745eafe7e161e`: manager-only Notice Board frontend now loads and displays draft/scheduled notices with category, state and update/schedule metadata. Vite CI, Browser E2E and PostgreSQL migration tests passed on exact head; CodeQL was not triggered for this head.
- Draft listing is now integrated end-to-end through the authenticated route and manager UI. Draft editing, moderation queues, notification provider delivery/preferences/retries, attachments/export, audience snapshots and supervised production delivery remain outstanding.
- Notice Board remains **partially operational**, not fully accepted as a production-grade module.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These merges do not certify a complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading remains unproven; live execution gates remain unchanged.

## Simulation execution fill-recording checkpoint — 28 December 2026

- **PR #547 merged** as `f90fe8524ba77f3694b7bfdb82904ea8e3ed119a`: MongoDB simulated-order persistence now exposes an optimistic-versioned, idempotent fill-recording operation. It validates fill quantity, price, notional and fee; accumulates partial fills; marks an order filled only when cumulative fill quantity reaches requested quantity; rejects overfills and conflicting event-ID reuse; and handles retries/version conflicts.
- The operation is a **simulation persistence primitive**, not a complete execution/accounting lifecycle. Fill-to-position projection, cash and exposure updates, sell/close reservations, cancel/partial-fill race handling, account snapshots, journal/ledger reconciliation and broker sandbox/live execution remain separate acceptance work.
- No broker calls, live-order activation or production execution permissions were changed by PR #547.
- OQ execution workstreams remain **In Progress**, not Verified Built. Paper/simulation status does not establish profitable autonomous trading.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified.

## MongoDB-native control-plane migration — active work (28 December 2026)

The binding architecture is `docs/architecture/MONGODB_NATIVE_DATASTORE.md`: MongoDB is the native datastore for the entire ecosystem, including MAC/MAD, authentication/session state, configuration metadata, approvals, audit, Notice Board, Developer Platform and operational trading data. PostgreSQL migrations and `postgres-*.mjs` adapters are transitional. No new PostgreSQL-only persistence work is accepted.

- **PR #548 closed without merge** because it introduced new PostgreSQL-only Notice Board draft-edit persistence. The capability is being rebuilt against MongoDB.
- **MongoDB Notice Board adapter groundwork is in progress**: transaction-backed create/list-drafts/update-draft/publish/archive operations, tenant/workspace filters, active-admin authorization callback, optimistic timestamp conflict detection, and append-only audit writes within the same MongoDB transaction. Unit tests cover the first adapter slice.
- This adapter is **not yet wired into the production runtime**. The runtime still composes the Notice Board from PostgreSQL, and the canonical admin-user / tenant-membership / authorization collections must be migrated before the callback can be safely bound. Publication-time notification fan-out, member feed/inbox, acknowledgement analytics, lifecycle worker, MongoDB schema validators and real replica-set tests also remain.
- The migration must not dual-write PostgreSQL and MongoDB. Data cutover requires an explicit, restartable migration with counts/checksums, tenant/workspace integrity checks, audit-chain preservation, rollback strategy and a single authoritative writer at each stage.
- MongoDB acceptance remains gated on a configured replica set, transaction/index tests, backup/restore and failover evidence, tenant isolation, readiness and production monitoring. A mocked adapter test is not production acceptance evidence.

## MongoDB-native Notice Board and execution fill checkpoint — 28 December 2026

- **PR #552 merged** as `cb4a77582b2a60504bc35ca47e9c141492770af0`: adds a MongoDB-native Notice Board persistence adapter slice with transaction-backed create, draft listing, optimistic draft editing, publish and archive; tenant/workspace-scoped queries; injected active-admin authorization; and append-only audit in the same transaction. The adapter is not yet wired into the production runtime.
- **PR #551 merged** as `b353889f28de63b1ad92ee8a94e7060302f2fa69`: the paper execution workflow now persists fills through the durable MongoDB simulated-order store's `recordFill` operation. Failed/conflicting fill persistence returns `recovery_required` rather than reporting a completed paper fill.
- **PR #553 open**: MongoDB-native RBAC authorizer groundwork. It derives permission grants from a trusted external OIDC subject, active admin record, role assignments and permission catalog. Runtime cutover remains blocked on canonical identity/role/membership data migration and reconciliation.
- MongoDB Notice Board migration remains incomplete: runtime wiring, canonical MongoDB admin/membership collections, member feed/inbox, notification fan-out, acknowledgement analytics, lifecycle worker, schema validators and real replica-set tests are outstanding.
- Execution accounting remains incomplete: durable fill events are stored on the order aggregate, but atomic portfolio-position/cash/exposure projection and ledger posting/reconciliation are not yet integrated. Sell/close/reduce lifecycle and cancel/partial-fill race recovery remain outstanding.
- No PostgreSQL/MongoDB dual-write or production cutover was introduced. PostgreSQL control-plane adapters remain transitional until each MongoDB replacement and data migration passes equivalent security, transactional and recovery acceptance.
