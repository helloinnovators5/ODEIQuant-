import { describe, expect, it } from "vitest";
import {
  arithmeticMean,
  benjaminiHochberg,
  compareForecastToNaive,
  evaluateFactorResearch,
  covariance,
  ordinaryLeastSquares,
  pearsonCorrelation,
  variance,
} from "./research-statistics.mjs";

describe("OQ-08 reproducible research statistics", () => {
  it("calculates arithmetic mean and sample/population variance", () => {
    expect(arithmeticMean([1, 2, 3, 4])).toBeCloseTo(2.5, 12);
    expect(variance([1, 2, 3, 4])).toBeCloseTo(5 / 3, 12);
    expect(variance([1, 2, 3, 4], { sample: false })).toBeCloseTo(1.25, 12);
  });

  it("calculates paired covariance and Pearson correlation", () => {
    expect(covariance([1, 2, 3], [2, 4, 6])).toBeCloseTo(2, 12);
    expect(pearsonCorrelation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(pearsonCorrelation([1, 2, 3], [6, 4, 2])).toBeCloseTo(-1, 12);
    expect(pearsonCorrelation([2, 2, 2], [1, 2, 3])).toBeNull();
  });

  it("fits an ordinary least-squares line with intercept, slope and R-squared", () => {
    expect(ordinaryLeastSquares([1, 2, 3], [3, 5, 7])).toEqual({
      intercept: 1,
      slope: 2,
      rSquared: 1,
    });
  });

  it("rejects accessor-backed and sparse statistical vectors without executing getters", () => {
    let getterCalled = false;
    const unsafe = [1, 2, 3];
    Object.defineProperty(unsafe, "1", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted statistic getter executed");
      },
    });
    expect(() => arithmeticMean(unsafe)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => variance(Array(2))).toThrow(/sparse/);
  });

  it("rejects accessor-backed statistical options without executing getters", () => {
    let getterCalled = false;
    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "sample", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted statistics option getter executed");
      },
    });
    expect(() => variance([1, 2], unsafeOptions)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects mismatched, too-short, non-finite and constant regression predictors", () => {
    expect(() => arithmeticMean([1])).toThrow();
    expect(() => variance([1, 2], { sample: "yes" })).toThrow(/sample must be a boolean/);
    expect(() => covariance([1, 2], [1])).toThrow();
    expect(() => pearsonCorrelation([1, Number.NaN], [2, 3])).toThrow();
    expect(() => ordinaryLeastSquares([2, 2, 2], [1, 2, 3])).toThrow(/non-zero variance/);
  });
});

describe("OQ-08 factor and forecasting diagnostics", () => {
  it("calculates rank IC, quantile spreads and extreme-bucket turnover", () => {
    const observations = [];
    for (const date of ["2026-01-01", "2026-01-02"]) {
      for (let index = 1; index <= 10; index += 1) {
        observations.push({
          date,
          instrumentId: `ASSET${String(index).padStart(2, "0")}`,
          factorValue: index,
          forwardReturn: index / 100,
        });
      }
    }
    const result = evaluateFactorResearch({ observations, quantiles: 5 });
    expect(result.periods).toHaveLength(2);
    expect(result.meanRankInformationCoefficient).toBeCloseTo(1, 12);
    expect(result.meanTopMinusBottomReturn).toBeCloseTo(0.08, 12);
    expect(result.meanExtremeBucketTurnover).toBe(0);
    expect(result.periods[0].quantileReturns).toHaveLength(5);
    expect(result.periods[0].quantileReturns[0]).toBeCloseTo(0.015, 12);
    expect(result.periods[0].quantileReturns[1]).toBeCloseTo(0.035, 12);
    expect(result.periods[0].quantileReturns[2]).toBeCloseTo(0.055, 12);
    expect(result.periods[0].quantileReturns[3]).toBeCloseTo(0.075, 12);
    expect(result.periods[0].quantileReturns[4]).toBeCloseTo(0.095, 12);
  });

  it("rejects accessor-backed factor inputs and rows without executing getters", () => {
    let getterCalled = false;
    const unsafeRow = {
      date: "2026-01-01",
      instrumentId: "BTC-USD",
      factorValue: 1,
      forwardReturn: 0.1,
    };
    Object.defineProperty(unsafeRow, "factorValue", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted factor getter executed");
      },
    });
    expect(() =>
      evaluateFactorResearch({ observations: [unsafeRow, unsafeRow, unsafeRow, unsafeRow] }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => evaluateFactorResearch({ observations: Array(4) })).toThrow(/sparse/);
  });

  it("rejects duplicate instrument-date rows, invalid dates and undersized cross-sections", () => {
    const row = { date: "2026-01-01", instrumentId: "BTC-USD", factorValue: 1, forwardReturn: 0.1 };
    expect(() => evaluateFactorResearch({ observations: [row, row, row, row] })).toThrow(/Duplicate/);
    expect(() =>
      evaluateFactorResearch({
        observations: Array.from({ length: 4 }, (_, index) => ({
          ...row,
          date: "not-a-date",
          instrumentId: `ASSET${index}`,
        })),
      }),
    ).toThrow(/date/);
    expect(() =>
      evaluateFactorResearch({
        observations: Array.from({ length: 4 }, (_, index) => ({
          ...row,
          instrumentId: `ASSET${index}`,
        })),
      }),
    ).toThrow(/enough instruments/);
  });

  it("adjusts a family of p-values using Benjamini-Hochberg", () => {
    const result = benjaminiHochberg([0.01, 0.04, 0.03, 0.8], { alpha: 0.05 });
    expect(result.adjustedPValues).toEqual([0.04, 0.05333333333333334, 0.05333333333333334, 0.8]);
    expect(result.rejected).toEqual([true, false, false, false]);
  });

  it("compares a forecast with a same-horizon naive baseline", () => {
    const result = compareForecastToNaive({
      actual: [10, 12, 11, 15],
      forecast: [10, 11.8, 11.2, 14.8],
      naive: [10, 10, 10, 10],
    });
    expect(result.beatsNaiveMae).toBe(true);
    expect(result.beatsNaiveRmse).toBe(true);
    expect(result.forecastIsUseful).toBe(true);
    expect(result.model.directionalAccuracy).toBe(1);
  });

  it("rejects invalid forecast vectors and invalid FDR settings", () => {
    expect(() => compareForecastToNaive({ actual: [1, 2], forecast: [1], naive: [1, 2] })).toThrow();
    expect(() => benjaminiHochberg([0.1, Number.NaN])).toThrow();
    expect(() => benjaminiHochberg([0.1, 0.2], { alpha: 1 })).toThrow();
  });
});
