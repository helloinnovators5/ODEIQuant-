import { apiRequest } from "./api";
import type { ModuleStatus } from "../data/modules";

export type ServiceHealth = "unknown" | "healthy" | "degraded" | "unhealthy";
export type SyncState = "not-synced" | "queued" | "synced" | "drifted" | "failed";
export type OperationState =
  | "queued"
  | "awaiting-approval"
  | "running"
  | "succeeded"
  | "failed"
  | "rejected"
  | "approved"
  | "cancelled";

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
  try {
    const health = await apiRequest<{ status: string }>("/v1/health");
    if (health.status !== "ok") return { health: "unavailable", readiness: "unavailable" };
  } catch {
    return { health: "unavailable", readiness: "unavailable" };
  }

  try {
    const readiness = await apiRequest<{ status: string }>("/v1/ready");
    return readiness.status === "ready"
      ? { health: "healthy", readiness: "ready" }
      : { health: "healthy", readiness: "unavailable" };
  } catch (error) {
    const status =
      typeof error === "object" && error !== null && "status" in error
        ? (error as { status?: unknown }).status
        : null;
    return {
      health: "healthy",
      readiness: status === 503 ? "not-ready" : "unavailable",
    };
  }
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
  state: "ready" | "hidden" | "disabled" | "seeding" | "resetting" | "removing" | "failed";
  createdAt?: string;
}

export interface DemoDataSnapshot {
  enabled: boolean;
  visible: boolean;
  datasets: DemoDataset[];
}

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
      datasetId?: string;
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
