import { beforeAll, describe, expect, it, vi } from "vitest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createOidcAuthorizationCodeClient } from "./oidc-authorization-code-client.mjs";

const issuer = "https://identity.example.test";
const clientId = "odei-admin";
const redirectUri = "https://admin.example.test/v1/auth/oidc/callback";
const tokenEndpoint = "https://identity.example.test/token";
const jwksUri = "https://identity.example.test/jwks";
const subject = "verified-admin-subject";
const adminUserId = "11111111-1111-4111-8111-111111111111";
const nonce = Buffer.alloc(32, 9).toString("base64url");
const codeVerifier = Buffer.alloc(32, 8).toString("base64url");
const secret = "ci-only-client-secret";
let privateKey;
let publicJwk;
let now;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256", { modulusLength: 2048 });
  privateKey = pair.privateKey;
  publicJwk = await exportJWK(pair.publicKey);
  Object.assign(publicJwk, { kid: "oidc-code-test-key", alg: "RS256", use: "sig" });
});

async function signedIdToken(claims = {}) {
  return new SignJWT({
    nonce,
    auth_time: now - 20,
    acr: "urn:odei:mfa",
    amr: ["pwd", "otp"],
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "oidc-code-test-key" })
    .setIssuer(issuer)
    .setAudience(clientId)
    .setSubject(subject)
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .sign(privateKey);
}

function jsonResponse(value, contentType = "application/json") {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "content-type": contentType },
  });
}

async function createClient(options = {}) {
  const {
    claims = {},
    tokenResponse,
    poolRows = [{ id: adminUserId }],
    secretProvider,
    fetchOverrides = {},
    requiredAmr = ["pwd", "otp"],
    resolveAdminUser,
    allowUnmappedIdentity = false,
  } = options;
  const requiredAcr = Object.hasOwn(options, "requiredAcr") ? options.requiredAcr : "urn:odei:mfa";
  const idToken = await signedIdToken(claims);
  const requests = [];
  const fetchImpl = vi.fn(async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url) === tokenEndpoint) {
      return (
        fetchOverrides.tokenResponse ??
        jsonResponse(tokenResponse ?? { id_token: idToken, access_token: "never-return-this" })
      );
    }
    if (String(url) === jwksUri) {
      return fetchOverrides.jwksResponse ?? jsonResponse({ keys: [publicJwk] }, "application/jwk-set+json");
    }
    throw new Error("Unexpected outbound URL");
  });
  const pool = { query: vi.fn(async () => ({ rows: poolRows })) };
  const client = createOidcAuthorizationCodeClient({
    issuer,
    clientId,
    tokenEndpoint,
    jwksUri,
    redirectUri,
    pool: resolveAdminUser ? undefined : pool,
    resolveAdminUser,
    allowUnmappedIdentity,
    clientSecretProvider: secretProvider ?? { getSecret: vi.fn(async () => secret) },
    requiredAcr,
    requiredAmr,
    fetchImpl,
    now: () => now,
  });
  return { client, pool, fetchImpl, requests, idToken };
}

describe("OIDC authorization-code exchange and ID-token verification", () => {
  beforeAll(() => {
    now = 1_800_000_000;
  });

  it("exchanges a code with PKCE and confidential-client authentication, verifies MFA claims and maps active admin", async () => {
    const { client, pool, fetchImpl, requests } = await createClient();
    const identity = await client.exchangeAndVerify({
      code: "authorization+code/opaque==",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(identity).toEqual({
      issuer,
      nonce,
      adminUserId,
      subject,
      authTime: now - 20,
      mfaContext: "urn:odei:mfa;otp,pwd",
    });
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("control_plane.admin_users"), [subject]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const tokenRequest = requests.find((item) => item.url === tokenEndpoint);
    expect(tokenRequest.options.method).toBe("POST");
    expect(tokenRequest.options.redirect).toBe("error");
    expect(tokenRequest.options.body.get("grant_type")).toBe("authorization_code");
    expect(tokenRequest.options.body.get("code")).toBe("authorization+code/opaque==");
    expect(tokenRequest.options.body.get("code_verifier")).toBe(codeVerifier);
    expect(tokenRequest.options.body.get("redirect_uri")).toBe(redirectUri);
    expect(tokenRequest.options.headers.authorization).toMatch(/^Basic /);
    expect(tokenRequest.options.headers.authorization).not.toContain(secret);
    expect(JSON.stringify(identity)).not.toContain("never-return-this");
  });

  it("resolves MongoDB identities by issuer and subject and returns verified email claims", async () => {
    const resolveAdminUser = vi.fn(async () => ({ id: adminUserId }));
    const { client, pool } = await createClient({
      resolveAdminUser,
      claims: { email: "Member@Example.test", email_verified: true, name: "Member" },
    });
    const identity = await client.exchangeAndVerify({
      code: "authorization-code",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(identity).toMatchObject({
      issuer,
      adminUserId,
      email: "member@example.test",
      emailVerified: true,
      displayName: "Member",
    });
    expect(resolveAdminUser).toHaveBeenCalledWith({
      issuer,
      subject,
      email: "member@example.test",
      emailVerified: true,
    });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("allows an unmapped subject only for an invitation-aware callback", async () => {
    const resolveAdminUser = vi.fn(async () => null);
    const { client } = await createClient({
      resolveAdminUser,
      allowUnmappedIdentity: true,
      claims: { email: "invitee@example.test", email_verified: true },
    });
    const identity = await client.exchangeAndVerify({
      code: "authorization-code",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(identity.adminUserId).toBeNull();
    expect(identity.emailVerified).toBe(true);
  });

  it("rejects nonce mismatch, stale authentication, invalid audience and MFA before administrator lookup", async () => {
    for (const claims of [
      { nonce: "wrong-nonce" },
      { auth_time: now - 301 },
      { aud: ["odei-admin", "another-client"], azp: "another-client" },
      { acr: "urn:odei:password-only", amr: ["pwd"] },
    ]) {
      const { client, pool } = await createClient({ claims });
      await expect(
        client.exchangeAndVerify({
          code: "authorization-code",
          codeVerifier,
          nonce,
          issuer,
          redirectUri,
        }),
      ).rejects.toThrow();
      expect(pool.query).not.toHaveBeenCalled();
    }
  });

  it("supports an ACR-only policy when the trusted issuer omits the optional AMR claim", async () => {
    const { client } = await createClient({
      claims: { amr: undefined },
      requiredAcr: "urn:odei:mfa",
      requiredAmr: [],
    });
    const identity = await client.exchangeAndVerify({
      code: "authorization-code",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(identity.mfaContext).toBe("urn:odei:mfa;");
  });

  it("supports an explicit AMR-only policy while still recording an assurance context", async () => {
    const { client } = await createClient({
      claims: { acr: undefined },
      requiredAcr: undefined,
      requiredAmr: ["pwd", "otp"],
    });
    const identity = await client.exchangeAndVerify({
      code: "authorization-code",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(identity.mfaContext).toBe("urn:odei:mfa:amr;otp,pwd");
  });

  it("rejects untrusted callback URI, wrong issuer and malformed authorization input", async () => {
    const { client, fetchImpl } = await createClient();
    await expect(
      client.exchangeAndVerify({
        code: "authorization-code",
        codeVerifier,
        nonce,
        issuer: "https://attacker.example",
        redirectUri,
      }),
    ).rejects.toThrow(/transaction input is invalid/);
    await expect(
      client.exchangeAndVerify({
        code: "authorization-code",
        codeVerifier,
        nonce,
        issuer,
        redirectUri: "https://attacker.example/callback",
      }),
    ).rejects.toThrow(/transaction input is invalid/);
    await expect(
      client.exchangeAndVerify({
        code: "authorization code",
        codeVerifier,
        nonce,
        issuer,
        redirectUri,
      }),
    ).rejects.toThrow(/transaction input is invalid/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sanitizes client-secret, token endpoint and JWKS failures", async () => {
    const unavailableSecret = await createClient({
      secretProvider: {
        getSecret: vi.fn(async () => {
          throw new Error("raw secret provider details");
        }),
      },
    });
    await expect(
      unavailableSecret.client.exchangeAndVerify({
        code: "authorization-code",
        codeVerifier,
        nonce,
        issuer,
        redirectUri,
      }),
    ).rejects.toThrow("OIDC client credential retrieval is unavailable.");
    expect(unavailableSecret.fetchImpl).not.toHaveBeenCalled();

    const rejectedToken = await createClient({
      fetchOverrides: {
        tokenResponse: new Response("provider internal details", { status: 401 }),
      },
    });
    await expect(
      rejectedToken.client.exchangeAndVerify({
        code: "authorization-code",
        codeVerifier,
        nonce,
        issuer,
        redirectUri,
      }),
    ).rejects.toThrow("OIDC authorization-code exchange failed.");

    const rejectedJwks = await createClient({
      fetchOverrides: {
        jwksResponse: new Response("not available", { status: 503 }),
      },
    });
    await expect(
      rejectedJwks.client.exchangeAndVerify({
        code: "authorization-code",
        codeVerifier,
        nonce,
        issuer,
        redirectUri,
      }),
    ).rejects.toThrow("OIDC ID token signature or registered claims are invalid.");
  });

  it("requires exactly one active administrator mapping", async () => {
    for (const poolRows of [[], [{ id: adminUserId }, { id: "22222222-2222-4222-8222-222222222222" }]]) {
      const { client } = await createClient({ poolRows });
      await expect(
        client.exchangeAndVerify({
          code: "authorization-code",
          codeVerifier,
          nonce,
          issuer,
          redirectUri,
        }),
      ).rejects.toThrow("OIDC identity is not mapped to one active administrator.");
    }
  });

  it("rejects unsafe endpoint origins, missing MFA policy and missing server-side secret provider", () => {
    const pool = { query: vi.fn() };
    const base = {
      issuer,
      clientId,
      tokenEndpoint,
      jwksUri,
      redirectUri,
      pool,
      clientSecretProvider: { getSecret: vi.fn(async () => secret) },
    };
    expect(() =>
      createOidcAuthorizationCodeClient({
        ...base,
        tokenEndpoint: "https://attacker.example/token",
        requiredAcr: "mfa",
      }),
    ).toThrow(/endpoint allowlist/);
    expect(() =>
      createOidcAuthorizationCodeClient({
        ...base,
        requiredAcr: undefined,
        requiredAmr: [],
      }),
    ).toThrow(/explicit MFA policy/);
    expect(() =>
      createOidcAuthorizationCodeClient({
        ...base,
        clientSecretProvider: undefined,
        requiredAcr: "mfa",
      }),
    ).toThrow(/secret provider/);
  });
});
