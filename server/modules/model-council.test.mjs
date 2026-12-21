import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_COUNCIL, listSupportedCouncilModels, runResearchCouncil } from "./model-council.mjs";
const context = {
  asOf: "2026-12-09T00:00:00.000Z",
  sourceIds: ["ohlcv:BTC-1d:2026-12-08", "news:macro:77"],
  marketSnapshot: { symbol: "BTC-USD", close: 90_000, regime: "nervous" },
};
function adaptersFor(stance = "bullish") {
  return Object.fromEntries(
    ["openai", "anthropic", "google", "xai"].map((provider) => [
      provider,
      {
        async analyze(input) {
          return {
            stance: input.role === "bear_case" || input.role === "quant_skeptic" ? "bearish" : stance,
            thesis: `A detailed ${input.role} assessment grounded in the supplied market snapshot and its limitations.`,
            confidence: 0.72,
            citations: [context.sourceIds[0]],
            invalidationConditions: ["The next completed bar invalidates the observed condition."],
            riskFlags: [],
          };
        },
      },
    ]),
  );
}
describe("OQ-09 provider-neutral model research council", () => {
  it("uses four distinct roles and returns advisory-only evidence", async () => {
    const result = await runResearchCouncil({ context, adapters: adaptersFor() });
    expect(result.opinions).toHaveLength(4);
    expect(result.consensus).toBe("contested");
    expect(result.advisoryOnly).toBe(true);
    expect(result.requiresHumanReview).toBe(true);
    expect(result.independentRiskAuthorizationRequired).toBe(true);
    expect(result.executionAuthorized).toBe(false);
    expect(result.liveExecutionAuthorized).toBe(false);
  });
  it("passes a deeply frozen defensive copy of the canonical research snapshot", async () => {
    const original = {
      ...context,
      marketSnapshot: { ...context.marketSnapshot, indicators: { rsi: 42 } },
    };
    const adapters = adaptersFor();
    for (const provider of Object.keys(adapters)) {
      const analyze = adapters[provider].analyze;
      adapters[provider].analyze = async (input) => {
        expect(Object.isFrozen(input.marketSnapshot)).toBe(true);
        expect(Object.isFrozen(input.marketSnapshot.indicators)).toBe(true);
        expect(Object.isFrozen(input.sourceIds)).toBe(true);
        expect(() => {
          input.marketSnapshot.indicators.rsi = 99;
        }).toThrow();
        return analyze(input);
      };
    }
    await runResearchCouncil({ context: original, adapters });
    expect(original.marketSnapshot.indicators.rsi).toBe(42);
  });

  it("rejects non-canonical timestamps, cyclic snapshots and accessor properties", async () => {
    await expect(
      runResearchCouncil({
        context: { ...context, asOf: "2026-12-09" },
        adapters: adaptersFor(),
      }),
    ).rejects.toThrow(/canonical UTC ISO timestamp/);

    const cyclic = {};
    cyclic.self = cyclic;
    await expect(
      runResearchCouncil({
        context: { ...context, marketSnapshot: cyclic },
        adapters: adaptersFor(),
      }),
    ).rejects.toThrow(/cycles or shared object references/);

    const accessor = {};
    Object.defineProperty(accessor, "price", { enumerable: true, get: () => 10 });
    await expect(
      runResearchCouncil({
        context: { ...context, marketSnapshot: accessor },
        adapters: adaptersFor(),
      }),
    ).rejects.toThrow(/accessors are not allowed/);
  });

  it("only accepts citations from the immutable supplied source list", async () => {
    const adapters = adaptersFor();
    adapters.openai.analyze = async () => ({
      stance: "bullish",
      thesis: "This assessment includes a sufficiently long, testable and falsifiable thesis.",
      confidence: 0.8,
      citations: ["invented:source"],
      invalidationConditions: ["Invalidated by a completed close below support."],
      riskFlags: [],
    });
    await expect(runResearchCouncil({ context, adapters })).rejects.toThrow(/supplied source IDs/);
  });
  it("fails closed when a provider is missing or a role is duplicated", async () => {
    await expect(runResearchCouncil({ context, adapters: { openai: {} } })).rejects.toThrow(/Missing/);
    await expect(
      runResearchCouncil({
        context,
        adapters: adaptersFor(),
        roles: [...DEFAULT_MODEL_COUNCIL.slice(0, 3), DEFAULT_MODEL_COUNCIL[0]],
      }),
    ).rejects.toThrow(/unique/);
  });
  it("rejects malformed market snapshots and unsupported model IDs", async () => {
    await expect(
      runResearchCouncil({ context: { ...context, sourceIds: [] }, adapters: adaptersFor() }),
    ).rejects.toThrow(/source identifiers/);
    await expect(
      runResearchCouncil({
        context,
        adapters: adaptersFor(),
        roles: DEFAULT_MODEL_COUNCIL.map((role, index) =>
          index === 0 ? { ...role, modelId: "gpt-invented" } : role,
        ),
      }),
    ).rejects.toThrow(/supported provider catalogue/);
  });
  it("rejects accessor-backed council requests, adapters and opinions without executing getters", async () => {
    let getterCalled = false;
    const unsafeContext = { ...context };
    Object.defineProperty(unsafeContext, "asOf", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("context getter executed");
      },
    });
    await expect(runResearchCouncil({ context: unsafeContext, adapters: adaptersFor() })).rejects.toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);

    const unsafeAdapters = {};
    Object.defineProperty(unsafeAdapters, "openai", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("adapter getter executed");
      },
    });
    await expect(runResearchCouncil({ context, adapters: unsafeAdapters })).rejects.toThrow(/accessors/);
    expect(getterCalled).toBe(false);

    const unsafeOpinionAdapters = adaptersFor();
    unsafeOpinionAdapters.openai.analyze = async () => {
      const opinion = {
        thesis: "This assessment includes a sufficiently long, testable and falsifiable thesis.",
        confidence: 0.8,
        citations: [context.sourceIds[0]],
        invalidationConditions: ["A completed close invalidates this assessment."],
        riskFlags: [],
      };
      Object.defineProperty(opinion, "stance", {
        enumerable: true,
        get() {
          getterCalled = true;
          throw new Error("opinion getter executed");
        },
      });
      return opinion;
    };
    await expect(runResearchCouncil({ context, adapters: unsafeOpinionAdapters })).rejects.toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse council role and nested research arrays", async () => {
    const roles = new Array(4);
    roles[0] = DEFAULT_MODEL_COUNCIL[0];
    roles[1] = DEFAULT_MODEL_COUNCIL[1];
    roles[3] = DEFAULT_MODEL_COUNCIL[3];
    await expect(runResearchCouncil({ context, adapters: adaptersFor(), roles })).rejects.toThrow(/sparse/);

    const marketSnapshot = { ...context.marketSnapshot, series: new Array(2) };
    await expect(
      runResearchCouncil({ context: { ...context, marketSnapshot }, adapters: adaptersFor() }),
    ).rejects.toThrow(/sparse/);
  });

  it("lists configured model identifiers without claiming one is universally best", () => {
    expect(listSupportedCouncilModels()).toEqual(
      expect.arrayContaining([
        { provider: "openai", modelId: "gpt-6.2-sol" },
        { provider: "anthropic", modelId: "claude-opus-5-5" },
        { provider: "google", modelId: "gemini-4-carbon" },
        { provider: "xai", modelId: "grok-4.7" },
      ]),
    );
  });
});
