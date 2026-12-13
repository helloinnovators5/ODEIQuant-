import { apiRequest } from "./api";

export interface WorkbenchResponse {
  module: string;
  summary?: string;
  result: Record<string, unknown>;
}

/**
 * Run one module calculation.
 *
 * The request is a GET because the workbench is stateless: a pure function of
 * the query string that neither persists nor reads tenant data. That keeps it
 * inside the read-only surface the console is allowed to reach, and it means a
 * calculation never needs a CSRF-protected session it cannot have here.
 */
export async function runModuleWorkbench(
  moduleId: string,
  values: Record<string, string>,
  options: { signal?: AbortSignal } = {},
): Promise<WorkbenchResponse> {
  if (!/^OQ-(0[1-9]|1[0-9]|2[0-4])$/.test(moduleId)) {
    throw new TypeError("A valid module identifier is required.");
  }
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    const trimmed = value.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.length > 4_096) throw new TypeError(`${name} is too long for a workbench request.`);
    params.set(name, trimmed);
  }
  const query = params.toString();
  const payload = await apiRequest<unknown>(`/v1/workbench/${moduleId}${query ? `?${query}` : ""}`, {
    signal: options.signal,
  });
  return parseWorkbenchResponse(moduleId, payload);
}

/**
 * A payload that names a different module, or carries no result object, is
 * rejected whole. A proxy or a stub must not be able to show one module's
 * numbers under another module's name.
 */
export function parseWorkbenchResponse(moduleId: string, payload: unknown): WorkbenchResponse {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Workbench response is not an object.");
  }
  const record = payload as Record<string, unknown>;
  if (record.module !== moduleId) {
    throw new Error("Workbench response names a different module.");
  }
  if (!record.result || typeof record.result !== "object" || Array.isArray(record.result)) {
    throw new Error("Workbench response carries no result.");
  }
  if (record.summary !== undefined && typeof record.summary !== "string") {
    throw new Error("Workbench response carries an invalid summary.");
  }
  return {
    module: moduleId,
    ...(typeof record.summary === "string" ? { summary: record.summary } : {}),
    result: record.result as Record<string, unknown>,
  };
}
