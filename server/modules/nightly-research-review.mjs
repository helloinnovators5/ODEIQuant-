function requireRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new TypeError(`${label} must be an object.`);
  return value;
}
function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must be finite.`);
  return value;
}
function validateMetrics(metrics, label) {
  requireRecord(metrics, label);
  const netReturn = finite(metrics.netReturn, `${label}.netReturn`);
  const sharpe = finite(metrics.sharpe, `${label}.sharpe`);
  const maxDrawdown = finite(metrics.maxDrawdown, `${label}.maxDrawdown`);
  if (maxDrawdown < 0 || maxDrawdown > 1)
    throw new RangeError(`${label}.maxDrawdown must be between zero and one.`);
  return Object.freeze({ netReturn, sharpe, maxDrawdown });
}
/**
 * Selects at most three reproducible, cost-aware nightly research proposals.
 * It never edits strategy code or deploys a strategy.
 */
export function buildNightlyReviewBatch({ reviewDate, reviewId, candidates, maxSuggestions = 3 } = {}) {
  if (
    typeof reviewDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(reviewDate) ||
    !Number.isFinite(Date.parse(`${reviewDate}T00:00:00Z`))
  )
    throw new TypeError("reviewDate must be a valid UTC date.");
  if (typeof reviewId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(reviewId))
    throw new TypeError("reviewId must be a bounded identifier.");
  if (!Array.isArray(candidates) || candidates.length > 100)
    throw new TypeError("candidates must be an array of at most 100 experiments.");
  if (!Number.isSafeInteger(maxSuggestions) || maxSuggestions < 1 || maxSuggestions > 3)
    throw new RangeError("maxSuggestions must be from one to three.");
  const seen = new Set();
  const eligible = [];
  const rejected = [];
  for (const candidate of candidates) {
    requireRecord(candidate, "candidate");
    if (
      typeof candidate.proposalId !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(candidate.proposalId) ||
      seen.has(candidate.proposalId)
    )
      throw new TypeError("proposalId values must be valid and unique.");
    seen.add(candidate.proposalId);
    if (
      typeof candidate.strategyId !== "string" ||
      typeof candidate.strategyVersion !== "string" ||
      typeof candidate.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/i.test(candidate.fingerprint)
    )
      throw new TypeError("Each proposal requires strategy identity, version and a SHA-256 fingerprint.");
    if (
      typeof candidate.changeSummary !== "string" ||
      candidate.changeSummary.trim().length < 20 ||
      candidate.changeSummary.length > 2_000
    )
      throw new TypeError("changeSummary must contain 20 to 2000 characters.");
    const before = validateMetrics(candidate.before, `${candidate.proposalId}.before`);
    const after = validateMetrics(candidate.after, `${candidate.proposalId}.after`);
    const evidenceFields = [
      "sameOutOfSampleWindow",
      "feesIncluded",
      "spreadIncluded",
      "slippageIncluded",
      "fundingIncluded",
      "leakageAuditPassed",
      "reproducible",
    ];
    const evidenceComplete = evidenceFields.every((field) => candidate[field] === true);
    const improved =
      after.netReturn > before.netReturn &&
      after.sharpe > before.sharpe &&
      after.maxDrawdown <= before.maxDrawdown &&
      after.maxDrawdown <= 0.15;
    if (!evidenceComplete || !improved) {
      rejected.push(
        Object.freeze({
          proposalId: candidate.proposalId,
          reason: !evidenceComplete ? "incomplete_backtest_evidence" : "no_risk_adjusted_improvement",
        }),
      );
      continue;
    }
    eligible.push({
      proposalId: candidate.proposalId,
      strategyId: candidate.strategyId,
      strategyVersion: candidate.strategyVersion,
      fingerprint: candidate.fingerprint,
      changeSummary: candidate.changeSummary.trim(),
      before,
      after,
      sharpeImprovement: after.sharpe - before.sharpe,
      returnImprovement: after.netReturn - before.netReturn,
    });
  }
  eligible.sort(
    (a, b) =>
      b.sharpeImprovement - a.sharpeImprovement ||
      b.returnImprovement - a.returnImprovement ||
      a.proposalId.localeCompare(b.proposalId),
  );
  const proposals = eligible
    .slice(0, maxSuggestions)
    .map((proposal, index) => Object.freeze({ ...proposal, rank: index + 1 }));
  return Object.freeze({
    reviewId,
    reviewDate,
    status: "awaiting_human_review",
    proposals: Object.freeze(proposals),
    rejected: Object.freeze(rejected),
    maxSuggestions,
    autoApply: false,
    autoDeploy: false,
  });
}
/**
 * `apply N` is only an approval to open a reviewed change proposal. It does
 * not modify source, merge a PR or deploy. `skip` records a deliberate skip.
 */
export function resolveNightlyReviewAction({
  batch,
  command,
  actorId,
  mfaVerified,
  approvalId,
  riskApprovalId,
} = {}) {
  requireRecord(batch, "batch");
  if (typeof actorId !== "string" || actorId.trim() === "")
    throw new TypeError("A human actor ID is required.");
  if (command === "skip")
    return Object.freeze({
      status: "skipped",
      reviewId: batch.reviewId,
      actorId,
      sourceChanged: false,
      deploymentAuthorized: false,
    });
  const match = typeof command === "string" ? /^apply ([1-3])$/.exec(command) : null;
  if (!match) throw new TypeError("Command must be exactly apply 1, apply 2, apply 3 or skip.");
  if (mfaVerified !== true) throw new Error("MFA verification is required to approve a nightly proposal.");
  if (
    typeof approvalId !== "string" ||
    approvalId.trim() === "" ||
    typeof riskApprovalId !== "string" ||
    riskApprovalId.trim() === "" ||
    approvalId === riskApprovalId
  )
    throw new Error("Two distinct approval references are required.");
  const selected = batch.proposals?.find((proposal) => proposal.rank === Number(match[1]));
  if (!selected) throw new RangeError("The selected proposal does not exist in this review batch.");
  return Object.freeze({
    status: "approved_for_pull_request",
    reviewId: batch.reviewId,
    actorId,
    proposalId: selected.proposalId,
    fingerprint: selected.fingerprint,
    approvalId,
    riskApprovalId,
    sourceChanged: false,
    pullRequestRequired: true,
    independentCIRequired: true,
    deploymentAuthorized: false,
  });
}
