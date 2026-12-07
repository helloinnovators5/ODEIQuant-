import { describe, expect, it } from "vitest";
import { getModuleReport, listModuleReports, summarizeModuleReports } from "./reports.mjs";

describe("module report runtime", () => {
  it("covers all 24 modules in catalog order with no gaps", () => {
    const reports = listModuleReports();
    expect(reports).toHaveLength(24);
    expect(reports.map((report) => report.id)).toEqual(
      Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`),
    );
  });

  it("backs every module with a real engine and at least one export", () => {
    for (const report of listModuleReports()) {
      expect(report.implementation.status).toBe("implemented");
      expect(report.implementation.exportCount).toBeGreaterThan(0);
      expect(report.implementation.engine).toMatch(/^server\/modules\/[a-z-]+\.mjs$/);
    }
  });

  it("passes the deterministic self-check for all 24 engines", () => {
    const failures = listModuleReports()
      .filter((report) => report.selfCheck.status !== "pass")
      .map((report) => `${report.id}: ${report.selfCheck.detail}`);
    expect(failures).toEqual([]);
  });

  it("declares provider seams without claiming a live integration", () => {
    const gateway = getModuleReport("OQ-16");
    expect(gateway.integration.mode).toBe("adapter-interface");
    expect(gateway.integration.providerSeams).toContain("broker-fix");
    expect(gateway.integration.note).toMatch(/no call is attempted/);
    expect(gateway.division).toBe("Execution and simulation");

    const statistics = getModuleReport("OQ-08");
    expect(statistics.integration.mode).toBe("self-contained");
    expect(statistics.integration.providerSeams).toEqual([]);
  });

  it("summarizes evidence and rejects unknown module identifiers", () => {
    const summary = summarizeModuleReports();
    expect(summary.totalModules).toBe(24);
    expect(summary.implemented).toBe(24);
    expect(summary.selfChecksPassing).toBe(24);
    expect(summary.totalExports).toBeGreaterThan(60);
    expect(getModuleReport("OQ-25")).toBeNull();
    expect(getModuleReport(18)).toBeNull();
    expect(getModuleReport()).toBeNull();
  });
});
