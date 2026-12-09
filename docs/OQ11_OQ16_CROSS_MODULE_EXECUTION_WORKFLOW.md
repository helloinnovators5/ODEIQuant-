# OQ-11–OQ-16 Cross-Module Execution Workflow

## Delivered orchestration

`server/modules/execution-workflow.mjs` composes the existing domain modules into a single simulation-only path:

1. **OQ-11 — Algorithmic Trading:** validates the strategy version, instrument, side, quantity, price, notional and idempotency key; creates an execution intent.
2. **OQ-18 — Risk Management:** evaluates explicit account, strategy, kill-switch, exposure, daily-loss, drawdown and market-data-freshness controls. A risk denial creates a rejected simulation order and stops before idempotency reservation or submission.
3. **OQ-11 — Idempotency boundary:** requires an injected `idempotencyStore.reserve()` contract. The store must atomically scope keys by tenant and workspace and return `created`, `replay` or `conflict`. A replay never creates a second order or fill; a conflicting payload is rejected.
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

The orchestration is now implemented and testable, but the repository does not yet supply the production MongoDB idempotency store or durable paper-portfolio/order repositories. The injected idempotency contract is deliberately explicit: production wiring must provide an atomic, durable, tenant/workspace-scoped implementation before this workflow is exposed to concurrent users or production traffic. The current virtual portfolio remains an immutable caller-provided snapshot.

The function supports integer unit quantities and integer minor-unit prices for this first simulation path. Fractional quantities, multi-currency conversion, exchange-specific precision, partial-fill aggregation and market-impact simulation remain follow-on work.

No external provider adapter is called. Live execution remains disabled. The workflow cannot place real orders or settle customer funds.

## Focused coverage

`server/modules/execution-workflow.test.mjs` covers:
- Full risk → intent → OMS → paper fill success.
- Kill-switch rejection before reservation/submission.
- Idempotent replay without duplicate fill.
- Same-key/different-payload conflict.
- Insufficient virtual cash with unchanged portfolio.
- Missing idempotency adapter and unsafe notional rejection.

The tests exercise the pure orchestration and an in-memory test adapter; they do not claim durable persistence or live provider integration.


## Autonomous risk gate integration

The current paper workflow now evaluates the strict autonomous OQ-18 gate before idempotency reservation, re-evaluates it at risk approval and submission, and checks again immediately before and during the fill transition. Missing daily-loss fraction, open-position count, protective-stop state or emergency-latch state fails closed. Defaults cap drawdown at 15%, daily loss at 3% of session-start equity and open positions at three.

This is not yet a production risk service: the workflow receives a caller-supplied risk snapshot, the emergency latch is in-memory, and no MongoDB-backed transaction, fresh portfolio valuation service or independently refreshed market-risk feed is wired. Pending-limit partial fills also need the same mandatory per-fill risk gate before that OMS can be considered production ready.
