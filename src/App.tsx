import { useEffect, useMemo, useState } from "react";
import { modules, type ModuleStatus } from "./data/modules";
import { getModuleSummary } from "./lib/moduleSummary";
import {
  getAdminModules,
  getDashboardSnapshot,
  getEnvironmentVariableMetadata,
  getDemoDataSnapshot,
  getChangeRequests,
  type AdminModule,
  type DashboardSnapshot,
  type EnvironmentVariableMetadata,
  type DemoDataSnapshot,
  type ChangeRequestSummary,
} from "./lib/adminApi";
import { createIdentityClient, inspectIdentityConfiguration } from "./lib/identity";

type Page = "dashboard" | "modules" | "approvals" | "configuration" | "demo";

const statusClass: Record<ModuleStatus, string> = {
  "Not started": "muted",
  "In progress": "blue",
  Blocked: "red",
  "In review": "amber",
  "Verified built": "green",
};

const SIDEBAR_STATE_KEY = "odei.sidebar.collapsed";

/**
 * Collapsing the sidebar is a display preference, so it is remembered instead of reset on every
 * reload. Both accesses are wrapped: private browsing and blocked cookies make `localStorage`
 * throw, and a lost preference must never cost the operator the whole shell.
 */
function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STATE_KEY) === "true";
  } catch {
    return false;
  }
}

function persistSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_STATE_KEY, String(collapsed));
  } catch {
    return;
  }
}

function App() {
  const [page, setPage] = useState<Page>("dashboard");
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
  const [identityState, setIdentityState] = useState<
    "checking" | "unconfigured" | "signed-out" | "authenticated" | "error"
  >("checking");
  const [identityLabel, setIdentityLabel] = useState("Platform Admin");
  const [identityError, setIdentityError] = useState("");

  useEffect(() => {
    persistSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const identitySetup = useMemo(() => {
    const inspection = inspectIdentityConfiguration(import.meta.env, window.location.origin);
    if (!inspection.configuration) {
      return { client: null, error: inspection.error ?? "", missing: inspection.missing };
    }
    try {
      return { client: createIdentityClient(inspection.configuration), error: "", missing: [] };
    } catch (error) {
      return {
        client: null,
        error: error instanceof Error ? error.message : "OIDC configuration is invalid.",
        missing: [],
      };
    }
  }, []);

  // The unconfigured banner names the exact settings an operator still has to supply. Naming
  // them is the difference between a dead end and a five-minute fix.
  const identitySetupHint =
    identitySetup.missing.length > 0
      ? `Administrator sign-in needs these public OIDC SPA settings in .env.local: ${identitySetup.missing.join(
          ", ",
        )}. Run npm run verify:oidc, then rebuild: VITE_ values are inlined at build time.`
      : "Configure the public OIDC SPA settings to enable administrator sign-in.";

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
          const email = user.profile.email;
          const preferredUsername = user.profile.preferred_username;
          setIdentityLabel(
            typeof email === "string"
              ? email
              : typeof preferredUsername === "string"
                ? preferredUsername
                : "Signed-in OIDC user",
          );
          setIdentityState("authenticated");
        } else {
          setIdentityLabel("Platform Admin");
          setIdentityState("signed-out");
          setApiState("disconnected");
        }
      })
      .catch(() => {
        if (!active) return;
        setIdentityState("error");
        setIdentityError("OIDC sign-in could not be completed. Check the identity provider configuration.");
        setApiState("disconnected");
      });

    return () => {
      active = false;
    };
  }, [identitySetup]);

  useEffect(() => {
    if (identityState !== "authenticated" || !identitySetup.client) return;
    let active = true;
    setApiState("checking");
    Promise.all([getAdminModules(), getDashboardSnapshot()])
      .then(([moduleResponse, dashboard]) => {
        if (!active) return;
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
          dashboard.completionPercent ===
            Math.round((dashboard.verifiedBuilt / dashboard.totalModules) * 100);
        if (!validRegistry || !validDashboard || dashboard.source !== "authoritative-registry") {
          setApiState("disconnected");
          return;
        }
        setServerModules(moduleResponse.items);
        setDashboardSnapshot(dashboard);
        setApiState("connected");
        void Promise.allSettled([
          getEnvironmentVariableMetadata(),
          getDemoDataSnapshot(),
          getChangeRequests(),
        ]).then(([configurationResult, demoResult, requestsResult]) => {
          if (!active) return;
          setEnvironmentVariables(
            configurationResult.status === "fulfilled" ? configurationResult.value.items : null,
          );
          setDemoDataSnapshot(demoResult.status === "fulfilled" ? demoResult.value : null);
          setChangeRequests(requestsResult.status === "fulfilled" ? requestsResult.value.items : null);
        });
      })
      .catch(() => {
        if (active) setApiState("disconnected");
      });
    return () => {
      active = false;
    };
  }, [identityState, identitySetup]);

  const handleIdentityAction = async () => {
    if (!identitySetup.client) return;
    try {
      if (identityState === "authenticated") {
        await identitySetup.client.signOut();
      } else {
        setIdentityState("checking");
        await identitySetup.client.signIn();
      }
    } catch {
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
  const localSummary = getModuleSummary(activeModules);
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

  const nav = [
    { id: "dashboard" as const, label: "Overview", short: "Overview", icon: "◫" },
    { id: "modules" as const, label: "Module registry", short: "Modules", icon: "▦" },
    { id: "approvals" as const, label: "Approvals", short: "Approvals", icon: "✓" },
    { id: "configuration" as const, label: "Configuration", short: "Config", icon: "⚙" },
    { id: "demo" as const, label: "Demo data", short: "Demo", icon: "◇" },
  ];

  return (
    <div className="app-shell">
      <aside id="app-sidebar" className={`sidebar${sidebarCollapsed ? " is-collapsed" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark">OQ</div>
          <div className="brand-copy">
            <strong>ODEI Quant</strong>
            <span>PLATFORM CONTROL</span>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          aria-expanded={!sidebarCollapsed}
          aria-controls="app-sidebar"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <span aria-hidden="true">{sidebarCollapsed ? "▸" : "◂"}</span>
        </button>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switch">
          <span className="workspace-dot" /> ODEI Quant <span className="chevron">⌄</span>
        </div>
        <div className="nav-label">CONTROL PLANE</div>
        <nav aria-label="Main navigation">
          {nav.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? "page" : undefined}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="nav-text">{item.label}</span>
              {item.id === "modules" && <span className="nav-count">{modules.length}</span>}
            </button>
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
                {identityState === "authenticated" ? "Server authorization pending" : "Access unverified"}
              </small>
            </div>
            <span className="chevron">⋯</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            ODEI Quant <span>/</span>{" "}
            {page === "dashboard"
              ? "Master Admin Dashboard"
              : page === "modules"
                ? "Module Registry"
                : page === "approvals"
                  ? "Approval Queue"
                  : page === "configuration"
                    ? "Master Admin Console"
                    : "Demo Data Manager"}
          </div>
          <div className="topbar-right">
            <span className="environment-pill">
              <i /> DEVELOPMENT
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
            {identitySetup.client && (
              <button
                type="button"
                className="identity-action"
                onClick={() => void handleIdentityAction()}
                disabled={identityState === "checking"}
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
            <strong>Identity provider not configured</strong>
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
              <Metric label="Completion" value={`${progress}%`} helper="Verified / total modules" icon="↗" />
            </div>
            <div className="content-grid">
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
                <div className="divider" />
                <div className="milestone-list">
                  <Milestone
                    title="Vite application foundation"
                    detail="Repository initialized · React + TypeScript"
                    state="done"
                  />
                  <Milestone
                    title="MAC / MAD interface baseline"
                    detail="Navigation, module registry and status views"
                    state="done"
                  />
                  <Milestone
                    title="Identity, persistence and audit APIs"
                    detail="Requires secure backend implementation"
                    state="pending"
                  />
                  <Milestone
                    title="Vercel sync and governed demo data"
                    detail="Requires server-side integrations"
                    state="pending"
                  />
                </div>
              </div>
              <div className="panel health-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Control plane health</h2>
                    <p>Service connection status</p>
                  </div>
                  <span className="health-badge">Not connected</span>
                </div>
                <HealthRow label="Identity & access" detail="ODEI ID / MFA / RBAC" />
                <HealthRow label="Configuration service" detail="Secret manager and environment inventory" />
                <HealthRow label="Vercel sync worker" detail="Server-side deployment integration" />
                <HealthRow label="Demo data service" detail="Isolated synthetic datasets" />
                <HealthRow label="Audit & evidence" detail="Immutable administrative event trail" />
              </div>
            </div>
            <div className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Module delivery status</h2>
                  <p>All {modules.length} blueprint modules · latest registry snapshot</p>
                </div>
                <button type="button" className="text-button" onClick={() => setPage("modules")}>
                  View full registry <span>→</span>
                </button>
              </div>
              <ModuleTable rows={activeModules} />
            </div>
          </section>
        )}

        {page === "modules" && (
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
                <strong>All 24 implementation workstreams are active</strong>
                <p>
                  Work has begun across OQ-01–OQ-24. Delivery status remains unverified until module-specific
                  implementation, automated tests, integration, security review and acceptance evidence are
                  connected to the authoritative registry.
                </p>
              </div>
            </div>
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
            <div className="panel table-panel">
              <ModuleTable rows={visibleModules} showDivision />
            </div>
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
              <span className="health-badge">Read only</span>
            </div>
            <div className="notice">
              <span className="notice-icon">i</span>
              <div>
                <strong>Approval actions are not exposed yet</strong>
                <p>
                  This view does not approve, reject, cancel or execute requests. Server-side approval policy
                  remains authoritative, including independent approver checks.
                </p>
              </div>
            </div>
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
                    : String(changeRequests.filter((item) => item.state === "awaiting-approval").length)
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
            <div className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent change requests</h2>
                  <p>Payloads, secret references and idempotency keys are intentionally excluded.</p>
                </div>
                <span className="subtle-tag">
                  {changeRequests === null ? "Queue unavailable" : `${changeRequests.length} requests`}
                </span>
              </div>
              {changeRequests && changeRequests.length > 0 ? (
                <ApprovalQueueTable rows={changeRequests} />
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">✓</div>
                  <strong>
                    {changeRequests === null ? "Approval queue unavailable" : "No change requests found"}
                  </strong>
                  <p>
                    {changeRequests === null
                      ? "The current administrator may lack the dedicated queue-read permission, or the database is unavailable."
                      : "New governed requests will appear here when the request API is enabled."}
                  </p>
                </div>
              )}
            </div>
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
              <span className="health-badge">Backend required</span>
            </div>
            <div className="notice warning">
              <span className="notice-icon">!</span>
              <div>
                <strong>Configuration writes are locked</strong>
                <p>
                  The secure configuration API, identity checks, approvals, secret manager and Vercel worker
                  are not yet connected. No credentials are stored or exposed in this frontend.
                </p>
              </div>
            </div>
            <div className="metrics-grid config-metrics">
              <Metric
                label="Environment inventory"
                value={environmentVariables === null ? "—" : String(environmentVariables.length)}
                helper="Metadata only · values stay server-side"
                icon="▤"
              />
              <Metric
                label="Vercel targets"
                value={
                  environmentVariables === null
                    ? "—"
                    : String(new Set(environmentVariables.flatMap((item) => item.targets)).size)
                }
                helper="Target mappings not yet persisted"
                icon="⇄"
              />
              <Metric label="Pending approvals" value="—" helper="Approval workflow not connected" icon="◷" />
              <Metric label="Last sync" value="—" helper="No sync worker connected" icon="↻" />
            </div>
            <div className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Environment variable governance</h2>
                  <p>
                    Secret values remain server-side; this view displays metadata and opaque references only.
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
            </div>
            <div className="panel security-panel">
              <strong>Security boundary</strong>
              <p>
                Only public browser settings may use the <code>VITE_</code> prefix. Database URLs, API
                secrets, signing keys and Vercel tokens belong in the server-side secret manager. Vite embeds{" "}
                <code>VITE_</code> values in client bundles.
              </p>
            </div>
          </section>
        )}

        {page === "demo" && (
          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">MASTER ADMIN CONSOLE · MAC</div>
                <h1>Demo data manager</h1>
                <p>Govern synthetic datasets used for isolated autonomous testing.</p>
              </div>
              <span className="health-badge">Safely disabled</span>
            </div>
            <div className="notice">
              <span className="notice-icon">i</span>
              <div>
                <strong>Demo data is OFF by default</strong>
                <p>
                  Controls remain locked until identity, audit, persistence and the isolated demo-data service
                  are implemented and verified.
                </p>
              </div>
            </div>
            <div className="demo-state-card">
              <div className="demo-state-icon">◇</div>
              <div className="demo-state-copy">
                <span className="eyebrow">GLOBAL DEMO DATA STATE</span>
                <h2>{demoDataSnapshot ? (demoDataSnapshot.enabled ? "ON" : "OFF") : "—"}</h2>
                <p>
                  {demoDataSnapshot
                    ? `${demoDataSnapshot.datasets.length} synthetic datasets · visibility ${demoDataSnapshot.visible ? "shown" : "hidden"}`
                    : "Demo-data metadata is unavailable or its dedicated read permission is missing."}
                </p>
              </div>
              <span className="off-pill">
                {demoDataSnapshot ? (demoDataSnapshot.enabled ? "ENABLED" : "DISABLED") : "UNAVAILABLE"}
              </span>
            </div>
            <div className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Registered synthetic datasets</h2>
                  <p>Read-only inventory; lifecycle operations remain disabled.</p>
                </div>
                <span className="subtle-tag">
                  {demoDataSnapshot ? `${demoDataSnapshot.datasets.length} datasets` : "Unavailable"}
                </span>
              </div>
              {demoDataSnapshot && demoDataSnapshot.datasets.length > 0 ? (
                <DemoDatasetTable rows={demoDataSnapshot.datasets} />
              ) : (
                <div className="empty-state compact">
                  <strong>
                    {demoDataSnapshot
                      ? "No synthetic datasets registered"
                      : "Demo-data inventory unavailable"}
                  </strong>
                </div>
              )}
            </div>
            <div className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Governance controls</h2>
                  <p>Every action must be permission-checked and audit logged.</p>
                </div>
                <span className="subtle-tag">Locked</span>
              </div>
              <div className="control-list">
                <ControlRow
                  title="Turn ON / Turn OFF"
                  detail="Enable or disable demo data for an approved scope."
                />
                <ControlRow
                  title="Hide / Show"
                  detail="Control demo data visibility without deleting datasets."
                />
                <ControlRow
                  title="Seed / Reset"
                  detail="Create or restore approved synthetic test fixtures."
                />
                <ControlRow
                  title="Remove"
                  detail="Permanently remove a dataset after confirmation and audit."
                />
              </div>
            </div>
            <div className="security-panel">
              <strong>Isolation requirement</strong>
              <p>
                Demo datasets must never touch real customer accounts, production financial records, customer
                funds, broker credentials or live execution. All demo operations require scoped permissions
                and an immutable audit trail.
              </p>
            </div>
          </section>
        )}
        <footer className="footer">
          <span>ODEI QUANT · OIPTECH</span>
          <span>Vite + React + TypeScript · v0.1.0 · Initial foundation</span>
        </footer>
      </main>
      {/*
        Mobile primary navigation. Hidden by CSS above the small-screen breakpoint, where the
        sidebar carries the same five destinations; keeping one component for both avoids the
        sidebar and the bottom bar drifting apart as destinations change.
      */}
      <nav className="bottom-nav" aria-label="Primary">
        {nav.map((item) => {
          const current = page === item.id;
          return (
            <button
              type="button"
              key={item.id}
              className={`bottom-nav-item ${current ? "active" : ""}`}
              aria-current={current ? "page" : undefined}
              onClick={() => setPage(item.id)}
            >
              <span className="bottom-nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="bottom-nav-label">{item.short}</span>
            </button>
          );
        })}
      </nav>
    </div>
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
function Milestone({ title, detail, state }: { title: string; detail: string; state: "done" | "pending" }) {
  return (
    <div className="milestone">
      <span className={`milestone-icon ${state}`}>{state === "done" ? "✓" : "·"}</span>
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <span className={`milestone-state ${state}`}>{state === "done" ? "BASELINE" : "PENDING"}</span>
    </div>
  );
}
function HealthRow({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="health-row">
      <div>
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      <span className="service-off">
        <i /> Offline
      </span>
    </div>
  );
}
function ControlRow({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="control-row">
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <span className="locked-label">
        LOCKED <span>⌑</span>
      </span>
    </div>
  );
}
function ApprovalQueueTable({ rows }: { rows: ChangeRequestSummary[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>REQUEST</th>
            <th>OPERATION</th>
            <th>TARGET</th>
            <th>STATE</th>
            <th>APPROVALS</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>
                <span className="module-id">{item.id}</span>
                <strong>{item.changeReason}</strong>
              </td>
              <td>{item.operation}</td>
              <td>{item.targetReference}</td>
              <td>{item.state}</td>
              <td>{item.approvalCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function EnvironmentTable({ rows }: { rows: EnvironmentVariableMetadata[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>VARIABLE</th>
            <th>CLASSIFICATION</th>
            <th>SCOPE / ENVIRONMENT</th>
            <th>SYNC STATE</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={`${item.name}:${item.scope}:${item.environment}`}>
              <td>
                <span className="module-id">{item.name}</span>
                <strong>Opaque reference</strong>
              </td>
              <td>{item.classification}</td>
              <td>
                {item.scope} · {item.environment}
              </td>
              <td>{item.syncState}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function DemoDatasetTable({ rows }: { rows: DemoDataSnapshot["datasets"] }) {
  return (
    <div className="table-scroll">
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
    </div>
  );
}
function ModuleTable({ rows, showDivision = false }: { rows: typeof modules; showDivision?: boolean }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>MODULE</th>
            <th>RESPONSIBILITY</th>
            {showDivision && <th>DIVISION</th>}
            <th>DELIVERY STATUS</th>
            <th>WORKSTREAM</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>
                <span className="module-id">{item.id}</span>
                <strong>{item.name}</strong>
              </td>
              <td className="responsibility">{item.responsibility}</td>
              {showDivision && <td className="division-cell">{item.division}</td>}
              <td>
                <span className={`status-pill ${statusClass[item.status]}`}>
                  <i />
                  {item.status}
                </span>
              </td>
              <td>
                <span className="status-pill blue">
                  <i />
                  {item.workstreamState === "active" ? "Active" : "Not opened"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="empty-state compact">No modules match the current filters.</div>}
    </div>
  );
}

export default App;
