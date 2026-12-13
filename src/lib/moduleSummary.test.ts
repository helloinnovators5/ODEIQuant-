import { describe, expect, it } from "vitest";
import { modules } from "../data/modules";
import { getModuleStatusCounts, getModuleSummary } from "./moduleSummary";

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

  it("counts every delivery status in the full registry", () => {
    expect(getModuleStatusCounts(modules)).toEqual({
      "Not started": 12,
      "In progress": 12,
      Blocked: 0,
      "In review": 0,
      "Verified built": 0,
    });
  });

  it("keeps empty status categories visible as zero", () => {
    expect(getModuleStatusCounts([])).toEqual({
      "Not started": 0,
      "In progress": 0,
      Blocked: 0,
      "In review": 0,
      "Verified built": 0,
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
