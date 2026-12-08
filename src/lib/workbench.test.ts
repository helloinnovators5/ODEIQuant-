import { describe, expect, it } from "vitest";
import { parseWorkbenchResponse } from "./workbench";

describe("parseWorkbenchResponse", () => {
  it("accepts a payload that names the requested module", () => {
    const parsed = parseWorkbenchResponse("OQ-08", {
      module: "OQ-08",
      summary: "statistics",
      result: { slope: 2 },
    });
    expect(parsed).toEqual({ module: "OQ-08", summary: "statistics", result: { slope: 2 } });
  });

  it("rejects a payload that names a different module", () => {
    expect(() => parseWorkbenchResponse("OQ-08", { module: "OQ-07", result: {} })).toThrow(
      "names a different module",
    );
  });

  it("rejects a payload with no result object", () => {
    expect(() => parseWorkbenchResponse("OQ-08", { module: "OQ-08" })).toThrow("carries no result");
    expect(() => parseWorkbenchResponse("OQ-08", { module: "OQ-08", result: [] })).toThrow(
      "carries no result",
    );
    expect(() => parseWorkbenchResponse("OQ-08", null)).toThrow("not an object");
  });

  it("rejects a summary that is not a string", () => {
    expect(() => parseWorkbenchResponse("OQ-08", { module: "OQ-08", summary: 4, result: {} })).toThrow(
      "invalid summary",
    );
  });
});
