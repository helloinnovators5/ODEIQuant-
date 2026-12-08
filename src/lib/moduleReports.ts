import { apiRequest } from "./api";

/**
 * Read-only implementation evidence for the 24 blueprint modules, served by the public
 * `/v1/module-reports` endpoint.
 *
 * The endpoint is unauthenticated on purpose: it exposes catalog metadata, engine file
 * names, exported function names and deterministic self-check results, and nothing that
 * belongs to a tenant. Writes never exist here, so there is no approval path to bypass.
 *
 * Every payload is parsed before it is rendered. A dashboard that draws whatever the
 * network handed it would let a proxy or a misconfigured base URL claim a module is
 * implemented, so a malformed report is treated as no report at all.
 */

const MODULE_ID = /^OQ-(0[1-9]|1\d|2[0-4])$/;
const MODULE_TOTAL = 24;
const IMPLEMENTATION_STATUSES = ["implemented", "not-implemented"] as const;
const INTEGRATION_MODES = ["self-contained", "adapter-interface"] as const;
const SELF_CHECK_STATUSES = ["pass", "fail", "missing"] as const;

export type ModuleImplementationStatus = (typeof IMPLEMENTATION_STATUSES)[number];
export type ModuleIntegrationMode = (typeof INTEGRATION_MODES)[number];
export type ModuleSelfCheckStatus = (typeof SELF_CHECK_STATUSES)[number];

/**
 * A self-check observation is one measured fact. Engines may report either a single scalar or a
 * list of names (the metrics a check covered, the reasons it blocked), which is still flat evidence
 * - never an object graph, so nothing unbounded can ride in through this field.
 */
export type ObservationValue = string | boolean | number | readonly string[];

export interface ModuleReport {
  id: string;
  name: string;
  division: string;
  workstreamState: string;
  deliveryStatus: string;
  dependencies: string[];
  acceptanceScope: string[];
  implementation: {
    status: ModuleImplementationStatus;
    engine: string;
    exports: string[];
    exportCount: number;
  };
  integration: {
    mode: ModuleIntegrationMode;
    providerSeams: string[];
    note: string;
  };
  selfCheck: {
    status: ModuleSelfCheckStatus;
    observed: Record<string, ObservationValue>;
    detail: string | null;
  };
}

export interface ModuleReportSummary {
  totalModules: number;
  implemented: number;
  selfChecksPassing: number;
  adapterInterfaces: number;
  totalExports: number;
}

export interface ModuleReportIndex {
  summary: ModuleReportSummary;
  modules: ModuleReport[];
}

function fail(path: string, expectation: string): never {
  throw new TypeError(`Module report field "${path}" ${expectation}.`);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(path, "must be an object");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) fail(path, "must be a non-empty string");
  return value;
}

function nonNegativeInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    fail(path, "must be a non-negative integer");
  }
  return value;
}

function textList(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) fail(path, "must be an array");
  return value.map((item, index) => text(item, `${path}[${index}]`));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    fail(path, `must be one of ${allowed.join(", ")}`);
  }
  return value as T;
}

/** True only for a catalog identity, so a path segment can never escape the report route. */
export function isModuleId(value: string): boolean {
  return MODULE_ID.test(value);
}

function parseObserved(value: unknown, path: string): Record<string, ObservationValue> {
  const source = record(value, path);
  const observed: Record<string, ObservationValue> = {};
  for (const [key, item] of Object.entries(source)) {
    if (Array.isArray(item)) {
      observed[key] = item.map((entry, index) => {
        if (typeof entry !== "string" && typeof entry !== "boolean" && typeof entry !== "number") {
          fail(`${path}.${key}[${index}]`, "must be a string, boolean or number");
        }
        return String(entry);
      });
      continue;
    }
    if (typeof item !== "string" && typeof item !== "boolean" && typeof item !== "number") {
      fail(`${path}.${key}`, "must be a string, boolean, number or a list of those");
    }
    observed[key] = item;
  }
  return observed;
}

export function parseModuleReport(value: unknown): ModuleReport {
  const source = record(value, "report");
  const id = text(source.id, "id");
  if (!isModuleId(id)) fail("id", "must be a catalog module identity such as OQ-01");

  const implementation = record(source.implementation, `${id}.implementation`);
  const integration = record(source.integration, `${id}.integration`);
  const selfCheck = record(source.selfCheck, `${id}.selfCheck`);
  const exportCount = nonNegativeInteger(implementation.exportCount, `${id}.implementation.exportCount`);
  const exports = textList(implementation.exports, `${id}.implementation.exports`);
  if (exports.length !== exportCount) {
    fail(`${id}.implementation.exportCount`, "must equal the number of exported functions");
  }
  const status = oneOf(implementation.status, IMPLEMENTATION_STATUSES, `${id}.implementation.status`);
  // An engine with no exported function is not implemented, whatever the status field says.
  if ((status === "implemented") !== exportCount > 0) {
    fail(`${id}.implementation.status`, "must agree with the exported function list");
  }

  return {
    id,
    name: text(source.name, `${id}.name`),
    division: text(source.division, `${id}.division`),
    workstreamState: text(source.workstreamState, `${id}.workstreamState`),
    deliveryStatus: text(source.deliveryStatus, `${id}.deliveryStatus`),
    dependencies: textList(source.dependencies, `${id}.dependencies`),
    acceptanceScope: textList(source.acceptanceScope, `${id}.acceptanceScope`),
    implementation: {
      status,
      engine: text(implementation.engine, `${id}.implementation.engine`),
      exports,
      exportCount,
    },
    integration: {
      mode: oneOf(integration.mode, INTEGRATION_MODES, `${id}.integration.mode`),
      providerSeams: textList(integration.providerSeams, `${id}.integration.providerSeams`),
      note: text(integration.note, `${id}.integration.note`),
    },
    selfCheck: {
      status: oneOf(selfCheck.status, SELF_CHECK_STATUSES, `${id}.selfCheck.status`),
      observed: parseObserved(selfCheck.observed, `${id}.selfCheck.observed`),
      detail: selfCheck.detail === null ? null : text(selfCheck.detail, `${id}.selfCheck.detail`),
    },
  };
}

function parseSummary(value: unknown): ModuleReportSummary {
  const source = record(value, "summary");
  return {
    totalModules: nonNegativeInteger(source.totalModules, "summary.totalModules"),
    implemented: nonNegativeInteger(source.implemented, "summary.implemented"),
    selfChecksPassing: nonNegativeInteger(source.selfChecksPassing, "summary.selfChecksPassing"),
    adapterInterfaces: nonNegativeInteger(source.adapterInterfaces, "summary.adapterInterfaces"),
    totalExports: nonNegativeInteger(source.totalExports, "summary.totalExports"),
  };
}

/**
 * A partial index would silently drop a module from the registry screen, which is the one
 * place the platform is supposed to account for all 24, so the whole payload is rejected
 * unless it is complete and free of duplicate identities.
 */
export function parseModuleReportIndex(value: unknown): ModuleReportIndex {
  const source = record(value, "index");
  const summary = parseSummary(source.summary);
  if (!Array.isArray(source.modules)) fail("modules", "must be an array");
  const modules = source.modules.map((item) => parseModuleReport(item));
  if (modules.length !== MODULE_TOTAL) {
    fail("modules", `must contain exactly ${MODULE_TOTAL} reports`);
  }
  if (new Set(modules.map((item) => item.id)).size !== modules.length) {
    fail("modules", "must not repeat a module identity");
  }
  if (summary.totalModules !== modules.length) {
    fail("summary.totalModules", "must equal the number of module reports");
  }
  // The headline counters are evidence too: a payload whose rows all say "not-implemented" must
  // not be able to keep "24 implemented" in the summary.
  const counted: ModuleReportSummary = {
    totalModules: modules.length,
    implemented: modules.filter((item) => item.implementation.status === "implemented").length,
    selfChecksPassing: modules.filter((item) => item.selfCheck.status === "pass").length,
    adapterInterfaces: modules.filter((item) => item.integration.mode === "adapter-interface").length,
    totalExports: modules.reduce((total, item) => total + item.implementation.exportCount, 0),
  };
  for (const key of Object.keys(counted) as (keyof ModuleReportSummary)[]) {
    if (summary[key] !== counted[key]) {
      fail(`summary.${key}`, "must match the total from the module reports");
    }
  }
  return { summary, modules };
}

/** Lookup keyed by module id, so a table row can find its own evidence without searching. */
export function indexModuleReports(reports: readonly ModuleReport[]): Map<string, ModuleReport> {
  return new Map(reports.map((report) => [report.id, report]));
}

export const getModuleReports = () => apiRequest<unknown>("/v1/module-reports").then(parseModuleReportIndex);

export function getModuleReport(id: string): Promise<ModuleReport> {
  if (!isModuleId(id)) {
    return Promise.reject(new TypeError(`"${id}" is not a catalog module identity.`));
  }
  return apiRequest<unknown>(`/v1/module-reports/${id}`).then(parseModuleReport);
}
