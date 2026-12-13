import { InMemoryWebStorage, UserManager, WebStorageStateStore, type User } from "oidc-client-ts";
import { ApiError, apiRequest, setApiAccessTokenProvider } from "./api";

export interface IdentityConfiguration {
  authority: string;
  clientId: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
  acrValues?: string;
  resource?: string;
}

type IdentityEnvironment = Record<string, string | undefined>;

function trustedHttpsUrl(value: string, label: string, expectedOrigin?: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be an absolute URL.`);
  }

  const localHttp =
    parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (
    (parsed.protocol !== "https:" && !localHttp) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (expectedOrigin !== undefined && parsed.origin !== expectedOrigin)
  ) {
    throw new Error(`${label} must be a trusted HTTPS URL on the application origin.`);
  }
  return parsed;
}

/** Public SPA settings that administrator sign-in reads. None of them is a secret. */
export type IdentitySettingKey =
  | "VITE_OIDC_AUTHORITY"
  | "VITE_OIDC_CLIENT_ID"
  | "VITE_OIDC_REDIRECT_URI"
  | "VITE_OIDC_POST_LOGOUT_REDIRECT_URI"
  | "VITE_OIDC_ACR_VALUES"
  | "VITE_OIDC_RESOURCE";

/** Settings without which a sign-in attempt cannot even start. */
export const REQUIRED_IDENTITY_SETTINGS = [
  "VITE_OIDC_AUTHORITY",
  "VITE_OIDC_CLIENT_ID",
  "VITE_OIDC_REDIRECT_URI",
  "VITE_OIDC_POST_LOGOUT_REDIRECT_URI",
] as const;

export interface IdentityConfigurationInspection {
  configuration: IdentityConfiguration | null;
  /** Required settings that are still empty. Always empty when a configuration is returned. */
  missing: IdentitySettingKey[];
  /** Why the supplied values were rejected; null when they are absent or valid. */
  error: string | null;
}

/**
 * Resolve the public OIDC SPA settings without throwing, so the admin shell can name the
 * setting that is missing instead of only reporting that sign-in is unavailable.
 */
export function inspectIdentityConfiguration(
  env: IdentityEnvironment,
  applicationOrigin: string,
): IdentityConfigurationInspection {
  const authority = env.VITE_OIDC_AUTHORITY?.trim() ?? "";
  const clientId = env.VITE_OIDC_CLIENT_ID?.trim() ?? "";
  const redirectUri = env.VITE_OIDC_REDIRECT_URI?.trim() ?? "";
  const postLogoutRedirectUri = env.VITE_OIDC_POST_LOGOUT_REDIRECT_URI?.trim() ?? "";
  const acrValues = env.VITE_OIDC_ACR_VALUES?.trim() ?? "";
  const resource = env.VITE_OIDC_RESOURCE?.trim() ?? "";
  const missing: IdentitySettingKey[] = REQUIRED_IDENTITY_SETTINGS.filter((key) => !env[key]?.trim());

  if (![authority, clientId, redirectUri, postLogoutRedirectUri, acrValues, resource].some(Boolean)) {
    return { configuration: null, missing, error: null };
  }
  if (missing.length > 0) {
    return {
      configuration: null,
      missing,
      error: `OIDC authority, client ID, sign-in redirect and sign-out redirect must all be configured. Missing: ${missing.join(", ")}.`,
    };
  }

  try {
    if (clientId.length > 256 || /[\u0000-\u001f]/.test(clientId)) {
      throw new Error("OIDC client ID is invalid.");
    }
    if (acrValues.length > 512 || /[\u0000-\u001f]/.test(acrValues)) {
      throw new Error("OIDC ACR values are invalid.");
    }
    if (resource.length > 512 || /[\u0000-\u0020]/.test(resource)) {
      throw new Error("OIDC resource is invalid.");
    }

    const authorityUrl = trustedHttpsUrl(authority, "OIDC authority");
    const redirectUrl = trustedHttpsUrl(redirectUri, "OIDC redirect URI", applicationOrigin);
    const logoutUrl = trustedHttpsUrl(
      postLogoutRedirectUri,
      "OIDC post-logout redirect URI",
      applicationOrigin,
    );

    if (redirectUrl.origin !== logoutUrl.origin) {
      throw new Error("OIDC sign-in and sign-out redirects must share the application origin.");
    }

    return {
      configuration: {
        authority: authorityUrl.href.replace(/\/$/, ""),
        clientId,
        redirectUri: redirectUrl.href,
        postLogoutRedirectUri: logoutUrl.href,
        ...(acrValues ? { acrValues } : {}),
        ...(resource ? { resource } : {}),
      },
      missing: [],
      error: null,
    };
  } catch (error) {
    return {
      configuration: null,
      missing: [],
      error: error instanceof Error ? error.message : "OIDC configuration is invalid.",
    };
  }
}

/**
 * Read public OIDC SPA settings. Client IDs and issuer URLs are public protocol
 * metadata; no client secret is accepted or embedded in the browser bundle.
 */
export function readIdentityConfiguration(
  env: IdentityEnvironment,
  applicationOrigin: string,
): IdentityConfiguration | null {
  const { configuration, error } = inspectIdentityConfiguration(env, applicationOrigin);
  if (error) throw new Error(error);
  return configuration;
}

export function createIdentityClient(configuration: IdentityConfiguration, browser: Window = window) {
  const userManager = new UserManager({
    authority: configuration.authority,
    client_id: configuration.clientId,
    redirect_uri: configuration.redirectUri,
    post_logout_redirect_uri: configuration.postLogoutRedirectUri,
    response_type: "code",
    scope: "openid profile email",
    ...(configuration.acrValues ? { acr_values: configuration.acrValues } : {}),
    ...(configuration.resource ? { resource: configuration.resource } : {}),
    automaticSilentRenew: false,
    monitorSession: false,
    loadUserInfo: false,
    revokeTokensOnSignout: true,
    // OIDC transaction state survives the top-level redirect only for this tab.
    stateStore: new WebStorageStateStore({ store: browser.sessionStorage }),
    // Access and ID tokens remain in memory and are discarded on page reload.
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
  });

  let initialization: Promise<User | null> | null = null;

  async function getAccessToken(): Promise<string | null> {
    const user = await userManager.getUser();
    if (
      !user ||
      user.expired ||
      user.token_type?.toLowerCase() !== "bearer" ||
      typeof user.access_token !== "string" ||
      user.access_token.length === 0
    ) {
      return null;
    }
    return user.access_token;
  }

  return {
    initialize(): Promise<User | null> {
      if (!initialization) {
        initialization = (async () => {
          const currentUrl = new URL(browser.location.href);
          const isAuthorizationResponse =
            currentUrl.searchParams.has("code") || currentUrl.searchParams.has("error");
          try {
            if (isAuthorizationResponse) await userManager.signinCallback(currentUrl.href);
            const user = await userManager.getUser();
            setApiAccessTokenProvider(getAccessToken);
            return user && !user.expired ? user : null;
          } finally {
            if (isAuthorizationResponse) {
              const callbackUrl = new URL(configuration.redirectUri);
              browser.history.replaceState(
                null,
                browser.document.title,
                `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`,
              );
            }
          }
        })();
      }
      return initialization;
    },

    async signIn(): Promise<void> {
      await userManager.signinRedirect({
        ...(configuration.acrValues ? { acr_values: configuration.acrValues } : {}),
        ...(configuration.resource ? { resource: configuration.resource } : {}),
      });
    },

    async signOut(): Promise<void> {
      setApiAccessTokenProvider(null);
      await userManager.signoutRedirect();
    },

    getAccessToken,
  };
}

export interface ServerSessionStatus {
  authenticated: boolean;
  loginAvailable: boolean;
  selectedWorkspaceId: string | null;
}

export interface ServerSessionUser {
  profile: {
    name: string;
    sub: string;
    email?: string;
    preferred_username?: string;
  };
  selectedWorkspaceId: string | null;
}

type ServerSessionRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export interface ServerSessionIdentityOptions {
  request?: ServerSessionRequest;
  redirect?: (path: string) => void;
}

/**
 * The browser relies on the server-managed, HttpOnly administrator session. OIDC tokens and
 * client secrets never need to be persisted in the SPA; the server owns the authorization-code
 * callback, session cookie, CSRF token and logout lifecycle.
 */
export function createServerSessionIdentityClient(options: ServerSessionIdentityOptions = {}) {
  const request = options.request ?? apiRequest;
  const redirect = options.redirect ?? ((path: string) => window.location.assign(path));
  let loginAvailable: boolean | null = null;
  let initialization: Promise<ServerSessionUser | null> | null = null;

  async function getSessionStatus(): Promise<ServerSessionStatus> {
    const status = await request<ServerSessionStatus>("/v1/auth/session");
    loginAvailable = status.loginAvailable;
    return status;
  }

  function initialize(): Promise<ServerSessionUser | null> {
    if (!initialization) {
      setApiAccessTokenProvider(null);
      initialization = (async () => {
        const status = await getSessionStatus();
        if (!status.authenticated) return null;
        return {
          profile: { name: "Administrator", sub: "server-session" },
          selectedWorkspaceId: status.selectedWorkspaceId,
        };
      })();
    }
    return initialization;
  }

  return {
    get loginAvailable(): boolean | null {
      return loginAvailable;
    },

    initialize,

    refresh(): Promise<ServerSessionUser | null> {
      initialization = null;
      return initialize();
    },

    async signIn(): Promise<void> {
      const status = await getSessionStatus();
      if (!status.loginAvailable) {
        throw new Error("Server-managed OIDC sign-in is not configured.");
      }
      redirect("/v1/auth/oidc/start");
    },

    async signOut(): Promise<void> {
      try {
        await request("/v1/auth/logout", { method: "POST" });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      setApiAccessTokenProvider(null);
      redirect("/");
    },

    async getAccessToken(): Promise<string | null> {
      return null;
    },
  };
}
