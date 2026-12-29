# MAC synthetic demo-data fixture providers

## Why this exists

The dataset registry stores metadata, not domain fixture rows. Enable/disable and show/hide change dataset availability and visibility; they do not create or delete domain records. Seed, reset and remove therefore require a trusted server-side provider that owns the corresponding synthetic rows.

Migration 028 adds the provider key and the seed/reset operation actions. Migration 029 creates a dedicated synthetic-only OHLCV fixture table and registers one deterministic quant-research dataset. Existing datasets remain `unconfigured` unless a trusted provider is explicitly registered.

## Built-in quant research fixture provider

The server registers the immutable built-in provider key `quant-market-data`. Its dataset is:

- Dataset ID: `00000000-0000-4000-8000-000000000081`
- Scope: `workspace:quant-research`
- Instrument and interval: `BTC-USD`, daily bars
- Initial state: disabled
- Fixture horizon: 1 January 2020 through 1 January 2026 inclusive (2,193 daily observations)
- Provider identity: `ODEI-SYNTHETIC`

The values are deterministic generated test data, not observations from an exchange or licensed data vendor. They must never be represented as real market history, used as evidence of strategy profitability, or routed to live execution.

The provider writes only to `demo_data.market_data_fixtures`. It uses the registry's PostgreSQL transaction client and does not open a second connection or call external services.

- **Seed** inserts the deterministic series only when the dataset has no rows. Existing rows cause a safe failure; use reset instead.
- **Reset** replaces only this dataset's synthetic rows and verifies that the complete expected series exists before the transaction can commit.
- **Remove** deletes only this dataset's rows. The registry soft-removes its metadata in the same transaction.

Seed and reset preserve the dataset's current enabled/visibility state. They do not silently turn on or reveal a disabled/hidden dataset. The operator must explicitly enable/show it through the separate governed controls.

The runtime also exposes `demoMarketDataFixtures.getSeries({ datasetId, scopeId, instrumentId, interval, from, to, limit })`. It enforces scope, provider and dataset-state filters, bounds the result, preserves decimal strings and validates provenance, ordering and observation gaps through the canonical OQ-05 validator.

## Registering additional providers

Server composition accepts additional trusted providers through `createServerRuntime({ demoDataFixtureProviders })`. The built-in `quant-market-data` provider cannot be replaced. Additional provider keys are stable identifiers, not executable paths or user-controlled module names.

Each provider may implement:

- `seed(client, context)`
- `reset(client, context)`
- `remove(client, context)`

Only methods supplied by a provider are advertised to the UI. The frozen context includes dataset ID, scope ID, provider key, actor ID, action and change reason. Implementations must restrict writes to their own synthetic rows, preserve tenant/scope isolation, use deterministic fixture identities and perform no external side effects.

## Atomicity and failure behavior

The provider runs before registry state, operation and audit rows are committed. If it throws or the deterministic row-count check fails, the transaction rolls back. The operation is not marked succeeded and the dataset is not marked removed.

Removal requires the exact dataset-specific confirmation phrase and a registered cleanup provider. Without one, the operation fails with `FIXTURE_PROVIDER_UNAVAILABLE`; the metadata row is not hidden or soft-removed. The frontend disables unsupported seed/reset/remove controls based on provider capabilities.

## Acceptance boundary

The built-in quant fixture lifecycle is operational as an isolated synthetic test-data source, including deterministic seed, reset, scoped read and cleanup. It is not a licensed market-data connector, exchange calendar, live feed, historical corporate-action dataset or production trading source. Additional module-specific fixtures still require their own provider and tests.


## CI checkpoint — 29 December 2026

The initial validation run identified a formatting-only failure in `server/runtime.mjs` (the `paperPortfolioStore` conditional layout). The current PR head has the formatter-compliant layout. The branch was rebased onto the latest mainline paper-execution recovery work; rerun exact-head CI before merge. The fixture-provider implementation remains isolated to synthetic data and does not enable a production market-data provider or live trading.
