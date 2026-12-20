import { describe, expect, it } from "vitest";
import { assertAdvisoryOnly, evaluateAiProposal, listAdvisoryActions } from "./ai-quant.mjs";

const policy = {
  version: "ai-policy-2026.1",
  minConfidence: 0.7,
  maxNotionalMinor: 5_000_000,
  allowedActions: ["analysis", "watchlist", "paper-order-proposal"],
};

const proposal = {
  modelId: "odei-quant-research-v3",
  confidence: 0.82,
  citations: ["market-data:OQ-05#candle-4411", "news:OQ-06#item-77"],
  proposedAction: "paper-order-proposal",
  notionalMinor: 1_250_000,
};

describe("OQ-09 AI quant engine", () => {
  it("never approves a proposal itself, only routes it to human review", () => {
    const decision = evaluateAiProposal({ proposal, policy });
    expect(decision.decision).toBe("needs_human_review");
    expect(decision.advisoryOnly).toBe(true);
    expect(decision.approvalsRequired).toEqual(["human_analyst", "independent_risk"]);
    expect(decision.reasons).toEqual([]);
    expect(decision.policyVersion).toBe("ai-policy-2026.1");
  });

  it("rejects uncited, low-confidence and out-of-policy proposals with reasons", () => {
    const uncited = evaluateAiProposal({ proposal: { ...proposal, citations: [] }, policy });
    expect(uncited.decision).toBe("rejected");
    expect(uncited.reasons).toEqual(["missing_source_citations"]);

    const weak = evaluateAiProposal({
      proposal: { ...proposal, confidence: 0.2, proposedAction: "live-order" },
      policy,
    });
    expect(weak.reasons).toEqual(["confidence_below_policy", "action_not_permitted"]);

    const oversized = evaluateAiProposal({
      proposal: { ...proposal, notionalMinor: 9_000_000 },
      policy,
    });
    expect(oversized.reasons).toEqual(["notional_above_policy"]);
  });

  it("blocks AI-originated live actions while allowing advisory ones", () => {
    expect(assertAdvisoryOnly({ action: "analysis", origin: "ai" }).advisoryOnly).toBe(true);
    expect(() => assertAdvisoryOnly({ action: "live-order", origin: "ai" })).toThrow(/only advisory/);
    expect(assertAdvisoryOnly({ action: "live-order", origin: "human" }).advisoryOnly).toBe(false);
    expect(listAdvisoryActions()).toContain("paper-order-proposal");
  });

  it("validates the proposal and policy shape", () => {
    expect(() => evaluateAiProposal({ proposal: { ...proposal, confidence: 1.5 }, policy })).toThrow(
      /confidence/,
    );
    expect(() => evaluateAiProposal({ proposal: { ...proposal, modelId: " " }, policy })).toThrow(/modelId/);
    expect(() => evaluateAiProposal({ proposal, policy: { ...policy, allowedActions: [] } })).toThrow(
      /allowedActions/,
    );
  });
});

describe("OQ-09 strict proposal boundaries", () => {
  it("rejects malformed notionals, oversized citations and non-advisory policy actions", () => {
    expect(
      evaluateAiProposal({
        proposal: { ...proposal, notionalMinor: "1000" },
        policy,
      }).reasons,
    ).toContain("invalid_notional");
    expect(
      evaluateAiProposal({
        proposal: { ...proposal, citations: ["x".repeat(257)] },
        policy,
      }).reasons,
    ).toContain("invalid_source_citation");
    expect(() =>
      evaluateAiProposal({
        proposal,
        policy: { ...policy, allowedActions: ["live-order"] },
      }),
    ).toThrow(/supported advisory actions/);
  });

  it("requires a bounded notional for a paper-order proposal", () => {
    expect(
      evaluateAiProposal({
        proposal: { ...proposal, notionalMinor: undefined },
        policy,
      }).reasons,
    ).toContain("invalid_notional");
  });
});
