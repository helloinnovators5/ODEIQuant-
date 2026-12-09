import { describe, expect, it } from "vitest";
import { buildNightlyReviewBatch, resolveNightlyReviewAction } from "./nightly-research-review.mjs";
const candidate = (overrides = {}) => ({
  proposalId: "proposal-1",
  strategyId: "sma_crossover",
  strategyVersion: "1.0.0",
  fingerprint: "a".repeat(64),
  changeSummary: "Increase the trend filter threshold to reduce false entries in choppy periods.",
  before: { netReturn: 0.12, sharpe: 0.8, maxDrawdown: 0.12 },
  after: { netReturn: 0.18, sharpe: 1.1, maxDrawdown: 0.1 },
  sameOutOfSampleWindow: true,
  feesIncluded: true,
  spreadIncluded: true,
  slippageIncluded: true,
  fundingIncluded: true,
  leakageAuditPassed: true,
  reproducible: true,
  ...overrides,
});
describe("OQ-09 bounded nightly research review", () => {
  it("selects at most three reproducible cost-aware improvements", () => {
    const batch = buildNightlyReviewBatch({
      reviewDate: "2026-12-09",
      reviewId: "nightly-2026-12-09",
      candidates: [
        candidate(),
        candidate({ proposalId: "proposal-2", fingerprint: "b".repeat(64) }),
        candidate({ proposalId: "proposal-3", fingerprint: "c".repeat(64) }),
        candidate({ proposalId: "proposal-4", fingerprint: "d".repeat(64) }),
      ],
    });
    expect(batch.proposals).toHaveLength(3);
    expect(batch.autoApply).toBe(false);
    expect(batch.autoDeploy).toBe(false);
  });
  it("rejects improvements that do not beat the same-window risk-adjusted baseline", () => {
    const batch = buildNightlyReviewBatch({
      reviewDate: "2026-12-09",
      reviewId: "nightly-1",
      candidates: [
        candidate({ after: { netReturn: 0.2, sharpe: 0.7, maxDrawdown: 0.1 } }),
        candidate({ proposalId: "proposal-2", fingerprint: "b".repeat(64), leakageAuditPassed: false }),
      ],
    });
    expect(batch.proposals).toHaveLength(0);
    expect(batch.rejected).toHaveLength(2);
  });
  it("requires an exact human command, MFA and two distinct approvals", () => {
    const batch = buildNightlyReviewBatch({
      reviewDate: "2026-12-09",
      reviewId: "nightly-1",
      candidates: [candidate()],
    });
    expect(resolveNightlyReviewAction({ batch, command: "skip", actorId: "admin-1" }).status).toBe("skipped");
    expect(() =>
      resolveNightlyReviewAction({
        batch,
        command: "apply 1",
        actorId: "admin-1",
        mfaVerified: false,
        approvalId: "a",
        riskApprovalId: "b",
      }),
    ).toThrow(/MFA/);
    expect(() =>
      resolveNightlyReviewAction({
        batch,
        command: "apply 1",
        actorId: "admin-1",
        mfaVerified: true,
        approvalId: "a",
        riskApprovalId: "a",
      }),
    ).toThrow(/distinct approval/);
    const approved = resolveNightlyReviewAction({
      batch,
      command: "apply 1",
      actorId: "admin-1",
      mfaVerified: true,
      approvalId: "a",
      riskApprovalId: "b",
    });
    expect(approved.status).toBe("approved_for_pull_request");
    expect(approved.sourceChanged).toBe(false);
    expect(approved.deploymentAuthorized).toBe(false);
  });
});
