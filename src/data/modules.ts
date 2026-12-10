export type ModuleStatus = "Not started" | "In progress" | "Blocked" | "In review" | "Verified built";

/** Status colour classes, shared by every screen that renders a delivery state. */
export const statusClass: Record<ModuleStatus, string> = {
  "Not started": "muted",
  "In progress": "blue",
  Blocked: "red",
  "In review": "amber",
  "Verified built": "green",
};

export interface QuantModule {
  id: string;
  name: string;
  division: string;
  responsibility: string;
  status: ModuleStatus;
  workstreamState: "active";
}

export const modules: QuantModule[] = [
  {
    id: "OQ-01",
    name: "Quant Core",
    division: "Platform foundation",
    responsibility: "Orchestration, configuration, tenants, events and module registry",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-02",
    name: "Identity & Access",
    division: "Platform foundation",
    responsibility: "ODEI ID, MFA, roles, permissions and API credentials",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-03",
    name: "Quant Administration",
    division: "Platform foundation",
    responsibility: "Users, accounts, providers, policies and platform operations",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-04",
    name: "Compliance & Governance",
    division: "Platform foundation",
    responsibility: "KYC/KYB references, AML controls, jurisdiction rules and audit",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-05",
    name: "Market Data Engine",
    division: "Market intelligence",
    responsibility: "Real-time and historical market data",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-06",
    name: "Market Intelligence",
    division: "Market intelligence",
    responsibility: "News, economic events, sentiment and event classification",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-07",
    name: "Technical Analysis",
    division: "Research and strategy",
    responsibility: "Indicators, chart calculations and technical signals",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-08",
    name: "Quant Research Lab",
    division: "Research and strategy",
    responsibility: "Statistical analysis, experiments and mathematical models",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-09",
    name: "AI Quant Engine",
    division: "Research and strategy",
    responsibility: "AI-assisted analysis, research, reporting and monitoring",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-10",
    name: "Strategy Studio",
    division: "Research and strategy",
    responsibility: "Visual, code-based and AI-assisted strategy creation",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-11",
    name: "Algorithmic Trading Engine",
    division: "Execution and simulation",
    responsibility: "Signal processing and strategy execution orchestration",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-12",
    name: "Arbitrage Engine",
    division: "Execution and simulation",
    responsibility: "Cross-market price and basis opportunity monitoring",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-13",
    name: "Backtesting Engine",
    division: "Execution and simulation",
    responsibility: "Historical simulation and performance evaluation",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-14",
    name: "Paper Trading",
    division: "Execution and simulation",
    responsibility: "Simulated orders and virtual portfolios",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-15",
    name: "Order Management System",
    division: "Execution and simulation",
    responsibility: "Order lifecycle, fills, cancellations and status",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-16",
    name: "Exchange & Broker Gateway",
    division: "Execution and simulation",
    responsibility: "Provider adapters and execution connectivity",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-17",
    name: "Portfolio Management",
    division: "Risk and finance",
    responsibility: "Allocation, valuation, exposure and attribution",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-18",
    name: "Risk Management Engine",
    division: "Risk and finance",
    responsibility: "Pre-trade and post-trade limits, kill switches and monitoring",
    status: "In progress",
    workstreamState: "active",
  },
  {
    id: "OQ-19",
    name: "Quant Ledger",
    division: "Risk and finance",
    responsibility: "Double-entry trading accounting and reconciliation",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-20",
    name: "Treasury & Settlement",
    division: "Risk and finance",
    responsibility: "Cash tracking, settlement and approved funding workflows",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-21",
    name: "Strategy Marketplace",
    division: "Ecosystem and enterprise",
    responsibility: "Approved strategy discovery and licensing",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-22",
    name: "Developer Platform",
    division: "Ecosystem and enterprise",
    responsibility:
      "Versioned REST APIs, WebSocket feeds, SDKs, webhooks, sandbox, documentation, integration tests and usage metering",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-23",
    name: "Subscription & Billing",
    division: "Ecosystem and enterprise",
    responsibility: "Plans, invoices, subscription lifecycle, usage metering and commercial services",
    status: "Not started",
    workstreamState: "active",
  },
  {
    id: "OQ-24",
    name: "Institutional & White Label",
    division: "Ecosystem and enterprise",
    responsibility:
      "Enterprise workspaces, multiple desks, organisation permissions, mandates, institutional reporting, APIs and approved white-label integrations",
    status: "Not started",
    workstreamState: "active",
  },
];
