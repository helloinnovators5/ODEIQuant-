/**
 * OQ-23 Subscription & Billing: plan lifecycle, integer-exact proration and
 * invoice reconciliation. Money is never a float; tax and proration round
 * explicitly and the rounding is reported.
 */
const SUBSCRIPTION_STATES = Object.freeze(["trialing", "active", "past_due", "suspended", "cancelled"]);
const TRANSITIONS = Object.freeze({
  trialing: Object.freeze(["active", "cancelled"]),
  active: Object.freeze(["past_due", "cancelled"]),
  past_due: Object.freeze(["active", "suspended", "cancelled"]),
  suspended: Object.freeze(["active", "cancelled"]),
  cancelled: Object.freeze([]),
});

export function listSubscriptionStates() {
  return SUBSCRIPTION_STATES;
}

/** Advance a subscription; cancellation always needs an attributed billing approval. */
export function advanceSubscription({ subscription, event, approval, nowMs = Date.now() } = {}) {
  if (!subscription || typeof subscription !== "object") {
    throw new TypeError("A subscription is required.");
  }
  if (!SUBSCRIPTION_STATES.includes(subscription.state)) {
    throw new RangeError("Subscription state is not a known lifecycle state.");
  }
  if (!SUBSCRIPTION_STATES.includes(event)) throw new RangeError("event is not a known subscription state.");
  const reasons = [];
  if (!TRANSITIONS[subscription.state].includes(event)) reasons.push("illegal_transition");
  if (event === "cancelled") {
    if (approval?.scope !== "billing:approve") reasons.push("billing_approval_missing");
    else if (!Number.isSafeInteger(approval.expiresAtMs) || approval.expiresAtMs <= nowMs) {
      reasons.push("billing_approval_expired");
    } else if (typeof approval.approvedBy !== "string" || approval.approvedBy.length === 0) {
      reasons.push("billing_approver_missing");
    }
  }
  return Object.freeze({
    allowed: reasons.length === 0,
    from: subscription.state,
    to: event,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Prorate a plan price for the unused remainder of a period. The result is an
 * integer number of minor units; the discarded fraction is reported.
 */
export function prorateMinor({ priceMinor, periodStartMs, periodEndMs, changeAtMs } = {}) {
  for (const [label, value] of Object.entries({ priceMinor, periodStartMs, periodEndMs, changeAtMs })) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${label} must be a non-negative safe integer.`);
    }
  }
  const totalMs = periodEndMs - periodStartMs;
  if (totalMs <= 0) throw new RangeError("periodEndMs must be later than periodStartMs.");
  const usedMs = Math.min(Math.max(changeAtMs - periodStartMs, 0), totalMs);
  const remainingMs = totalMs - usedMs;
  const numerator = BigInt(priceMinor) * BigInt(remainingMs);
  const denominator = BigInt(totalMs);
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const rounded = quotient + (remainder * 2n >= denominator ? 1n : 0n);
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError("Prorated amount exceeds the safe integer range.");
  }
  const amountMinor = Number(rounded);
  const exact = Number(quotient) + Number(remainder) / Number(denominator);
  return Object.freeze({
    amountMinor,
    remainingMs,
    totalMs,
    roundingMinor: amountMinor - exact,
  });
}

/** Recompute an invoice from its lines and tax rate, then compare to the total. */
export function reconcileInvoice({ lineItems, taxBps = 0, invoiceTotalMinor } = {}) {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    throw new TypeError("At least one invoice line item is required.");
  }
  if (!Number.isSafeInteger(taxBps) || taxBps < 0 || taxBps > 5_000) {
    throw new RangeError("taxBps must be an integer between 0 and 5000.");
  }
  if (!Number.isSafeInteger(invoiceTotalMinor)) {
    throw new RangeError("invoiceTotalMinor must be an integer.");
  }
  let subtotal = 0n;
  for (const item of lineItems) {
    if (!item || typeof item.description !== "string" || item.description.length === 0) {
      throw new TypeError("Every line item requires a description.");
    }
    if (!Number.isSafeInteger(item.amountMinor)) {
      throw new RangeError("Every line item amountMinor must be an integer.");
    }
    subtotal += BigInt(item.amountMinor);
  }
  const taxNumerator = subtotal * BigInt(taxBps);
  const taxDenominator = 10_000n;
  const taxAbs = taxNumerator < 0n ? -taxNumerator : taxNumerator;
  const taxRounded = (taxAbs + taxDenominator / 2n) / taxDenominator;
  const tax = taxNumerator < 0n ? -taxRounded : taxRounded;
  const expectedTotal = subtotal + tax;
  const minSafe = BigInt(Number.MIN_SAFE_INTEGER);
  const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
  if (
    subtotal < minSafe ||
    subtotal > maxSafe ||
    tax < minSafe ||
    tax > maxSafe ||
    expectedTotal < minSafe ||
    expectedTotal > maxSafe
  ) {
    throw new RangeError("Invoice totals exceed the safe integer range.");
  }
  const subtotalMinor = Number(subtotal);
  const taxMinor = Number(tax);
  const expectedTotalMinor = Number(expectedTotal);
  return Object.freeze({
    reconciled: expectedTotalMinor === invoiceTotalMinor,
    subtotalMinor,
    taxMinor,
    expectedTotalMinor,
    differenceMinor: invoiceTotalMinor - expectedTotalMinor,
  });
}

/** Billing events that must appear in the tenant-scoped audit trail. */
export const BILLING_AUDIT_EVENTS = Object.freeze([
  "plan.changed",
  "invoice.issued",
  "invoice.paid",
  "subscription.suspended",
  "subscription.cancelled",
  "refund.issued",
]);
