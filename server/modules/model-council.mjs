const MODEL_IDS = Object.freeze({
  openai: Object.freeze(["gpt-6.2-astra", "gpt-6.2-sol"]),
  anthropic: Object.freeze(["claude-fable-5-2", "claude-opus-5-5"]),
  google: Object.freeze(["gemini-4-carbon"]),
  xai: Object.freeze(["grok-4.7"]),
});
const ROLE_IDS = new Set(["market_analyst", "bull_case", "bear_case", "quant_skeptic"]);
const STANCES = new Set(["bullish", "bearish", "neutral"]);
const MAX_SNAPSHOT_NODES = 10_000;
const MAX_SNAPSHOT_DEPTH = 16;
const MAX_SOURCE_IDS = 100;

function cloneAndFreezeJson(value, state = { nodes: 0, seen: new WeakSet() }, depth = 0) {
  state.nodes += 1;
  if (state.nodes > MAX_SNAPSHOT_NODES || depth > MAX_SNAPSHOT_DEPTH) {
    throw new RangeError("Research snapshot exceeds the bounded complexity limit.");
  }
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > 20_000) throw new RangeError("Research snapshot string is too large.");
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Research snapshot numbers must be finite.");
    return value;
  }
  if (typeof value !== "object") throw new TypeError("Research snapshot must contain JSON data only.");
  if (state.seen.has(value)) {
    throw new TypeError("Research snapshot cannot contain cycles or shared object references.");
  }
  state.seen.add(value);
  let copy;
  if (Array.isArray(value)) {
    denseDataArray(value, "Research snapshot arrays", MAX_SNAPSHOT_NODES);
    copy = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      copy.push(cloneAndFreezeJson(descriptor.value, state, depth + 1));
    }
  } else {
    if (Object.getPrototypeOf(value) !== Object.prototype) {
      throw new TypeError("Research snapshot objects must be plain JSON objects.");
    }
    copy = {};
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") throw new TypeError("Research snapshot keys must be strings.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Research snapshot accessors are not allowed.");
      }
      Object.defineProperty(copy, key, {
        value: cloneAndFreezeJson(descriptor.value, state, depth + 1),
        enumerable: true,
        writable: false,
        configurable: false,
      });
    }
  }
  return Object.freeze(copy);
}

export const DEFAULT_MODEL_COUNCIL = Object.freeze([
  Object.freeze({ role: "market_analyst", provider: "openai", modelId: "gpt-6.2-sol" }),
  Object.freeze({ role: "bull_case", provider: "anthropic", modelId: "claude-opus-5-5" }),
  Object.freeze({ role: "bear_case", provider: "google", modelId: "gemini-4-carbon" }),
  Object.freeze({ role: "quant_skeptic", provider: "xai", modelId: "grok-4.7" }),
]);
function record(value, label) {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      throw new TypeError(`${label} must be a plain data object.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`${label} cannot contain symbols or accessors.`);
      }
    }
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message)) {
      throw error;
    }
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
  return value;
}
function denseDataArray(value, label, maximum) {
  try {
    if (!Array.isArray(value) || value.length > maximum) {
      throw new TypeError(`${label} must be a bounded array.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "string" ||
        !Number.isSafeInteger(Number(key)) ||
        String(Number(key)) !== key ||
        Number(key) >= value.length ||
        !descriptor ||
        !Object.hasOwn(descriptor, "value")
      ) {
        throw new TypeError(`${label} cannot contain symbols, accessors or custom properties.`);
      }
    }
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(`${label} must be a safe dense data array.`);
  }
  return value;
}
function validateRole(role) {
  if (!ROLE_IDS.has(role.role)) throw new TypeError("Unknown model-council role.");
  if (!Object.hasOwn(MODEL_IDS, role.provider) || !MODEL_IDS[role.provider].includes(role.modelId))
    throw new TypeError("Model ID is not in the supported provider catalogue.");
}
function validateContext(context) {
  record(context, "context");
  if (
    typeof context.asOf !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(context.asOf) ||
    !Number.isFinite(Date.parse(context.asOf)) ||
    new Date(context.asOf).toISOString() !== context.asOf
  ) {
    throw new TypeError("context.asOf must be a canonical UTC ISO timestamp.");
  }
  denseDataArray(context.sourceIds, "context.sourceIds", MAX_SOURCE_IDS);
  if (
    context.sourceIds.length === 0 ||
    context.sourceIds.some((id) => typeof id !== "string" || id.length === 0 || id.length > 512)
  )
    throw new TypeError("context.sourceIds must contain source identifiers.");
  if (new Set(context.sourceIds).size !== context.sourceIds.length)
    throw new TypeError("context.sourceIds must be unique.");
  record(context.marketSnapshot, "context.marketSnapshot");
  return Object.freeze({
    asOf: context.asOf,
    sourceIds: Object.freeze([...context.sourceIds]),
    marketSnapshot: cloneAndFreezeJson(context.marketSnapshot),
  });
}
function validateOpinion(opinion, sourceIds, role) {
  record(opinion, `${role}.opinion`);
  if (!STANCES.has(opinion.stance)) throw new TypeError(`${role}.stance is invalid.`);
  if (
    typeof opinion.thesis !== "string" ||
    opinion.thesis.trim().length < 20 ||
    opinion.thesis.length > 4_000
  )
    throw new TypeError(`${role}.thesis must contain 20 to 4000 characters.`);
  if (
    typeof opinion.confidence !== "number" ||
    !Number.isFinite(opinion.confidence) ||
    opinion.confidence < 0 ||
    opinion.confidence > 1
  )
    throw new RangeError(`${role}.confidence must be between zero and one.`);
  denseDataArray(opinion.citations, `${role}.citations`, MAX_SOURCE_IDS);
  if (
    opinion.citations.length === 0 ||
    opinion.citations.some((id) => typeof id !== "string" || !sourceIds.has(id))
  )
    throw new TypeError(`${role}.citations must reference supplied source IDs only.`);
  denseDataArray(opinion.invalidationConditions, `${role}.invalidationConditions`, 50);
  if (
    opinion.invalidationConditions.length === 0 ||
    opinion.invalidationConditions.some(
      (item) => typeof item !== "string" || item.trim() === "" || item.length > 1_000,
    )
  )
    throw new TypeError(`${role}.invalidationConditions must be non-empty strings.`);
  denseDataArray(opinion.riskFlags, `${role}.riskFlags`, 50);
  if (opinion.riskFlags.some((item) => typeof item !== "string" || item.length > 512))
    throw new TypeError(`${role}.riskFlags must be strings.`);
  return Object.freeze({
    role,
    stance: opinion.stance,
    thesis: opinion.thesis.trim(),
    confidence: opinion.confidence,
    citations: Object.freeze([...new Set(opinion.citations)]),
    invalidationConditions: Object.freeze([...opinion.invalidationConditions]),
    riskFlags: Object.freeze([...opinion.riskFlags]),
  });
}
/**
 * Runs an injected, provider-neutral research council. It has no credentials,
 * network client, broker tool or execution authority of its own. All model
 * opinions must cite IDs in the immutable input snapshot.
 */
export async function runResearchCouncil(input = {}) {
  record(input, "research council request");
  const { context, adapters, roles = DEFAULT_MODEL_COUNCIL } = input;
  const immutableContext = validateContext(context);
  record(adapters, "adapters");
  denseDataArray(roles, "Council roles", 4);
  if (roles.length !== 4) throw new TypeError("Exactly four council roles are required.");
  const roleIds = new Set();
  for (const role of roles) {
    record(role, "role");
    validateRole(role);
    if (roleIds.has(role.role)) throw new TypeError("Council roles must be unique.");
    roleIds.add(role.role);
    const adapter = adapters[role.provider];
    if (!adapter) throw new TypeError(`Missing ${role.provider} model adapter.`);
    record(adapter, `${role.provider} model adapter`);
    if (typeof adapter.analyze !== "function") throw new TypeError(`Missing ${role.provider} model adapter.`);
  }
  for (const required of ROLE_IDS)
    if (!roleIds.has(required)) throw new TypeError(`Missing required council role: ${required}.`);
  const sourceIds = new Set(immutableContext.sourceIds);
  const opinions = await Promise.all(
    roles.map(async (role) => {
      const raw = await adapters[role.provider].analyze(
        Object.freeze({
          role: role.role,
          modelId: role.modelId,
          asOf: immutableContext.asOf,
          marketSnapshot: immutableContext.marketSnapshot,
          sourceIds: immutableContext.sourceIds,
        }),
      );
      return validateOpinion(raw, sourceIds, role.role);
    }),
  );
  const votes = opinions.reduce((counts, opinion) => {
    counts[opinion.stance] = (counts[opinion.stance] ?? 0) + 1;
    return counts;
  }, {});
  const leaders = Object.entries(votes).filter(([, count]) => count >= 3);
  const consensus = leaders.length === 1 ? leaders[0][0] : "contested";
  return Object.freeze({
    asOf: immutableContext.asOf,
    consensus,
    votes: Object.freeze(votes),
    opinions: Object.freeze(opinions),
    advisoryOnly: true,
    requiresHumanReview: true,
    independentRiskAuthorizationRequired: true,
    executionAuthorized: false,
    liveExecutionAuthorized: false,
    paperProposalEligible: consensus !== "contested" && consensus !== "neutral",
  });
}
export function listSupportedCouncilModels() {
  return Object.freeze(
    Object.entries(MODEL_IDS).flatMap(([provider, modelIds]) =>
      modelIds.map((modelId) => Object.freeze({ provider, modelId })),
    ),
  );
}
