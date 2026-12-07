import { describe, expect, it } from "vitest";
import { createPostgresPool, createPostgresRegistry } from "./postgres-registry.mjs";

const evidenceKinds = [
  "implementation_deployed",
  "unit_tests",
  "integration_tests",
  "security_review",
  "acceptance_signoff",
  "runtime_health",
];

function moduleRows() {
  return Array.from({ length: 24 }, (_, index) => ({
    module_id: `OQ-${String(index + 1).padStart(2, "0")}`,
    name: `Module ${index + 1}`,
    status: index === 0 ? "Verified built" : "Not started",
    version: 1,
  }));
}

describe("PostgreSQL registry adapter", () => {
  it("requires a valid PostgreSQL URL and verified TLS for remote hosts", () => {
    expect(() => createPostgresPool({ env: {} })).toThrow("DATABASE_URL is required");
    expect(() => createPostgresPool({ env: { DATABASE_URL: "https://db.example.test" } })).toThrow(
      "PostgreSQL protocol",
    );

    class CapturePool {
      constructor(options) {
        this.options = options;
      }
    }

    expect(() =>
      createPostgresPool({
        env: { DATABASE_URL: "postgres://user:secret@db.example.test/odei" },
        PoolClass: CapturePool,
      }),
    ).toThrow("DATABASE_SSL_MODE=verify-full");

    expect(() =>
      createPostgresPool({
        env: {
          DATABASE_URL: "postgres://user:secret@db.example.test/odei?sslmode=disable",
          DATABASE_SSL_MODE: "verify-full",
        },
        PoolClass: CapturePool,
      }),
    ).toThrow("verified TLS");

    const remote = createPostgresPool({
      env: {
        DATABASE_URL: "postgres://user:secret@db.example.test/odei",
        DATABASE_SSL_MODE: "verify-full",
      },
      PoolClass: CapturePool,
    });
    expect(remote.options.ssl).toEqual({ rejectUnauthorized: true });
    expect(remote.options.max).toBe(5);
    expect(remote.options.connectionTimeoutMillis).toBe(5000);

    const local = createPostgresPool({
      env: { DATABASE_URL: "postgres://user:secret@127.0.0.1/odei" },
      PoolClass: CapturePool,
    });
    expect(local.options.ssl).toBeUndefined();
  });

  it("reads all modules and current-version evidence in one read-only snapshot", async () => {
    const calls = [];
    let released = false;
    const client = {
      async query(sql) {
        calls.push(sql);
        if (sql.startsWith("SELECT module_id")) return { rows: moduleRows() };
        if (sql.includes("FROM control_plane.module_evidence")) {
          return {
            rows: evidenceKinds.map((kind) => ({
              module_id: "OQ-01",
              evidence_kind: kind,
              outcome:
                kind === "acceptance_signoff" ? "approved" : kind === "runtime_health" ? "healthy" : "pass",
              reference: `ci://${kind}`,
              recorded_at: new Date("2026-12-04T00:00:00.000Z"),
            })),
          };
        }
        return { rows: [] };
      },
      release() {
        released = true;
      },
    };
    const registry = createPostgresRegistry({ connect: async () => client });
    const modules = await registry.getModules();

    expect(calls[0]).toBe("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    expect(calls[2]).toContain("module.version = evidence.module_version");
    expect(calls[3]).toBe("COMMIT");
    expect(released).toBe(true);
    expect(modules).toHaveLength(24);
    expect(modules[0].id).toBe("OQ-01");
    expect(modules[0].evidence).toHaveLength(6);
    expect(modules[0].evidence[0].recordedAt).toBe("2026-12-04T00:00:00.000Z");
    expect(modules[1].evidence).toEqual([]);
  });

  it("rolls back failed reads and releases the database client without leaking SQL errors", async () => {
    const calls = [];
    let released = false;
    const client = {
      async query(sql) {
        calls.push(sql);
        if (sql.startsWith("SELECT module_id")) return { rows: moduleRows() };
        if (sql.includes("FROM control_plane.module_evidence")) {
          throw new Error("sensitive database details");
        }
        return { rows: [] };
      },
      release() {
        released = true;
      },
    };
    const registry = createPostgresRegistry({ connect: async () => client });

    await expect(registry.getModules()).rejects.toThrow(
      "Authoritative PostgreSQL module registry read failed.",
    );
    expect(calls.at(-1)).toBe("ROLLBACK");
    expect(released).toBe(true);
  });

  it("requires a pool-like connect interface", () => {
    expect(() => createPostgresRegistry(null)).toThrow("connect()");
  });
});
