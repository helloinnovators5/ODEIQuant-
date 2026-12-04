import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresPool, createPostgresRegistry } from "./postgres-registry.mjs";

test("PostgreSQL registry adapter reads the migrated schema and only current-version evidence", async (t) => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must target the ephemeral PostgreSQL CI service");

  const pool = createPostgresPool({ env: process.env });
  t.after(async () => pool.end());

  const versionResult = await pool.query(
    "SELECT version FROM control_plane.module_registry WHERE module_id = $1",
    ["OQ-01"],
  );
  assert.equal(versionResult.rows.length, 1);
  const currentVersion = versionResult.rows[0].version;

  await pool.query(
    `INSERT INTO control_plane.module_evidence
       (id, module_id, module_version, evidence_kind, outcome, reference)
     VALUES
       ($1, 'OQ-01', $2, 'unit_tests', 'pass', 'ci://postgres-registry/current-version'),
       ($3, 'OQ-01', $4, 'integration_tests', 'pass', 'ci://postgres-registry/old-version')
     ON CONFLICT (id) DO NOTHING`,
    [
      "00000000-0000-4000-8000-000000000031",
      currentVersion,
      "00000000-0000-4000-8000-000000000032",
      currentVersion + 1,
    ],
  );

  const registry = createPostgresRegistry(pool);
  const modules = await registry.getModules();

  assert.equal(modules.length, 24);
  assert.equal(new Set(modules.map((module) => module.id)).size, 24);
  assert.deepEqual(
    modules.map((module) => module.id),
    Array.from({ length: 24 }, (_, index) => `OQ-${String(index + 1).padStart(2, "0")}`),
  );

  const currentModule = modules.find((module) => module.id === "OQ-01");
  assert.equal(currentModule.status, "Not started");
  assert.deepEqual(currentModule.evidence.map((item) => item.kind), ["unit_tests"]);
  assert.equal(currentModule.evidence[0].reference, "ci://postgres-registry/current-version");
  assert.equal(modules.find((module) => module.id === "OQ-02").evidence.length, 0);

  // A successful follow-up query proves the adapter released its pooled client.
  const probe = await pool.query("SELECT 1 AS healthy");
  assert.equal(probe.rows[0].healthy, 1);
});
