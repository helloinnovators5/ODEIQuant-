import { readAdminSessionCookie } from "./admin-session-cookies.mjs";

const CSRF_HEADER = "x-odei-csrf-token";
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Compose the opaque-cookie parser and PostgreSQL session repository into a
 * request security adapter. This adapter does not issue sessions or CSRF
 * tokens; a trusted login callback must do that before browser use.
 */
export function createAdminSessionRequestSecurity({
  sessionService,
  workspaceSelectionService,
  allowedOrigins = [],
} = {}) {
  if (
    typeof sessionService?.getSession !== "function" ||
    typeof sessionService?.verifyCsrfToken !== "function"
  ) {
    throw new Error("Administrative session lookup and CSRF verification are required.");
  }
  if (
    !Array.isArray(allowedOrigins) ||
    allowedOrigins.length === 0 ||
    allowedOrigins.some((origin) => {
      if (typeof origin !== "string") return true;
      try {
        const parsed = new URL(origin);
        const loopback =
          parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
        return (
          (parsed.protocol !== "https:" && !loopback) ||
          parsed.origin !== origin ||
          parsed.username ||
          parsed.password ||
          parsed.pathname !== "/" ||
          parsed.search ||
          parsed.hash
        );
      } catch {
        return true;
      }
    })
  ) {
    throw new Error("Administrative session security requires exact trusted origins.");
  }

  const origins = new Set(allowedOrigins);
  const principals = new WeakMap();
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  async function authenticate(request) {
    const sessionId = readAdminSessionCookie(request?.headers?.cookie);
    if (!sessionId) return null;
    let session;
    try {
      session = await sessionService.getSession(sessionId);
    } catch {
      throw new Error("Administrative session authentication is unavailable.");
    }
    if (
      !session ||
      typeof session.adminUserId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.adminUserId) ||
      typeof session.subject !== "string" ||
      session.subject.length < 1 ||
      session.subject.length > 255 ||
      /[\u0000-\u001f\u007f]/.test(session.subject) ||
      typeof session.issuer !== "string" ||
      session.issuer.length < 1 ||
      session.issuer.length > 500 ||
      /[\u0000-\u0020\u007f]/.test(session.issuer) ||
      typeof session.mfaContext !== "string" ||
      session.mfaContext.length < 1 ||
      session.mfaContext.length > 256 ||
      /[\u0000-\u001f\u007f]/.test(session.mfaContext) ||
      !Number.isSafeInteger(session.authTime) ||
      session.authTime < 1 ||
      session.authTime > Math.floor(Date.now() / 1000) + 30 ||
      (session.selectedWorkspaceId !== null &&
        session.selectedWorkspaceId !== undefined &&
        (typeof session.selectedWorkspaceId !== "string" || !UUID.test(session.selectedWorkspaceId)))
    )
      return null;

    let issuerUrl;
    try {
      issuerUrl = new URL(session.issuer);
    } catch {
      return null;
    }
    if (
      issuerUrl.protocol !== "https:" ||
      issuerUrl.username ||
      issuerUrl.password ||
      issuerUrl.search ||
      issuerUrl.hash
    )
      return null;

    const principal = Object.freeze({
      adminUserId: session.adminUserId,
      subject: session.subject,
      issuer: session.issuer,
      authTime: session.authTime,
      mfaContext: session.mfaContext,
      selectedWorkspaceId: session.selectedWorkspaceId ?? null,
    });
    principals.set(principal, Object.freeze({ sessionId, adminUserId: session.adminUserId }));
    return principal;
  }

  async function verifyMutationCsrf(request, principal) {
    const binding = principal && typeof principal === "object" ? principals.get(principal) : undefined;
    const sessionId = binding?.sessionId;
    if (!sessionId || !["POST", "PUT", "PATCH", "DELETE"].includes(request?.method)) return false;

    const origin = request.headers?.origin;
    if (typeof origin !== "string" || !origins.has(origin)) return false;
    const fetchSite = request.headers?.["sec-fetch-site"];
    if (fetchSite !== undefined && fetchSite !== "same-origin") return false;

    // Node's normalized headers cannot represent duplicate field lines safely;
    // reject non-string values and any token outside canonical base64url shape.
    const csrfToken = request.headers?.[CSRF_HEADER];
    if (typeof csrfToken !== "string" || !TOKEN.test(csrfToken)) return false;
    const decodedCsrfToken = Buffer.from(csrfToken, "base64url");
    if (decodedCsrfToken.length !== 32 || decodedCsrfToken.toString("base64url") !== csrfToken) return false;
    if (readAdminSessionCookie(request.headers?.cookie) !== sessionId) return false;

    try {
      return (await sessionService.verifyCsrfToken(sessionId, csrfToken)) === true;
    } catch {
      throw new Error("Administrative CSRF verification is unavailable.");
    }
  }

  async function revokeCurrentSession(principal) {
    const binding = principal && typeof principal === "object" ? principals.get(principal) : undefined;
    const sessionId = binding?.sessionId;
    if (!sessionId || typeof principal.adminUserId !== "string") return false;
    try {
      return (
        (await sessionService.revokeSession({
          sessionId,
          actorId: binding.adminUserId,
          reason: "administrator_logout",
        })) === true
      );
    } catch {
      throw new Error("Administrative session revocation is unavailable.");
    }
  }

  if (typeof sessionService.revokeSession !== "function") {
    throw new Error("Administrative session revocation is required.");
  }
  async function listWorkspaces(principal, cursor = null) {
    const binding = principal && typeof principal === "object" ? principals.get(principal) : undefined;
    if (
      !binding ||
      typeof workspaceSelectionService?.listWorkspaces !== "function" ||
      (cursor !== null && !UUID.test(cursor ?? ""))
    ) {
      return null;
    }
    try {
      const result = await workspaceSelectionService.listWorkspaces({
        sessionId: binding.sessionId,
        actorId: binding.adminUserId,
        cursor,
      });
      if (
        !result ||
        !Array.isArray(result.items) ||
        result.items.length > 100 ||
        typeof result.hasMore !== "boolean" ||
        (result.nextCursor !== null && !UUID.test(result.nextCursor ?? "")) ||
        (result.hasMore && (!result.nextCursor || result.items.length === 0)) ||
        (!result.hasMore && result.nextCursor !== null) ||
        (result.selectedWorkspaceRole !== null &&
          (principal.selectedWorkspaceId == null ||
            ![
              "tenant_owner",
              "tenant_admin",
              "workspace_admin",
              "workspace_member",
              "workspace_viewer",
            ].includes(result.selectedWorkspaceRole)))
      ) {
        throw new Error("Workspace discovery result is invalid.");
      }
      const items = result.items.map((item) => {
        if (
          !item ||
          !UUID.test(item.tenantId ?? "") ||
          !UUID.test(item.workspaceId ?? "") ||
          !UUID.test(item.membershipId ?? "") ||
          typeof item.tenantName !== "string" ||
          item.tenantName.trim().length < 1 ||
          item.tenantName.length > 160 ||
          typeof item.workspaceName !== "string" ||
          item.workspaceName.trim().length < 1 ||
          item.workspaceName.length > 160 ||
          typeof item.role !== "string" ||
          ![
            "tenant_owner",
            "tenant_admin",
            "workspace_admin",
            "workspace_member",
            "workspace_viewer",
          ].includes(item.role)
        ) {
          throw new Error("Workspace discovery item is invalid.");
        }
        return Object.freeze({
          tenantId: item.tenantId,
          tenantName: item.tenantName,
          workspaceId: item.workspaceId,
          workspaceName: item.workspaceName,
          membershipId: item.membershipId,
          role: item.role,
        });
      });
      return Object.freeze({
        items: Object.freeze(items),
        selectedWorkspaceId: principal.selectedWorkspaceId ?? null,
        selectedWorkspaceRole: result.selectedWorkspaceRole ?? null,
        hasMore: result.hasMore,
        nextCursor: result.nextCursor,
      });
    } catch {
      throw new Error("Administrative workspace discovery is unavailable.");
    }
  }

  async function selectWorkspace(principal, workspaceId) {
    const binding = principal && typeof principal === "object" ? principals.get(principal) : undefined;
    if (
      !binding ||
      typeof workspaceSelectionService?.selectWorkspace !== "function" ||
      typeof workspaceId !== "string" ||
      !UUID.test(workspaceId)
    )
      return null;
    try {
      const selected = await workspaceSelectionService.selectWorkspace({
        sessionId: binding.sessionId,
        actorId: binding.adminUserId,
        workspaceId,
      });
      if (
        !selected ||
        selected.workspaceId !== workspaceId ||
        !UUID.test(selected.tenantId ?? "") ||
        !UUID.test(selected.membershipId ?? "") ||
        typeof selected.role !== "string"
      )
        return null;
      return Object.freeze({
        tenantId: selected.tenantId,
        workspaceId: selected.workspaceId,
        membershipId: selected.membershipId,
        role: selected.role,
      });
    } catch {
      throw new Error("Administrative workspace selection is unavailable.");
    }
  }

  return Object.freeze({
    authenticate,
    verifyMutationCsrf,
    revokeCurrentSession,
    listWorkspaces,
    selectWorkspace,
  });
}
