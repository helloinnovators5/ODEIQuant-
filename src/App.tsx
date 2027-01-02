import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ModuleScreen } from "./components/ModuleScreen";
import { NoticeBoard } from "./components/NoticeBoard";
import { KnowledgeBase } from "./components/KnowledgeBase";
import { Integrations } from "./components/Integrations";
import { AcceptanceEvidenceCell } from "./components/AcceptanceEvidenceCell";
import { ApprovalQueue } from "./components/ApprovalQueue";
import { DemoDataControls } from "./components/DemoDataControls";
import { ConfigurationSyncRequest } from "./components/ConfigurationSyncRequest";
import { EnvironmentTable } from "./components/EnvironmentTable";
import { ConfigurationVariableRequest } from "./components/ConfigurationVariableRequest";
import { WorkspaceSelector } from "./components/WorkspaceSelector";
import { WorkspaceMembers } from "./components/WorkspaceMembers";
import { InviteAcceptPage } from "./components/InviteAcceptPage";
import { RoleDashboard } from "./components/RoleDashboard";
import { Tabs } from "./components/Tabs";
import { modules, statusClass, workstreamLabelForStatus, type ModuleStatus } from "./data/modules";
import {
  DESTINATIONS,
  USER_ROLES,
  destinationById,
  roleById,
  type DestinationId,
  type UserRole,
} from "./data/roles";
import { DEMO_DATASETS } from "./data/demo";
import {
  getModuleReports,
  indexModuleReports,
  type ModuleReport,
  type ModuleReportIndex,
} from "./lib/moduleReports";
import { getModuleStatusCounts, getModuleSummary } from "./lib/moduleSummary";
import { summarizeConfiguration } from "./lib/configurationSummary";
import {
  getAdminModules,
  getAdminPermissions,
  getDashboardSnapshot,
  getPlatformHealth,
  type PlatformHealthSnapshot,
  getEnvironmentVariableMetadata,
  getDemoDataSnapshot,
  getChangeRequests,
  type AdminModule,
  type DashboardSnapshot,
  type EnvironmentVariableMetadata,
  type DemoDataSnapshot,
  type ChangeRequestSummary,
} from "./lib/adminApi";
import { ApiError } from "./lib/api";
import { createServerSessionIdentityClient } from "./lib/identity";
import { buildAppRoute, parseAppRoute, shouldDeferRouteAuthorization } from "./lib/routes";
import { hasPageAccess, roleFromServerPermissions } from "./lib/serverPermissions";
import { getDeploymentEnvironmentLabel } from "./lib/deploymentEnvironment";

type Page = DestinationId;

const NARROW_VIEWPORT_QUERY = "(max-width: 680px)";
const SIDEBAR_STATE_KEY = "odei.sidebar.collapsed";
const deploymentEnvironmentLabel = getDeploymentEnvironmentLabel(
  import.meta.env.VITE_APP_ENV,
  import.meta.env.DEV,
);
const ROLE_STATE_KEY = "odei.role";

/**
 * The tab each destination opens on. Every page is split into tabbed card sections, and the first
 * tab is the operational view: the question the destination exists to answer, answered on arrival
 * rather than behind a click.
 */
const PAGE_LABELS: Record<Page, string> = {
  dashboard: "Master Admin Dashboard",
  "knowledge-base": "Autonomous Knowledge Base",
  modules: "Module Registry",
  notices: "Notice Board",
  approvals: "Approval Queue",
  configuration: "Master Admin Console",
  demo: "Demo Data Manager",
  integrations: "Developer Platform & Commerce",
};

const PAGE_TAB_DEFAULTS: Record<Page, string> = {
  dashboard: "delivery",
  "knowledge-base": "public",
  modules: "registry",
  notices: "inbox",
  approvals: "queue",
  configuration: "inventory",
  demo: "datasets",
  integrations: "developer",
};

const MODULE_STATUS_ORDER: readonly ModuleStatus[] = [
  "Not started",
  "In progress",
  "Blocked",
  "In review",
  "Verified built",
];

/** Readiness milestones, rendered as cards in the readiness tab of the overview. */
const MILESTONES = [
  {
    title: "Vite application foundation",
    detail: "Repository initialized · React + TypeScript",
    state: "done",
  },
  {
    title: "MAC / MAD interface baseline",
    detail: "Navigation, module registry and status views",
    state: "done",
  },
  {
    title: "Identity, persistence and audit APIs",
    detail:
      "Server-managed OIDC sessions, database-assigned permissions and workspace selection are integrated; deployed identity-provider and tenant-isolation acceptance remains.",
    state: "in progress",
  },
  {
    title: "MAC Vercel environment sync",
    detail:
      "Vault-backed secret resolution, an approved-request worker and leased execution are implemented for Development and Preview; production targeting, live credentials, linked-project configuration and deployed execution remain gated.",
    state: "in progress",
  },
  {
    title: "Synthetic fixture seed and reset provider",
    detail:
      "Demo-data lifecycle metadata controls are connected; isolated fixture creation, reset, deletion and end-to-end tenant/workspace isolation still need an operational provider.",
    state: "pending",
  },
] as const;

/**
 * The approval policy is enforced by the API, not by this console, so the console states the rules
 * it is deferring to. Keeping them in one list means the policy tab cannot drift from the notice
 * that tells operators the queue is read-only.
 */
const APPROVAL_RULES = [
  {
    title: "Two-person rule",
    detail:
      "A requester can never decide their own change request. The server rejects self-approval before any state changes.",
  },
  {
    title: "Summaries only",
    detail:
      "Rows carry state, actor and timestamps. Request bodies, credential references and idempotency keys stay out of the browser.",
  },
  {
    title: "Server-authoritative",
    detail:
      "This console renders what the API returned. A refusal from the policy engine stands, whatever the UI suggests.",
  },
  {
    title: "Immutable trail",
    detail:
      "Decisions and refusals are appended to the audit log. Nothing in this interface can edit or erase an entry.",
  },
] as const;

/** The configuration boundary, stated once so the notice, the table and the cards agree. */
const SECURITY_BOUNDARIES = [
  {
    title: "Environment targeting",
    detail:
      "Every variable carries explicit target mappings, and a value is never applied to an environment it was not registered for.",
  },
  {
    title: "Governed synchronisation",
    detail:
      "A change needs an approval record and an audit entry before the sync worker applies it to any target.",
  },
  {
    title: "Least-privilege reads",
    detail:
      "Inventory queries are permission-checked per environment. An operator sees metadata only for the scopes they hold.",
  },
] as const;

/**
 * Below this width the sidebar is a fixed rail with an overlay drawer rather than a column in the
 * flow, and it has to open as the rail: a phone that greeted its owner with a drawer across the
 * page would be showing the menu instead of the dashboard.
 */
function isNarrowViewport(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(NARROW_VIEWPORT_QUERY).matches;
}

/**
 * Collapsing the sidebar is a display preference, so it is remembered instead of reset on every
 * reload. Narrow and wide screens keep separate entries: a phone that always opens as a rail must
 * not also decide that the desktop sidebar is collapsed, and the reverse would cover a phone's
 * page on load. Both accesses are wrapped, because private browsing and blocked cookies make
 * `localStorage` throw, and a lost preference must never cost the operator the whole shell.
 */
function sidebarStorageKey(): string {
  return isNarrowViewport() ? `${SIDEBAR_STATE_KEY}.narrow` : SIDEBAR_STATE_KEY;
}

function readSidebarCollapsed(): boolean {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(sidebarStorageKey());
  } catch {
    return isNarrowViewport();
  }
  if (stored === "true" || stored === "false") return stored === "true";
  return isNarrowViewport();
}

function persistSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(sidebarStorageKey(), String(collapsed));
  } catch {
    return;
  }
}

/**
 * The role is a preview of one user category, remembered like the sidebar preference. An unknown
 * stored id falls back to the first role rather than to a blank menu.
 */
function readRole(): UserRole {
  try {
    const stored = window.localStorage.getItem(ROLE_STATE_KEY);
    const role = stored ? roleById(stored) : null;
    if (role) return role;
  } catch {
    return USER_ROLES[0];
  }
  return USER_ROLES[0];
}

function persistRole(id: string): void {
  try {
    window.localStorage.setItem(ROLE_STATE_KEY, id);
  } catch {
    return;
  }
}

function DashboardApp() {
  const [role, setRole] = useState<UserRole>(readRole);
  const [workspaceRole, setWorkspaceRole] = useState<UserRole | null | undefined>(undefined);
  const [serverPermissionKeys, setServerPermissionKeys] = useState<string[] | null>(null);
  const [route, setRoute] = useState(() => {
    const candidate = parseAppRoute(window.location.hash);
    const destination = destinationById(candidate.page);
    return destination && hasPageAccess(destination.id, role, false, null)
      ? candidate
      : { page: "dashboard" as Page, moduleId: null };
  });
  const page = route.page;
  const activeRole = workspaceRole ?? role;
  const handleWorkspaceRoleChange = useCallback((roleKey: string | null | undefined) => {
    setWorkspaceRole(roleKey === undefined ? undefined : roleKey ? roleById(roleKey) : null);
  }, []);
  const openModuleId = route.moduleId;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [serverModules, setServerModules] = useState<AdminModule[] | null>(null);
  const [dashboardSnapshot, setDashboardSnapshot] = useState<DashboardSnapshot | null>(null);
  const [environmentVariables, setEnvironmentVariables] = useState<EnvironmentVariableMetadata[] | null>(
    null,
  );
  const [demoDataSnapshot, setDemoDataSnapshot] = useState<DemoDataSnapshot | null>(null);
  const [changeRequests, setChangeRequests] = useState<ChangeRequestSummary[] | null>(null);
  const [apiState, setApiState] = useState<"checking" | "connected" | "disconnected">("checking");
  const [adminRefreshing, setAdminRefreshing] = useState(false);
  const adminRequestGeneration = useRef(0);
  const [platformHealth, setPlatformHealth] = useState<PlatformHealthSnapshot | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [identityState, setIdentityState] = useState<
    "checking" | "unconfigured" | "signed-out" | "authenticated" | "error"
  >("checking");
  const [signOutPending, setSignOutPending] = useState(false);
  // A successful session revalidation must trigger a fresh admin-data load even when
  // React sees no identity-state change (authenticated -> authenticated).
  const [identityRefreshRevision, setIdentityRefreshRevision] = useState(0);
  const [identityLabel, setIdentityLabel] = useState("Platform Admin");
  const [identityError, setIdentityError] = useState("");
  const [moduleReports, setModuleReports] = useState<ModuleReportIndex | null>(null);
  const [moduleReportState, setModuleReportState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [moduleReportError, setModuleReportError] = useState("");
  const [activeTab, setActiveTab] = useState(PAGE_TAB_DEFAULTS[route.page]);
  // A local preview is not a globally enabled demo-data service. Only the authenticated service
  // snapshot may report the real ON/OFF and visibility state.
  const demoEnabled = demoDataSnapshot?.enabled ?? false;
  const demoVisible = demoDataSnapshot?.visible ?? false;
  const demoDatasets = demoDataSnapshot?.datasets ?? DEMO_DATASETS;

  const refreshPlatformHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      setPlatformHealth(await getPlatformHealth());
    } catch {
      setPlatformHealth({ health: "unavailable", readiness: "unavailable" });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPlatformHealth();
  }, [refreshPlatformHealth]);

  useEffect(() => {
    const syncRoute = () => {
      const candidate = parseAppRoute(window.location.hash);
      const destination = destinationById(candidate.page);
      // Preserve a protected deep link until the server session and its permission snapshot
      // have both restored. Redirecting during this window destroys the requested destination.
      if (destination && shouldDeferRouteAuthorization(identityState, serverPermissionKeys)) return;
      const accessPending =
        identityState === "authenticated" &&
        workspaceRole === undefined &&
        (candidate.page === "dashboard" || candidate.page === "modules");
      const nextRoute =
        destination &&
        (accessPending ||
          hasPageAccess(
            candidate.page,
            role,
            identityState === "authenticated",
            serverPermissionKeys,
            workspaceRole,
          ))
          ? candidate
          : { page: "dashboard" as Page, moduleId: null };
      setRoute(nextRoute);
      setActiveTab(PAGE_TAB_DEFAULTS[nextRoute.page]);
      const canonicalHash = buildAppRoute(nextRoute.page, nextRoute.moduleId);
      if (window.location.hash !== canonicalHash) {
        window.history.replaceState(null, "", canonicalHash);
      }
    };

    window.addEventListener("popstate", syncRoute);
    window.addEventListener("hashchange", syncRoute);
    if (!window.location.hash) {
      window.history.replaceState(null, "", buildAppRoute("dashboard"));
    } else {
      syncRoute();
    }

    return () => {
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("hashchange", syncRoute);
    };
  }, [role, identityState, serverPermissionKeys, workspaceRole]);

  useEffect(() => {
    persistSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const sidebarMenuRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const phoneDrawerOpen = !sidebarCollapsed && isNarrowViewport();
  const wasPhoneDrawerOpen = useRef(false);

  // The phone navigation is a modal drawer: move focus into it on open, keep
  // keyboard focus inside while it is visible, and return focus to its toggle
  // when it closes. The page and bottom navigation become inert behind it.
  useEffect(() => {
    if (phoneDrawerOpen) {
      const firstFocusable = sidebarRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    } else if (wasPhoneDrawerOpen.current) {
      sidebarToggleRef.current?.focus();
    }
    wasPhoneDrawerOpen.current = phoneDrawerOpen;
  }, [phoneDrawerOpen]);

  const handleSidebarKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!phoneDrawerOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setSidebarCollapsed(true);
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      sidebarRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    if (!sidebarRef.current?.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  // The drawer and the rail share one scrolling column, so a drawer left scrolled down to its
  // footer would hand the rail an offset that hides the first destinations above its own top edge.
  // Collapsing therefore returns the menu to its first row, which is also where the active
  // highlight is most likely to be found.
  useEffect(() => {
    if (!sidebarCollapsed) return;
    const menu = sidebarMenuRef.current;
    if (menu) menu.scrollTop = 0;
  }, [sidebarCollapsed]);

  // Implementation evidence is public, read-only catalog metadata, so it is fetched once for the
  // whole shell instead of per screen: the registry needs it to account for all 24 engines and each
  // module screen needs the same record. A failure is not fatal - every screen keeps the registry
  // baseline and states that the evidence is unavailable rather than implying the module is whole.
  useEffect(() => {
    let active = true;
    getModuleReports()
      .then((index) => {
        if (!active) return;
        setModuleReports(index);
        setModuleReportState("ready");
      })
      .catch(() => {
        if (!active) return;
        setModuleReportState("unavailable");
        setModuleReportError(
          "The read-only module report API did not answer. Run npm run start:server alongside the app to load engine, self-check and provider-seam evidence; until then the registry baseline is the only source shown.",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const identitySetup = useMemo(
    () => ({ client: createServerSessionIdentityClient(), error: "", missing: [] as string[] }),
    [],
  );

  // The unconfigured banner names the exact settings an operator still has to supply. Naming
  // them is the difference between a dead end and a five-minute fix.
  const identitySetupHint =
    identitySetup.client.loginAvailable === false
      ? "Configure the server-side OIDC issuer, client credentials and administrative session store to enable sign-in."
      : identitySetup.client.loginAvailable === true
        ? "Sign-in is managed by the server; browser tokens and client secrets are not stored in the SPA."
        : "Checking server-managed OIDC sign-in availability.";

  useEffect(() => {
    let active = true;
    if (!identitySetup.client) {
      setIdentityState(identitySetup.error ? "error" : "unconfigured");
      setIdentityError(identitySetup.error);
      setApiState("disconnected");
      return () => {
        active = false;
      };
    }

    identitySetup.client
      .initialize()
      .then((user) => {
        if (!active) return;
        if (user) {
          setWorkspaceRole(undefined);
          const email = user.profile.email;
          const preferredUsername = user.profile.preferred_username;
          const displayName = user.profile.name;
          setIdentityLabel(
            typeof email === "string"
              ? email
              : typeof preferredUsername === "string"
                ? preferredUsername
                : typeof displayName === "string"
                  ? displayName
                  : "Administrator",
          );
          setIdentityState("authenticated");
        } else {
          setIdentityLabel("Platform Admin");
          setIdentityState(identitySetup.client.loginAvailable ? "signed-out" : "unconfigured");
          setServerPermissionKeys(null);
          setWorkspaceRole(null);
          setRole(readRole());
          setApiState("disconnected");
        }
      })
      .catch(() => {
        if (!active) return;
        setIdentityState("error");
        setServerPermissionKeys(null);
        setWorkspaceRole(null);
        setRole(readRole());
        setIdentityError("OIDC sign-in could not be completed. Check the identity provider configuration.");
        setApiState("disconnected");
      });

    return () => {
      active = false;
    };
  }, [identitySetup]);

  const refreshAdminData = useCallback(async () => {
    if (identityState !== "authenticated" || !identitySetup.client) {
      setModuleReports(null);
      setModuleReportState("unavailable");
      setModuleReportError(
        "Sign in with an administrator session to load server-backed implementation evidence.",
      );
      setServerModules(null);
      setDashboardSnapshot(null);
      setEnvironmentVariables(null);
      setDemoDataSnapshot(null);
      setChangeRequests(null);
      setServerPermissionKeys(null);
      setRole(readRole());
      setApiState("disconnected");
      setAdminRefreshing(false);
      return;
    }

    const generation = ++adminRequestGeneration.current;
    const isCurrent = () => adminRequestGeneration.current === generation;
    const clearAdminSnapshots = () => {
      setServerModules(null);
      setDashboardSnapshot(null);
      setEnvironmentVariables(null);
      setDemoDataSnapshot(null);
      setChangeRequests(null);
      setServerPermissionKeys(null);
      setRole(readRole());
    };

    setApiState("checking");
    setAdminRefreshing(true);
    try {
      const [moduleResponse, dashboard, permissionSnapshot] = await Promise.all([
        getAdminModules(),
        getDashboardSnapshot(),
        getAdminPermissions(),
      ]);
      if (!isCurrent()) return;
      const validPermissions =
        Array.isArray(permissionSnapshot.permissionKeys) &&
        permissionSnapshot.permissionKeys.every(
          (key) => typeof key === "string" && /^[a-z][a-z0-9:_-]{1,127}$/.test(key),
        ) &&
        new Set(permissionSnapshot.permissionKeys).size === permissionSnapshot.permissionKeys.length;

      const ids: AdminModule["id"][] = moduleResponse.items.map((item) => item.id);
      const validRegistry =
        moduleResponse.total === 24 &&
        moduleResponse.items.length === 24 &&
        new Set<string>(ids).size === 24 &&
        modules.every((baseline) => new Set<string>(ids).has(baseline.id));
      const registryVerifiedCount = moduleResponse.items.filter(
        (item) => item.status === "Verified built",
      ).length;
      const validDashboard =
        dashboard.verifiedBuilt === registryVerifiedCount &&
        dashboard.totalModules === 24 &&
        dashboard.verifiedBuilt >= 0 &&
        dashboard.verifiedBuilt <= 24 &&
        dashboard.remaining === dashboard.totalModules - dashboard.verifiedBuilt &&
        dashboard.completionPercent === Math.round((dashboard.verifiedBuilt / dashboard.totalModules) * 100);

      if (
        !validRegistry ||
        !validDashboard ||
        !validPermissions ||
        dashboard.source !== "authoritative-registry"
      ) {
        setApiState("disconnected");
        clearAdminSnapshots();
        return;
      }

      setServerModules(moduleResponse.items);
      setDashboardSnapshot(dashboard);
      setServerPermissionKeys(permissionSnapshot.permissionKeys);
      setRole(roleFromServerPermissions(permissionSnapshot.permissionKeys));
      setApiState("connected");

      const [configurationResult, demoResult, requestsResult] = await Promise.allSettled([
        getEnvironmentVariableMetadata(),
        getDemoDataSnapshot(),
        getChangeRequests(),
      ]);
      if (!isCurrent()) return;

      setEnvironmentVariables(
        configurationResult.status === "fulfilled" ? configurationResult.value.items : null,
      );
      setDemoDataSnapshot(demoResult.status === "fulfilled" ? demoResult.value : null);
      setChangeRequests(requestsResult.status === "fulfilled" ? requestsResult.value.items : null);

      void getModuleReports()
        .then((index) => {
          if (!isCurrent()) return;
          setModuleReports(index);
          setModuleReportState("ready");
        })
        .catch(() => {
          if (!isCurrent()) return;
          setModuleReports(null);
          setModuleReportState("unavailable");
          setModuleReportError("The read-only module report API did not answer during refresh.");
        });
    } catch (error) {
      if (!isCurrent()) return;
      setApiState("disconnected");
      clearAdminSnapshots();
      if (error instanceof ApiError && error.status === 401) {
        try {
          const user = await identitySetup.client.refresh();
          if (!isCurrent()) return;
          setIdentityState(
            user ? "authenticated" : identitySetup.client.loginAvailable ? "signed-out" : "unconfigured",
          );
          if (user) setIdentityRefreshRevision((revision) => revision + 1);
          else setIdentityError("");
        } catch {
          if (!isCurrent()) return;
          setIdentityState("error");
          setIdentityError("Your administrator session could not be restored. Sign in again.");
        }
      }
    } finally {
      if (isCurrent()) setAdminRefreshing(false);
    }
  }, [identityState, identitySetup]);

  useEffect(() => {
    void refreshAdminData();
    return () => {
      adminRequestGeneration.current += 1;
    };
  }, [refreshAdminData]);

  // A successful 401 session revalidation can leave identityState unchanged. This
  // independent revision effect retries only the read-only snapshot load in that case.
  useEffect(() => {
    if (identityRefreshRevision === 0) return;
    void refreshAdminData();
  }, [identityRefreshRevision, refreshAdminData]);

  const handleIdentityAction = async () => {
    if (!identitySetup.client) return;
    try {
      if (identityState === "authenticated") {
        // Invalidate every in-flight authenticated snapshot before clearing it. Otherwise a
        // request started before sign-out can resolve afterward and repopulate privileged UI.
        adminRequestGeneration.current += 1;
        // Revoke the browser's authenticated presentation immediately, not only after the
        // redirect/logout request completes. A slow or failed logout must not leave privileged
        // navigation, workspace membership or role grants visible while the request is pending.
        setSignOutPending(true);
        setIdentityState("checking");
        setServerPermissionKeys(null);
        setWorkspaceRole(null);
        const signedOutRole = roleById("workspace_viewer");
        if (signedOutRole) {
          setRole(signedOutRole);
        } else {
          setRole(readRole());
        }
        setServerModules(null);
        setDashboardSnapshot(null);
        setEnvironmentVariables(null);
        setDemoDataSnapshot(null);
        setChangeRequests(null);
        setApiState("disconnected");
        setAdminRefreshing(false);
        await identitySetup.client.signOut();
        setIdentityLabel("Platform Admin");
        setIdentityState("signed-out");
        setSignOutPending(false);
      } else {
        setSignOutPending(false);
        setIdentityState("checking");
        await identitySetup.client.signIn();
      }
    } catch {
      // If logout failed, retain the fail-closed navigation state. The server session may
      // still be active; do not fall back to the locally persisted role preview.
      setIdentityLabel("Platform Admin");
      setIdentityState("error");
      setIdentityError("The identity provider could not complete the requested action.");
    }
  };

  const activeModules = useMemo(() => {
    if (!serverModules) return modules;
    const remoteById = new Map<string, AdminModule>(serverModules.map((item) => [item.id, item]));
    return modules.map((baseline) => {
      const remote = remoteById.get(baseline.id);
      return remote
        ? {
            ...baseline,
            name: remote.name,
            status: remote.status,
            division: remote.owner ?? baseline.division,
          }
        : baseline;
    });
  }, [serverModules]);
  const configurationSummary = useMemo(
    () => summarizeConfiguration(environmentVariables, changeRequests),
    [environmentVariables, changeRequests],
  );
  const lastSyncLabel =
    environmentVariables === null
      ? "—"
      : configurationSummary.latestSyncAt
        ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
            new Date(configurationSummary.latestSyncAt),
          )
        : "Never";
  const lastSyncHelper =
    environmentVariables === null
      ? "Metadata unavailable"
      : configurationSummary.latestSyncAt
        ? "Latest timestamp reported by inventory"
        : "No sync timestamp recorded";
  const pendingApprovalsHelper =
    changeRequests === null
      ? "Queue unavailable"
      : configurationSummary.pendingApprovals === 0
        ? "No requests awaiting decision"
        : "Awaiting independent decision";

  const localSummary = getModuleSummary(activeModules);
  const moduleStatusCounts = useMemo(() => getModuleStatusCounts(activeModules), [activeModules]);
  const verified =
    apiState === "connected" && dashboardSnapshot
      ? dashboardSnapshot.verifiedBuilt
      : localSummary.verifiedBuilt;
  const remaining =
    apiState === "connected" && dashboardSnapshot ? dashboardSnapshot.remaining : localSummary.remaining;
  const progress =
    apiState === "connected" && dashboardSnapshot
      ? dashboardSnapshot.completionPercent
      : localSummary.completionPercent;

  const visibleModules = useMemo(
    () =>
      activeModules.filter((item) => {
        const matchesQuery = `${item.id} ${item.name} ${item.division} ${item.responsibility}`
          .toLowerCase()
          .includes(query.toLowerCase());
        const matchesStatus = statusFilter === "All statuses" || item.status === statusFilter;
        return matchesQuery && matchesStatus;
      }),
    [activeModules, query, statusFilter],
  );

  // The registry table answers "what exists"; the divisions tab answers the next question, which is
  // where delivery actually sits. Both read the same rows, so the card and the table cannot disagree.
  const divisionSummaries = useMemo(() => {
    const groups = new Map<string, { name: string; total: number; verified: number }>();
    for (const item of activeModules) {
      const group = groups.get(item.division) ?? { name: item.division, total: 0, verified: 0 };
      group.total += 1;
      if (item.status === "Verified built") group.verified += 1;
      groups.set(item.division, group);
    }
    return [...groups.values()]
      .map((group) => ({ ...group, percent: Math.round((group.verified / group.total) * 100) }))
      .sort((left, right) => right.total - left.total || left.name.localeCompare(right.name));
  }, [activeModules]);

  // The registry row and the module screen read from the same index, so an operator can never be
  // told one export count in the table and a different one after opening the module.
  const reportsById = useMemo(
    () => (moduleReports ? indexModuleReports(moduleReports.modules) : null),
    [moduleReports],
  );
  const registryModulesById = useMemo(
    () => (serverModules ? new Map<string, AdminModule>(serverModules.map((item) => [item.id, item])) : null),
    [serverModules],
  );
  const openModule = openModuleId ? (activeModules.find((item) => item.id === openModuleId) ?? null) : null;

  const pageLabel =
    page === "modules" && openModule ? `Module Registry / ${openModule.id}` : PAGE_LABELS[page];

  // The sidebar is the menu this role holds. Filtering here is a convenience, not a control: the
  // API enforces the same grants, so a destination a role cannot use is never offered at all.
  const nav = signOutPending
    ? DESTINATIONS.filter((item) => item.id === "dashboard")
    : DESTINATIONS.filter((item) =>
        hasPageAccess(item.id, role, identityState === "authenticated", serverPermissionKeys, workspaceRole),
      );
  const hasServerGrant = (permission: string) =>
    identityState === "authenticated" && serverPermissionKeys?.includes(permission) === true;
  const canCreateChangeRequests = hasServerGrant("admin:change_request:create");
  const canReadChangeRequests = hasServerGrant("admin:change_request:read");
  const canDecideChangeRequests = hasServerGrant("admin:change_request:decide");
  const canCancelChangeRequests = hasServerGrant("admin:change_request:cancel");
  const canManageConfiguration = hasServerGrant("admin:configuration:manage");
  const canSyncConfiguration = hasServerGrant("admin:configuration:sync");
  const canManageDemoData = hasServerGrant("admin:demo-data:manage");
  const canRemoveDemoData = hasServerGrant("admin:demo-data:remove");
  const canReadDeveloperKeys =
    hasServerGrant("admin:developer-api-keys:read") || hasServerGrant("admin:developer-api-keys:manage");
  const canManageDeveloperKeys = hasServerGrant("admin:developer-api-keys:manage");
  const canReadPrivateKnowledge = hasServerGrant("admin:knowledge:private:read");
  const canReadWooCommerce =
    hasServerGrant("admin:woocommerce:read") || hasServerGrant("admin:woocommerce:manage");
  const canManageWooCommerce = hasServerGrant("admin:woocommerce:manage");

  // The first MAC destination the role can open is where the menu labels the group, so a role
  // without approvals still sees configuration and demo data grouped under MAC.
  const firstMacDestinationId = nav.find((item) => item.mac)?.id ?? null;

  // Choosing a destination is what a phone's drawer exists for, so acting on one returns the menu
  // to its rail; leaving it open would hide the page the operator just asked for. On a wide screen
  // the sidebar never moves, so this is a no-op there.
  const navigateTo = (destination: Page, moduleId: string | null = null) => {
    const nextRoute = { page: destination, moduleId: destination === "modules" ? moduleId : null };
    const nextHash = buildAppRoute(nextRoute.page, nextRoute.moduleId);
    if (window.location.hash !== nextHash) window.history.pushState(null, "", nextHash);
    setRoute(nextRoute);
    // A destination always opens on its own first tab, including browser back/forward navigation.
    setActiveTab(PAGE_TAB_DEFAULTS[destination]);
    if (isNarrowViewport()) setSidebarCollapsed(true);
  };

  const selectPage = (destination: Page) => navigateTo(destination);

  // A role switch must not strand the console on a page the new role cannot open; the dashboard is
  // the one destination every category holds.
  const changeRole = (id: string) => {
    if (identityState === "authenticated") return;
    const next = roleById(id);
    if (!next) return;
    setRole(next);
    persistRole(next.id);
    const current = destinationById(page);
    if (current && !next.permissions.includes(current.permission)) selectPage("dashboard");
  };

  const sidebarMarkup = (
    <aside
      id="app-sidebar"
      ref={sidebarRef}
      className={`sidebar${sidebarCollapsed ? " is-collapsed" : ""}`}
      onKeyDown={handleSidebarKeyDown}
    >
      {/* The toggle sits outside the scrolling menu below, because it has to overhang the
          sidebar's edge and a scroll container would clip it. */}
      <button
        type="button"
        ref={sidebarToggleRef}
        className="sidebar-toggle"
        onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
        aria-expanded={!sidebarCollapsed}
        aria-controls="app-sidebar"
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <span aria-hidden="true">{sidebarCollapsed ? "▸" : "◂"}</span>
      </button>
      {/* Scrolls on its own: on a short viewport the menu is taller than the rail, and letting it
          push out of the box would paint the last destinations over the bottom bar. */}
      <div className="sidebar-menu" ref={sidebarMenuRef}>
        <div className="brand-lockup">
          <div className="brand-mark">OQ</div>
          <div className="brand-copy">
            <strong>ODEI Quant</strong>
            <span>PLATFORM CONTROL</span>
          </div>
        </div>
        <section className="social-links" aria-label="Official ODEI Quant communities">
          <div className="nav-label">FOLLOW ODEI QUANT</div>
          <a href="https://t.me/+Udwu1KmAKqA0YmM0" target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">✈</span> Telegram channel
          </a>
          <a href="https://t.me/+3uPmaDiI_iEzNjk0" target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">◉</span> Community chat
          </a>
          <a href="https://www.youtube.com/@ODEIQuant" target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">▶</span> YouTube
          </a>
          <a href="https://github.com/helloinnovators5/ODEIQuant-" target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">⌘</span> GitHub repository
          </a>
        </section>
        <WorkspaceSelector
          authenticated={identityState === "authenticated"}
          onSelected={refreshAdminData}
          onRoleChanged={handleWorkspaceRoleChange}
        />
        <div className="nav-label">CONTROL PLANE</div>
        <nav aria-label="Main navigation">
          {nav.map((item) => (
            <Fragment key={item.id}>
              {/* Approvals, configuration and demo data are MAC surfaces. Demo-data management
                  exists nowhere else, so the group label is part of that boundary. */}
              {item.id === firstMacDestinationId && <div className="nav-label">MASTER ADMIN CONSOLE</div>}
              <button
                type="button"
                className={`nav-item ${page === item.id ? "active" : ""}`}
                onClick={() => selectPage(item.id)}
                aria-current={page === item.id ? "page" : undefined}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <span className="nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="nav-text">{item.label}</span>
                {item.id === "modules" && <span className="nav-count">{modules.length}</span>}
              </button>
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note">
            <span className="secure-dot" />
            <div className="secure-copy">
              <strong>{identityState === "authenticated" ? "OIDC sign-in active" : "Safe mode"}</strong>
              <small>
                {identityState === "authenticated"
                  ? "Server authorization still required"
                  : identityState === "unconfigured"
                    ? "Identity provider not configured"
                    : "Administrative access unverified"}
              </small>
            </div>
          </div>
          <div className="user-chip">
            <div className="avatar">OA</div>
            <div className="user-copy">
              <strong>{identityLabel}</strong>
              <small>
                {identityState === "authenticated"
                  ? workspaceRole
                    ? `${workspaceRole.label} · selected workspace membership`
                    : serverPermissionKeys
                      ? `${role.label} · global server permissions`
                      : "Loading server permissions"
                  : `${role.label} · UI preview only`}
              </small>
            </div>
            <span className="chevron">⋯</span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="app-shell">
      {phoneDrawerOpen ? (
        <div className="sidebar-dialog" role="dialog" aria-modal="true" aria-label="Main menu">
          {sidebarMarkup}
        </div>
      ) : (
        sidebarMarkup
      )}
      {/* Present at every width but only reachable below the breakpoint, where the sidebar is an
          overlay drawer: tapping the dimmed page behind it is the expected way to dismiss it. */}
      <button
        type="button"
        className="sidebar-scrim"
        tabIndex={-1}
        aria-label="Close sidebar"
        onClick={() => setSidebarCollapsed(true)}
      />

      <main className="main-area" inert={phoneDrawerOpen}>
        <header className="topbar">
          <div className="breadcrumbs">
            ODEI Quant <span>/</span> {pageLabel}
          </div>
          <div className="topbar-right">
            {identityState === "authenticated" ? (
              <span
                className="server-role-label"
                title={workspaceRole ? "Selected workspace membership role" : "Global server-assigned role"}
              >
                {workspaceRole?.label ?? (serverPermissionKeys ? role.label : "Loading permissions")}
              </span>
            ) : (
              <label className="role-switcher">
                <span>ROLE PREVIEW</span>
                <select
                  value={role.id}
                  onChange={(event) => changeRole(event.target.value)}
                  aria-label="Role preview (local UI only)"
                  title="Local UI preview only; server-side authorization is authoritative."
                >
                  {USER_ROLES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="environment-pill">
              <i /> {deploymentEnvironmentLabel}
            </span>
            <span className="topbar-divider" />
            <span className="system-state">
              <i />{" "}
              {apiState === "connected"
                ? "API connected"
                : apiState === "checking"
                  ? "Checking API"
                  : "Services disconnected"}
            </span>
            {identityState === "authenticated" && (
              <button
                type="button"
                className="text-button"
                onClick={() => void refreshAdminData()}
                disabled={adminRefreshing}
              >
                {adminRefreshing ? "Refreshing…" : "Refresh data"}
              </button>
            )}
            {identitySetup.client && (
              <button
                type="button"
                className="identity-action"
                onClick={() => void handleIdentityAction()}
                disabled={identityState === "checking" || identityState === "unconfigured"}
              >
                {identityState === "authenticated" ? "Sign out" : "Sign in"}
              </button>
            )}
          </div>
        </header>

        {identityState === "error" && (
          <div className="identity-alert" role="alert">
            <strong>Identity configuration error</strong>
            <span>{identityError}</span>
          </div>
        )}
        {identityState === "signed-out" && (
          <div className="identity-alert">
            <strong>Sign in required</strong>
            <span>
              Use your organization identity provider to access the authoritative administrative API.
            </span>
          </div>
        )}
        {identityState === "unconfigured" && (
          <div className="identity-alert">
            <strong>Server-managed sign-in not configured</strong>
            <span>Only the local, unverified repository baseline is shown. {identitySetupHint}</span>
          </div>
        )}
        {page === "dashboard" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">MASTER ADMIN DASHBOARD · MAD</div>
                <h1>Platform overview</h1>
                <p>Operational visibility across the ODEI Quant ecosystem.</p>
              </div>
              <div className="updated-label">
                <span className="pulse-dot" />{" "}
                {apiState === "connected" ? "Authoritative API registry" : "Local registry fallback · v0.1.0"}
              </div>
            </div>
            <RoleDashboard
              role={activeRole}
              dashboardSnapshot={dashboardSnapshot}
              serverModules={serverModules}
              reports={moduleReports}
              changeRequests={changeRequests}
              availableDestinations={nav}
              onNavigate={selectPage}
            />
            <div className="notice">
              <span className="notice-icon">i</span>
              <div>
                <strong>Initial repository baseline</strong>
                <p>
                  This is a Vite frontend foundation. No module has been counted as built: verified completion
                  requires working services and acceptance evidence.
                </p>
              </div>
            </div>
            <Tabs
              label="Overview sections"
              tabs={[
                { id: "delivery", label: "Delivery" },
                { id: "health", label: "Health" },
                { id: "readiness", label: "Readiness" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
              panels={{
                delivery: (
                  <>
                    <div className="metrics-grid">
                      <Metric
                        label="Total modules"
                        value={String(modules.length).padStart(2, "0")}
                        helper="OQ-01 through OQ-24"
                        icon="▦"
                      />
                      <Metric
                        label="Verified built"
                        value={String(verified).padStart(2, "0")}
                        helper="Evidence-backed only"
                        icon="✓"
                      />
                      <Metric
                        label="Remaining"
                        value={String(remaining).padStart(2, "0")}
                        helper="Not yet verified"
                        icon="◷"
                      />
                      <Metric
                        label="Completion"
                        value={`${progress}%`}
                        helper="Verified / total modules"
                        icon="↗"
                      />
                    </div>
                    <section className="panel module-status-panel" aria-label="Overall module status">
                      <div className="panel-heading">
                        <div>
                          <h2>Overall module status</h2>
                          <p>Distribution across all {modules.length} registered modules</p>
                        </div>
                        <span className="subtle-tag">
                          {apiState === "connected" ? "Authoritative snapshot" : "Local baseline only"}
                        </span>
                      </div>
                      <div className="module-status-grid">
                        {MODULE_STATUS_ORDER.map((status) => (
                          <div className="module-status-item" key={status}>
                            <strong>{moduleStatusCounts[status]}</strong>
                            <span className={`status-pill ${statusClass[status]}`}>
                              <i />
                              {status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                    <div className="panel progress-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Build progress</h2>
                          <p>Verified module delivery</p>
                        </div>
                        <span className="subtle-tag">
                          {verified} / {modules.length} verified
                        </span>
                      </div>
                      <div className="progress-track">
                        <div style={{ width: `${progress}%` }} />
                      </div>
                      <div className="progress-foot">
                        <span>{verified} verified modules</span>
                        <strong>{remaining} remaining</strong>
                      </div>
                    </div>
                    <div className="panel table-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Module delivery status</h2>
                          <p>All {modules.length} blueprint modules · latest registry snapshot</p>
                        </div>
                        <button type="button" className="text-button" onClick={() => selectPage("modules")}>
                          View full registry <span>→</span>
                        </button>
                      </div>
                      <ModuleTable rows={activeModules} registryEvidence={registryModulesById} />
                    </div>
                  </>
                ),
                health: (
                  <div className="panel health-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Control plane health</h2>
                        <p>Live liveness, dependency readiness and authenticated API status</p>
                      </div>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => void refreshPlatformHealth()}
                        disabled={healthLoading}
                      >
                        {healthLoading ? "Checking…" : "Refresh health"}
                      </button>
                    </div>
                    <HealthRow
                      label="HTTP health endpoint"
                      detail="GET /v1/health · process liveness"
                      state={
                        platformHealth?.health === "healthy"
                          ? "healthy"
                          : healthLoading
                            ? "checking"
                            : "unavailable"
                      }
                    />
                    <HealthRow
                      label="Platform readiness"
                      detail="GET /v1/ready · trusted OIDC/session, PostgreSQL and mandatory MongoDB ping"
                      state={
                        platformHealth?.readiness === "ready"
                          ? "healthy"
                          : platformHealth?.readiness === "not-ready"
                            ? "not-ready"
                            : healthLoading
                              ? "checking"
                              : "unavailable"
                      }
                    />
                    <HealthRow
                      label="Authenticated admin API"
                      detail="Module registry and dashboard endpoints"
                      state={
                        apiState === "connected"
                          ? "healthy"
                          : apiState === "checking"
                            ? "checking"
                            : "unavailable"
                      }
                    />
                    <p className="detail-note">
                      Liveness does not mean the platform is ready. A not-ready result keeps administrative
                      operations unavailable until required services and audit dependencies recover.
                    </p>
                  </div>
                ),
                readiness: (
                  <div className="card-grid">
                    {MILESTONES.map((milestone) => (
                      <div className="card" key={milestone.title}>
                        <Milestone
                          title={milestone.title}
                          detail={milestone.detail}
                          state={milestone.state}
                        />
                      </div>
                    ))}
                  </div>
                ),
              }}
            />
          </section>
        )}

        {page === "knowledge-base" && <KnowledgeBase canReadPrivate={canReadPrivateKnowledge} />}

        {page === "modules" && openModule && (
          <ModuleScreen
            baseline={openModule}
            report={reportsById?.get(openModule.id) ?? null}
            reportState={moduleReportState}
            reportError={moduleReportError}
            canRunWorkbench={activeRole.permissions.includes("research:run")}
            serverModule={serverModules?.find((item) => item.id === openModule.id) ?? null}
            onBack={() => navigateTo("modules")}
          />
        )}

        {page === "modules" && !openModule && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">MASTER ADMIN DASHBOARD · MAD</div>
                <h1>Module registry</h1>
                <p>Track delivery, ownership and evidence for every ODEI Quant module.</p>
              </div>
              <span className="subtle-tag">{modules.length} modules · baseline</span>
            </div>
            <div className="notice">
              <span className="notice-icon">i</span>
              <div>
                <strong>
                  {activeModules.filter((item) => item.status === "In progress").length} modules in progress ·{" "}
                  {activeModules.filter((item) => item.status === "Not started").length} not started
                </strong>
                <p>
                  All 24 modules are catalogued, but a catalogue entry is not an active implementation.
                  Delivery status remains evidence-based: integration, security review and acceptance evidence
                  are required before a module can be marked verified built. Open any module to inspect its
                  engine, runtime self-check and provider seams.
                </p>
              </div>
            </div>
            <Tabs
              label="Registry sections"
              tabs={[
                { id: "registry", label: "Registry" },
                { id: "evidence", label: "Evidence" },
                { id: "divisions", label: "Divisions" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
              panels={{
                registry: (
                  <>
                    <div className="filter-row">
                      <input
                        aria-label="Search modules"
                        placeholder="Search by module, ID or responsibility…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      <select
                        aria-label="Filter by status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option>All statuses</option>
                        <option>Not started</option>
                        <option>In progress</option>
                        <option>Blocked</option>
                        <option>In review</option>
                        <option>Verified built</option>
                      </select>
                      <span className="result-count">
                        {visibleModules.length} of {modules.length} modules
                      </span>
                    </div>
                    <p className="table-hint">
                      Swipe sideways inside the table for division, status and evidence columns.
                    </p>
                    <div className="panel table-panel">
                      <ModuleTable
                        rows={visibleModules}
                        showDivision
                        evidence={reportsById}
                        registryEvidence={registryModulesById}
                        onOpen={(id) => navigateTo("modules", id)}
                      />
                    </div>
                  </>
                ),
                evidence: moduleReports ? (
                  <>
                    <div className="metrics-grid config-metrics">
                      <Metric
                        label="Domain engines"
                        value={String(moduleReports.summary.implemented).padStart(2, "0")}
                        helper="Deterministic services in the repository"
                        icon="⌘"
                      />
                      <Metric
                        label="Self-checks passing"
                        value={String(moduleReports.summary.selfChecksPassing).padStart(2, "0")}
                        helper="Executed by the read-only report API"
                        icon="✓"
                      />
                      <Metric
                        label="Adapter interfaces"
                        value={String(moduleReports.summary.adapterInterfaces).padStart(2, "0")}
                        helper="Provider contracts awaiting credentials"
                        icon="⇄"
                      />
                      <Metric
                        label="Exported functions"
                        value={String(moduleReports.summary.totalExports)}
                        helper="Across all reported engines"
                        icon="▤"
                      />
                    </div>
                    <div className="card-grid">
                      {moduleReports.modules.map((report) => (
                        <div className="card" key={report.id}>
                          <div className="card-head">
                            <h3>{report.id}</h3>
                            <span
                              className={`card-state ${report.selfCheck.status === "pass" ? "good" : "warn"}`}
                            >
                              {report.selfCheck.status === "pass" ? "PASS" : "CHECK"}
                            </span>
                          </div>
                          <p>
                            {report.implementation.exportCount} exported functions · {report.integration.mode}
                          </p>
                          <p className="card-note">
                            {report.integration.providerSeams.length === 0
                              ? "Self-contained engine"
                              : `${report.integration.providerSeams.length} provider seams need credentials`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="panel">
                    <div className="empty-state compact">
                      <strong>
                        {moduleReportState === "loading"
                          ? "Loading engine evidence"
                          : "The report API is not answering"}
                      </strong>
                      <p>
                        {moduleReportState === "loading"
                          ? "The read-only module report is being fetched; the registry baseline below is already authoritative for identity, division and delivery state."
                          : moduleReportError ||
                            "Engine evidence comes from the read-only module report endpoint. The registry baseline is unaffected and still describes every module."}
                      </p>
                    </div>
                  </div>
                ),
                divisions: (
                  <div className="card-grid">
                    {divisionSummaries.map((division) => (
                      <div className="card" key={division.name}>
                        <div className="card-head">
                          <h3>{division.name}</h3>
                          <span className="card-count">{division.total}</span>
                        </div>
                        <p>
                          {division.verified} verified · {division.total - division.verified} remaining
                        </p>
                        <div className="progress-track">
                          <div style={{ width: `${division.percent}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ),
              }}
            />
          </section>
        )}

        {page === "approvals" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">GOVERNANCE · APPROVALS</div>
                <h1>Change-request queue</h1>
                <p>Review sanitized request summaries before any privileged operation is considered.</p>
              </div>
              <span className="health-badge">Server-governed actions</span>
            </div>
            <Tabs
              label="Approval sections"
              tabs={[
                { id: "queue", label: "Queue" },
                { id: "policy", label: "Policy" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
              panels={{
                queue: (
                  <>
                    <div className="metrics-grid config-metrics">
                      <Metric
                        label="Visible requests"
                        value={changeRequests === null ? "—" : String(changeRequests.length)}
                        helper="Maximum 100 newest summaries"
                        icon="▤"
                      />
                      <Metric
                        label="Awaiting approval"
                        value={
                          changeRequests === null
                            ? "—"
                            : String(
                                changeRequests.filter((item) => item.state === "awaiting-approval").length,
                              )
                        }
                        helper="No execution occurs from this queue"
                        icon="◷"
                      />
                      <Metric
                        label="Approved"
                        value={
                          changeRequests === null
                            ? "—"
                            : String(changeRequests.filter((item) => item.state === "approved").length)
                        }
                        helper="Approval is not execution"
                        icon="✓"
                      />
                      <Metric
                        label="Rejected"
                        value={
                          changeRequests === null
                            ? "—"
                            : String(changeRequests.filter((item) => item.state === "rejected").length)
                        }
                        helper="Recorded decisions only"
                        icon="×"
                      />
                    </div>
                    <ApprovalQueue
                      rows={changeRequests}
                      canRead={canReadChangeRequests}
                      canCreate={canCreateChangeRequests}
                      canDecide={canDecideChangeRequests}
                      canCancel={canCancelChangeRequests}
                      onChanged={refreshAdminData}
                    />
                  </>
                ),
                policy: (
                  <div className="card-grid">
                    {APPROVAL_RULES.map((rule) => (
                      <div className="card" key={rule.title}>
                        <div className="card-head">
                          <h3>{rule.title}</h3>
                        </div>
                        <p>{rule.detail}</p>
                      </div>
                    ))}
                  </div>
                ),
              }}
            />
          </section>
        )}

        {page === "configuration" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">MASTER ADMIN CONSOLE · MAC</div>
                <h1>Configuration control</h1>
                <p>Central inventory and governed synchronization of ODEI Quant configuration.</p>
              </div>
              <span className="health-badge">Provider worker pending</span>
            </div>
            <div className="notice warning">
              <span className="notice-icon">!</span>
              <div>
                <strong>Metadata changes are approval-governed</strong>
                <p>
                  MAC can register or update environment-variable metadata using opaque secret-manager
                  references and independent approval. Vercel secret resolution and the execution worker are
                  not configured, so approved metadata changes do not mutate a Vercel environment.
                </p>
              </div>
            </div>
            <Tabs
              label="Configuration sections"
              tabs={[
                { id: "inventory", label: "Inventory" },
                { id: "security", label: "Security" },
                { id: "members", label: "Workspace members" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
              panels={{
                inventory: (
                  <>
                    <div className="metrics-grid config-metrics">
                      <Metric
                        label="Environment inventory"
                        value={
                          configurationSummary.variableCount === null
                            ? "—"
                            : String(configurationSummary.variableCount)
                        }
                        helper="Metadata only · values stay server-side"
                        icon="▤"
                      />
                      <Metric
                        label="Vercel targets"
                        value={
                          configurationSummary.targetCount === null
                            ? "—"
                            : String(configurationSummary.targetCount)
                        }
                        helper="Distinct targets in environment metadata"
                        icon="⇄"
                      />
                      <Metric
                        label="Pending approvals"
                        value={
                          configurationSummary.pendingApprovals === null
                            ? "—"
                            : String(configurationSummary.pendingApprovals)
                        }
                        helper={pendingApprovalsHelper}
                        icon="◷"
                      />
                      <Metric label="Last sync" value={lastSyncLabel} helper={lastSyncHelper} icon="↻" />
                    </div>
                    <div className="panel table-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Environment variable governance</h2>
                          <p>
                            Secret values remain server-side; this view displays metadata and opaque
                            references only.
                          </p>
                        </div>
                        <span className="subtle-tag">
                          {environmentVariables === null
                            ? "Inventory unavailable"
                            : `${environmentVariables.length} variables`}
                        </span>
                      </div>
                      {environmentVariables && environmentVariables.length > 0 ? (
                        <EnvironmentTable rows={environmentVariables} />
                      ) : (
                        <div className="empty-state">
                          <div className="empty-icon">⌘</div>
                          <strong>
                            {environmentVariables === null
                              ? "Environment metadata unavailable"
                              : "No environment metadata registered"}
                          </strong>
                          <p>
                            {environmentVariables === null
                              ? "The metadata API is unavailable or the current administrator lacks its dedicated read permission."
                              : "MAC has no environment metadata records yet. Secret values will remain masked when metadata is added."}
                          </p>
                        </div>
                      )}
                      {(canManageConfiguration ||
                        (canSyncConfiguration &&
                          environmentVariables !== null &&
                          environmentVariables.length > 0)) && (
                        <div className="configuration-sync-panel">
                          {canManageConfiguration && (
                            <ConfigurationVariableRequest onSubmitted={refreshAdminData} />
                          )}
                          {canSyncConfiguration &&
                            environmentVariables !== null &&
                            environmentVariables.length > 0 && (
                              <ConfigurationSyncRequest
                                rows={environmentVariables}
                                onSubmitted={refreshAdminData}
                              />
                            )}
                        </div>
                      )}
                    </div>
                  </>
                ),
                members: <WorkspaceMembers authenticated={identityState === "authenticated"} />,
                security: (
                  <>
                    <div className="card-grid">
                      {SECURITY_BOUNDARIES.map((boundary) => (
                        <div className="card" key={boundary.title}>
                          <div className="card-head">
                            <h3>{boundary.title}</h3>
                          </div>
                          <p>{boundary.detail}</p>
                        </div>
                      ))}
                    </div>
                    <div className="panel security-panel">
                      <strong>Security boundary</strong>
                      <p>
                        Only public browser settings may use the <code>VITE_</code> prefix. Database URLs, API
                        secrets, signing keys and Vercel tokens belong in the server-side secret manager. Vite
                        embeds <code>VITE_</code> values in client bundles.
                      </p>
                    </div>
                  </>
                ),
              }}
            />
          </section>
        )}

        {page === "notices" && (
          <NoticeBoard canManageNotices={serverPermissionKeys?.includes("admin:notice:manage") === true} />
        )}

        {page === "integrations" && (
          <Integrations
            canReadDeveloperKeys={canReadDeveloperKeys}
            canManageDeveloperKeys={canManageDeveloperKeys}
            canReadWooCommerce={canReadWooCommerce}
            canManageWooCommerce={canManageWooCommerce}
          />
        )}

        {page === "demo" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">MASTER ADMIN CONSOLE · MAC</div>
                <h1>Demo data manager</h1>
                <p>
                  Manage synthetic datasets and their governance controls. Demo data is managed only inside
                  MAC.
                </p>
              </div>
              <div className="heading-tags">
                <span className="health-badge">
                  {demoDataSnapshot
                    ? demoEnabled
                      ? "Demo data on"
                      : "Safely disabled"
                    : "Local preview only"}
                </span>
                <span className="subtle-tag">MAC only</span>
              </div>
            </div>
            <div className="notice">
              <span className="notice-icon">i</span>
              <div>
                <strong>
                  {demoDataSnapshot ? "Governed demo-data service connected" : "Local synthetic preview only"}
                </strong>
                <p>
                  {demoDataSnapshot
                    ? "The state below comes from the authenticated demo-data service. Enable, disable, show, hide and confirmed removal are recorded through audited server operations. Seed and reset remain unavailable until a fixture provider is configured."
                    : "The bundle contains labelled synthetic dataset metadata for this MAC preview only. It is not seeded into module engines or tenant workspaces, and it does not mean global demo data is enabled. Lifecycle controls remain locked until the governed service is operational."}
                </p>
              </div>
            </div>
            <Tabs
              label="Demo data sections"
              tabs={[
                { id: "datasets", label: "Datasets" },
                { id: "controls", label: "Controls" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
              panels={{
                datasets: (
                  <>
                    <div className="demo-state-card">
                      <div className="demo-state-icon">◇</div>
                      <div className="demo-state-copy">
                        <span className="eyebrow">GLOBAL DEMO DATA STATE</span>
                        <h2>{demoDataSnapshot ? (demoEnabled ? "ON" : "OFF") : "PREVIEW"}</h2>
                        <p>
                          {demoDataSnapshot
                            ? `${demoDatasets.length} synthetic datasets · visibility ${demoVisible ? "shown" : "hidden"}`
                            : `${demoDatasets.length} local preview records · not connected to module engines or tenant data.`}
                        </p>
                      </div>
                      {demoDataSnapshot ? (
                        <span className="off-pill">{demoEnabled ? "ENABLED" : "DISABLED"}</span>
                      ) : (
                        <span className="subtle-tag">LOCAL ONLY</span>
                      )}
                    </div>
                    <div className="panel table-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Registered synthetic datasets</h2>
                          <p>
                            {demoDataSnapshot
                              ? "Authoritative synthetic dataset inventory; lifecycle operations are managed through MAC."
                              : "Local synthetic preview metadata only; no server dataset lifecycle is available."}
                          </p>
                        </div>
                        <span className="subtle-tag">{demoDatasets.length} datasets</span>
                      </div>
                      {demoDatasets.length > 0 ? (
                        <DemoDatasetTable rows={demoDatasets} />
                      ) : (
                        <div className="empty-state compact">
                          <strong>No synthetic datasets registered</strong>
                        </div>
                      )}
                    </div>
                  </>
                ),
                controls: (
                  <>
                    <div className="panel table-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Governance controls · MAC</h2>
                          <p>
                            Server-authorized, CSRF-protected and audit-logged synthetic dataset operations.
                          </p>
                        </div>
                        <span className="subtle-tag">{demoDataSnapshot ? "Connected" : "Unavailable"}</span>
                      </div>
                      {demoDataSnapshot ? (
                        <DemoDataControls
                          rows={demoDatasets}
                          canManage={canManageDemoData}
                          canRemove={canRemoveDemoData}
                          onChanged={refreshAdminData}
                        />
                      ) : (
                        <div className="empty-state compact">
                          <strong>Demo-data controls unavailable</strong>
                          <p>
                            Connect the authenticated demo-data service before attempting lifecycle changes.
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="panel security-panel">
                      <strong>Isolation requirement</strong>
                      <p>
                        Demo datasets must never touch real customer accounts, production financial records,
                        customer funds, broker credentials or live execution. All demo operations require
                        scoped permissions and an immutable audit trail.
                      </p>
                    </div>
                  </>
                ),
              }}
            />
          </section>
        )}
        <footer className="footer">
          <span>ODEI QUANT · OIPTECH</span>
          <span className="footer-meta">Vite + React + TypeScript · v0.1.0 · Initial foundation</span>
          <nav className="footer-social" aria-label="Official social links">
            <a href="https://t.me/+Udwu1KmAKqA0YmM0" target="_blank" rel="noopener noreferrer">
              Telegram
            </a>
            <a href="https://t.me/+3uPmaDiI_iEzNjk0" target="_blank" rel="noopener noreferrer">
              Community
            </a>
            <a href="https://www.youtube.com/@ODEIQuant" target="_blank" rel="noopener noreferrer">
              YouTube
            </a>
            <a
              href="https://github.com/helloinnovators5/ODEIQuant-"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </nav>
        </footer>
      </main>
      {/*
        Mobile primary navigation. Hidden by CSS above the small-screen breakpoint, where the
        sidebar carries the same destinations; keeping one component for both avoids the
        sidebar and the bottom bar drifting apart as destinations change.
      */}
      <nav className="bottom-nav" aria-label="Primary" inert={phoneDrawerOpen}>
        {nav.map((item) => {
          const current = page === item.id;
          return (
            <button
              type="button"
              key={item.id}
              className={`bottom-nav-item ${current ? "active" : ""}`}
              aria-current={current ? "page" : undefined}
              onClick={() => selectPage(item.id)}
            >
              <span className="bottom-nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="bottom-nav-label">{item.short}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}

function Metric({
  label,
  value,
  helper,
  icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <small>{helper}</small>
    </div>
  );
}
function Milestone({
  title,
  detail,
  state,
}: {
  title: string;
  detail: string;
  state: "done" | "in progress" | "pending";
}) {
  return (
    <div className="milestone">
      <span className={`milestone-icon ${state}`}>{state === "done" ? "✓" : "·"}</span>
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <span className={`milestone-state ${state}`}>
        {state === "done" ? "BASELINE" : state === "in progress" ? "IN PROGRESS" : "PENDING"}
      </span>
    </div>
  );
}
function HealthRow({
  label,
  detail,
  state,
}: {
  label: string;
  detail: string;
  state: "healthy" | "not-ready" | "unavailable" | "checking";
}) {
  const statusLabel = {
    healthy: "Healthy",
    "not-ready": "Not ready",
    unavailable: "Unavailable",
    checking: "Checking",
  }[state];
  const tone = state === "healthy" ? "green" : state === "not-ready" ? "amber" : "muted";

  return (
    <div className="health-row">
      <div>
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      <span className={`status-pill ${tone}`} aria-live="polite">
        <i /> {statusLabel}
      </span>
    </div>
  );
}
function DemoDatasetTable({ rows }: { rows: ReadonlyArray<DemoDataSnapshot["datasets"][number]> }) {
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll this horizontally overflowing table region. */}
      <section className="table-scroll" aria-label="Demo dataset table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>DATASET</th>
              <th>SCOPE</th>
              <th>TYPE</th>
              <th>STATE</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className="module-id">{item.id}</span>
                </td>
                <td>{item.scopeId}</td>
                <td>Synthetic</td>
                <td>{item.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
function ModuleTable({
  rows,
  showDivision = false,
  evidence = null,
  registryEvidence = null,
  onOpen,
}: {
  rows: typeof modules;
  showDivision?: boolean;
  evidence?: Map<string, ModuleReport> | null;
  registryEvidence?: Map<string, AdminModule> | null;
  onOpen?: (id: string) => void;
}) {
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll this horizontally overflowing table region. */}
      <section className="table-scroll" aria-label="Module registry table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>MODULE</th>
              <th>RESPONSIBILITY</th>
              {showDivision && <th>DIVISION</th>}
              {evidence && <th>IMPLEMENTATION</th>}
              {registryEvidence && <th>ACCEPTANCE EVIDENCE</th>}
              <th>DELIVERY STATUS</th>
              <th>WORKSTREAM</th>
              {onOpen && <th>EVIDENCE</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const report = evidence?.get(item.id) ?? null;
              const registryRecord = registryEvidence?.get(item.id) ?? null;
              const selfCheckStatus = report?.selfCheck.status ?? "missing";
              const selfCheckLabel =
                selfCheckStatus === "pass"
                  ? "Self-check pass"
                  : selfCheckStatus === "fail"
                    ? "Self-check fail"
                    : "Self-check not registered";
              const selfCheckTone =
                selfCheckStatus === "pass" ? "green" : selfCheckStatus === "fail" ? "red" : "muted";
              return (
                <tr key={item.id}>
                  <td>
                    <span className="module-id">{item.id}</span>
                    <strong>{item.name}</strong>
                  </td>
                  <td className="responsibility">{item.responsibility}</td>
                  {showDivision && <td className="division-cell">{item.division}</td>}
                  {evidence && (
                    <td className="implementation-cell">
                      {report ? (
                        <>
                          <span className={`status-pill ${selfCheckTone}`}>
                            <i />
                            {selfCheckLabel}
                          </span>
                          <small>{report.implementation.exportCount} exports</small>
                        </>
                      ) : (
                        <span className="status-pill muted">
                          <i />
                          No report
                        </span>
                      )}
                    </td>
                  )}
                  {registryEvidence && <AcceptanceEvidenceCell record={registryRecord} />}
                  <td>
                    <span className={`status-pill ${statusClass[item.status]}`}>
                      <i />
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <span className="status-pill blue">
                      <i />
                      {workstreamLabelForStatus(item.status)}
                    </span>
                  </td>
                  {onOpen && (
                    <td>
                      <button
                        type="button"
                        className="row-action"
                        onClick={() => onOpen(item.id)}
                        aria-label={`Open ${item.id} ${item.name}`}
                      >
                        Open <span aria-hidden="true">→</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <div className="empty-state compact">No modules match the current filters.</div>}
      </section>
    </>
  );
}

function parseInviteRouteFromHash(): { token: string | null } | null {
  const hash = window.location.hash;
  const [route, query = ""] = hash.split("?", 2);
  if (route !== "#/invite") return null;
  const token = new URLSearchParams(query).get("token");
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return { token: null };
  try {
    const binary = window.atob(token.replace(/-/g, "+").replace(/_/g, "/"));
    const canonical = window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return binary.length === 32 && canonical === token ? { token } : { token: null };
  } catch {
    return { token: null };
  }
}

function App() {
  const inviteRoute = useMemo(() => parseInviteRouteFromHash(), []);
  if (inviteRoute) return <InviteAcceptPage token={inviteRoute.token} />;
  return <DashboardApp />;
}

export default App;
