import type { DemoDataset } from "../lib/adminApi";

/**
 * Demo data opens ON so an operator can explore every screen without a configured backend.
 *
 * These are constants in the client bundle, not records: nothing is written to a tenant, no
 * provider is called, and every lifecycle control stays locked until the governed demo-data
 * service exists. When the API answers, its snapshot replaces this local preview; when it does
 * not, the console still shows labelled synthetic content instead of an empty page. The only
 * screen that reads or manages this inventory is the Master Admin Console (MAC).
 */
export const DEMO_DATA_ENABLED_BY_DEFAULT = true;

export const DEMO_DATASETS: readonly DemoDataset[] = Object.freeze([
  {
    id: "mkt-eq-daily",
    scopeId: "workspace:quant-research",
    synthetic: true,
    state: "ready",
    createdAt: "2026-01-05T08:00:00.000Z",
  },
  {
    id: "mkt-fx-intraday",
    scopeId: "workspace:quant-research",
    synthetic: true,
    state: "ready",
    createdAt: "2026-01-05T08:05:00.000Z",
  },
  {
    id: "paper-ledger",
    scopeId: "workspace:paper-trading",
    synthetic: true,
    state: "hidden",
    createdAt: "2026-01-12T09:30:00.000Z",
  },
  {
    id: "risk-scenarios",
    scopeId: "workspace:risk",
    synthetic: true,
    state: "ready",
    createdAt: "2026-01-19T10:15:00.000Z",
  },
]);
