import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  manager: {
    getUser: vi.fn(),
    signinCallback: vi.fn(),
    signinRedirect: vi.fn(),
    signoutRedirect: vi.fn(),
  },
  settings: null as Record<string, unknown> | null,
  stateStoreOptions: null as Record<string, unknown> | null,
  userStoreOptions: null as Record<string, unknown> | null,
  setTokenProvider: vi.fn(),
}));

vi.mock("oidc-client-ts", () => ({
  UserManager: vi.fn(function (settings: Record<string, unknown>) {
    mocks.settings = settings;
    return mocks.manager;
  }),
  WebStorageStateStore: vi.fn(function (options: Record<string, unknown>) {
    if (mocks.stateStoreOptions === null) mocks.stateStoreOptions = options;
    else mocks.userStoreOptions = options;
    return {};
  }),
  InMemoryWebStorage: vi.fn(function () {
    return {};
  }),
}));

vi.mock("./api", () => ({
  setApiAccessTokenProvider: mocks.setTokenProvider,
}));

import { createIdentityClient, type IdentityConfiguration } from "./identity";

const configuration: IdentityConfiguration = {
  authority: "https://identity.odeiquant.example/issuer",
  clientId: "odei-quant-spa",
  redirectUri: "https://admin.odeiquant.example/auth/callback",
  postLogoutRedirectUri: "https://admin.odeiquant.example/",
  acrValues: "urn:odei:mfa",
  resource: "odei-quant-admin-api",
};

function createBrowser(href = "https://admin.odeiquant.example/") {
  return {
    location: { href },
    sessionStorage: {},
    history: { replaceState: vi.fn() },
    document: { title: "ODEI Quant" },
  } as unknown as Window;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.settings = null;
  mocks.stateStoreOptions = null;
  mocks.userStoreOptions = null;
});

describe("OIDC identity client", () => {
  it("uses authorization code flow, requests MFA/API audience and keeps user tokens in memory", async () => {
    const user = {
      expired: false,
      token_type: "Bearer",
      access_token: "header.payload.signature",
      profile: { sub: "admin-subject" },
    };
    mocks.manager.getUser.mockResolvedValue(user);
    const browser = createBrowser();
    const client = createIdentityClient(configuration, browser);

    await expect(client.initialize()).resolves.toBe(user);
    expect(mocks.settings).toMatchObject({
      response_type: "code",
      scope: "openid profile email",
      acr_values: "urn:odei:mfa",
      resource: "odei-quant-admin-api",
      automaticSilentRenew: false,
      monitorSession: false,
      loadUserInfo: false,
      revokeTokensOnSignout: true,
    });
    expect(mocks.settings?.disablePKCE).not.toBe(true);
    expect(mocks.stateStoreOptions?.store).toBe(browser.sessionStorage);
    expect(mocks.userStoreOptions?.store).toBeDefined();

    const provider = mocks.setTokenProvider.mock.calls.at(-1)?.[0] as () => Promise<string | null>;
    await expect(provider()).resolves.toBe("header.payload.signature");
  });

  it("processes authorization callbacks and removes code/state from the browser URL", async () => {
    const user = {
      expired: false,
      token_type: "Bearer",
      access_token: "header.payload.signature",
      profile: { sub: "admin-subject" },
    };
    mocks.manager.signinCallback.mockResolvedValue(user);
    mocks.manager.getUser.mockResolvedValue(user);
    const browser = createBrowser(
      "https://admin.odeiquant.example/auth/callback?code=one-time-code&state=opaque-state",
    );
    const client = createIdentityClient(configuration, browser);

    await expect(client.initialize()).resolves.toBe(user);
    expect(mocks.manager.signinCallback).toHaveBeenCalledOnce();
    expect(browser.history.replaceState).toHaveBeenCalledWith(null, "ODEI Quant", "/auth/callback");
  });

  it("does not expose expired or missing access tokens to the API client", async () => {
    mocks.manager.getUser.mockResolvedValueOnce(null).mockResolvedValueOnce({
      expired: true,
      token_type: "Bearer",
      access_token: "expired.token.value",
    });
    const client = createIdentityClient(configuration, createBrowser());

    await client.initialize();
    const provider = mocks.setTokenProvider.mock.calls.at(-1)?.[0] as () => Promise<string | null>;
    await expect(provider()).resolves.toBeNull();
  });

  it("does not expose non-Bearer access tokens", async () => {
    mocks.manager.getUser.mockResolvedValue({
      expired: false,
      token_type: "DPoP",
      access_token: "header.payload.signature",
    });
    const client = createIdentityClient(configuration, createBrowser());
    await client.initialize();
    const provider = mocks.setTokenProvider.mock.calls.at(-1)?.[0] as () => Promise<string | null>;
    await expect(provider()).resolves.toBeNull();
  });

  it("requests sign-in with the configured MFA and resource values", async () => {
    const client = createIdentityClient(configuration, createBrowser());
    await client.signIn();
    expect(mocks.manager.signinRedirect).toHaveBeenCalledWith({
      acr_values: "urn:odei:mfa",
      resource: "odei-quant-admin-api",
    });
  });

  it("clears the API token provider before redirecting to sign out", async () => {
    const client = createIdentityClient(configuration, createBrowser());
    await client.signOut();
    expect(mocks.setTokenProvider).toHaveBeenCalledWith(null);
    expect(mocks.manager.signoutRedirect).toHaveBeenCalledOnce();
  });
});
