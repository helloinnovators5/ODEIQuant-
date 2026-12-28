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

function ownDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some(
      (key) =>
        typeof key !== "string" ||
        !Object.hasOwn(descriptors[key], "value") ||
        (allowedKeys && !allowedKeys.includes(key)),
    )
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function denseDataArray(value, label, maximum = 10_000) {
  if (!Array.isArray(value) || value.length < 1 || value.length > maximum) {
    throw new TypeError(`${label} must be a non-empty bounded array.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain only own data entries.`);
  }
  return Array.from({ length: value.length }, (_, index) => descriptors[String(index)].value);
}

export function listSubscriptionStates() {
  return SUBSCRIPTION_STATES;
}

/** Advance a subscription; cancellation always needs an attributed billing approval. */
export function advanceSubscription(input = {}) {
  const options = ownDataRecord(input, "Subscription transition options", [
    "subscription",
    "event",
    "approval",
    "nowMs",
  ]);
  const subscription = ownDataRecord(options.subscription, "Subscription", undefined);
  const event = options.event;
  const approval =
    options.approval === undefined
      ? undefined
      : ownDataRecord(options.approval, "Billing approval", ["scope", "expiresAtMs", "approvedBy"]);
  const nowMs = options.nowMs ?? Date.now();
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new RangeError("nowMs must be a non-negative safe integer timestamp.");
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
    } else if (typeof approval.approvedBy !== "string" || approval.approvedBy.trim().length === 0) {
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
export function prorateMinor(input = {}) {
  const options = ownDataRecord(input, "Proration options", [
    "priceMinor",
    "periodStartMs",
    "periodEndMs",
    "changeAtMs",
  ]);
  const { priceMinor, periodStartMs, periodEndMs, changeAtMs } = options;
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
export function reconcileInvoice(input = {}) {
  const options = ownDataRecord(input, "Invoice reconciliation options", [
    "lineItems",
    "taxBps",
    "invoiceTotalMinor",
  ]);
  const lineItems = denseDataArray(options.lineItems, "Invoice line items");
  const taxBps = options.taxBps ?? 0;
  const invoiceTotalMinor = options.invoiceTotalMinor;
  if (!Number.isSafeInteger(taxBps) || taxBps < 0 || taxBps > 5_000) {
    throw new RangeError("taxBps must be an integer between 0 and 5000.");
  }
  if (!Number.isSafeInteger(invoiceTotalMinor)) {
    throw new RangeError("invoiceTotalMinor must be an integer.");
  }
  let subtotal = 0n;
  for (const [index, rawItem] of lineItems.entries()) {
    const item = ownDataRecord(rawItem, `Invoice line item ${index}`, ["description", "amountMinor"]);
    if (
      Object.keys(item).length !== 2 ||
      typeof item.description !== "string" ||
      item.description.trim().length === 0 ||
      item.description.length > 256
    ) {
      throw new TypeError("Every invoice line item requires a bounded description and amountMinor.");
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
