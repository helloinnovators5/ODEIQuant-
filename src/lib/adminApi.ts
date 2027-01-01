import { apiRequest } from "./api";
import type { ModuleStatus } from "../data/modules";

export type ServiceHealth = "unknown" | "healthy" | "degraded" | "unhealthy";
export type SyncState = "not-synced" | "queued" | "synced" | "drifted" | "failed";
export type OperationState =
  "queued" | "awaiting-approval" | "running" | "succeeded" | "failed" | "rejected" | "approved" | "cancelled";

export interface DashboardSnapshot {
  totalModules: number;
  verifiedBuilt: number;
  remaining: number;
  completionPercent: number;
  generatedAt: string;
  source: "authoritative-registry";
}

export interface PlatformHealthSnapshot {
  health: "healthy" | "unavailable";
  readiness: "ready" | "not-ready" | "unavailable";
}

/**
 * Liveness and readiness are deliberately separate. A healthy HTTP process can
 * still be unable to serve administrative work when its dependencies are down.
 */
export async function getPlatformHealth(): Promise<PlatformHealthSnapshot> {
  // Probe liveness and readiness concurrently: a healthy process should not make the shell
  // wait for two serial network deadlines before it can display dependency readiness.
  // Readiness errors are normalized immediately so a failed liveness probe can return early
  // without leaving an unhandled rejection behind.
  const healthPromise = apiRequest<{ status: string }>("/v1/health").then(
    (health) => health.status === "ok",
    () => false,
  );
  const readinessPromise = apiRequest<{ status: string }>("/v1/ready")
    .then((readiness): PlatformHealthSnapshot["readiness"] =>
      readiness.status === "ready" ? "ready" : "unavailable",
    )
    .catch((error): PlatformHealthSnapshot["readiness"] => {
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? (error as { status?: unknown }).status
          : null;
      return status === 503 ? "not-ready" : "unavailable";
    });

  if (!(await healthPromise)) {
    return { health: "unavailable", readiness: "unavailable" };
  }

  return { health: "healthy", readiness: await readinessPromise };
}

export interface ModuleEvidence {
  kind: string;
  reference: string;
  recordedAt: string;
}

export interface AdminModule {
  id: `OQ-${string}`;
  name: string;
  status: ModuleStatus;
  owner?: string;
  health?: ServiceHealth;
  evidence?: ModuleEvidence[];
}

export interface EnvironmentVariableMetadata {
  name: string;
  classification: "public" | "internal" | "confidential" | "secret";
  owner?: string;
  scope: string;
  environment: "development" | "preview" | "production";
  /** Opaque server-side reference; never a plaintext secret. */
  secretReference: string;
  targets: string[];
  syncState: SyncState;
  lastSyncedAt?: string;
}

export interface DemoDataset {
  id: string;
  scopeId: string;
  synthetic: true;
  providerKey: string;
  supportedActions: readonly ("seed" | "reset" | "remove")[];
  state: "ready" | "hidden" | "disabled" | "seeding" | "resetting" | "removing" | "failed";
  createdAt?: string;
}

export interface DemoDataSnapshot {
  enabled: boolean;
  visible: boolean;
  datasets: DemoDataset[];
}

export interface AdminPermissionSnapshot {
  permissionKeys: string[];
}

export const getAdminPermissions = () => apiRequest<AdminPermissionSnapshot>("/v1/admin/permissions");

export interface AdminWorkspace {
  tenantId: string;
  tenantName: string;
  workspaceId: string;
  workspaceName: string;
  membershipId: string;
  role: string;
}

export interface WorkspaceDiscoverySnapshot {
  items: AdminWorkspace[];
  selectedWorkspaceId: string | null;
  selectedWorkspaceRole: string | null;
  hasMore: boolean;
  nextCursor: string | null;
}

export const getAdminWorkspaces = (cursor?: string) => {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return apiRequest<WorkspaceDiscoverySnapshot>(`/v1/auth/workspaces${query}`);
};

export interface WorkspaceInvitation {
  invitationId: string;
  email: string;
  role: "workspace_admin" | "workspace_member" | "workspace_viewer";
  status: "pending" | "accepted" | "revoked" | "expired";
  createdAt?: string;
  expiresAt: string;
  deliveryState: "not_configured" | "queued" | "sent" | "failed";
}

export interface CreatedWorkspaceInvitation extends Omit<WorkspaceInvitation, "status" | "createdAt"> {
  invitationToken: string;
}

export const getWorkspaceInvitations = () =>
  apiRequest<{ items: WorkspaceInvitation[] }>("/v1/auth/workspace-invitations");

export const createWorkspaceInvitation = (input: {
  email: string;
  role: WorkspaceInvitation["role"];
  expiresInSeconds?: number;
}) =>
  apiRequest<CreatedWorkspaceInvitation>("/v1/auth/workspace-invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

export const revokeWorkspaceInvitation = (invitationId: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(invitationId)) {
    throw new Error("The workspace invitation identifier is invalid.");
  }
  return apiRequest<{ revoked: boolean }>(`/v1/auth/workspace-invitations/${invitationId}`, {
    method: "DELETE",
  });
};

export interface ChangeRequestSummary {
  id: string;
  requesterId: string;
  operation: string;
  targetReference: string;
  requestFingerprint: string;
  changeReason: string;
  state: "awaiting-approval" | "approved" | "rejected" | "cancelled" | "completed" | "failed";
  createdAt: string;
  updatedAt: string;
  approvalCount: number;
  latestDecision?: "approved" | "rejected";
}

export interface AdminOperation {
  operationId: string;
  state: OperationState;
  acceptedAt: string;
  auditEventId?: string;
}

export interface SyncRequest {
  targetId: string;
  environment: "development" | "preview";
  variableReferences: string[];
  changeReason: string;
}

export interface ConfigurationVariableChangeRequest {
  variableName: string;
  classification: EnvironmentVariableMetadata["classification"];
  scope: string;
  environment: EnvironmentVariableMetadata["environment"];
  secretReference: string;
  changeReason: string;
}

export type DemoDataAction = "enable" | "disable" | "show" | "hide" | "seed" | "reset" | "remove";

type DemoDataOperationRequest =
  | {
      action: "remove";
      scopeId: string;
      datasetId: string;
      confirmation: string;
      changeReason: string;
    }
  | {
      action: Exclude<DemoDataAction, "remove">;
      scopeId: string;
      datasetId: string;
      changeReason: string;
    };

function requireIdempotencyKey(key: string): string {
  if (key.trim().length < 16 || key.length > 128) {
    throw new Error("An idempotency key between 16 and 128 characters is required.");
  }
  return key;
}

/** Read-only MAD data comes from the authenticated administrative API. */
export const getDashboardSnapshot = () => apiRequest<DashboardSnapshot>("/v1/admin/dashboard");

export const getAdminModules = (filters: { status?: ModuleStatus; q?: string } = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q.slice(0, 120));
  const query = params.size ? `?${params.toString()}` : "";
  return apiRequest<{ items: AdminModule[]; total: number }>(`/v1/admin/modules${query}`);
};

/** Metadata only. The server contract explicitly forbids returning secret values. */
export const getEnvironmentVariableMetadata = () =>
  apiRequest<{ items: EnvironmentVariableMetadata[] }>("/v1/admin/configuration/variables");

export const getDemoDataSnapshot = () => apiRequest<DemoDataSnapshot>("/v1/admin/demo-data");

export const getChangeRequests = (state?: ChangeRequestSummary["state"]) => {
  const query = state ? `?state=${encodeURIComponent(state)}` : "";
  return apiRequest<{ items: ChangeRequestSummary[] }>(`/v1/admin/change-requests${query}`);
};

/**
 * Requests are queued by the server; this browser client never receives or
 * transmits plaintext secret values. Server-side authorization and approval
 * remain mandatory and are not replaced by this client-side validation.
 */
export const requestConfigurationVariableChange = (
  request: ConfigurationVariableChangeRequest,
  idempotencyKey: string,
) => {
  if (request.changeReason.trim().length < 10) {
    throw new Error("A change reason of at least 10 characters is required.");
  }
  if (!/^[A-Z][A-Z0-9_]{1,127}$/.test(request.variableName)) {
    throw new Error("Variable names must use uppercase letters, numbers and underscores.");
  }
  if (!/^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/.test(request.secretReference)) {
    throw new Error("Only an opaque secret-manager reference is accepted.");
  }
  return apiRequest<AdminOperation>("/v1/admin/configuration/variable-requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": requireIdempotencyKey(idempotencyKey),
    },
    body: JSON.stringify(request),
  });
};

export const requestVercelConfigurationSync = (request: SyncRequest, idempotencyKey: string) => {
  if (request.changeReason.trim().length < 10) {
    throw new Error("A change reason of at least 10 characters is required.");
  }
  return apiRequest<AdminOperation>("/v1/admin/configuration/sync-requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": requireIdempotencyKey(idempotencyKey),
    },
    body: JSON.stringify(request),
  });
};

export const requestDemoDataOperation = (request: DemoDataOperationRequest, idempotencyKey: string) => {
  if (request.changeReason.trim().length < 10) {
    throw new Error("A change reason of at least 10 characters is required.");
  }
  if (request.action === "remove" && request.confirmation !== `REMOVE ${request.datasetId}`) {
    throw new Error("Dataset removal requires the exact confirmation phrase.");
  }
  return apiRequest<AdminOperation>("/v1/admin/demo-data/operations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": requireIdempotencyKey(idempotencyKey),
    },
    body: JSON.stringify(request),
  });
};

export interface DeveloperApiKey {
  id: string;
  prefix: string;
  environment: "sandbox" | "production";
  tenantId: string;
  workspaceId: string;
  scopes: string[];
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdBy: string;
}

export interface DeveloperApiKeyIssue {
  key: DeveloperApiKey;
  /** Returned once by issue/rotate. The UI must never persist this value. */
  secret: string;
}

export interface WooCommerceStore {
  id: string;
  tenantId: string;
  workspaceId: string;
  storeUrl: string;
  consumerKeyReference: string;
  consumerSecretReference: string;
  webhookSecretReference: string;
  status: "active" | "suspended" | "disconnected";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/** Tenant/workspace-scoped Developer Platform API-key inventory. */
export const getDeveloperApiKeys = () =>
  apiRequest<{ items: DeveloperApiKey[] }>("/v1/admin/developer-api-keys");

export const issueDeveloperApiKey = async (input: {
  environment: DeveloperApiKey["environment"];
  scopes: string[];
  expiresAt: string | null;
}) => {
  const response = await apiRequest<{ item: DeveloperApiKeyIssue }>("/v1/admin/developer-api-keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return response.item;
};

export const rotateDeveloperApiKey = async (keyId: string) => {
  if (!CHANGE_REQUEST_UUID.test(keyId)) throw new Error("The API-key identifier is invalid.");
  const response = await apiRequest<{ item: DeveloperApiKeyIssue }>(
    `/v1/admin/developer-api-keys/${keyId}/rotate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    },
  );
  return response.item;
};

export const revokeDeveloperApiKey = (keyId: string) => {
  if (!CHANGE_REQUEST_UUID.test(keyId)) throw new Error("The API-key identifier is invalid.");
  return apiRequest<{ item: { revoked: boolean } }>(`/v1/admin/developer-api-keys/${keyId}/revoke`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
};

/** WooCommerce registration accepts secret-manager references only, never raw credentials. */
export const getWooCommerceStores = () =>
  apiRequest<{ items: WooCommerceStore[] }>("/v1/admin/woocommerce/stores");

export const registerWooCommerceStore = (input: {
  storeUrl: string;
  consumerKeyReference: string;
  consumerSecretReference: string;
  webhookSecretReference: string;
}) =>
  apiRequest<{ item: WooCommerceStore }>("/v1/admin/woocommerce/stores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => response.item);

export const setWooCommerceStoreStatus = (
  storeId: string,
  status: Extract<WooCommerceStore["status"], "active" | "suspended">,
) => {
  if (!CHANGE_REQUEST_UUID.test(storeId)) throw new Error("The WooCommerce store identifier is invalid.");
  return apiRequest<{ item: WooCommerceStore }>(`/v1/admin/woocommerce/stores/${storeId}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  }).then((response) => response.item);
};

const CHANGE_REQUEST_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CreateChangeRequestInput {
  operation: string;
  targetReference: string;
  changeReason: string;
  payload: Record<string, unknown>;
}

/** Submit a governed change request; the server remains authoritative for identity and policy. */
export async function createChangeRequest(input: CreateChangeRequestInput): Promise<void> {
  if (!/^[a-z][a-z0-9._:-]{1,127}$/.test(input.operation)) {
    throw new Error("Use a valid operation identifier.");
  }
  if (!input.targetReference.trim() || input.targetReference.length > 500) {
    throw new Error("A valid target reference is required.");
  }
  if (input.changeReason.trim().length < 10 || input.changeReason.length > 500) {
    throw new Error("A change reason of 10 to 500 characters is required.");
  }
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) {
    throw new Error("The request payload must be a JSON object.");
  }
  const idempotencyKey = globalThis.crypto?.randomUUID?.();
  if (!idempotencyKey) throw new Error("A secure idempotency key could not be generated in this browser.");
  await apiRequest("/v1/admin/change-requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": requireIdempotencyKey(idempotencyKey),
    },
    body: JSON.stringify({ ...input, idempotencyKey }),
  });
}

/** Record an independent approval/rejection decision through the audited server route. */
export async function decideChangeRequest(
  requestId: string,
  decision: "approved" | "rejected",
  reason: string,
): Promise<void> {
  if (!CHANGE_REQUEST_UUID.test(requestId)) throw new Error("The change-request identifier is invalid.");
  if (!reason.trim() || reason.length > 500)
    throw new Error("A decision reason is required (maximum 500 characters).");
  await apiRequest(`/v1/admin/change-requests/${requestId}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision, reason }),
  });
}

/** Cancel a request through the server-side requester/ownership policy. */
export async function cancelChangeRequest(requestId: string, reason: string): Promise<void> {
  if (!CHANGE_REQUEST_UUID.test(requestId)) throw new Error("The change-request identifier is invalid.");
  if (!reason.trim() || reason.length > 500)
    throw new Error("A cancellation reason is required (maximum 500 characters).");
  await apiRequest(`/v1/admin/change-requests/${requestId}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
}

export interface NoticeFeedItem {
  id: string;
  title: string;
  body: string;
  summary: string;
  category: string;
  pinned: boolean;
  requiresAcknowledgement: boolean;
  publishedAt: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface NoticeNotificationItem {
  id: string;
  noticeId: string;
  title: string;
  summary: string;
  category: string;
  requiresAcknowledgement: boolean;
  pinned: boolean;
  publishedAt: string | null;
  createdAt: string;
  readAt: string | null;
}

const NOTICE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CreateNoticeInput {
  title: string;
  body: string;
  summary?: string;
  category?: string;
  pinned?: boolean;
  requiresAcknowledgement?: boolean;
  publishAt?: string | null;
  expiresAt?: string | null;
}

/** Create a workspace-scoped notice through the authenticated, permission-checked admin API. */
export const createNotice = (input: CreateNoticeInput) => {
  if (typeof input.title !== "string" || input.title.trim().length < 1 || input.title.length > 180) {
    throw new Error("Notice title must contain 1 to 180 characters.");
  }
  if (typeof input.body !== "string" || input.body.trim().length < 1 || input.body.length > 20_000) {
    throw new Error("Notice body must contain 1 to 20000 characters.");
  }
  if (input.summary !== undefined && (typeof input.summary !== "string" || input.summary.length > 500)) {
    throw new Error("Notice summary must be at most 500 characters.");
  }
  if (
    input.category !== undefined &&
    (typeof input.category !== "string" || input.category.trim().length < 1 || input.category.length > 64)
  ) {
    throw new Error("Notice category must contain 1 to 64 characters.");
  }
  for (const field of ["publishAt", "expiresAt"] as const) {
    if (input[field] != null && !Number.isFinite(new Date(input[field] as string).getTime())) {
      throw new Error(`Notice ${field} must be a valid date.`);
    }
  }
  if (input.publishAt && input.expiresAt && new Date(input.expiresAt) <= new Date(input.publishAt)) {
    throw new Error("Notice expiry must be later than its publication time.");
  }
  return apiRequest<{ item: { id: string; status: string } }>("/v1/admin/notices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
};

export const publishNotice = (noticeId: string) => {
  if (!NOTICE_UUID.test(noticeId)) throw new Error("The notice identifier is invalid.");
  return apiRequest<{ item: { published: boolean; notice?: NoticeFeedItem } }>(
    `/v1/admin/notices/${noticeId}/publish`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
  );
};

export interface NoticeDraftItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  status: "draft" | "scheduled";
  publishAt: string | null;
  expiresAt: string | null;
  updatedAt: string;
}

export const getNoticeDrafts = (limit = 50) => {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Notice draft limit must be between 1 and 100.");
  }
  return apiRequest<{ items: NoticeDraftItem[] }>(`/v1/admin/notices/drafts?limit=${limit}`);
};

/** Read the authenticated workspace Notice Board feed and its durable inbox. */
export const getNoticeFeed = (limit = 100, search = "") => {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
    throw new Error("Notice feed limit must be between 1 and 200.");
  }
  if (typeof search !== "string" || search.length > 120 || search.trim() !== search) {
    throw new Error("Notice search must be a trimmed string of at most 120 characters.");
  }
  const query = new URLSearchParams({ limit: String(limit) });
  if (search) query.set("q", search);
  return apiRequest<{ items: NoticeFeedItem[] }>(`/v1/admin/notices?${query.toString()}`);
};

export const getNoticeNotifications = (limit = 50) => {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Notice notification limit must be between 1 and 100.");
  }
  return apiRequest<{ items: NoticeNotificationItem[] }>(`/v1/admin/notice-notifications?limit=${limit}`);
};

export const markNoticeNotificationRead = (notificationId: string) => {
  if (!NOTICE_UUID.test(notificationId)) throw new Error("The notice notification identifier is invalid.");
  return apiRequest<{ item: { markedRead: boolean; notificationId: string; readAt: string | null } }>(
    `/v1/admin/notice-notifications/${notificationId}/read`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
  );
};

export const acknowledgeNotice = (noticeId: string) => {
  if (!NOTICE_UUID.test(noticeId)) throw new Error("The notice identifier is invalid.");
  return apiRequest<{ item: { acknowledged: boolean; noticeId: string; acknowledgedAt: string | null } }>(
    `/v1/admin/notices/${noticeId}/acknowledgement`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
  );
};
