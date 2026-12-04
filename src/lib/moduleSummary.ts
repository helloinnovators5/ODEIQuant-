import type { QuantModule } from "../data/modules";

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
export function getModuleSummary(items: readonly QuantModule[]): ModuleSummary {
  const totalModules = items.length;
  const verifiedBuilt = items.filter((item) => item.status === "Verified built").length;

  return {
    totalModules,
    verifiedBuilt,
    remaining: totalModules - verifiedBuilt,
    completionPercent: totalModules === 0 ? 0 : Math.round((verifiedBuilt / totalModules) * 100),
  };
}
