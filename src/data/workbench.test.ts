import { describe, expect, it } from "vitest";
import { WORKBENCH_SPECS, workbenchDefaults, workbenchSpecFor } from "./workbench";

/** Every module in the catalog now answers a hand-supplied calculation. */
const ALL_MODULES = Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`);

describe("workbench specs", () => {
  it("covers all twenty-four modules", () => {
    expect(Object.keys(WORKBENCH_SPECS)).toEqual(ALL_MODULES);
  });

  it("ships a runnable default for every field", () => {
    for (const spec of Object.values(WORKBENCH_SPECS)) {
      // OQ-06 classifies a single headline, so a one-field form is legitimate here.
      expect(spec.fields.length).toBeGreaterThanOrEqual(1);
      expect(spec.action.length).toBeGreaterThan(4);
      const defaults = workbenchDefaults(spec);
      for (const field of spec.fields) {
        const value = defaults[field.name];
        expect(value).toBeDefined();
        expect(value.length).toBeGreaterThan(0);
        if (field.options) expect(field.options).toContain(value);
      }
    }
  });

  it("offers no workbench for a module outside the catalog", () => {
    expect(workbenchSpecFor("OQ-25")).toBeNull();
    expect(workbenchSpecFor("OQ-07")?.action).toBe("Calculate indicators");
  });
});
