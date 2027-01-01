import { beforeAll, describe, expect, it, vi } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose";
import { createOidcBearerAuthenticator } from "./oidc-authentication.mjs";

const issuer = "https://identity.odeiquant.example/issuer";
const audience = "odei-quant-admin-api";
const subject = "oidc|admin-subject";
const adminUserId = "00000000-0000-4000-8000-000000000061";
let privateKey;
let jwks;

beforeAll(async () => {
  const keys = await generateKeyPair("RS256", { modulusLength: 2048 });
  privateKey = keys.privateKey;
  const publicJwk = await exportJWK(keys.publicKey);
  publicJwk.kid = "odei-test-key";
  publicJwk.alg = "RS256";
  publicJwk.use = "sig";
  jwks = createLocalJWKSet({ keys: [publicJwk] });
});

async function makeToken(claims = {}, options = {}) {
  const now = Math.floor(Date.now() / 1000);
  const builder = new SignJWT({
    acr: "urn:odei:mfa",
    amr: ["pwd", "otp"],
    auth_time: now,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "odei-test-key" })
    .setIssuer(options.issuer ?? issuer)
    .setAudience(options.audience ?? audience)
    .setSubject(options.subject ?? subject)
    .setIssuedAt(now);

  if (options.audiences) builder.setAudience(options.audiences);
  if (options.expiration) builder.setExpirationTime(options.expiration);
  else builder.setExpirationTime(now + 300);
  return builder.sign(privateKey);
}

function createAuthenticator(pool, overrides = {}) {
  return createOidcBearerAuthenticator({
    issuer,
    audience,
    jwksUrl: "https://identity.odeiquant.example/issuer/jwks",
    requiredAcr: "urn:odei:mfa",
    pool,
    jwks,
    ...overrides,
  });
}

describe("OIDC MFA bearer authenticator", () => {
  it("maps verified identities through a MongoDB-native resolver without PostgreSQL", async () => {
    const resolveAdminUser = vi.fn(async ({ issuer: tokenIssuer, subject: tokenSubject }) =>
      tokenIssuer === issuer && tokenSubject === subject ? { id: adminUserId } : null,
    );
    const authenticate = createOidcBearerAuthenticator({
      issuer,
      audience,
      jwksUrl: "https://identity.odeiquant.example/issuer/jwks",
      requiredAcr: "urn:odei:mfa",
      resolveAdminUser,
      jwks,
    });
    const token = await makeToken();
    const principal = await authenticate({ headers: { authorization: `Bearer ${token}` } });
    expect(principal).toMatchObject({ adminUserId, issuer, subject });
    expect(resolveAdminUser).toHaveBeenCalledWith({ issuer, subject });
  });

  it("validates signed tokens, requires configured MFA claims and maps the subject to an active admin", async () => {
    let values;
    const authenticate = createAuthenticator({
      query: async (_sql, parameters) => {
        values = parameters;
        return { rows: [{ id: adminUserId }] };
      },
    });
    const token = await makeToken();
    const direct = await jwtVerify(token, jwks, { issuer, audience, algorithms: ["RS256"] });
    expect(direct.payload.acr).toBe("urn:odei:mfa");
    expect(direct.payload.amr).toEqual(["pwd", "otp"]);
    expect(direct.payload.exp - direct.payload.iat).toBeLessThanOrEqual(300);
    const principal = await authenticate({ headers: { authorization: `bearer ${token}` } });

    expect(principal).toMatchObject({
      subject,
      adminUserId,
      issuer,
      mfaContext: "urn:odei:mfa",
    });
    expect(Number.isSafeInteger(principal.authTime)).toBe(true);
    expect(principal.authTime).toBeLessThanOrEqual(Math.floor(Date.now() / 1000));
    expect(values).toEqual([subject]);
  });

  it("rejects missing, malformed, expired, wrong-issuer and wrong-audience tokens", async () => {
    let lookups = 0;
    const authenticate = createAuthenticator({
      query: async () => {
        lookups += 1;
        return { rows: [{ id: adminUserId }] };
      },
    });

    expect(await authenticate({ headers: {} })).toBeNull();
    expect(await authenticate({ headers: { authorization: "Basic abc" } })).toBeNull();
    expect(await authenticate({ headers: { authorization: "Bearer not.a.valid.token" } })).toBeNull();

    const wrongIssuer = await makeToken({}, { issuer: "https://attacker.example/issuer" });
    expect(await authenticate({ headers: { authorization: `Bearer ${wrongIssuer}` } })).toBeNull();

    const wrongAudience = await makeToken({}, { audience: "other-api" });
    expect(await authenticate({ headers: { authorization: `Bearer ${wrongAudience}` } })).toBeNull();

    const expired = await makeToken({}, { expiration: Math.floor(Date.now() / 1000) - 10 });
    expect(await authenticate({ headers: { authorization: `Bearer ${expired}` } })).toBeNull();

    const longLived = await makeToken({}, { expiration: Math.floor(Date.now() / 1000) + 7_200 });
    expect(await authenticate({ headers: { authorization: `Bearer ${longLived}` } })).toBeNull();
    expect(lookups).toBe(0);
  });

  it("preserves verified MFA context but never invents an authentication time", async () => {
    const authenticate = createAuthenticator(
      {
        query: async () => ({ rows: [{ id: adminUserId }] }),
      },
      { requiredAcr: undefined, requiredAmr: ["pwd", "otp"] },
    );
    const token = await makeToken({ auth_time: undefined, acr: undefined });
    const principal = await authenticate({ headers: { authorization: `Bearer ${token}` } });
    expect(principal).toMatchObject({
      issuer,
      subject,
      adminUserId,
      authTime: null,
      mfaContext: "amr:otp+pwd",
    });
  });

  it("rejects malformed or future OIDC authentication-time claims", async () => {
    let lookups = 0;
    const authenticate = createAuthenticator({
      query: async () => {
        lookups += 1;
        return { rows: [{ id: adminUserId }] };
      },
    });
    const future = await makeToken({ auth_time: Math.floor(Date.now() / 1000) + 60 });
    const malformed = await makeToken({ auth_time: "recently" });
    const malformedSubject = await makeToken({}, { subject: "bad\nsubject" });
    expect(await authenticate({ headers: { authorization: `Bearer ${future}` } })).toBeNull();
    expect(await authenticate({ headers: { authorization: `Bearer ${malformed}` } })).toBeNull();
    expect(await authenticate({ headers: { authorization: `Bearer ${malformedSubject}` } })).toBeNull();
    expect(lookups).toBe(0);
  });

  it("rejects malformed optional MFA claims even when the other claim satisfies policy", async () => {
    let lookups = 0;
    const authenticate = createAuthenticator({
      query: async () => {
        lookups += 1;
        return { rows: [{ id: adminUserId }] };
      },
    });

    const malformedAmr = [
      "otp",
      [],
      ["pwd", "pwd"],
      ["pwd", 7],
      ["pwd", "x".repeat(81)],
      ["pwd", "bad\u0000method"],
      Array.from({ length: 17 }, (_, index) => `method-${index}`),
    ];
    for (const amr of malformedAmr) {
      const token = await makeToken({ amr });
      expect(await authenticate({ headers: { authorization: `Bearer ${token}` } })).toBeNull();
    }

    const malformedAcr = await makeToken({ acr: ["urn:odei:mfa"] });
    expect(await authenticate({ headers: { authorization: `Bearer ${malformedAcr}` } })).toBeNull();
    expect(lookups).toBe(0);
  });

  it("allows a valid ACR policy when an optional AMR claim is absent", async () => {
    const authenticate = createAuthenticator({
      query: async () => ({ rows: [{ id: adminUserId }] }),
    });
    const token = await makeToken({ amr: undefined });
    const principal = await authenticate({ headers: { authorization: `Bearer ${token}` } });
    expect(principal).toMatchObject({ adminUserId, mfaContext: "urn:odei:mfa" });
  });

  it("requires every configured AMR method, not merely one", async () => {
    let lookups = 0;
    const authenticate = createAuthenticator(
      {
        query: async () => {
          lookups += 1;
          return { rows: [{ id: adminUserId }] };
        },
      },
      { requiredAcr: undefined, requiredAmr: ["pwd", "otp"] },
    );
    const token = await makeToken({ acr: undefined, amr: ["pwd"] });
    expect(await authenticate({ headers: { authorization: `Bearer ${token}` } })).toBeNull();
    expect(lookups).toBe(0);
  });

  it("requires the configured MFA assurance claim before database lookup", async () => {
    let lookups = 0;
    const authenticate = createAuthenticator({
      query: async () => {
        lookups += 1;
        return { rows: [{ id: adminUserId }] };
      },
    });
    const token = await makeToken({ acr: "urn:odei:password-only", amr: ["pwd"] });
    expect(await authenticate({ headers: { authorization: `Bearer ${token}` } })).toBeNull();
    expect(lookups).toBe(0);
  });

  it("requires an authorized party when the audience contains multiple values", async () => {
    const authenticate = createAuthenticator({
      query: async () => ({ rows: [{ id: adminUserId }] }),
    });
    const token = await makeToken({}, { audiences: [audience, "other-api"] });
    expect(await authenticate({ headers: { authorization: `Bearer ${token}` } })).toBeNull();
  });

  it("denies unknown or inactive subjects and sanitizes database lookup errors", async () => {
    const unknown = createAuthenticator({ query: async () => ({ rows: [] }) });
    const token = await makeToken();
    expect(await unknown({ headers: { authorization: `Bearer ${token}` } })).toBeNull();

    const unavailable = createAuthenticator({
      query: async () => {
        throw new Error("sensitive database connection detail");
      },
    });
    await expect(unavailable({ headers: { authorization: `Bearer ${token}` } })).rejects.toThrow(
      "OIDC administrator lookup is unavailable.",
    );
  });

  it("rejects ambiguous or unsafe MFA policy configuration", () => {
    const base = {
      issuer,
      audience,
      jwksUrl: "https://identity.odeiquant.example/issuer/jwks",
      pool: { query: async () => ({ rows: [] }) },
      jwks,
    };
    for (const requiredAmr of [
      ["pwd", "pwd"],
      ["otp", "bad\u0000method"],
      Array.from({ length: 17 }, (_, index) => `method-${index}`),
      ["x".repeat(81)],
    ]) {
      expect(() =>
        createOidcBearerAuthenticator({
          ...base,
          requiredAcr: undefined,
          requiredAmr,
        }),
      ).toThrow("required AMR values");
    }
    expect(() =>
      createOidcBearerAuthenticator({
        ...base,
        requiredAcr: "",
        requiredAmr: ["pwd"],
      }),
    ).toThrow("required ACR");
    expect(() =>
      createOidcBearerAuthenticator({
        ...base,
        audience: "api\nforged",
        requiredAcr: "urn:odei:mfa",
      }),
    ).toThrow("bounded");
    expect(() =>
      createOidcBearerAuthenticator({
        ...base,
        issuer: "https://identity.odeiquant.example\n/issuer",
        requiredAcr: "urn:odei:mfa",
      }),
    ).toThrow("bounded");
  });

  it("requires HTTPS issuer/JWKS on the same origin and an explicit MFA policy", () => {
    expect(() =>
      createOidcBearerAuthenticator({
        issuer: "http://identity.example.test",
        audience,
        jwksUrl: "http://identity.example.test/jwks",
        requiredAcr: "mfa",
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).toThrow("trusted HTTPS origin");

    // The loopback exception is opt-in, never implicit.
    expect(() =>
      createOidcBearerAuthenticator({
        issuer: "http://127.0.0.1:9400",
        audience,
        jwksUrl: "http://127.0.0.1:9400/jwks",
        requiredAcr: "mfa",
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).toThrow("trusted HTTPS origin");

    // Opted in, it still refuses a non-loopback host over plain HTTP.
    expect(() =>
      createOidcBearerAuthenticator({
        issuer: "http://identity.example.test",
        audience,
        jwksUrl: "http://identity.example.test/jwks",
        requiredAcr: "mfa",
        allowInsecureLoopback: true,
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).toThrow("trusted HTTPS origin");

    expect(() =>
      createOidcBearerAuthenticator({
        issuer: "http://127.0.0.1:9400",
        audience,
        jwksUrl: "http://127.0.0.1:9400/jwks",
        requiredAcr: "mfa",
        allowInsecureLoopback: true,
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).not.toThrow();

    expect(() =>
      createOidcBearerAuthenticator({
        issuer,
        audience,
        jwksUrl: "https://keys.example.test/jwks",
        requiredAcr: "mfa",
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).toThrow("same trusted HTTPS origin");

    expect(() =>
      createOidcBearerAuthenticator({
        issuer,
        audience,
        jwksUrl: "https://identity.odeiquant.example/issuer/jwks",
        pool: { query: async () => ({ rows: [] }) },
        jwks,
      }),
    ).toThrow("MFA policy");
  });
});
