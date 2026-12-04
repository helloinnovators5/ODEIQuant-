import { describe, expect, it } from "vitest";
import { readIdentityConfiguration } from "./identity";

const appOrigin = "https://admin.odeiquant.example";
const valid = {
  VITE_OIDC_AUTHORITY: "https://identity.odeiquant.example/issuer",
  VITE_OIDC_CLIENT_ID: "odei-quant-spa",
  VITE_OIDC_REDIRECT_URI: "https://admin.odeiquant.example/auth/callback",
  VITE_OIDC_POST_LOGOUT_REDIRECT_URI: "https://admin.odeiquant.example/",
};

describe("OIDC browser configuration", () => {
  it("keeps identity unconfigured when no public OIDC settings are present", () => {
    expect(readIdentityConfiguration({}, appOrigin)).toBeNull();
  });

  it("rejects ACR or resource settings without the core OIDC client settings", () => {
    expect(() => readIdentityConfiguration({
      VITE_OIDC_ACR_VALUES: "urn:odei:mfa",
    }, appOrigin)).toThrow("must all be configured");
    expect(() => readIdentityConfiguration({
      VITE_OIDC_RESOURCE: "odei-quant-admin-api",
    }, appOrigin)).toThrow("must all be configured");
  });

  it("requires all OIDC public settings together", () => {
    expect(() => readIdentityConfiguration({
      VITE_OIDC_AUTHORITY: valid.VITE_OIDC_AUTHORITY,
      VITE_OIDC_CLIENT_ID: valid.VITE_OIDC_CLIENT_ID,
    }, appOrigin)).toThrow("must all be configured");
  });

  it("accepts trusted HTTPS provider and same-origin callback URLs", () => {
    expect(readIdentityConfiguration({
      ...valid,
      VITE_OIDC_ACR_VALUES: "urn:odei:mfa",
      VITE_OIDC_RESOURCE: "odei-quant-admin-api",
    }, appOrigin)).toEqual({
      authority: valid.VITE_OIDC_AUTHORITY,
      clientId: valid.VITE_OIDC_CLIENT_ID,
      redirectUri: valid.VITE_OIDC_REDIRECT_URI,
      postLogoutRedirectUri: valid.VITE_OIDC_POST_LOGOUT_REDIRECT_URI,
      acrValues: "urn:odei:mfa",
      resource: "odei-quant-admin-api",
    });
  });

  it("rejects insecure remote authorities and cross-origin callbacks", () => {
    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_AUTHORITY: "http://identity.odeiquant.example/issuer",
    }, appOrigin)).toThrow("trusted HTTPS URL");

    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_REDIRECT_URI: "https://attacker.example/auth/callback",
    }, appOrigin)).toThrow("application origin");
  });

  it("rejects callback query strings, fragments, credentials and invalid client IDs", () => {
    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_REDIRECT_URI: "https://admin.odeiquant.example/auth/callback?next=https://attacker.example",
    }, appOrigin)).toThrow("trusted HTTPS URL");

    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_CLIENT_ID: "client\nattacker",
    }, appOrigin)).toThrow("client ID is invalid");
  });

  it("rejects malformed OIDC API resource identifiers", () => {
    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_RESOURCE: "invalid resource value",
    }, appOrigin)).toThrow("OIDC resource is invalid");
  });

  it("allows loopback HTTP only for local development", () => {
    expect(readIdentityConfiguration({
      ...valid,
      VITE_OIDC_REDIRECT_URI: "http://localhost:5173/auth/callback",
      VITE_OIDC_POST_LOGOUT_REDIRECT_URI: "http://localhost:5173/",
    }, "http://localhost:5173")?.redirectUri).toBe("http://localhost:5173/auth/callback");

    expect(() => readIdentityConfiguration({
      ...valid,
      VITE_OIDC_REDIRECT_URI: "http://admin.odeiquant.example/auth/callback",
      VITE_OIDC_POST_LOGOUT_REDIRECT_URI: "http://admin.odeiquant.example/",
    }, "http://admin.odeiquant.example")).toThrow("trusted HTTPS URL");
  });
});
