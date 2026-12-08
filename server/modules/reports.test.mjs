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

  /**
   * The module screen renders observed values as text, so the report may only carry flat evidence:
   * a scalar or a list of scalars. A nested object would reach the browser as "[object Object]" and,
   * because the client rejects an index it cannot parse, would blank every module's evidence at
   * once. That happened once: OQ-13 and OQ-18 reported arrays, so both halves of this contract are
   * pinned here.
   */
  it("keeps every self-check observation flat enough for the client to render", () => {
    const flat = listModuleReports().flatMap((report) =>
      Object.entries(report.selfCheck.observed).map(([key, value]) => ({
        id: report.id,
        key,
        value,
      })),
    );

    expect(flat.length).toBeGreaterThan(24);
    for (const { id, key, value } of flat) {
      const label = `${id}.${key}`;
      if (Array.isArray(value)) {
        expect(value.length, `${label} must not be empty`).toBeGreaterThan(0);
        for (const entry of value) {
          expect(["string", "number", "boolean"], `${label} entry type`).toContain(typeof entry);
        }
      } else {
        expect(["string", "number", "boolean"], `${label} type`).toContain(typeof value);
      }
    }
  });

  it("reports at least one list-valued observation, so the client keeps handling them", () => {
    const listValued = listModuleReports().filter((report) =>
      Object.values(report.selfCheck.observed).some((value) => Array.isArray(value)),
    );
    expect(listValued.map((report) => report.id)).toEqual(expect.arrayContaining(["OQ-13", "OQ-18"]));
  });

  /**
   * "pass" must mean the property holds, not that the check ran. These are the values a screen
   * reads as proof that a mutation is refused, so each one is pinned to its fail-closed outcome.
   */
  it("observes every fail-closed guard in its refused state", () => {
    const byId = new Map(listModuleReports().map((report) => [report.id, report]));

    expect(byId.get("OQ-10").selfCheck.observed.rejectsMalformedDefinition).toBe(true);
    expect(byId.get("OQ-11").selfCheck.observed.liveBlockedWithoutApproval).toBe(true);
    expect(byId.get("OQ-16").selfCheck.observed.liveAllowedWithoutApproval).toBe(false);
    expect(byId.get("OQ-18").selfCheck.observed.killSwitchBlocks).toBe(true);
    expect(byId.get("OQ-20").selfCheck.observed.blockedWithoutApproval).toBe(true);
    expect(byId.get("OQ-20").selfCheck.observed.blockedWithoutApprover).toBe(true);
    expect(byId.get("OQ-22").selfCheck.observed.tamperedRejected).toBe(true);
    expect(byId.get("OQ-23").selfCheck.observed.invoiceReconciled).toBe(true);
  });

  it("reports a summary that adds up from the module reports", () => {
    const reports = listModuleReports();
    const summary = summarizeModuleReports();

    expect(summary.implemented).toBe(
      reports.filter((report) => report.implementation.status === "implemented").length,
    );
    expect(summary.selfChecksPassing).toBe(
      reports.filter((report) => report.selfCheck.status === "pass").length,
    );
    expect(summary.adapterInterfaces).toBe(
      reports.filter((report) => report.integration.mode === "adapter-interface").length,
    );
    expect(summary.totalExports).toBe(
      reports.reduce((total, report) => total + report.implementation.exportCount, 0),
    );
  });
});
