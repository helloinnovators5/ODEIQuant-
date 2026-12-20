const IN_PROGRESS_MODULES = new Set([
  "OQ-01",
  "OQ-02",
  "OQ-03",
  "OQ-04",
  "OQ-05",
  "OQ-06",
  "OQ-07",
  "OQ-08",
  "OQ-09",
  "OQ-10",
  "OQ-11",
  "OQ-12",
  "OQ-13",
  "OQ-14",
  "OQ-15",
  "OQ-16",
  "OQ-17",
  "OQ-18",
  "OQ-19",
  "OQ-20",
  "OQ-21",
  "OQ-22",
  "OQ-23",
  "OQ-24",
]);
const DELIVERY_STATES = new Set(["Not started", "In progress", "Blocked", "In review"]);

const MODULES = [
  [
    "OQ-01",
    "Quant Core",
    [],
    [
      "tenant/workspace isolation",
      "authoritative module registry and versioning",
      "event contracts and orchestration",
      "environment and feature-flag boundaries",
    ],
  ],
  [
    "OQ-02",
    "Identity & Access",
    ["OQ-01"],
    [
      "ODEI ID trust integration",
      "MFA/passkey and session lifecycle",
      "RBAC/ABAC and delegated access",
      "scoped API credentials and revocation",
    ],
  ],
  [
    "OQ-03",
    "Quant Administration",
    ["OQ-01", "OQ-02"],
    [
      "role-scoped user/account/provider administration",
      "policy and workspace lifecycle",
      "approval workflow integration",
      "immutable administrative audit",
    ],
  ],
  [
    "OQ-04",
    "Compliance & Governance",
    ["OQ-01", "OQ-02", "OQ-03"],
    [
      "jurisdiction policy profiles",
      "KYC/KYB evidence references",
      "AML control and review workflow",
      "incident and decision audit",
    ],
  ],
  [
    "OQ-05",
    "Market Data Engine",
    ["OQ-01", "OQ-02", "OQ-03"],
    [
      "licensed provider adapter contracts",
      "normalized tick/OHLCV/order-book schemas",
      "historical and streaming ingestion",
      "quality, freshness, provenance and failover",
      "calm/ranging/nervous/free-fall regime classification with three-bar confirmation and strategy routing",
    ],
  ],
  [
    "OQ-06",
    "Market Intelligence",
    ["OQ-05"],
    [
      "attributed news and event ingestion",
      "economic calendar normalization",
      "sentiment/classification evaluation",
      "alert rules, delivery and deduplication",
    ],
  ],
  [
    "OQ-07",
    "Technical Analysis",
    ["OQ-05"],
    [
      "deterministic indicator calculations",
      "SMA-20/50, RSI-14 and rolling-window calculations for native strategy templates",
      "validated price-series contracts",
      "missing-data and warm-up semantics",
      "reference vectors and numerical regression tests",
    ],
  ],
  [
    "OQ-08",
    "Quant Research Lab",
    ["OQ-05", "OQ-07"],
    [
      "statistical and mathematical model library",
      "reproducible experiment definitions",
      "versioned datasets and experiment lineage",
      "numerical validation and benchmarks",
    ],
  ],
  [
    "OQ-09",
    "AI Quant Engine",
    ["OQ-05", "OQ-06", "OQ-08"],
    [
      "model/provider abstraction and evaluation",
      "four-role, citation-grounded adversarial research council with provider-neutral model adapters",
      "bounded nightly experiment review with at most three reproducible improvements and human approval before pull-request creation",
      "source-linked analysis and reporting",
      "prompt/data isolation and traceability",
      "human, policy and independent-risk gates",
    ],
  ],
  [
    "OQ-10",
    "Strategy Studio",
    ["OQ-07", "OQ-08", "OQ-09"],
    [
      "visual and code strategy definitions",
      "immutable strategy versioning",
      "six native, parameter-bounded classic strategy templates",
      "market-making quote intents with inventory skew and post-only non-crossing constraints",
      "cash-bounded grid/DCA limit ladders with protective-stop constraints",
      "volatility-adjusted momentum rotation over synchronised point-in-time universes",
      "static validation and sandbox compilation",
      "review and deployment authorization",
    ],
  ],
  [
    "OQ-11",
    "Algorithmic Trading Engine",
    ["OQ-10", "OQ-15", "OQ-18"],
    [
      "deterministic signal processing",
      "SMA crossover, RSI reversion, RSI dip limit, trend pullback, breakout and trailing-stop signals",
      "market maker, grid/DCA and momentum rotation strategy intents",
      "simulation-only orchestration by default",
      "independent pre-execution risk authorization",
      "replay, idempotency and emergency-stop tests",
    ],
  ],
  [
    "OQ-12",
    "Arbitrage Engine",
    ["OQ-05", "OQ-16", "OQ-18"],
    [
      "cross-venue synchronized observations",
      "fees, latency and slippage modelling",
      "staleness and liquidity rejection",
      "simulation and independent risk gating",
    ],
  ],
  [
    "OQ-13",
    "Backtesting Engine",
    ["OQ-05", "OQ-07", "OQ-10"],
    [
      "point-in-time historical data access",
      "no-look-ahead event simulation",
      "completed-candle strategy evaluation and next-event execution timing",
      "fees, spread, slippage and liquidity models",
      "reproducible metrics and benchmark suites",
    ],
  ],
  [
    "OQ-14",
    "Paper Trading",
    ["OQ-13", "OQ-15", "OQ-18"],
    [
      "synthetic cash and virtual positions",
      "simulated order/fill lifecycle",
      "pending limit-order expiry, touch, cancellation and partial-fill simulation for strategy limit intents",
      "hard isolation from live connectors",
      "deterministic reset and reconciliation",
      "30 consecutive healthy paper days with complete trade and Telegram alert delivery evidence",
      "five-year cost-aware walk-forward and buy-and-hold release qualification gate",
    ],
  ],
  [
    "OQ-15",
    "Order Management System",
    ["OQ-16", "OQ-18"],
    [
      "validated order state machine",
      "idempotent submit/cancel and partial fills",
      "strategy signal deduplication and explicit limit-order lifecycle",
      "broker/exchange reconciliation contracts",
      "risk authorization before every eligible transition",
    ],
  ],
  [
    "OQ-16",
    "Exchange & Broker Gateway",
    ["OQ-02", "OQ-03", "OQ-04", "OQ-05", "OQ-18"],
    [
      "provider-neutral adapter interface",
      "read-only and sandbox credential scopes",
      "timeouts, retries and reconciliation",
      "live execution disabled absent separate approval",
    ],
  ],
  [
    "OQ-17",
    "Portfolio Management",
    ["OQ-05", "OQ-15", "OQ-19", "OQ-20"],
    [
      "precise valuation and position aggregation",
      "allocation, exposure and attribution",
      "reconciled realized/unrealized P&L",
      "tenant-scoped portfolio reporting",
    ],
  ],
  [
    "OQ-18",
    "Risk Management Engine",
    ["OQ-02", "OQ-04", "OQ-05"],
    [
      "independent pre/post-trade policy evaluation",
      "account/strategy/connector limits",
      "fail-safe stops and global kill switch",
      "15% maximum drawdown, 3% daily loss cap, three-position ceiling and protective stops",
      "latched emergency shutdown requiring explicit manual restart",
      "independent risk authorization for every native strategy entry and exit intent",
      "bypass-resistance and alerting evidence",
    ],
  ],
  [
    "OQ-19",
    "Quant Ledger",
    ["OQ-15"],
    [
      "append-only double-entry journals",
      "decimal-safe amounts and balanced postings",
      "reversal/correction rather than destructive edits",
      "independent reconciliation and payment-ledger separation",
    ],
  ],
  [
    "OQ-20",
    "Treasury & Settlement",
    ["OQ-16", "OQ-18", "OQ-19"],
    [
      "cash and settlement state tracking",
      "provider-confirmed settlement evidence",
      "segregated funding and approval workflows",
      "reconciliation distinct from payment success",
    ],
  ],
  [
    "OQ-21",
    "Strategy Marketplace",
    ["OQ-04", "OQ-09", "OQ-10", "OQ-18"],
    [
      "approved strategy discovery and risk labels",
      "licence and entitlement enforcement",
      "version provenance and suspension controls",
      "performance disclosure and conflict safeguards",
    ],
  ],
  [
    "OQ-22",
    "Developer Platform",
    ["OQ-01", "OQ-02", "OQ-04"],
    [
      "versioned REST/WebSocket contracts",
      "scoped API keys and sandbox identities",
      "signed webhooks with bounded retries",
      "compatibility, metering and documentation tests",
    ],
  ],
  [
    "OQ-23",
    "Subscription & Billing",
    ["OQ-03", "OQ-19", "OQ-22"],
    [
      "plan and subscription state machine",
      "invoice and usage reconciliation",
      "decimal-safe pricing, tax and proration boundaries",
      "tenant-scoped billing audit",
    ],
  ],
  [
    "OQ-24",
    "Institutional & White Label",
    ["OQ-02", "OQ-03", "OQ-04", "OQ-17", "OQ-18", "OQ-22", "OQ-23"],
    [
      "isolated enterprise workspaces and desks",
      "mandates and delegated approval controls",
      "institutional reporting and API isolation",
      "approved branding/integration governance",
    ],
  ],
];

export const OQ_MODULE_CATALOG = Object.freeze(
  MODULES.map(([id, name, dependencies, acceptanceScope]) =>
    Object.freeze({
      id,
      name,
      dependencies: Object.freeze([...dependencies]),
      acceptanceScope: Object.freeze([...acceptanceScope]),
      workstreamState: "active",
      deliveryStatus: IN_PROGRESS_MODULES.has(id) ? "In progress" : "Not started",
    }),
  ),
);

export function validateOqModuleCatalog(catalog = OQ_MODULE_CATALOG) {
  if (!Array.isArray(catalog) || catalog.length !== 24) {
    throw new Error("The ODEI Quant module catalog must contain exactly 24 modules.");
  }

  const byId = new Map();
  for (const module of catalog) {
    if (
      !module ||
      !/^OQ-(0[1-9]|1[0-9]|2[0-4])$/.test(module.id) ||
      byId.has(module.id) ||
      typeof module.name !== "string" ||
      module.name.length < 2 ||
      module.workstreamState !== "active" ||
      !DELIVERY_STATES.has(module.deliveryStatus) ||
      !Array.isArray(module.dependencies) ||
      !Array.isArray(module.acceptanceScope) ||
      module.acceptanceScope.length < 3
    ) {
      throw new Error("The ODEI Quant module catalog contains an invalid module workstream.");
    }
    byId.set(module.id, module);
  }

  for (const module of catalog) {
    for (const dependency of module.dependencies) {
      if (!byId.has(dependency) || dependency === module.id) {
        throw new Error(`Module ${module.id} has an unknown or self dependency.`);
      }
    }
  }

  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("The ODEI Quant module dependency graph contains a cycle.");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of byId.get(id).dependencies) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  }
  for (const module of catalog) visit(module.id);

  return true;
}

validateOqModuleCatalog();
