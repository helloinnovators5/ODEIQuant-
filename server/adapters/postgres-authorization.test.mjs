import { describe, expect, it } from "vitest";
import { createPostgresAuthorizer } from "./postgres-authorization.mjs";

describe("PostgreSQL RBAC authorizer", () => {
  it("denies missing, malformed and overlong identity inputs without querying the database", async () => {
    let connections = 0;
    const authorize = createPostgresAuthorizer({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [{ permitted: true }] }), release() {} };
      },
    });

    expect(await authorize(null, "admin:read")).toBe(false);
    expect(await authorize({ subject: "" }, "admin:read")).toBe(false);
    expect(await authorize({ subject: "subject" }, "INVALID PERMISSION")).toBe(false);
    expect(await authorize({ subject: "x".repeat(256) }, "admin:read")).toBe(false);
    expect(connections).toBe(0);
  });

  it("uses parameterized external-subject and permission predicates", async () => {
    let captured;
    let released = false;
    const authorize = createPostgresAuthorizer({
      connect: async () => ({
        query: async (sql, values) => {
          captured = { sql, values };
          return { rows: [{ permitted: true }] };
        },
        release() {
          released = true;
        },
      }),
    });

    expect(await authorize({ subject: "oidc|subject-123" }, "admin:read")).toBe(true);
    expect(captured.values).toEqual(["oidc|subject-123", "admin:read"]);
    expect(captured.sql).toContain("admin.active = TRUE");
    expect(captured.sql).toContain("role_permissions");
    expect(captured.sql).toContain("permission.permission_key = $2");
    expect(released).toBe(true);
  });

  it("denies unknown or inactive accounts when the database returns no matching permission", async () => {
    const authorize = createPostgresAuthorizer({
      connect: async () => ({
        query: async () => ({ rows: [{ permitted: false }] }),
        release() {},
      }),
    });
    expect(await authorize({ subject: "inactive-subject" }, "admin:read")).toBe(false);
    expect(await authorize({ subject: "known-subject" }, "admin:write")).toBe(false);
  });

  it("sanitizes database failures and always releases the client", async () => {
    let released = false;
    const authorize = createPostgresAuthorizer({
      connect: async () => ({
        query: async () => {
          throw new Error("database credential detail");
        },
        release() {
          released = true;
        },
      }),
    });
    await expect(authorize({ subject: "subject" }, "admin:read")).rejects.toThrow(
      "Administrative permission lookup failed.",
    );
    expect(released).toBe(true);
  });

  it("lists distinct server-assigned permissions for the validated active identity", async () => {
    let captured;
    let released = false;
    const authorize = createPostgresAuthorizer({
      connect: async () => ({
        query: async (sql, values) => {
          captured = { sql, values };
          return {
            rows: [
              { permission_key: "module:read" },
              { permission_key: "research:run" },
              { permission_key: "module:read" },
            ],
          };
        },
        release() {
          released = true;
        },
      }),
    });

    await expect(authorize.listPermissions({ subject: "oidc|subject-123" })).resolves.toEqual([
      "module:read",
      "research:run",
    ]);
    expect(captured.values).toEqual(["oidc|subject-123"]);
    expect(captured.sql).toContain("admin.active = TRUE");
    expect(captured.sql).toContain("role_permissions");
    expect(captured.sql).toContain("ORDER BY permission.permission_key");
    expect(released).toBe(true);
  });

  it("returns no permissions for invalid subjects without querying the database", async () => {
    let connections = 0;
    const authorize = createPostgresAuthorizer({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [] }), release() {} };
      },
    });
    await expect(authorize.listPermissions(null)).resolves.toEqual([]);
    await expect(authorize.listPermissions({ subject: "bad\\nsubject" })).resolves.toEqual([]);
    expect(connections).toBe(0);
  });

  it("rejects malformed permission catalog rows and sanitizes database failures", async () => {
    const malformed = createPostgresAuthorizer({
      connect: async () => ({
        query: async () => ({ rows: [{ permission_key: "NOT A PERMISSION" }] }),
        release() {},
      }),
    });
    await expect(malformed.listPermissions({ subject: "subject" })).rejects.toThrow(
      "Administrative permission lookup failed.",
    );

    const unavailable = createPostgresAuthorizer({
      connect: async () => ({
        query: async () => {
          throw new Error("database credential detail");
        },
        release() {},
      }),
    });
    await expect(unavailable.listPermissions({ subject: "subject" })).rejects.toThrow(
      "Administrative permission lookup failed.",
    );
  });

  it("requires a pool-like connection interface", () => {
    expect(() => createPostgresAuthorizer(null)).toThrow("connect()");
  });
});
