# Frontend and backend responsiveness acceptance

**Status:** acceptance plan; backend performance measurements are not yet evidenced.

## Scope

Responsiveness is a cross-layer property. It includes layout and interaction at supported viewport sizes, plus API and worker latency under normal and stressed workloads. A responsive CSS layout does not prove a responsive backend, and a fast local API probe does not prove production capacity.

## Current verified frontend evidence

- The authenticated browser matrix exercises all 24 OQ module routes at 12 viewport widths from 320px to 1920px.
- The suite checks document/body horizontal overflow, mobile navigation visibility and keyboard reachability, desktop navigation, zoom-equivalent CSS widths, and mobile sidebar focus trapping/restoration.
- PR #810 adds public-homepage overflow assertions at 10 widths (320px–1440px), an accessible mobile menu toggle, keyboard activation, navigation link visibility and menu dismissal after anchor navigation.
- Exact PR-head Vite CI, Browser E2E and CodeQL passed for PR #810; current main push Vite CI, Browser E2E and CodeQL passed after PR #811.

These checks are Chromium automation. They do not establish full WCAG/axe conformance, screen-reader acceptance, Firefox/WebKit behavior, real-device touch behavior, or every authenticated screen and workflow.

## Backend responsiveness — first safe smoke harness

The repository now provides `npm run api:responsiveness` (`scripts/api-responsiveness-smoke.mjs`), with regression coverage in `npm run test:api-responsiveness`. It sends bounded, read-only GET requests to `/v1/health` and `/v1/ready` on an explicitly supplied `API_RESPONSIVENESS_URL`, reports throughput and p50/p95/p99/max latency, status counts and failures, and supports optional explicit p95/readiness gates. It defaults to 60 requests per route, concurrency 10 and a 5-second timeout. It refuses to run without an explicit base URL. This is a health/readiness smoke baseline only, not a representative workload, full load test or SLO certification.

## Backend responsiveness — measurements required

The current package scripts and reviewed frontend acceptance register do not provide a reproducible API load/latency baseline. The following must be measured before declaring backend responsiveness accepted:

| Dimension | Required evidence |
|---|---|
| HTTP latency | p50, p95 and p99 by route and status class |
| Throughput | sustained and burst requests/second with workload description |
| Concurrency | bounded concurrent-user/request profiles and saturation point |
| Reliability | timeout, 4xx/5xx, retry, cancellation and partial-failure rates |
| MongoDB | connection-pool wait, checkout timeout, query latency, transaction conflicts and retry rates |
| Workers/queues | enqueue-to-start and end-to-end lag, lease expiry, retry backlog and dead-letter counts |
| Streaming | connection establishment, event delivery latency, reconnect and backpressure behavior |
| Resource behavior | CPU, memory, event-loop delay and graceful degradation |
| Production | same measurements with safe read-only/sandbox workloads and redacted telemetry |

## Required test design

1. Establish route inventory and classify endpoints as public read, authenticated read, mutation, streaming or worker operation.
2. Define workload profiles and service-level objectives per route class; do not invent universal thresholds.
3. Use synthetic tenant/workspace data and sandbox-only integrations. Never send live orders or mutate real financial records during load tests.
4. Capture warm/cold start, steady-state, burst, soak and dependency-failure behavior.
5. Verify bounded timeouts, cancellation propagation, idempotency, retry budgets and graceful overload responses.
6. Correlate request IDs with MongoDB query/transaction spans and worker job IDs without logging secrets or personal data.
7. Run tests against a controlled preview first; production probes must be read-only and explicitly rate-bounded.
8. Publish machine-readable results and compare regressions against the agreed SLOs.

## Release gate

Backend responsiveness is **not accepted** until repeatable measurements, explicit SLOs, regression thresholds, failure-mode evidence and a production-safe observation report are attached. A passing unit suite or Vite build is not a load test.

## Current release boundary

The canonical production alias currently points to deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` built from commit `9209dfa456653154ef69aba3bfb44a16529098b1`. PR #810 public mobile navigation and PR #811 documentation updates are merged on main but newer than this deployment. Promotion and post-deploy route/authenticated acceptance remain separate gates.
