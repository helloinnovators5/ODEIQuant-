import { describe, expect, it } from "vitest";
import { WORKBENCH_MODULE_IDS, isWorkbenchModule, runWorkbench } from "./workbench.mjs";

const params = (entries) => new URLSearchParams(entries);
const PRICES =
  "100,101,99,102,104,103,105,107,106,108,110,109,111,113,112,114,116,115,117,119,118,120,122,121,123,125,124,126,128,127,129,131,130,132,134,133,135,137,136,138";

describe("workbench registry", () => {
  it("serves exactly the eight modules that need no provider", () => {
    expect(WORKBENCH_MODULE_IDS).toEqual([
      "OQ-07",
      "OQ-08",
      "OQ-11",
      "OQ-13",
      "OQ-14",
      "OQ-15",
      "OQ-17",
      "OQ-18",
    ]);
    expect(isWorkbenchModule("OQ-16")).toBe(false);
    expect(isWorkbenchModule("OQ-07")).toBe(true);
  });

  it("returns null for a module this surface does not serve", async () => {
    await expect(runWorkbench("OQ-16", params([]))).resolves.toBeNull();
  });
});

describe("workbench calculations", () => {
  it("OQ-07 calculates indicators and explains a short MACD warm-up", async () => {
    const full = await runWorkbench("OQ-07", params({ prices: PRICES, period: "5", rsiPeriod: "14" }));
    expect(full.module).toBe("OQ-07");
    expect(full.result.points).toBe(40);
    expect(full.result.lastPrice).toBe(138);
    expect(typeof full.result.sma).toBe("number");
    expect(typeof full.result.ema).toBe("number");
    expect(full.result.rsi).toBeGreaterThan(0);
    expect(full.result.macd.line).not.toBeNull();
    expect(full.result.macdNote).toBeNull();

    const short = await runWorkbench("OQ-07", params({ prices: "10,11,12,13,14" }));
    expect(short.result.macd).toBeNull();
    expect(short.result.macdNote).toContain("35");
  });

  it("OQ-08 fits paired samples", async () => {
    const run = await runWorkbench("OQ-08", params({ x: "1,2,3,4,5", y: "2,4,6,8,10" }));
    expect(run.result.slope).toBeCloseTo(2, 10);
    expect(run.result.intercept).toBeCloseTo(0, 10);
    expect(run.result.rSquared).toBeCloseTo(1, 10);
    expect(run.result.observations).toBe(5);
  });

  it("OQ-11 refuses a live intent and a denied risk evaluation", async () => {
    const base = {
      strategyVersion: "smoke-1.0.0",
      instrument: "aapl",
      side: "buy",
      quantity: "10",
      limitPriceMinor: "125000",
      idempotencyKey: "workbench-demo-01",
    };
    const simulated = await runWorkbench("OQ-11", params(base));
    expect(simulated.result.accepted).toBe(true);
    expect(simulated.result.simulationOnly).toBe(true);
    expect(simulated.result.intent.instrument).toBe("AAPL");

    const live = await runWorkbench("OQ-11", params({ ...base, mode: "live" }));
    expect(live.result.accepted).toBe(false);
    expect(live.result.reasons).toContain("live_approval_invalid");

    const denied = await runWorkbench("OQ-11", params({ ...base, riskAllowed: "false" }));
    expect(denied.result.accepted).toBe(false);
    expect(denied.result.reasons).toContain("risk_denied");
  });

  it("OQ-13 backtests a lagged signal with costs", async () => {
    const run = await runWorkbench(
      "OQ-13",
      params({
        returns: "0.01,-0.02,0.015,0.004,-0.008,0.012,-0.003,0.006",
        positions: "1,1,0,1,0,1,1,0",
        initialCapital: "100000",
        feeBps: "2",
        slippageBps: "1",
      }),
    );
    expect(run.result.periods).toBe(8);
    expect(run.result.finalEquity).toBeGreaterThan(0);
    expect(run.result.turnoverEvents).toBeGreaterThan(0);
    expect(run.result.totalCosts).toBeGreaterThan(0);
    expect(run.result.peakEquity).toBeGreaterThanOrEqual(run.result.troughEquity);
  });

  it("OQ-14 applies one simulated fill and values the book", async () => {
    const run = await runWorkbench(
      "OQ-14",
      params({
        startingCashMinor: "1000000",
        instrument: "AAPL",
        side: "buy",
        quantity: "10",
        priceMinor: "12500",
      }),
    );
    expect(run.result.cashMinor).toBe(875_000);
    expect(run.result.positions).toEqual([{ instrument: "AAPL", quantity: 10, averageCostMinor: 12_500 }]);
    expect(run.result.valuation.equityMinor).toBe(1_000_000);
  });

  it("OQ-14 refuses a sell of nothing", async () => {
    const run = await runWorkbench(
      "OQ-14",
      params({ instrument: "AAPL", side: "sell", quantity: "10", priceMinor: "12500" }),
    );
    expect(run.result.rejected.reason).toBe("insufficient_virtual_position");
  });

  it("OQ-15 walks a simulated order to filled", async () => {
    const run = await runWorkbench(
      "OQ-15",
      params({ instrument: "AAPL", side: "buy", quantity: "10", orderType: "market", nextStatus: "filled" }),
    );
    expect(run.result.status).toBe("filled");
    expect(run.result.version).toBe(5);
    expect(run.result.steps).toBe(4);
    expect(run.result.synthetic).toBe(true);
    expect(run.result.executionMode).toBe("simulation");
    expect(run.result.riskPolicyVersion).toBe("workbench-policy-v1");
  });

  it("OQ-17 values positions and separates long from short", async () => {
    const run = await runWorkbench(
      "OQ-17",
      params({ positions: "AAPL:100:1000,MSFT:-50:2000", prices: "AAPL:1200,MSFT:1800", cashMinor: "50000" }),
    );
    // valuePortfolio values the book net: a long 100 units at 1200 contributes +120000 and a short
    // 50 units at 1800 contributes -90000, so the net market value is 30000 and the net cost basis
    // is 0. The gross split lives in describeExposure, which is what the exposure assertions read.
    expect(run.result.valuation.marketValueMinor).toBe(30_000);
    expect(run.result.valuation.costBasisMinor).toBe(0);
    expect(run.result.valuation.equityMinor).toBe(80_000);
    expect(run.result.exposure.longMinor).toBe(120_000);
    expect(run.result.exposure.shortMinor).toBe(90_000);
    expect(run.result.exposure.netMinor).toBe(30_000);
  });

  it("OQ-18 allows a compliant proposal and blocks the kill switch", async () => {
    const allowed = await runWorkbench("OQ-18", params({ policyVersion: "workbench-policy-v1" }));
    expect(allowed.result.allowed).toBe(true);

    const blocked = await runWorkbench(
      "OQ-18",
      params({ policyVersion: "workbench-policy-v1", killSwitchActive: "true" }),
    );
    expect(blocked.result.allowed).toBe(false);
    expect(blocked.result.reasons).toContain("kill_switch_active");
  });
});

describe("workbench input bounds", () => {
  it("rejects a missing required parameter", async () => {
    await expect(runWorkbench("OQ-08", params({ x: "1,2,3" }))).rejects.toThrow("y is required.");
  });

  it("rejects a parameter budget that exceeds the request allowance", async () => {
    const padded = "1".repeat(2_100);
    await expect(runWorkbench("OQ-08", params({ x: padded, y: padded }))).rejects.toThrow(
      "parameters exceed the request budget",
    );
  });

  it("rejects more values than the point cap", async () => {
    const many = Array.from({ length: 513 }, (_, index) => String(index + 1)).join(",");
    await expect(runWorkbench("OQ-08", params({ x: many, y: many }))).rejects.toThrow("at most 512");
  });
});
