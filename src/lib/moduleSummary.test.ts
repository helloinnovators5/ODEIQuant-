import { describe, expect, it } from "vitest";
import { modules } from "../data/modules";
import { getModuleSummary } from "./moduleSummary";

describe("MAD module summary", () => {
  it("reports the full 24-module baseline without overstating completion", () => {
    expect(getModuleSummary(modules)).toEqual({
      totalModules: 24,
      verifiedBuilt: 0,
      remaining: 24,
      completionPercent: 0,
    });
  });

  it("counts only Verified built as complete", () => {
    const mixed = modules.map((module, index) => ({
      ...module,
      status:
        index === 0
          ? ("Verified built" as const)
          : index === 1
            ? ("In review" as const)
            : index === 2
              ? ("Blocked" as const)
              : module.status,
    }));

    expect(getModuleSummary(mixed)).toEqual({
      totalModules: 24,
      verifiedBuilt: 1,
      remaining: 23,
      completionPercent: 4,
    });
  });

  it("handles an empty registry without dividing by zero", () => {
    expect(getModuleSummary([])).toEqual({
      totalModules: 0,
      verifiedBuilt: 0,
      remaining: 0,
      completionPercent: 0,
    });
  });
});
