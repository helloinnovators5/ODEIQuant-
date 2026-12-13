import { describe, expect, it } from "vitest";
import { WORKBENCH_SPECS, workbenchDefaults } from "../src/data/workbench.ts";
import { WORKBENCH_MODULE_IDS, isWorkbenchModule, runWorkbench } from "./workbench.mjs";

const params = (entries) => new URLSearchParams(entries);
const UUID = "3f2b8c1e-5a4d-4c6b-9e7f-1a2b3c4d5e6f";
const PRICES =
  "100,101,99,102,104,103,105,107,106,108,110,109,111,113,112,114,116,115,117,119,118,120,122,121,123,125,124,126,128,127,129,131,130,132,134,133,135,137,136,138";

describe("workbench registry", () => {
  it("accepts every frontend workbench default against its matching server engine", async () => {
    for (const spec of Object.values(WORKBENCH_SPECS)) {
      const response = await runWorkbench(spec.moduleId, new URLSearchParams(workbenchDefaults(spec)));

      expect(response).not.toBeNull();
      expect(response).toMatchObject({
        module: spec.moduleId,
        result: expect.any(Object),
      });
    }
  });

  it("serves every module in the catalog, in catalog order", () => {
    expect(WORKBENCH_MODULE_IDS).toEqual(
      Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`),
    );
    expect(isWorkbenchModule("OQ-24")).toBe(true);
    expect(isWorkbenchModule("OQ-25")).toBe(false);
  });

  it("returns null for a module this surface does not serve", async () => {
    await expect(runWorkbench("OQ-25", params([]))).resolves.toBeNull();
  });
});

describe("workbench calculations", () => {
  it("OQ-01 binds an envelope and refuses cross-tenant dispatch", async () => {
    const run = await runWorkbench(
      "OQ-01",
      params({ type: "order.placed", aggregateType: "Order", aggregateId: UUID }),
    );
    expect(run.result.eventType).toBe("order.placed");
    expect(run.result.tenantBound).toBe(true);
    expect(run.result.scopedDispatch).toBe("delivered");
    expect(run.result.crossTenantDispatch).toBe("refused");
  });

  it("OQ-02 applies the role model and the tenant boundary", async () => {
    const owner = await runWorkbench("OQ-02", params({ role: "tenant_owner", action: "config:write" }));
    expect(owner.result.allowed).toBe(true);
    expect(owner.result.grantedPermissions).toBe(8);

    const viewer = await runWorkbench("OQ-02", params({ role: "workspace_viewer", action: "config:write" }));
    expect(viewer.result.allowed).toBe(false);
    expect(viewer.result.reasons).toContain("permission_not_granted");

    const crossTenant = await runWorkbench("OQ-02", params({ role: "tenant_owner", crossTenant: "true" }));
    expect(crossTenant.result.reasons).toContain("cross_tenant");
  });

  it("OQ-03 refuses an illegal lifecycle move and demands the owner to archive", async () => {
    const illegal = await runWorkbench(
      "OQ-03",
      params({ from: "archived", to: "active", actorRole: "tenant_owner" }),
    );
    expect(illegal.result.allowed).toBe(false);
    expect(illegal.result.reasons).toContain("illegal_transition");

    const archive = await runWorkbench(
      "OQ-03",
      params({ from: "active", to: "archived", actorRole: "tenant_admin" }),
    );
    expect(archive.result.reasons).toContain("owner_required");
  });

  it("OQ-04 denies an out-of-scope class and screens a denied counterparty", async () => {
    const run = await runWorkbench(
      "OQ-04",
      params({
        jurisdiction: "KE",
        instrumentClass: "derivative",
        kycTier: "2",
        entityType: "company",
        counterparty: "Blocked-Entity Holdings",
      }),
    );
    expect(run.result.decision.allowed).toBe(false);
    expect(run.result.decision.reasons).toContain("instrument_class_not_permitted");
    expect(run.result.screening.hit).toBe(true);
  });

  it("OQ-05 canonicalizes a provider bar and ages it against the threshold", async () => {
    const run = await runWorkbench(
      "OQ-05",
      params({
        providerId: "VENDOR-A",
        instrumentId: "AAPL.US",
        timestamp: "2026-12-07T09:00:00.000Z",
        receivedAt: "2026-12-07T09:00:02.000Z",
        open: "100.2500",
        high: "101.50",
        low: "99.75",
        close: "101.10",
        volume: "0",
        maxAgeMs: "1000",
      }),
    );
    expect(run.result.bar.open).toBe("100.25");
    expect(run.result.bar.close).toBe("101.1");
    expect(run.result.bar.provenance.providerId).toBe("VENDOR-A");
    expect(run.result.freshness).toEqual({ fresh: false, reason: "stale", ageMs: 2000 });
  });

  it("OQ-06 classifies a headline and scores its sentiment", async () => {
    const run = await runWorkbench(
      "OQ-06",
      params({ headline: "Payrolls beat forecasts as hiring expands" }),
    );
    expect(run.result.classification.category).toBe("employment");
    expect(run.result.sentiment.score).toBeGreaterThan(0);
  });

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

  it("OQ-09 stops a clean proposal at human review and rejects an oversized one", async () => {
    const review = await runWorkbench(
      "OQ-09",
      params({ modelId: "gpt-analyst-1", citations: "filings/x", confidence: "0.9" }),
    );
    expect(review.result.decision).toBe("needs_human_review");
    expect(review.result.advisoryOnly).toBe(true);

    const rejected = await runWorkbench(
      "OQ-09",
      params({ modelId: "gpt-analyst-1", citations: "filings/x", notionalMinor: "900000" }),
    );
    expect(rejected.result.decision).toBe("rejected");
    expect(rejected.result.reasons).toContain("notional_above_policy");

    // `none` is how the form asks for an empty list: every proposal must cite a source.
    const uncited = await runWorkbench("OQ-09", params({ modelId: "gpt-analyst-1", citations: "none" }));
    expect(uncited.result.reasons).toContain("missing_source_citations");
  });

  it("OQ-10 normalizes a strategy and omits the period a metric cannot take", async () => {
    const run = await runWorkbench(
      "OQ-10",
      params({
        strategyId: UUID,
        name: "Smoke",
        instrumentId: "AAPL",
        ruleId: "entry-1",
        metric: "sma",
        period: "20",
        comparison: "crosses_above",
        threshold: "120",
      }),
    );
    expect(run.result.language).toBe("odei-strategy-ast-v1");
    expect(run.result.expression).toMatchObject({
      op: "crosses_above",
      left: { metric: "sma", period: 20 },
    });

    // The form always carries a period, so a periodless metric must not forward one.
    const periodless = await runWorkbench(
      "OQ-10",
      params({
        strategyId: UUID,
        name: "Smoke",
        instrumentId: "AAPL",
        ruleId: "entry-1",
        metric: "close",
        period: "20",
      }),
    );
    expect(periodless.result.expression.left).toEqual({ metric: "close" });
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

  it("OQ-12 keeps an opportunity only when it survives every cost", async () => {
    const legs = "NSE:buy:100000:2:20:5000:1000,OSE:sell:100400:3:25:4000:1200";
    const opportunity = await runWorkbench("OQ-12", params({ legs, slippageBps: "1" }));
    expect(opportunity.result.opportunity).toBe(true);
    expect(opportunity.result.grossEdgeBps).toBe(40);
    expect(opportunity.result.netEdgeBps).toBe(33);
    expect(opportunity.result.simulationOnly).toBe(true);

    const stale = await runWorkbench("OQ-12", params({ legs, maxQuoteAgeMs: "500" }));
    expect(stale.result.opportunity).toBe(false);
    expect(stale.result.reasons).toContain("NSE_stale_quote");

    const expensive = await runWorkbench("OQ-12", params({ legs, slippageBps: "20" }));
    expect(expensive.result.reasons).toContain("edge_below_costs");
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

  it("OQ-16 allows sandbox and refuses live without the live:execute scope", async () => {
    const sandbox = await runWorkbench("OQ-16", params({ mode: "sandbox" }));
    expect(sandbox.result.execution).toMatchObject({ mode: "sandbox", allowed: true });
    expect(sandbox.result.execution.settlesLiveFunds).toBe(false);
    expect(sandbox.result.retryDelaysMs).toEqual([250, 500, 1000, 2000]);

    const live = await runWorkbench("OQ-16", params({ mode: "live", approvalScope: "read:account" }));
    expect(live.result.execution.allowed).toBe(false);
    expect(live.result.execution.reasons).toContain("live_approval_missing");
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

  it("OQ-19 posts a balanced entry, reverses it and refuses an unbalanced one", async () => {
    const run = await runWorkbench(
      "OQ-19",
      params({
        entryId: "wb-1",
        postedAt: "2026-12-07T09:00:00.000Z",
        reason: "fill",
        postings: "cash:1000,equity:-1000",
      }),
    );
    expect(run.result.entry.debitTotalMinor).toBe(1000);
    expect(run.result.entry.creditTotalMinor).toBe(1000);
    expect(run.result.reversal.reversal).toBe(true);
    expect(run.result.journal).toMatchObject({ balanced: true, entryCount: 2 });

    await expect(
      runWorkbench(
        "OQ-19",
        params({
          entryId: "wb-2",
          postedAt: "2026-12-07T09:00:00.000Z",
          reason: "fill",
          postings: "cash:1000,equity:-900",
        }),
      ),
    ).rejects.toThrow("does not balance");
  });

  it("OQ-20 settles only with the settlement scope and reports the difference", async () => {
    const run = await runWorkbench(
      "OQ-20",
      params({
        state: "confirmed",
        event: "settled",
        approvalScope: "settlement:approve",
        expectedMinor: "1000",
        confirmedMinor: "950",
        toleranceMinor: "10",
      }),
    );
    expect(run.result.transition.allowed).toBe(true);
    expect(run.result.reconciliation.reconciled).toBe(false);
    expect(run.result.reconciliation.differenceMinor).toBe(-50);

    const unapproved = await runWorkbench(
      "OQ-20",
      params({ state: "confirmed", event: "settled", approvalScope: "live:execute" }),
    );
    expect(unapproved.result.transition.allowed).toBe(false);
    expect(unapproved.result.transition.reasons).toContain("settlement_approval_missing");
  });

  it("OQ-21 labels risk and denies an exhausted seat pool", async () => {
    const low = await runWorkbench("OQ-21", params({ strategyVersion: "smoke-1.0.0", maxDrawdownPct: "8" }));
    expect(low.result.risk.label).toBe("low");
    expect(low.result.entitlement.allowed).toBe(true);

    const restricted = await runWorkbench(
      "OQ-21",
      params({ strategyVersion: "smoke-1.0.0", maxDrawdownPct: "80" }),
    );
    expect(restricted.result.risk.label).toBe("restricted");

    const seated = await runWorkbench(
      "OQ-21",
      params({ strategyVersion: "smoke-1.0.0", seats: "2", seatsUsed: "2" }),
    );
    expect(seated.result.entitlement.allowed).toBe(false);
    expect(seated.result.entitlement.reasons).toContain("seat_limit_reached");
  });

  it("OQ-22 negotiates a version, authorizes a scoped key and ladders retries", async () => {
    const run = await runWorkbench(
      "OQ-22",
      params({ requested: "2026-07-01", requiredScope: "read:account", attempts: "3" }),
    );
    expect(run.result.version.supported).toBe(true);
    expect(run.result.key.allowed).toBe(true);
    expect(run.result.retryDelaysMs).toEqual([1000, 5000, 25000]);

    const retired = await runWorkbench(
      "OQ-22",
      params({ requested: "2025-01-01", requiredScope: "read:account" }),
    );
    expect(retired.result.version.supported).toBe(false);

    const revoked = await runWorkbench(
      "OQ-22",
      params({ requiredScope: "read:account", keyRevoked: "true" }),
    );
    expect(revoked.result.key.reasons).toContain("key_revoked");
  });

  it("OQ-23 prorates in integer minor units and demands billing approval to cancel", async () => {
    const run = await runWorkbench(
      "OQ-23",
      params({ priceMinor: "1200000", periodDays: "30", changeAfterDays: "12" }),
    );
    expect(run.result.proration.amountMinor).toBe(720_000);
    expect(run.result.proration.roundingMinor).toBe(0);
    expect(run.result.subscription.allowed).toBe(true);

    const cancelled = await runWorkbench("OQ-23", params({ event: "cancelled", billingApproved: "false" }));
    expect(cancelled.result.subscription.allowed).toBe(false);
    expect(cancelled.result.subscription.reasons).toContain("billing_approval_missing");
  });

  it("OQ-24 enforces the mandate and refuses a cross-desk read", async () => {
    const run = await runWorkbench(
      "OQ-24",
      params({
        instrument: "AAPL",
        notionalMinor: "250000",
        deskId: "main-desk",
        resourceDeskId: "main-desk",
      }),
    );
    expect(run.result.mandate.allowed).toBe(true);
    expect(run.result.mandate.requiresSecondApproval).toBe(true);
    expect(run.result.isolation.isolated).toBe(true);

    const away = await runWorkbench(
      "OQ-24",
      params({ instrument: "AAPL", deskId: "main-desk", resourceDeskId: "hedge-desk" }),
    );
    expect(away.result.isolation).toEqual({ isolated: false, reason: "cross_desk_forbidden" });

    const above = await runWorkbench(
      "OQ-24",
      params({ instrument: "AAPL", notionalMinor: "900000", deskId: "main-desk" }),
    );
    expect(above.result.mandate.reasons).toContain("notional_above_mandate");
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
