/**
 * The five user categories of the platform, mirrored from the server access
 * model in `server/modules/access-control.mjs`.
 *
 * This table is a menu and dashboard description, not a security boundary: the
 * API denies every action it has not granted, and a role changed here only
 * changes what this console shows. Permissions must stay identical to the
 * engine, and `server/roles-parity.test.mjs` imports this table to compare them
 * grant by grant, so a divergence fails a test rather than the menu.
 */
export type Permission =
  | "module:read"
  | "research:run"
  | "paper:submit"
  | "risk:evaluate"
  | "config:write"
  | "member:manage"
  | "approval:decide"
  | "billing:manage";

export type DestinationId =
  | "dashboard"
  | "modules"
  | "notices"
  | "approvals"
  | "configuration"
  | "demo"
  | "integrations"
  | "knowledge-base";

export type KpiKey =
  "modules" | "built" | "checks" | "seams" | "exports" | "approvals" | "permissions" | "remaining";

export interface Destination {
  id: DestinationId;
  label: string;
  short: string;
  icon: string;
  permission: Permission;
  description: string;
  /** True when the destination belongs to the Master Admin Console (MAC). */
  mac: boolean;
}

/** Every destination, in menu order, with the permission its menu entry needs. */
export const DESTINATIONS: readonly Destination[] = Object.freeze([
  {
    id: "dashboard",
    label: "Overview",
    short: "Overview",
    icon: "◫",
    permission: "module:read",
    description: "Role dashboard and platform readiness",
    mac: false,
  },
  {
    id: "knowledge-base",
    label: "Knowledge Base",
    short: "Knowledge",
    icon: "⌕",
    permission: "module:read",
    description: "Search governed public knowledge and access-controlled internal knowledge",
    mac: false,
  },
  {
    id: "modules",
    label: "Module registry",
    short: "Modules",
    icon: "▦",
    permission: "module:read",
    description: "All 24 modules, evidence and runnable workbenches",
    mac: false,
  },
  {
    id: "notices",
    label: "Notice Board",
    short: "Notices",
    icon: "▤",
    permission: "module:read",
    description: "Workspace announcements, notifications and acknowledgement receipts",
    mac: false,
  },
  {
    id: "approvals",
    label: "Approvals",
    short: "Approvals",
    icon: "✓",
    permission: "approval:decide",
    description: "Two-person decision queue for change requests",
    mac: true,
  },
  {
    id: "configuration",
    label: "Configuration",
    short: "Config",
    icon: "⚙",
    permission: "config:write",
    description: "Environment inventory and change requests",
    mac: true,
  },
  {
    id: "integrations",
    label: "Developer & commerce",
    short: "Integrations",
    icon: "⌘",
    permission: "config:write",
    description: "Developer API credentials and WooCommerce store connections",
    mac: true,
  },
  {
    id: "demo",
    label: "Demo data",
    short: "Demo",
    icon: "◇",
    permission: "member:manage",
    description: "Synthetic datasets and their governance controls, managed only in MAC",
    mac: true,
  },
]);

export interface RoleFocus {
  title: string;
  detail: string;
}

export interface UserRole {
  id: string;
  label: string;
  short: string;
  mandate: string;
  /** Exactly the grants the access engine holds for this role. */
  permissions: readonly Permission[];
  focus: readonly RoleFocus[];
  kpis: readonly KpiKey[];
}

export const USER_ROLES: readonly UserRole[] = Object.freeze([
  {
    id: "tenant_owner",
    label: "Tenant Owner",
    short: "Owner",
    mandate: "Owns the tenant: every module, every approval, billing and configuration.",
    permissions: [
      "module:read",
      "research:run",
      "paper:submit",
      "risk:evaluate",
      "config:write",
      "member:manage",
      "approval:decide",
      "billing:manage",
    ],
    focus: [
      {
        title: "Decide the queue",
        detail: "Change requests wait for a second person; the server refuses self-approval.",
      },
      {
        title: "Keep the tenant whole",
        detail: "Every module needs evidence before it can be marked verified built.",
      },
      {
        title: "Own billing",
        detail: "Subscriptions and invoices reconcile against the ledger, not a payment success.",
      },
      {
        title: "Govern configuration",
        detail: "Secret values stay server-side; this console only collects change requests.",
      },
    ],
    kpis: ["modules", "built", "remaining", "checks", "approvals", "permissions"],
  },
  {
    id: "tenant_admin",
    label: "Tenant Admin",
    short: "Admin",
    mandate: "Runs the tenant day to day: modules, research, risk evaluation and approvals.",
    permissions: [
      "module:read",
      "research:run",
      "risk:evaluate",
      "config:write",
      "member:manage",
      "approval:decide",
    ],
    focus: [
      {
        title: "Operate the registry",
        detail: "Open a module to see its engine, self-check and provider seams.",
      },
      {
        title: "Evaluate risk",
        detail: "Pre-trade limits are evaluated independently; the engine fails closed.",
      },
      {
        title: "Prepare decisions",
        detail: "Queue change requests with a reason so an owner can decide them.",
      },
      {
        title: "Review membership",
        detail: "Role assignment cannot exceed your own grants.",
      },
    ],
    kpis: ["modules", "built", "remaining", "checks", "approvals", "seams"],
  },
  {
    id: "workspace_admin",
    label: "Workspace Admin",
    short: "Workspace",
    mandate: "Owns one workspace: its configuration, members and research runs.",
    permissions: ["module:read", "research:run", "config:write", "member:manage"],
    focus: [
      {
        title: "Configure the workspace",
        detail: "Configuration writes become change requests, never direct edits.",
      },
      {
        title: "Add members",
        detail: "You can assign only the grants you already hold.",
      },
      {
        title: "Run research",
        detail: "Statistics and backtests run without a provider call.",
      },
      {
        title: "No approvals",
        detail: "Decision rights stay with tenant owners and tenant admins.",
      },
    ],
    kpis: ["modules", "exports", "seams", "permissions"],
  },
  {
    id: "workspace_member",
    label: "Workspace Member",
    short: "Member",
    mandate: "Builds and researches inside a workspace, with paper trading only.",
    permissions: ["module:read", "research:run", "paper:submit"],
    focus: [
      {
        title: "Run the workbenches",
        detail: "Indicators, statistics, backtests and risk evaluation are open to you.",
      },
      {
        title: "Trade on paper",
        detail: "Simulated fills are the only order path a member holds; live is refused.",
      },
      {
        title: "Read the evidence",
        detail: "Every module states its self-check result and provider seams.",
      },
      {
        title: "Request, do not configure",
        detail: "Configuration writes and membership changes need an administrator.",
      },
    ],
    kpis: ["modules", "checks", "exports", "permissions"],
  },
  {
    id: "workspace_viewer",
    label: "Workspace Viewer",
    short: "Viewer",
    mandate: "Read-only visibility: registry, evidence and dashboards, nothing else.",
    permissions: ["module:read"],
    focus: [
      {
        title: "Read the registry",
        detail: "All 24 modules and their evidence are readable at this role.",
      },
      {
        title: "Read the dashboards",
        detail: "Delivery and health views are available; no action is offered.",
      },
      {
        title: "Nothing mutates",
        detail: "No workbench, approval, configuration or demo control is granted.",
      },
      {
        title: "Ask for more",
        detail: "A workspace administrator can grant research or paper access.",
      },
    ],
    kpis: ["modules", "checks", "remaining", "permissions"],
  },
]);

export const DEFAULT_ROLE_ID = "tenant_owner";

export function roleById(id: string): UserRole | null {
  return USER_ROLES.find((role) => role.id === id) ?? null;
}

export function destinationsFor(role: UserRole): readonly Destination[] {
  return DESTINATIONS.filter((destination) => role.permissions.includes(destination.permission));
}

export function destinationById(id: DestinationId): Destination | null {
  return DESTINATIONS.find((destination) => destination.id === id) ?? null;
}

export function permissionCount(role: UserRole): number {
  return role.permissions.length;
}
