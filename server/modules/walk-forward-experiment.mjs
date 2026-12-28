import { createHash } from "node:crypto";
import { evaluateWalkForwardBacktest } from "./walk-forward-backtesting.mjs";

const SHA256 = /^[a-f0-9]{64}$/;

function readDataRecord(value, label, allowedKeys = null) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const output = {};
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (
      typeof key !== "string" ||
      !descriptor?.enumerable ||
      !Object.hasOwn(descriptor, "value") ||
      (allowedKeys && !allowedKeys.includes(key))
    ) {
      throw new TypeError(`${label} must contain only supported enumerable data properties.`);
    }
    output[key] = descriptor.value;
  }
  return output;
}

function canonicalJson(value, depth = 0) {
  if (depth > 32) throw new RangeError("Fingerprint input nesting exceeds 32 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Fingerprint numbers must be finite.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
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
            !Object.hasOwn(descriptors[key], "value") ||
            !descriptors[key].enumerable),
      )
    ) {
      throw new TypeError("Fingerprint arrays must be dense data arrays without extra properties.");
    }
    const entries = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
        throw new TypeError("Fingerprint arrays cannot contain sparse entries or accessors.");
      }
      entries.push(canonicalJson(descriptor.value, depth + 1));
    }
    return `[${entries.join(",")}]`;
  }
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("Fingerprint inputs must contain only plain JSON values.");
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.some((key) => typeof key !== "string" || ["__proto__", "prototype", "constructor"].includes(key))
  ) {
    throw new TypeError("Fingerprint records contain an unsupported key.");
  }
  return `{${keys
    .sort()
    .map((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Fingerprint records must contain enumerable data properties only.");
      }
      return `${JSON.stringify(key)}:${canonicalJson(descriptor.value, depth + 1)}`;
    })
    .join(",")}}`;
}

function fingerprint(value) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function requiredIdentifier(value, label) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)) {
    throw new TypeError(`${label} must be a bounded identifier.`);
  }
  return value;
}

/**
 * Evaluate and persist an OQ-13 result in the immutable research experiment
 * ledger. The dataset digest is calculated here from the exact OHLC candles;
 * code/configuration fingerprints and source references remain explicit
 * caller-supplied provenance and are never inferred or fabricated.
 */
export async function evaluateAndRecordWalkForwardBacktest({
  evaluationInput,
  provenance,
  researchExperimentStore,
} = {}) {
  const evaluation = evaluateWalkForwardBacktest(evaluationInput);
  const input = readDataRecord(evaluationInput, "Walk-forward evaluation input");
  const source = readDataRecord(provenance, "Experiment provenance", [
    "tenantId",
    "workspaceId",
    "experimentId",
    "datasetId",
    "datasetFrozen",
    "codeFingerprint",
    "configurationFingerprint",
    "seed",
    "sourceReferences",
    "metadata",
  ]);

  const tenantId = requiredIdentifier(source.tenantId, "tenantId");
  const workspaceId = requiredIdentifier(source.workspaceId, "workspaceId");
  const experimentId = requiredIdentifier(source.experimentId, "experimentId");
  const datasetId = requiredIdentifier(source.datasetId, "datasetId");
  if (source.datasetFrozen !== true) {
    throw new Error("Walk-forward results can only be persisted against an explicitly frozen dataset.");
  }
  if (typeof source.codeFingerprint !== "string" || !SHA256.test(source.codeFingerprint)) {
    throw new TypeError("codeFingerprint must be a lowercase SHA-256 digest.");
  }
  if (typeof source.configurationFingerprint !== "string" || !SHA256.test(source.configurationFingerprint)) {
    throw new TypeError("configurationFingerprint must be a lowercase SHA-256 digest.");
  }
  if (!Number.isSafeInteger(source.seed) || source.seed < 0 || source.seed > 2 ** 32 - 1) {
    throw new RangeError("seed must be an unsigned 32-bit integer.");
  }
  if (
    !Array.isArray(source.sourceReferences) ||
    source.sourceReferences.length < 1 ||
    source.sourceReferences.length > 100
  ) {
    throw new TypeError("One to 100 immutable source references are required.");
  }
  const sourceReferences = JSON.parse(canonicalJson(source.sourceReferences));
  if (
    sourceReferences.some(
      (reference) =>
        typeof reference !== "string" ||
        reference.length < 1 ||
        reference.length > 2048 ||
        /[\u0000-\u001f\u007f]/.test(reference),
    )
  ) {
    throw new TypeError("Source references must be bounded non-empty strings.");
  }
  const metadata =
    source.metadata === undefined
      ? {}
      : JSON.parse(canonicalJson(readDataRecord(source.metadata, "Experiment metadata")));

  if (!researchExperimentStore || typeof researchExperimentStore.recordExperiment !== "function") {
    throw new TypeError("A durable research experiment store is required.");
  }

  const datasetFingerprint = fingerprint(input.candles);
  const targetPositionsFingerprint = fingerprint(input.targetPositions);
  const record = {
    tenantId,
    workspaceId,
    experimentId,
    strategyId: evaluation.strategyId,
    strategyVersion: evaluation.strategyVersion,
    datasetId,
    datasetFingerprint,
    codeFingerprint: source.codeFingerprint,
    configurationFingerprint: source.configurationFingerprint,
    datasetFrozen: true,
    seed: source.seed,
    sourceReferences,
    metrics: {
      strategyOutOfSampleReturn: evaluation.strategyOutOfSampleReturn,
      buyAndHoldOutOfSampleReturn: evaluation.buyAndHoldOutOfSampleReturn,
      outOfSampleExcessReturn: evaluation.outOfSampleExcessReturn,
      outOfSampleMaxDrawdown: evaluation.outOfSampleMaxDrawdown,
      foldCount: evaluation.foldCount,
      beatsBuyAndHold: evaluation.beatsBuyAndHold,
      positiveNetReturnAfterCosts: evaluation.positiveNetReturnAfterCosts,
      drawdownWithinFifteenPercent: evaluation.drawdownWithinFifteenPercent,
      eligibleForReview: evaluation.eligibleForReview,
    },
    metadata: {
      ...metadata,
      walkForward: {
        signalSource: evaluation.signalSource,
        causalSignalsAttested: evaluation.causalSignalsAttested,
        historyStart: evaluation.historyStart,
        historyEnd: evaluation.historyEnd,
        candleCount: evaluation.candleCount,
        trainingWindowDays: evaluation.trainingWindowDays,
        testWindowDays: evaluation.testWindowDays,
        targetPositionsFingerprint,
        status: evaluation.status,
        reasons: evaluation.reasons,
        folds: evaluation.folds,
      },
    },
  };
  const persistence = await researchExperimentStore.recordExperiment(record);
  if (!persistence || !["created", "replay", "conflict"].includes(persistence.status)) {
    throw new Error("Research experiment store returned an invalid persistence result.");
  }
  return Object.freeze({
    evaluation,
    persistence: Object.freeze({
      status: persistence.status,
      experimentId,
      datasetFingerprint,
      targetPositionsFingerprint,
    }),
  });
}
