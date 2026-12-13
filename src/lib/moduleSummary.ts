import type { ModuleStatus } from "../data/modules";

export interface ModuleSummary {
  totalModules: number;
  verifiedBuilt: number;
  remaining: number;
  completionPercent: number;
}

/**
 * Derive dashboard counts from the supplied module snapshot.
 * "Verified built" is deliberately the only status counted as complete.
 */
export function getModuleSummary(items: readonly { status: ModuleStatus }[]): ModuleSummary {
  const totalModules = items.length;
  const verifiedBuilt = items.filter((item) => item.status === "Verified built").length;

  return {
    totalModules,
    verifiedBuilt,
    remaining: totalModules - verifiedBuilt,
    completionPercent: totalModules === 0 ? 0 : Math.round((verifiedBuilt / totalModules) * 100),
  };
}

/** Count every delivery state so the MAD can report the complete module distribution. */
export function getModuleStatusCounts(
  items: readonly { status: ModuleStatus }[],
): Record<ModuleStatus, number> {
  const counts: Record<ModuleStatus, number> = {
    "Not started": 0,
    "In progress": 0,
    Blocked: 0,
    "In review": 0,
    "Verified built": 0,
  };
  for (const item of items) counts[item.status] += 1;
  return counts;
}
