import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";
import {
  getModuleReport,
  getModuleReports,
  indexModuleReports,
  isModuleId,
  parseModuleReport,
  parseModuleReportIndex,
} from "./moduleReports";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(apiRequest);

function sampleReport(id = "OQ-01") {
  return {
    id,
    name: "Quant Core",
    division: "Platform foundation",
    workstreamState: "active",
    deliveryStatus: "In progress",
    dependencies: [],
    acceptanceScope: ["tenant/workspace isolation", "event contracts and orchestration"],
    implementation: {
      status: "implemented",
      engine: "server/modules/core-context.mjs",
      exports: ["attachCoreRequestContext", "createCoreDomainEvent"],
      exportCount: 2,
    },
    integration: {
      mode: "adapter-interface",
      providerSeams: ["event-bus"],
      note: "Provider contract is implemented; credentials and network access are absent, so no call is attempted.",
    },
    selfCheck: {
      status: "pass",
      observed: { correlationIdBound: true, tenantBound: true },
      detail: null,
    },
  };
}

const ids = Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`);
function sampleIndex() {
  const modules = ids.map((id) => sampleReport(id));
  return {
    summary: {
      totalModules: modules.length,
      implemented: modules.filter((item) => item.implementation.status === "implemented").length,
      selfChecksPassing: modules.filter((item) => item.selfCheck.status === "pass").length,
      adapterInterfaces: modules.filter((item) => item.integration.mode === "adapter-interface").length,
      totalExports: modules.reduce((total, item) => total + item.implementation.exportCount, 0),
    },
    modules,
  };
}

beforeEach(() => {
  mockedApiRequest.mockReset();
});

describe("module report payload contract", () => {
  it("accepts a complete report and keeps every field", () => {
    const report = parseModuleReport(sampleReport());

    expect(report.id).toBe("OQ-01");
    expect(report.implementation.exports).toEqual(["attachCoreRequestContext", "createCoreDomainEvent"]);
    expect(report.integration.providerSeams).toEqual(["event-bus"]);
    expect(report.selfCheck.observed).toEqual({ correlationIdBound: true, tenantBound: true });
  });

  it("rejects an identity that is not one of the 24 catalog modules", () => {
    expect(() => parseModuleReport(sampleReport("OQ-25"))).toThrow(/catalog module identity/);
    expect(() => parseModuleReport(sampleReport("oq-01"))).toThrow(/catalog module identity/);
  });

  it("rejects an export count that disagrees with the exported function names", () => {
    const payload = sampleReport();
    payload.implementation.exportCount = 9;

    expect(() => parseModuleReport(payload)).toThrow(/exportCount/);
  });

  it("rejects an implementation that claims no exported functions", () => {
    const payload = sampleReport();
    payload.implementation.exports = [];
    payload.implementation.exportCount = 0;

    expect(() => parseModuleReport(payload)).toThrow(/must agree with the exported function list/);
  });

  it("rejects an integration mode the platform does not implement", () => {
    const payload = sampleReport();
    payload.integration.mode = "live-broker";

    expect(() => parseModuleReport(payload)).toThrow(/integration.mode/);
  });

  it("rejects a self-check observation that is not a scalar value", () => {
    const payload = sampleReport();
    // A nested object is what a broken or hostile upstream would send.
    payload.selfCheck.observed = {
      ledger: { balanced: true },
    } as unknown as typeof payload.selfCheck.observed;

    expect(() => parseModuleReport(payload)).toThrow(/selfCheck.observed.ledger/);
  });

  it("accepts a list-valued observation and normalises it to text", () => {
    const payload = sampleReport();
    payload.selfCheck.observed = {
      metrics: ["sharpe", "drawdown", 3],
    } as unknown as typeof payload.selfCheck.observed;

    const report = parseModuleReport(payload);

    expect(report.selfCheck.observed.metrics).toEqual(["sharpe", "drawdown", "3"]);
  });

  it("rejects a list that contains a nested object", () => {
    const payload = sampleReport();
    payload.selfCheck.observed = {
      metrics: [{ name: "sharpe" }],
    } as unknown as typeof payload.selfCheck.observed;

    expect(() => parseModuleReport(payload)).toThrow(/selfCheck.observed.metrics\[0\]/);
  });

  it("accepts the full index and indexes it by module identity", () => {
    const index = parseModuleReportIndex(sampleIndex());

    expect(index.modules).toHaveLength(24);
    expect(index.summary.adapterInterfaces).toBe(24);
    expect(indexModuleReports(index.modules).get("OQ-24")?.id).toBe("OQ-24");
  });

  it("rejects a summary that does not add up from the module reports", () => {
    const payload = sampleIndex();
    payload.summary.selfChecksPassing = 1;

    expect(() => parseModuleReportIndex(payload)).toThrow(/summary.selfChecksPassing/);
  });

  it("rejects a partial index instead of quietly dropping a module", () => {
    const payload = sampleIndex();
    payload.modules = payload.modules.slice(0, 23);
    payload.summary.totalModules = 23;

    expect(() => parseModuleReportIndex(payload)).toThrow(/exactly 24 reports/);
  });

  it("rejects duplicate module identities", () => {
    const payload = sampleIndex();
    payload.modules[23] = sampleReport("OQ-01");

    expect(() => parseModuleReportIndex(payload)).toThrow(/must not repeat/);
  });
});

describe("module identity guard", () => {
  it("accepts only OQ-01 through OQ-24", () => {
    for (const id of ids) expect(isModuleId(id)).toBe(true);
    for (const id of ["OQ-00", "OQ-25", "OQ-1", "OQ-01/../../v1/admin/modules", "", "OQ-01 "]) {
      expect(isModuleId(id)).toBe(false);
    }
  });
});

describe("module report client", () => {
  it("reads the whole index from the public read-only endpoint", async () => {
    mockedApiRequest.mockResolvedValue(sampleIndex());

    await expect(getModuleReports()).resolves.toMatchObject({ summary: { totalModules: 24 } });
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/module-reports");
  });

  it("reads one module by identity", async () => {
    mockedApiRequest.mockResolvedValue(sampleReport("OQ-24"));

    await expect(getModuleReport("OQ-24")).resolves.toMatchObject({ id: "OQ-24" });
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/module-reports/OQ-24");
  });

  it("refuses to build a report path from anything but a catalog identity", async () => {
    await expect(getModuleReport("../admin/modules")).rejects.toThrow(/not a catalog module identity/);
    expect(mockedApiRequest).not.toHaveBeenCalled();
  });

  it("propagates a malformed response instead of rendering it", async () => {
    mockedApiRequest.mockResolvedValue({ modules: "all of them" });

    await expect(getModuleReports()).rejects.toThrow(TypeError);
  });
});
