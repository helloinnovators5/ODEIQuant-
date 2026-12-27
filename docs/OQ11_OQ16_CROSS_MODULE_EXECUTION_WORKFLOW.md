# OQ-11–OQ-16 Cross-Module Execution Workflow

## Delivered orchestration

`server/modules/execution-workflow.mjs` composes the existing domain modules into a single simulation-only path:

1. **OQ-11 — Algorithmic Trading:** validates the strategy version, instrument, side, quantity, price, notional and idempotency key; creates an execution intent.
2. **OQ-18 — Risk Management:** evaluates explicit account, strategy, kill-switch, exposure, daily-loss, drawdown and market-data-freshness controls. A risk denial creates a rejected simulation order and stops before idempotency reservation or submission.
3. **OQ-11 — Idempotency boundary:** the MongoDB runtime injects the durable idempotency store. Keys are scoped by tenant, workspace and account; the store returns `created`, `replay` or `conflict`. A replay never creates a second order or fill; a conflicting payload is rejected.
4. **OQ-15 — Order Management:** creates a tenant/workspace-bound synthetic order and advances it through `draft → pending_risk → risk_approved → submitted`. Risk is evaluated again at approval and submission.
5. **OQ-14 — Paper Trading:** applies the simulated fill to the immutable virtual portfolio using guarded integer minor-unit arithmetic. Insufficient virtual funds or position causes a rejected order and leaves the portfolio unchanged.
6. **OQ-16 — Broker Gateway boundary:** the paper workflow never calls provider order methods. It explicitly checks that live mode remains denied and reports `liveExecutionAllowed: false`.

## API contract

The exported function is `executePaperWorkflow(input)`. Required input includes:

- Tenant, workspace and order UUIDs.
- Strategy version, instrument, side, integer quantity, integer minor-unit limit price and idempotency key.
- Complete OQ-18 risk policy values.
- Existing OQ-14 virtual portfolio.
- An injected idempotency store implementing `reserve({ tenantId, workspaceId, idempotencyKey, intent })`.

The function returns one of `paper_filled`, `risk_rejected`, `idempotent_replay` or `paper_fill_rejected`, with the risk decision, intent, order state, fill result and portfolio snapshot as applicable.

## Persistence and deployment boundary

The server runtime composes MongoDB-backed account-scoped idempotency, emergency-stop observation, simulated-order persistence and account-wide buy-entry reservations into `executePaperWorkflow`. The account reservation adapter atomically reserves cash, exposure and open-position capacity on a MongoDB replica set. These are durable building blocks, but they do not yet complete the financial lifecycle: the virtual portfolio remains a caller-provided snapshot, the MongoDB portfolio-snapshot adapter is not yet atomically composed with fills, and order/fill/account/ledger reconciliation after crashes remains incomplete.

The current reservation path supports buy-side entries only. Sell/close reservations, fractional quantities, multi-currency conversion, exchange-specific precision, partial-fill aggregation and market-impact simulation remain follow-on work.

No external provider adapter is called. Live execution remains disabled. The workflow cannot place real orders or settle customer funds.

## Focused coverage

`server/modules/execution-workflow.test.mjs` covers:
- Full risk → intent → OMS → paper fill success.
- Kill-switch rejection before reservation/submission.
- Idempotent replay without duplicate fill.
- Same-key/different-payload conflict.
- Insufficient virtual cash with unchanged portfolio.
- Missing idempotency adapter and unsafe notional rejection.

The workflow tests exercise the orchestration and injected test adapters. Separate MongoDB adapter tests cover durable reservation, idempotency and order persistence contracts. They do not prove a live MongoDB deployment, provider integration, portfolio reconciliation or live execution.


## Autonomous risk gate integration

The current paper workflow now evaluates the strict autonomous OQ-18 gate before idempotency reservation, re-evaluates it at risk approval and submission, and checks again immediately before and during the fill transition. Missing daily-loss fraction, open-position count, protective-stop state or emergency-latch state fails closed. Defaults cap drawdown at 15%, daily loss at 3% of session-start equity and open positions at three.

This is not yet a production risk service: the workflow receives a caller-supplied risk snapshot, the emergency latch is in-memory, and no MongoDB-backed transaction, fresh portfolio valuation service or independently refreshed market-risk feed is wired. Pending-limit partial fills also need the same mandatory per-fill risk gate before that OMS can be considered production ready.


## Runtime audit correction — 27 December 2026

The current mainline runtime injects `mongo.accountReservations` into `executePaperWorkflow`; the adapter is not merely an isolated primitive. When configured, the workflow reads the trusted account snapshot and reserves buy-entry cash, exposure and open-position capacity before the simulated execution. The workflow deliberately rejects non-buy sides while this authoritative reservation adapter is active. Do not remove that guard until close/reduce-position semantics exist.

The runtime exposes a bounded `expireDueAccountReservations({ now, limit })` operation backed by the adapter's expiry sweep. PR [#394](https://github.com/helloinnovators5/ODEIQuant-/pull/394) adds `npm run worker:account-reservation-expiry`, with configurable polling interval and batch size, in-process overlap prevention, retry on the next poll, status-only batch logging and graceful SIGTERM/SIGINT shutdown. This is a runnable worker executable, not proof of continuous production scheduling: it still needs a process supervisor, production MongoDB replica-set configuration, monitoring and crash/restart validation. The overlap guard is process-local; multi-process concurrency remains an integration-test requirement.

### Remaining acceptance gaps

- Transaction-safe sell/close/reduce-position reservations against authoritative current positions and reserved quantities.
- Partial-fill aggregation, reversal and cancel-race handling with deterministic idempotency.
- Durable fill-to-portfolio projection and reconciliation of orders, fills, positions, cash, exposure and ledger postings after crashes.
- Production process-supervisor deployment, cross-process concurrency/recovery evidence, monitoring and alerting for the expiry worker.
- MongoDB replica-set integration tests for multi-worker concurrency, crash/restart, expiry and recovery.
- The official MongoDB driver is now a production dependency and is injected by `server/index.mjs` into `createServerRuntime` on `main` (merged PR #392, commit `9c0e04c`). This establishes production entrypoint composition only; it does not prove that the deployed environment has server-only `MONGODB_URI` and `MONGODB_DATABASE` values, a reachable replica set, or successful transaction-backed integration tests. Replica-set concurrency, crash/restart, expiry and recovery tests remain outstanding.

These gaps keep OQ-15/OQ-18 partially operational. They do not authorize broker submission. This workflow remains simulation-only, and profitable autonomous trading is not established by these tests or adapter primitives.
