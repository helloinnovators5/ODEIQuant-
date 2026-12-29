import type { DemoDataset } from "../lib/adminApi";

/**
 * Local synthetic metadata for the MAC preview when the governed demo-data service is unavailable.
 *
 * These are constants in the client bundle, not persisted records. They are not seeded into module
 * engines or tenant workspaces and must never be interpreted as global demo data being enabled.
 * The authenticated service snapshot is the only source of authoritative ON/OFF and visibility state.
 */

export const DEMO_DATASETS: readonly DemoDataset[] = Object.freeze([
  {
    id: "mkt-eq-daily",
    scopeId: "workspace:quant-research",
    synthetic: true,
    providerKey: "unconfigured",
    supportedActions: [],
    state: "ready",
    createdAt: "2026-01-05T08:00:00.000Z",
  },
  {
    id: "mkt-fx-intraday",
    scopeId: "workspace:quant-research",
    synthetic: true,
    providerKey: "unconfigured",
    supportedActions: [],
    state: "ready",
    createdAt: "2026-01-05T08:05:00.000Z",
  },
  {
    id: "paper-ledger",
    scopeId: "workspace:paper-trading",
    synthetic: true,
    providerKey: "unconfigured",
    supportedActions: [],
    state: "hidden",
    createdAt: "2026-01-12T09:30:00.000Z",
  },
  {
    id: "risk-scenarios",
    scopeId: "workspace:risk",
    synthetic: true,
    providerKey: "unconfigured",
    supportedActions: [],
    state: "ready",
    createdAt: "2026-01-19T10:15:00.000Z",
  },
]);
