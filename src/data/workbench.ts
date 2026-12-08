/**
 * Input contracts for the eight modules that need no external provider.
 *
 * Every default is a working example, so opening a module screen and pressing
 * Run produces a real result instead of a validation error. The server re-checks
 * every field: this table describes the form, it does not grant anything.
 */
export interface WorkbenchField {
  name: string;
  label: string;
  defaultValue: string;
  hint?: string;
  options?: readonly string[];
}

export interface WorkbenchSpec {
  moduleId: string;
  action: string;
  summary: string;
  fields: readonly WorkbenchField[];
}

export const WORKBENCH_SPECS: Readonly<Record<string, WorkbenchSpec>> = Object.freeze({
  "OQ-07": {
    moduleId: "OQ-07",
    action: "Calculate indicators",
    summary: "SMA, EMA, RSI and MACD over a supplied price series.",
    fields: [
      {
        name: "prices",
        label: "Price series",
        defaultValue:
          "100,101,99,102,104,103,105,107,106,108,110,109,111,113,112,114,116,115,117,119,118,120,122,121,123,125,124,126,128,127,129,131,130,132,134,133,135,137,136,138",
        hint: "Comma-separated positive prices",
      },
      { name: "period", label: "Average period", defaultValue: "5" },
      { name: "rsiPeriod", label: "RSI period", defaultValue: "14" },
    ],
  },
  "OQ-08": {
    moduleId: "OQ-08",
    action: "Run statistics",
    summary: "Descriptive statistics and an ordinary least-squares fit for two paired samples.",
    fields: [
      { name: "x", label: "Sample x", defaultValue: "1,2,3,4,5,6,7,8" },
      { name: "y", label: "Sample y", defaultValue: "2.1,3.9,6.2,7.8,10.1,12.2,13.8,16.1" },
    ],
  },
  "OQ-11": {
    moduleId: "OQ-11",
    action: "Build execution intent",
    summary: "Builds an execution intent; live mode is refused without a separate approval.",
    fields: [
      { name: "strategyVersion", label: "Strategy version", defaultValue: "smoke-1.0.0" },
      { name: "instrument", label: "Instrument", defaultValue: "AAPL" },
      { name: "side", label: "Side", defaultValue: "buy", options: ["buy", "sell"] },
      { name: "quantity", label: "Quantity", defaultValue: "10" },
      { name: "limitPriceMinor", label: "Limit price (minor units)", defaultValue: "125000" },
      { name: "idempotencyKey", label: "Idempotency key", defaultValue: "workbench-demo-01" },
      { name: "riskAllowed", label: "Risk allowed", defaultValue: "true", options: ["true", "false"] },
      { name: "mode", label: "Mode", defaultValue: "simulation", options: ["simulation", "live"] },
    ],
  },
  "OQ-13": {
    moduleId: "OQ-13",
    action: "Run backtest",
    summary: "Deterministic signal backtest with costs, lagged exposure and an equity path.",
    fields: [
      {
        name: "returns",
        label: "Period returns",
        defaultValue: "0.01,-0.02,0.015,0.004,-0.008,0.012,-0.003,0.006",
      },
      { name: "positions", label: "Target positions", defaultValue: "1,1,0,1,0,1,1,0" },
      { name: "initialCapital", label: "Initial capital", defaultValue: "100000" },
      { name: "feeBps", label: "Fee (bps)", defaultValue: "2" },
      { name: "slippageBps", label: "Slippage (bps)", defaultValue: "1" },
      { name: "periodsPerYear", label: "Periods per year", defaultValue: "252" },
    ],
  },
  "OQ-14": {
    moduleId: "OQ-14",
    action: "Apply simulated fill",
    summary: "Applies one simulated fill to a fresh virtual portfolio and values the book.",
    fields: [
      { name: "startingCashMinor", label: "Starting cash (minor units)", defaultValue: "1000000" },
      { name: "instrument", label: "Instrument", defaultValue: "AAPL" },
      { name: "side", label: "Side", defaultValue: "buy", options: ["buy", "sell"] },
      { name: "quantity", label: "Quantity", defaultValue: "10" },
      { name: "priceMinor", label: "Fill price (minor units)", defaultValue: "12500" },
    ],
  },
  "OQ-15": {
    moduleId: "OQ-15",
    action: "Advance order",
    summary: "Walks a simulation-only order through the OMS state machine to a chosen status.",
    fields: [
      { name: "instrument", label: "Instrument", defaultValue: "AAPL" },
      { name: "side", label: "Side", defaultValue: "buy", options: ["buy", "sell"] },
      { name: "quantity", label: "Quantity", defaultValue: "10" },
      { name: "orderType", label: "Order type", defaultValue: "market", options: ["market", "limit"] },
      {
        name: "nextStatus",
        label: "Target status",
        defaultValue: "filled",
        options: ["pending_risk", "risk_approved", "submitted", "filled", "cancelled", "rejected"],
      },
    ],
  },
  "OQ-17": {
    moduleId: "OQ-17",
    action: "Value portfolio",
    summary: "Valuation, cost basis and long/short exposure for a supplied book.",
    fields: [
      {
        name: "positions",
        label: "Positions",
        defaultValue: "AAPL:100:1000,MSFT:-50:2000",
        hint: "symbol:quantity:averageCost",
      },
      { name: "prices", label: "Prices", defaultValue: "AAPL:1200,MSFT:1800", hint: "symbol:price" },
      { name: "cashMinor", label: "Cash (minor units)", defaultValue: "50000" },
    ],
  },
  "OQ-18": {
    moduleId: "OQ-18",
    action: "Evaluate proposal",
    summary: "Independent pre-trade policy evaluation against explicit limits.",
    fields: [
      { name: "policyVersion", label: "Policy version", defaultValue: "workbench-policy-v1" },
      { name: "accountEnabled", label: "Account enabled", defaultValue: "true", options: ["true", "false"] },
      {
        name: "strategyEnabled",
        label: "Strategy enabled",
        defaultValue: "true",
        options: ["true", "false"],
      },
      { name: "killSwitchActive", label: "Kill switch", defaultValue: "false", options: ["true", "false"] },
      { name: "currentExposure", label: "Current exposure", defaultValue: "0" },
      { name: "proposedExposure", label: "Proposed exposure", defaultValue: "250000" },
      { name: "maxAbsoluteExposure", label: "Max absolute exposure", defaultValue: "1000000" },
      { name: "dailyLoss", label: "Daily loss", defaultValue: "0" },
      { name: "maxDailyLoss", label: "Max daily loss", defaultValue: "50000" },
      { name: "drawdown", label: "Drawdown", defaultValue: "0.02" },
      { name: "maxDrawdown", label: "Max drawdown", defaultValue: "0.2" },
      { name: "marketDataAgeMs", label: "Market data age (ms)", defaultValue: "1000" },
      { name: "maxMarketDataAgeMs", label: "Max data age (ms)", defaultValue: "60000" },
    ],
  },
});

export function workbenchSpecFor(moduleId: string): WorkbenchSpec | null {
  return WORKBENCH_SPECS[moduleId] ?? null;
}

export function workbenchDefaults(spec: WorkbenchSpec): Record<string, string> {
  return Object.fromEntries(spec.fields.map((field) => [field.name, field.defaultValue]));
}
