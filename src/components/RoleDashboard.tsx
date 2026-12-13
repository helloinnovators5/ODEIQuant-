import type { AdminModule, ChangeRequestSummary, DashboardSnapshot } from "../lib/adminApi";
import type { ModuleReportIndex } from "../lib/moduleReports";
import { modules } from "../data/modules";
import { getModuleStatusCounts, getModuleSummary } from "../lib/moduleSummary";
import {
  DESTINATIONS,
  type Destination,
  type DestinationId,
  type KpiKey,
  type UserRole,
} from "../data/roles";

interface RoleDashboardProps {
  role: UserRole;
  dashboardSnapshot?: DashboardSnapshot | null;
  serverModules?: AdminModule[] | null;
  reports: ModuleReportIndex | null;
  changeRequests: ChangeRequestSummary[] | null;
  availableDestinations: readonly Destination[];
  onNavigate: (destination: DestinationId) => void;
}

interface Kpi {
  label: string;
  value: string;
  helper: string;
  icon: string;
}

/**
 * The dashboard of one user category.
 *
 * Values come from the same read-only evidence the rest of the console uses; a
 * metric that has no authoritative source shows a dash rather than a zero, so a
 * role cannot mistake "not fetched" for "nothing there".
 */
export function RoleDashboard({
  role,
  dashboardSnapshot = null,
  serverModules = null,
  reports,
  changeRequests,
  availableDestinations,
  onNavigate,
}: RoleDashboardProps) {
  const summary = reports?.summary ?? null;
  const delivery = dashboardSnapshot ?? getModuleSummary(modules);
  const deliveryCounts = getModuleStatusCounts(serverModules ?? modules);
  const authoritativeDelivery = dashboardSnapshot !== null && serverModules !== null;
  const menu = availableDestinations;

  const kpi = (key: KpiKey): Kpi => {
    switch (key) {
      case "modules":
        return {
          label: "Modules in registry",
          value: summary ? String(summary.totalModules) : String(modules.length),
          helper: "Catalog baseline",
          icon: "▦",
        };
      case "built":
        return {
          label: "Verified built",
          value: String(delivery.verifiedBuilt),
          helper: authoritativeDelivery
            ? "Authoritative registry · verified acceptance evidence"
            : "Local baseline · authoritative evidence unavailable",
          icon: "✓",
        };
      case "checks":
        return {
          label: "Self-checks passing",
          value: summary ? `${summary.selfChecksPassing}/${summary.totalModules}` : "—",
          helper: "Deterministic, no provider",
          icon: "✓",
        };
      case "seams":
        return {
          label: "Provider seams",
          value: summary ? String(summary.adapterInterfaces) : "—",
          helper: "Awaiting credentials",
          icon: "⚿",
        };
      case "exports":
        return {
          label: "Exported functions",
          value: summary ? String(summary.totalExports) : "—",
          helper: "Domain service surface",
          icon: "⌘",
        };
      case "approvals":
        return {
          label: "Awaiting approval",
          value: changeRequests
            ? String(changeRequests.filter((request) => request.state === "awaiting-approval").length)
            : "—",
          helper: "Two-person rule",
          icon: "…",
        };
      case "permissions":
        return {
          label: "Permissions held",
          value: String(role.permissions.length),
          helper: `${role.short} grants`,
          icon: "⚿",
        };
      case "remaining":
        return {
          label: "Modules remaining",
          value: String(delivery.remaining),
          helper: authoritativeDelivery
            ? "Authoritative registry · not yet verified built"
            : "Local baseline · not yet verified built",
          icon: "◷",
        };
    }
  };

  return (
    <section className="role-dashboard" aria-label={`${role.label} dashboard`}>
      <div className="panel role-banner">
        <div>
          <span className="eyebrow">ROLE WORKSPACE · {role.short.toUpperCase()}</span>
          <h2>{role.label} dashboard</h2>
          <p>{role.mandate}</p>
        </div>
        <span className="status-pill blue">
          <i />
          {role.permissions.length} {role.permissions.length === 1 ? "permission" : "permissions"}
        </span>
      </div>
      <div className="metrics-grid">
        {role.kpis.map((key) => {
          const metric = kpi(key);
          return (
            <div className="metric-card" key={key}>
              <div className="metric-top">
                <span>{metric.label}</span>
                <i>{metric.icon}</i>
              </div>
              <strong>{metric.value}</strong>
              <small>{metric.helper}</small>
            </div>
          );
        })}
      </div>
      <section className="panel module-delivery-summary" aria-label="Module delivery status summary">
        <div className="panel-heading">
          <div>
            <h2>Module delivery status</h2>
            <p>
              {delivery.verifiedBuilt} of {delivery.totalModules} modules verified built ·{" "}
              {delivery.completionPercent}% complete ·{" "}
              {authoritativeDelivery ? "authoritative registry" : "local baseline"}
            </p>
          </div>
          <span className="subtle-tag">{delivery.remaining} remaining</span>
        </div>
        <div className="metrics-grid">
          {Object.entries(deliveryCounts).map(([status, count]) => (
            <div className="metric-card" key={status}>
              <div className="metric-top">
                <span>{status}</span>
              </div>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </section>
      <div className="detail-grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>Focus for this role</h2>
              <p>What this dashboard exists to answer</p>
            </div>
          </div>
          <ul className="role-focus">
            {role.focus.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2>Sidebar menu</h2>
              <p>Destinations available to this authenticated session</p>
            </div>
            <span className="subtle-tag">
              {menu.length} of {DESTINATIONS.length}
            </span>
          </div>
          <div className="role-menu">
            {menu.map((destination) => (
              <button
                key={destination.id}
                type="button"
                className="role-menu-item"
                onClick={() => onNavigate(destination.id)}
              >
                <span className="role-menu-icon" aria-hidden="true">
                  {destination.icon}
                </span>
                <span>
                  <strong>{destination.label}</strong>
                  <small>{destination.description}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="detail-note">
            The menu is a convenience. The API denies any action this role does not hold, whatever this
            console shows.
          </p>
        </div>
      </div>
    </section>
  );
}
