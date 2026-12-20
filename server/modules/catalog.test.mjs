import { describe, expect, it } from "vitest";
import { OQ_MODULE_CATALOG, validateOqModuleCatalog } from "./catalog.mjs";

describe("OQ-01 through OQ-24 implementation workstream catalog", () => {
  it("tracks partial delivery activity without falsely marking any module verified built", () => {
    expect(OQ_MODULE_CATALOG).toHaveLength(24);
    expect(OQ_MODULE_CATALOG.map((module) => module.id)).toEqual(
      Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`),
    );
    expect(OQ_MODULE_CATALOG.every((module) => module.workstreamState === "active")).toBe(true);
    expect(
      OQ_MODULE_CATALOG.filter((module) => module.deliveryStatus === "In progress").map(
        (module) => module.id,
      ),
    ).toEqual([
      "OQ-01",
      "OQ-02",
      "OQ-03",
      "OQ-04",
      "OQ-05",
      "OQ-06",
      "OQ-07",
      "OQ-08",
      "OQ-11",
      "OQ-12",
      "OQ-13",
      "OQ-14",
      "OQ-15",
      "OQ-16",
      "OQ-17",
      "OQ-18",
      "OQ-19",
      "OQ-20",
    ]);
    expect(OQ_MODULE_CATALOG.filter((module) => module.deliveryStatus === "In progress")).toHaveLength(18);
    expect(OQ_MODULE_CATALOG.every((module) => module.deliveryStatus !== "Verified built")).toBe(true);
  });

  it("defines a non-empty acceptance scope and dependencies for each module", () => {
    for (const module of OQ_MODULE_CATALOG) {
      expect(module.name.length).toBeGreaterThan(1);
      expect(module.acceptanceScope.length).toBeGreaterThanOrEqual(3);
      expect(Array.isArray(module.dependencies)).toBe(true);
    }
  });

  it("rejects missing modules, unknown dependencies and cyclic dependencies", () => {
    expect(() => validateOqModuleCatalog(OQ_MODULE_CATALOG.slice(0, 23))).toThrow(/exactly 24/);
    const unknown = OQ_MODULE_CATALOG.map((module) => ({
      ...module,
      dependencies: module.id === "OQ-01" ? ["OQ-99"] : [...module.dependencies],
    }));
    expect(() => validateOqModuleCatalog(unknown)).toThrow(/unknown or self dependency/);
    const cyclic = OQ_MODULE_CATALOG.map((module) => ({
      ...module,
      dependencies: module.id === "OQ-01" ? ["OQ-02"] : [...module.dependencies],
    }));
    expect(() => validateOqModuleCatalog(cyclic)).toThrow(/cycle/);
  });
});
