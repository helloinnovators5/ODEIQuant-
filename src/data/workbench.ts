/**
 * Input contracts for all twenty-four modules.
 *
 * Every default is a working example, so opening any module screen and pressing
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
  "OQ-01": {
    moduleId: "OQ-01",
    action: "Bind event envelope",
    summary: "Binds a domain event to the tenant context and proves cross-tenant dispatch is refused.",
    fields: [
      { name: "type", label: "Event type", defaultValue: "order.placed", hint: "lower-case, dotted" },
      { name: "aggregateType", label: "Aggregate type", defaultValue: "Order" },
      {
        name: "aggregateId",
        label: "Aggregate id",
        defaultValue: "3f2b8c1e-5a4d-4c6b-9e7f-1a2b3c4d5e6f",
        hint: "UUID",
      },
    ],
  },
  "OQ-02": {
    moduleId: "OQ-02",
    action: "Evaluate access",
    summary: "Evaluates one permission against the role model, including the cross-tenant check.",
    fields: [
      {
        name: "role",
        label: "Role",
        defaultValue: "tenant_owner",
        options: ["tenant_owner", "tenant_admin", "workspace_admin", "workspace_member", "workspace_viewer"],
      },
      {
        name: "action",
        label: "Permission",
        defaultValue: "module:read",
        options: [
          "module:read",
          "research:run",
          "paper:submit",
          "risk:evaluate",
          "config:write",
          "member:manage",
          "approval:decide",
          "billing:manage",
        ],
      },
      {
        name: "crossTenant",
        label: "Cross-tenant resource",
        defaultValue: "false",
        options: ["false", "true"],
      },
    ],
  },
  "OQ-03": {
    moduleId: "OQ-03",
    action: "Plan transition",
    summary: "Plans a workspace lifecycle move and names the approval it still needs.",
    fields: [
      {
        name: "from",
        label: "From state",
        defaultValue: "active",
        options: ["draft", "active", "suspended", "archived"],
      },
      {
        name: "to",
        label: "To state",
        defaultValue: "suspended",
        options: ["draft", "active", "suspended", "archived"],
      },
      {
        name: "actorRole",
        label: "Acting role",
        defaultValue: "tenant_admin",
        options: ["tenant_owner", "tenant_admin", "workspace_admin", "workspace_member", "workspace_viewer"],
      },
    ],
  },
  "OQ-04": {
    moduleId: "OQ-04",
    action: "Evaluate jurisdiction",
    summary: "Jurisdiction admissibility for one entity, plus counterparty screening of the same name.",
    fields: [
      {
        name: "jurisdiction",
        label: "Jurisdiction",
        defaultValue: "UG",
        options: ["UG", "KE", "ZA", "AE", "GB", "EU", "US", "SG"],
      },
      {
        name: "instrumentClass",
        label: "Instrument class",
        defaultValue: "equity",
        options: ["equity", "fx-spot", "derivative", "crypto"],
      },
      { name: "kycTier", label: "KYC tier", defaultValue: "2" },
      {
        name: "entityType",
        label: "Entity type",
        defaultValue: "company",
        options: ["individual", "company", "fund"],
      },
      { name: "counterparty", label: "Counterparty name", defaultValue: "Northwind Capital" },
    ],
  },
  "OQ-05": {
    moduleId: "OQ-05",
    action: "Normalize bar",
    summary: "Normalizes a provider OHLCV bar without floats and judges its freshness.",
    fields: [
      { name: "providerId", label: "Provider", defaultValue: "VENDOR-A", hint: "upper-case code" },
      { name: "instrumentId", label: "Instrument", defaultValue: "AAPL.US" },
      {
        name: "interval",
        label: "Interval",
        defaultValue: "1d",
        options: ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"],
      },
      {
        name: "timestamp",
        label: "Source timestamp",
        defaultValue: "2026-12-07T09:00:00.000Z",
        hint: "canonical UTC ISO-8601",
      },
      { name: "receivedAt", label: "Received at", defaultValue: "2026-12-07T09:00:02.000Z" },
      { name: "open", label: "Open", defaultValue: "100.25" },
      { name: "high", label: "High", defaultValue: "101.50" },
      { name: "low", label: "Low", defaultValue: "99.75" },
      { name: "close", label: "Close", defaultValue: "101.10" },
      { name: "volume", label: "Volume", defaultValue: "125000" },
      { name: "maxAgeMs", label: "Max age (ms)", defaultValue: "60000" },
    ],
  },
  "OQ-06": {
    moduleId: "OQ-06",
    action: "Classify headline",
    summary: "Classifies a headline against the event lexicon and scores its sentiment.",
    fields: [
      {
        name: "headline",
        label: "Headline",
        defaultValue: "Central bank signals rate cut as inflation cools",
      },
    ],
  },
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
  "OQ-09": {
    moduleId: "OQ-09",
    action: "Evaluate proposal",
    summary: "Runs an AI proposal through policy; a clean proposal still stops at human review.",
    fields: [
      { name: "modelId", label: "Model id", defaultValue: "gpt-analyst-1" },
      { name: "confidence", label: "Confidence (0–1)", defaultValue: "0.72" },
      {
        name: "proposedAction",
        label: "Proposed action",
        defaultValue: "analysis",
        options: ["analysis", "watchlist", "paper-order-proposal"],
      },
      { name: "notionalMinor", label: "Notional (minor units)", defaultValue: "250000" },
      { name: "minConfidence", label: "Policy minimum confidence", defaultValue: "0.6" },
      { name: "maxNotionalMinor", label: "Policy max notional", defaultValue: "500000" },
      {
        name: "citations",
        label: "Source citations",
        defaultValue: "filings/aapl-10q,news/2026-12-07",
        hint: "comma-separated references, or none",
      },
    ],
  },
  "OQ-10": {
    moduleId: "OQ-10",
    action: "Validate strategy",
    summary: "Statically validates a one-rule declarative strategy against the allowlisted AST.",
    fields: [
      {
        name: "strategyId",
        label: "Strategy id",
        defaultValue: "3f2b8c1e-5a4d-4c6b-9e7f-1a2b3c4d5e6f",
        hint: "UUID",
      },
      { name: "version", label: "Version", defaultValue: "1" },
      { name: "name", label: "Name", defaultValue: "Workbench momentum" },
      { name: "instrumentId", label: "Instrument", defaultValue: "AAPL" },
      {
        name: "interval",
        label: "Interval",
        defaultValue: "1d",
        options: ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"],
      },
      { name: "ruleId", label: "Rule id", defaultValue: "entry-1" },
      {
        name: "metric",
        label: "Left metric",
        defaultValue: "rsi",
        options: ["close", "volume", "sma", "ema", "rsi", "macd", "macd_signal", "macd_histogram"],
      },
      {
        name: "period",
        label: "Indicator period",
        defaultValue: "14",
        hint: "ignored for close/volume/macd",
      },
      {
        name: "comparison",
        label: "Comparison",
        defaultValue: "gt",
        options: ["gt", "gte", "lt", "lte", "eq", "crosses_above", "crosses_below"],
      },
      { name: "threshold", label: "Threshold", defaultValue: "70" },
      { name: "maxPositionFraction", label: "Max position fraction", defaultValue: "0.1" },
      { name: "stopLossFraction", label: "Stop loss fraction", defaultValue: "0.02" },
      { name: "takeProfitFraction", label: "Take profit fraction", defaultValue: "0.06" },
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
  "OQ-12": {
    moduleId: "OQ-12",
    action: "Detect basis",
    summary: "Cross-venue basis after fees, slippage, latency, staleness and depth.",
    fields: [
      {
        name: "legs",
        label: "Venue legs",
        defaultValue: "NSE:buy:100000:2:20:5000:1000,OSE:sell:100400:3:25:4000:1200",
        hint: "venue:side:price:feeBps:latencyMs:depth:quoteAgeMs",
      },
      { name: "maxLatencyMs", label: "Max latency (ms)", defaultValue: "200" },
      { name: "maxQuoteAgeMs", label: "Max quote age (ms)", defaultValue: "5000" },
      { name: "minDepthUnits", label: "Min depth (units)", defaultValue: "100" },
      { name: "slippageBps", label: "Slippage (bps per leg)", defaultValue: "1" },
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
  "OQ-16": {
    moduleId: "OQ-16",
    action: "Resolve mode",
    summary: "Resolves an adapter mode and the deterministic retry ladder it would use.",
    fields: [
      {
        name: "mode",
        label: "Requested mode",
        defaultValue: "sandbox",
        options: ["read-only", "sandbox", "live"],
      },
      {
        name: "approvalScope",
        label: "Approval scope",
        defaultValue: "live:execute",
        options: ["live:execute", "read:account", "settlement:approve"],
      },
      { name: "approvalMinutes", label: "Approval valid for (min)", defaultValue: "30" },
      { name: "attempts", label: "Retry attempts", defaultValue: "4" },
      { name: "baseDelayMs", label: "Base delay (ms)", defaultValue: "250" },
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
  "OQ-19": {
    moduleId: "OQ-19",
    action: "Post journal entry",
    summary: "Builds a balanced double-entry journal entry, reverses it and reconciles the journal.",
    fields: [
      { name: "entryId", label: "Entry id", defaultValue: "workbench-entry-01" },
      {
        name: "postedAt",
        label: "Posted at",
        defaultValue: "2026-12-07T09:00:00.000Z",
        hint: "ISO-8601 timestamp",
      },
      { name: "reason", label: "Reason", defaultValue: "Paper fill settlement" },
      {
        name: "postings",
        label: "Postings",
        defaultValue: "cash:1250000,commission:2500,equity:-1252500",
        hint: "account:amountMinor, debits positive",
      },
    ],
  },
  "OQ-20": {
    moduleId: "OQ-20",
    action: "Reconcile settlement",
    summary: "Plans a settlement transition and reconciles the provider-confirmed amount.",
    fields: [
      {
        name: "state",
        label: "Current state",
        defaultValue: "confirmed",
        options: ["instructed", "confirmed", "settled", "failed", "cancelled"],
      },
      {
        name: "event",
        label: "Next state",
        defaultValue: "settled",
        options: ["instructed", "confirmed", "settled", "failed", "cancelled"],
      },
      {
        name: "approvalScope",
        label: "Approval scope",
        defaultValue: "settlement:approve",
        options: ["settlement:approve", "live:execute", "read:account"],
      },
      { name: "approvalMinutes", label: "Approval valid for (min)", defaultValue: "15" },
      { name: "expectedMinor", label: "Expected (minor units)", defaultValue: "1250000" },
      { name: "confirmedMinor", label: "Provider confirmed", defaultValue: "1249800" },
      { name: "toleranceMinor", label: "Tolerance", defaultValue: "500" },
    ],
  },
  "OQ-21": {
    moduleId: "OQ-21",
    action: "Check entitlement",
    summary: "Labels disclosed performance and checks whether the licence still covers the version.",
    fields: [
      { name: "maxDrawdownPct", label: "Max drawdown %", defaultValue: "8" },
      { name: "annualisedVolatilityPct", label: "Annualised volatility %", defaultValue: "12" },
      { name: "leverage", label: "Leverage", defaultValue: "1" },
      {
        name: "licenceStatus",
        label: "Licence status",
        defaultValue: "active",
        options: ["active", "expired", "suspended", "revoked"],
      },
      {
        name: "licensedVersions",
        label: "Licensed versions",
        defaultValue: "smoke-1.0.0,smoke-2.0.0",
      },
      { name: "seats", label: "Seats", defaultValue: "5" },
      { name: "seatsUsed", label: "Seats used", defaultValue: "3" },
      { name: "strategyVersion", label: "Requested version", defaultValue: "smoke-1.0.0" },
    ],
  },
  "OQ-22": {
    moduleId: "OQ-22",
    action: "Check developer contract",
    summary: "Negotiates an API version, authorizes a scoped key and builds the retry ladder.",
    fields: [
      {
        name: "requested",
        label: "Requested API version",
        defaultValue: "2026-07-01",
        options: ["2026-01-01", "2026-07-01"],
      },
      {
        name: "keyEnvironment",
        label: "Key environment",
        defaultValue: "sandbox",
        options: ["sandbox", "production"],
      },
      { name: "keyScopes", label: "Key scopes", defaultValue: "read:market,read:account" },
      {
        name: "keyRevoked",
        label: "Key revoked",
        defaultValue: "false",
        options: ["false", "true"],
      },
      { name: "requiredScope", label: "Required scope", defaultValue: "read:account" },
      { name: "attempts", label: "Webhook attempts", defaultValue: "5" },
    ],
  },
  "OQ-23": {
    moduleId: "OQ-23",
    action: "Prorate and reconcile",
    summary: "Integer-exact proration for a mid-period change, plus the subscription move it implies.",
    fields: [
      { name: "priceMinor", label: "Plan price (minor units)", defaultValue: "1200000" },
      { name: "periodDays", label: "Period (days)", defaultValue: "30" },
      { name: "changeAfterDays", label: "Change after (days)", defaultValue: "12" },
      {
        name: "state",
        label: "Subscription state",
        defaultValue: "active",
        options: ["trialing", "active", "past_due", "suspended", "cancelled"],
      },
      {
        name: "event",
        label: "Next state",
        defaultValue: "past_due",
        options: ["trialing", "active", "past_due", "suspended", "cancelled"],
      },
      {
        name: "billingApproved",
        label: "Billing approval attached",
        defaultValue: "true",
        options: ["true", "false"],
      },
    ],
  },
  "OQ-24": {
    moduleId: "OQ-24",
    action: "Check mandate",
    summary: "Checks an order against a desk mandate and proves cross-desk reads are refused.",
    fields: [
      { name: "instrument", label: "Instrument", defaultValue: "AAPL" },
      { name: "notionalMinor", label: "Order notional", defaultValue: "250000" },
      { name: "deskId", label: "Ordering desk", defaultValue: "main-desk" },
      { name: "maxNotionalMinor", label: "Mandate ceiling", defaultValue: "500000" },
      { name: "secondApprovalAboveMinor", label: "Second approval above", defaultValue: "100000" },
      { name: "allowedInstruments", label: "Allowed instruments", defaultValue: "AAPL,MSFT" },
      { name: "allowedDesks", label: "Allowed desks", defaultValue: "main-desk,hedge-desk" },
      { name: "resourceDeskId", label: "Resource desk", defaultValue: "main-desk" },
    ],
  },
});

export function workbenchSpecFor(moduleId: string): WorkbenchSpec | null {
  return WORKBENCH_SPECS[moduleId] ?? null;
}

export function workbenchDefaults(spec: WorkbenchSpec): Record<string, string> {
  return Object.fromEntries(spec.fields.map((field) => [field.name, field.defaultValue]));
}
