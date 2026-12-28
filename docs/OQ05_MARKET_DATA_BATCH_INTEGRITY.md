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
