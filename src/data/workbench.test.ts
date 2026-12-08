import { describe, expect, it } from "vitest";
import { WORKBENCH_SPECS, workbenchDefaults, workbenchSpecFor } from "./workbench";

/** The eight modules whose engines need no external provider. */
const SELF_CONTAINED = ["OQ-07", "OQ-08", "OQ-11", "OQ-13", "OQ-14", "OQ-15", "OQ-17", "OQ-18"];

describe("workbench specs", () => {
  it("covers exactly the eight self-contained modules", () => {
    expect(Object.keys(WORKBENCH_SPECS).sort()).toEqual([...SELF_CONTAINED].sort());
  });

  it("ships a runnable default for every field", () => {
    for (const spec of Object.values(WORKBENCH_SPECS)) {
      expect(spec.fields.length).toBeGreaterThanOrEqual(2);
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

  it("offers no workbench for a module that waits on a provider", () => {
    expect(workbenchSpecFor("OQ-16")).toBeNull();
    expect(workbenchSpecFor("OQ-20")).toBeNull();
    expect(workbenchSpecFor("OQ-07")?.action).toBe("Calculate indicators");
  });
});
