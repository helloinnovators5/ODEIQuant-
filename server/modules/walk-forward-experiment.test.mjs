import { describe, expect, it, vi } from "vitest";
import { evaluateAndRecordWalkForwardBacktest } from "./walk-forward-experiment.mjs";

function makeSeries(days = 1_830) {
  const candles = [];
  const targetPositions = [];
  let previousClose = 100;
  const start = Date.UTC(2018, 0, 1);
  for (let index = 0; index < days; index += 1) {
    const direction = index % 10 < 5 ? 1 : -1;
    const open = previousClose;
    const close = open * (1 + direction * 0.001);
    candles.push({
      timestamp: start + index * 86_400_000,
      open,
      high: Math.max(open, close) * 1.0001,
      low: Math.min(open, close) * 0.9999,
      close,
      volume: 100,
    });
    targetPositions.push(direction > 0 ? 1 : 0);
    previousClose = close;
  }
  return { candles, targetPositions };
}

function input() {
  const series = makeSeries();
  return {
    evaluationInput: {
      ...series,
      strategyId: "strategy-momentum-01",
      strategyVersion: "v1.2.0",
      signalSource: "prior-close-momentum",
      causalSignalsAttested: true,
      initialCapital: 100_000,
      feeBps: 2,
      spreadBps: 2,
      slippageBps: 2,
    },
    provenance: {
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      experimentId: "walkforward-2026-001",
      datasetId: "daily-bars-2018-2023",
      datasetFrozen: true,
      codeFingerprint: "a".repeat(64),
      configurationFingerprint: "b".repeat(64),
      seed: 42,
      sourceReferences: ["marketdata://provider/snapshot/2018-01-01"],
      metadata: { reviewTrack: "OQ-13" },
    },
  };
}

function store() {
  return {
    recordExperiment: vi.fn(async () => ({ status: "created" })),
  };
}

describe("OQ-13 durable walk-forward experiment recording", () => {
  it("persists evaluation metrics and computed frozen-candle fingerprints", async () => {
    const researchExperimentStore = store();
    const result = await evaluateAndRecordWalkForwardBacktest({
      ...input(),
      researchExperimentStore,
    });
    expect(result.evaluation.status).toBe("eligible_for_review");
    expect(result.persistence.status).toBe("created");
    expect(result.persistence.datasetFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(result.persistence.targetPositionsFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(researchExperimentStore.recordExperiment).toHaveBeenCalledOnce();
    const [record] = researchExperimentStore.recordExperiment.mock.calls[0];
    expect(record.datasetFingerprint).toBe(result.persistence.datasetFingerprint);
    expect(record.metrics).toMatchObject({
      foldCount: 2,
      eligibleForReview: true,
      beatsBuyAndHold: true,
    });
    expect(record.metadata.walkForward.folds).toHaveLength(2);
  });

  it("produces the same dataset fingerprint for structurally identical candle data", async () => {
    const first = input();
    const second = input();
    const a = await evaluateAndRecordWalkForwardBacktest({ ...first, researchExperimentStore: store() });
    const b = await evaluateAndRecordWalkForwardBacktest({ ...second, researchExperimentStore: store() });
    expect(a.persistence.datasetFingerprint).toBe(b.persistence.datasetFingerprint);
  });

  it("rejects unfrozen data and missing code/configuration provenance", async () => {
    const unfrozen = input();
    unfrozen.provenance.datasetFrozen = false;
    await expect(
      evaluateAndRecordWalkForwardBacktest({
        ...unfrozen,
        researchExperimentStore: store(),
      }),
    ).rejects.toThrow(/frozen/);

    const missingCode = input();
    delete missingCode.provenance.codeFingerprint;
    await expect(
      evaluateAndRecordWalkForwardBacktest({
        ...missingCode,
        researchExperimentStore: store(),
      }),
    ).rejects.toThrow(/codeFingerprint/);

    const missingConfig = input();
    delete missingConfig.provenance.configurationFingerprint;
    await expect(
      evaluateAndRecordWalkForwardBacktest({
        ...missingConfig,
        researchExperimentStore: store(),
      }),
    ).rejects.toThrow(/configurationFingerprint/);
  });

  it("rejects accessor-backed provenance without invoking the getter", async () => {
    const request = input();
    const getter = vi.fn(() => "tenant-a");
    Object.defineProperty(request.provenance, "tenantId", { enumerable: true, get: getter });
    await expect(
      evaluateAndRecordWalkForwardBacktest({
        ...request,
        researchExperimentStore: store(),
      }),
    ).rejects.toThrow(/data properties/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("surfaces immutable-ledger conflicts without claiming a successful write", async () => {
    const researchExperimentStore = { recordExperiment: vi.fn(async () => ({ status: "conflict" })) };
    const result = await evaluateAndRecordWalkForwardBacktest({
      ...input(),
      researchExperimentStore,
    });
    expect(result.persistence.status).toBe("conflict");
  });
});
