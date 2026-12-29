# OQ-05 — OHLCV batch integrity

**Status:** deterministic normalization, per-observation provenance/freshness checks and batch integrity diagnostics are implemented. Licensed provider connectivity and durable point-in-time storage remain open.

## Implemented

`assessOhlcvSeriesIntegrity({ bars, gapThresholdIntervals })` accepts a bounded batch of normalized provider OHLCV bars and:

- Revalidates exact decimal OHLCV values and per-bar provider provenance.
- Requires one provider, instrument and interval per batch.
- Rejects duplicate or out-of-order source timestamps.
- Reports elapsed-time observation gaps above a configurable interval threshold.
- Returns immutable normalized bars and a compact integrity summary.
- Never synthesizes, interpolates, backfills or silently reorders observations.

The gap report is deliberately observational. A multi-interval gap may be a weekend, exchange holiday, trading halt, provider outage or missing data; the engine does not infer which explanation is correct. Its interval thresholds use fixed elapsed-time durations, not exchange calendars, so calendar-aware classification remains a provider-specific integration requirement.

## Acceptance still required

- Connect licensed provider adapters with source entitlements and rate-limit policy.
- Persist immutable point-in-time observations with provider sequence/cursor, adjustment policy, exchange calendar and ingestion lineage.
- Add provider-specific calendar-aware gap classification, backfill workflows and duplicate/correction handling.
- Add real provider failover, reconnect, out-of-order stream and historical/real-time parity tests.
- Verify retention, redistribution and derived-data rights before serving downstream clients.

This batch validator is a deterministic data-quality foundation, not a live feed, data warehouse, licensed data service or complete OQ-05 acceptance.
## Durable immutable observation ledger

The MongoDB runtime now composes an append-only market-data observation store for OQ-05. It persists normalized OHLCV bars with provider, instrument, interval, source timestamp, receive timestamp and provenance. A unique index on `(providerId, instrumentId, interval, timestamp)` prevents a later provider response from silently overwriting an earlier source observation.

`appendBars({ bars })` accepts bounded batches, rejects duplicate identities within one batch, records exact replays idempotently and reports changed payloads for an existing source identity as conflicts. The store does not update or delete existing observations. `getSeries({ providerId, instrumentId, interval, from, to, limit })` returns a bounded chronological series and revalidates stored OHLCV structure and SHA-256 payload digest before returning records.

This ledger is an immutable persistence foundation, not a licensed market-data feed. Provider sequence/cursor capture, exchange-calendar-aware gap classification, adjustment/corporate-action policy, retention and redistribution rights, provider failover and real-provider parity tests remain required before full OQ-05 acceptance.

The append API applies the canonical ordered-series validator before writing: each batch must be dense, chronological and homogeneous to one provider/instrument/interval. A caller ingests separate series in separate batches. Observation gaps are preserved as diagnostics; no candles are synthesized.

## Isolated MAC synthetic quant fixture source

Migration 029 adds the dedicated `demo_data.market_data_fixtures` table and a disabled `quant-market-data` dataset. Its built-in provider deterministically seeds 2,193 daily BTC-USD bars from 2020-01-01 through 2026-01-01, preserves enablement/visibility state during seed/reset, and removes only its own rows. `demoMarketDataFixtures.getSeries` reads only ready/hidden data for the exact dataset scope and validates decimal precision, provenance, chronological ordering and gaps through `assessOhlcvSeriesIntegrity`. This is synthetic test data only—not licensed history, a live provider, or profitability evidence. See [MAC fixture provider contract](MAC_DEMO_DATA_FIXTURE_PROVIDERS.md).
