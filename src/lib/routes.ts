import { modules } from "../data/modules";
import type { DestinationId } from "../data/roles";

export interface AppRoute {
  page: DestinationId;
  moduleId: string | null;
}

const DEFAULT_ROUTE: AppRoute = { page: "dashboard", moduleId: null };
const PAGE_IDS = new Set<DestinationId>([
  "dashboard",
  "knowledge-base",
  "modules",
  "notices",
  "approvals",
  "configuration",
  "demo",
  "integrations",
]);

/** Parse a stable hash route without accepting unknown pages or module identifiers. */
export function parseAppRoute(hash: string): AppRoute {
  const path = hash.startsWith("#") ? hash.slice(1) : hash;
  const segments = path.split("/").filter(Boolean);
  if (segments.length === 0) return DEFAULT_ROUTE;

  const page = segments[0] as DestinationId;
  if (!PAGE_IDS.has(page)) return DEFAULT_ROUTE;

  if (page === "modules") {
    if (segments.length > 2) return DEFAULT_ROUTE;
    const moduleId =
      segments.length === 2 ? (modules.find((item) => item.id === segments[1])?.id ?? null) : null;
    return { page, moduleId };
  }

  return segments.length === 1 ? { page, moduleId: null } : DEFAULT_ROUTE;
}

/** Serialize only routes that the frontend actually knows how to render. */
export function buildAppRoute(page: DestinationId, moduleId: string | null = null): string {
  if (page === "modules" && moduleId && modules.some((item) => item.id === moduleId)) {
    return `#/modules/${moduleId}`;
  }
  return `#/${page}`;
}

/** Keep protected routes intact until authentication and server permissions are known. */
export function shouldDeferRouteAuthorization(
  identityState: "checking" | "unconfigured" | "signed-out" | "authenticated" | "error",
  permissionKeys: readonly string[] | null,
): boolean {
  return identityState === "checking" || (identityState === "authenticated" && permissionKeys === null);
}
