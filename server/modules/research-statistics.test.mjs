import { describe, expect, it } from "vitest";
import {
  arithmeticMean,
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

  it("rejects mismatched, too-short, non-finite and constant regression predictors", () => {
    expect(() => arithmeticMean([1])).toThrow();
    expect(() => variance([1, 2], { sample: "yes" })).toThrow(/sample must be a boolean/);
    expect(() => covariance([1, 2], [1])).toThrow();
    expect(() => pearsonCorrelation([1, Number.NaN], [2, 3])).toThrow();
    expect(() => ordinaryLeastSquares([2, 2, 2], [1, 2, 3])).toThrow(/non-zero variance/);
  });
});
