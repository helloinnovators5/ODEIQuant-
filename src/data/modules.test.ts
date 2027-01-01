import { describe, expect, it } from "vitest";
import { modules, workstreamLabelForStatus } from "./modules";

describe("ODEI Quant module baseline", () => {
  it("registers exactly 24 core modules", () => {
    expect(modules).toHaveLength(24);
  });
  it("preserves all 24 canonical blueprint module names in order", () => {
    expect(modules.map((module) => module.name)).toEqual([
      "Quant Core",
      "Identity & Access",
      "Quant Administration",
      "Compliance & Governance",
      "Market Data Engine",
      "Market Intelligence",
      "Technical Analysis",
      "Quant Research Lab",
      "AI Quant Engine",
      "Strategy Studio",
      "Algorithmic Trading Engine",
      "Arbitrage Engine",
      "Backtesting Engine",
      "Paper Trading",
      "Order Management System",
      "Exchange & Broker Gateway",
      "Portfolio Management",
      "Risk Management Engine",
      "Quant Ledger",
      "Treasury & Settlement",
      "Strategy Marketplace",
      "Developer Platform",
      "Subscription & Billing",
      "Institutional & White Label",
    ]);
  });
  it("uses unique sequential OQ identifiers", () => {
    const ids = modules.map((module) => module.id);
    expect(new Set(ids).size).toBe(24);
    expect(ids).toEqual(Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`));
  });
  it("preserves the canonical original names for the final three modules", () => {
    expect(modules.slice(21).map((module) => module.name)).toEqual([
      "Developer Platform",
      "Subscription & Billing",
      "Institutional & White Label",
    ]);
  });
  it("tracks partial implementation without claiming any module is verified built", () => {
    const inProgress = modules.filter((module) => module.status === "In progress").map((module) => module.id);
    expect(inProgress).toEqual([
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
    expect(modules.every((module) => module.status !== "Verified built")).toBe(true);
  });
  it("derives workstream labels from authoritative delivery status", () => {
    expect(workstreamLabelForStatus("Not started")).toBe("Not opened");
    expect(workstreamLabelForStatus("In progress")).toBe("Active");
    expect(workstreamLabelForStatus("Blocked")).toBe("Blocked");
    expect(workstreamLabelForStatus("In review")).toBe("In review");
    expect(workstreamLabelForStatus("Verified built")).toBe("Complete");
  });
  it("provides names and responsibilities for every module", () => {
    expect(modules.every((module) => module.name.trim() && module.responsibility.trim())).toBe(true);
  });
});
