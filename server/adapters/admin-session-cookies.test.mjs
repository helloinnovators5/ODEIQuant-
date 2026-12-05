import { describe, expect, it } from "vitest";
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  readAdminSessionCookie,
} from "./admin-session-cookies.mjs";

const sessionId = Buffer.alloc(32, 7).toString("base64url");
const cookieName = "__Host-odei_admin_session";

describe("administrative session cookie boundary", () => {
  it("serializes a host-only, HttpOnly, Secure, SameSite=Lax cookie with bounded lifetime", () => {
    const cookie = createAdminSessionCookie(sessionId, 900);
    expect(cookie).toBe(
      `${cookieName}=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=900`,
    );
    expect(cookie).not.toContain("Domain=");
  });

  it("rejects non-canonical identifiers and invalid lifetimes", () => {
    expect(() => createAdminSessionCookie("attacker-controlled", 900)).toThrow();
    expect(() => createAdminSessionCookie(sessionId, 0)).toThrow();
    expect(() => createAdminSessionCookie(sessionId, 43_201)).toThrow();
    expect(() => createAdminSessionCookie(sessionId, 1.5)).toThrow();
  });

  it("clears the cookie with matching scope and security attributes", () => {
    const cookie = clearAdminSessionCookie();
    expect(cookie).toContain(`${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    expect(cookie).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    expect(cookie).not.toContain("Domain=");
  });

  it("reads a canonical session cookie among unrelated cookies", () => {
    expect(readAdminSessionCookie(`theme=dark; ${cookieName}=${sessionId}; locale=en`)).toBe(sessionId);
  });

  it("rejects missing, malformed, non-canonical, duplicated and oversized cookie headers", () => {
    expect(readAdminSessionCookie(undefined)).toBeNull();
    expect(readAdminSessionCookie("theme=dark")).toBeNull();
    expect(readAdminSessionCookie(`${cookieName}=not-a-session`)).toBeNull();
    expect(readAdminSessionCookie(`${cookieName}=${sessionId}; ${cookieName}=${sessionId}`)).toBeNull();
    expect(readAdminSessionCookie(`${cookieName}=${sessionId.slice(0, -1)}A`)).toBeNull();
    expect(readAdminSessionCookie("x".repeat(8_193))).toBeNull();
    expect(readAdminSessionCookie(`${cookieName}=${sessionId}${String.fromCharCode(10)}`)).toBeNull();
  });

  it("does not accept a malformed duplicate that omits its value separator", () => {
    expect(readAdminSessionCookie(`${cookieName}; ${cookieName}=${sessionId}`)).toBeNull();
  });
});
