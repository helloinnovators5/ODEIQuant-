import assert from "node:assert/strict";
import test from "node:test";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createPostgresPool, createPostgresRegistry } from "./postgres-registry.mjs";
import { createPostgresAuthorizer } from "./postgres-authorization.mjs";
import { createPostgresAuditWriter } from "./postgres-audit.mjs";
import { createOidcBearerAuthenticator } from "./oidc-authentication.mjs";
import { createPostgresConfigurationRegistry } from "./postgres-configuration.mjs";
import { createPostgresDemoDataRegistry } from "./postgres-demo-data.mjs";
import { createPostgresChangeRequestService } from "./postgres-change-requests.mjs";
import { createPostgresAdminSessionService } from "./postgres-admin-sessions.mjs";

test("PostgreSQL control-plane adapters enforce registry, OIDC, RBAC, audit and approvals", async (t) => {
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

  const userId = "00000000-0000-4000-8000-000000000041";
  const inactiveUserId = "00000000-0000-4000-8000-000000000042";
  const approverId = "00000000-0000-4000-8000-000000000045";
  const roleId = "00000000-0000-4000-8000-000000000043";
  const permissionResult = await pool.query(
    "SELECT id FROM control_plane.permissions WHERE permission_key = $1",
    ["admin:read"],
  );
  assert.equal(permissionResult.rows.length, 1);
  const permissionId = permissionResult.rows[0].id;

  await pool.query(
    `INSERT INTO control_plane.admin_users (id, external_subject, email, active)
     VALUES
       ($1, 'ci-rbac-active-subject', 'ci-rbac-active@example.invalid', TRUE),
       ($2, 'ci-rbac-inactive-subject', 'ci-rbac-inactive@example.invalid', FALSE),
       ($3, 'ci-rbac-approver-subject', 'ci-rbac-approver@example.invalid', TRUE)
     ON CONFLICT (id) DO NOTHING`,
    [userId, inactiveUserId, approverId],
  );
  await pool.query(
    `INSERT INTO control_plane.roles (id, role_key, description)
     VALUES ($1, 'ci_admin_reader', 'Ephemeral CI reader role')
     ON CONFLICT (id) DO NOTHING`,
    [roleId],
  );
  await pool.query(
    `INSERT INTO control_plane.role_permissions (role_id, permission_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [roleId, permissionId],
  );
  await pool.query(
    `INSERT INTO control_plane.role_assignments (user_id, role_id)
     VALUES ($1, $3), ($2, $3)
     ON CONFLICT DO NOTHING`,
    [userId, inactiveUserId, roleId],
  );

  const authorize = createPostgresAuthorizer(pool);
  assert.equal(await authorize({ subject: "ci-rbac-active-subject" }, "admin:read"), true);
  assert.equal(await authorize({ subject: "ci-rbac-active-subject" }, "admin:write"), false);
  assert.equal(await authorize({ subject: "ci-rbac-inactive-subject" }, "admin:read"), false);
  assert.equal(await authorize({ subject: "unknown-subject" }, "admin:read"), false);

  const issuer = "https://identity.odeiquant.example/issuer";
  const audience = "odei-quant-admin-api";
  const keyPair = await generateKeyPair("RS256", { modulusLength: 2048 });
  const publicJwk = await exportJWK(keyPair.publicKey);
  publicJwk.kid = "odei-ci-oidc-key";
  publicJwk.alg = "RS256";
  publicJwk.use = "sig";
  const localJwks = createLocalJWKSet({ keys: [publicJwk] });
  const authTime = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ acr: "urn:odei:mfa", amr: ["pwd", "otp"], auth_time: authTime })
    .setProtectedHeader({ alg: "RS256", kid: "odei-ci-oidc-key" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject("ci-rbac-active-subject")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(keyPair.privateKey);
  const oidcAuthenticate = createOidcBearerAuthenticator({
    issuer,
    audience,
    jwksUrl: "https://identity.odeiquant.example/issuer/jwks",
    requiredAcr: "urn:odei:mfa",
    pool,
    jwks: localJwks,
  });
  assert.deepEqual(
    await oidcAuthenticate({ headers: { authorization: `Bearer ${token}` } }),
    {
      subject: "ci-rbac-active-subject",
      adminUserId: userId,
      issuer,
      authTime,
      mfaContext: "urn:odei:mfa",
    },
  );
  const inactiveToken = await new SignJWT({ acr: "urn:odei:mfa", amr: ["pwd", "otp"] })
    .setProtectedHeader({ alg: "RS256", kid: "odei-ci-oidc-key" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject("ci-rbac-inactive-subject")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(keyPair.privateKey);
  assert.equal(
    await oidcAuthenticate({ headers: { authorization: `Bearer ${inactiveToken}` } }),
    null,
  );

  await pool.query(
    `INSERT INTO control_plane.environment_config
       (id, variable_name, classification, scope, environment, secret_reference, sync_state, last_synced_at)
     VALUES ($1, 'CI_DEMO_API_KEY', 'secret', 'ci-test', 'development',
             'secret://ci/opaque-reference', 'synced', now())
     ON CONFLICT (variable_name, scope, environment) DO NOTHING`,
    ["00000000-0000-4000-8000-000000000081"],
  );
  const configurationRegistry = createPostgresConfigurationRegistry(pool);
  const variables = await configurationRegistry.getVariables();
  const ciVariable = variables.find((item) => item.name === "CI_DEMO_API_KEY");
  assert.ok(ciVariable);
  assert.equal(ciVariable.secretReference, "secret://ci/opaque-reference");
  assert.equal(Object.hasOwn(ciVariable, "secretValue"), false);

  await pool.query(
    `INSERT INTO demo_data.datasets (id, scope_id, synthetic, state)
     VALUES
       ($1, 'ci-synthetic-ready', TRUE, 'ready'),
       ($2, 'ci-synthetic-disabled', TRUE, 'disabled')
     ON CONFLICT (id) DO NOTHING`,
    [
      "00000000-0000-4000-8000-000000000082",
      "00000000-0000-4000-8000-000000000083",
    ],
  );
  const demoDataRegistry = createPostgresDemoDataRegistry(pool);
  const demoSnapshot = await demoDataRegistry.getSnapshot();
  assert.equal(demoSnapshot.enabled, true);
  assert.equal(demoSnapshot.visible, true);
  assert.equal(demoSnapshot.datasets.every((dataset) => dataset.synthetic === true), true);
  assert.ok(demoSnapshot.datasets.some((dataset) => dataset.scopeId === "ci-synthetic-ready"));

  const auditWriter = createPostgresAuditWriter(pool);
  const auditEvent = await auditWriter.write({
    actorId: userId,
    action: "ci.audit.write",
    targetReference: "test:append-only-audit",
    outcome: "success",
    requestId: "ci-audit-request",
    metadata: {
      testScope: "ephemeral-postgres",
      accessToken: "must-not-be-stored",
      nested: { password: "also-must-not-be-stored" },
    },
  });
  const auditRow = await pool.query(
    "SELECT metadata, request_id FROM control_plane.audit_events WHERE id = $1",
    [auditEvent.auditEventId],
  );
  assert.equal(auditRow.rows.length, 1);
  assert.equal(auditRow.rows[0].request_id, "ci-audit-request");
  assert.equal(auditRow.rows[0].metadata.accessToken, "[REDACTED]");
  assert.equal(auditRow.rows[0].metadata.nested.password, "[REDACTED]");
  await assert.rejects(
    pool.query("UPDATE control_plane.audit_events SET outcome = 'tampered' WHERE id = $1", [auditEvent.auditEventId]),
    (error) => error.code === "55000",
  );

  const changeRequests = createPostgresChangeRequestService(pool);
  const createRequestInput = {
    requesterId: userId,
    idempotencyKey: "ci-change-create-0001",
    operation: "environment_variable.set",
    targetReference: "vercel:project:preview:API_ENDPOINT",
    changeReason: "Update the preview API endpoint after independent review.",
    requestId: "ci-change-create",
    payload: {
      environment: "preview",
      variableName: "API_ENDPOINT",
      secretReference: "secret://vercel/preview/API_ENDPOINT",
    },
  };
  const createdRequest = await changeRequests.createRequest(createRequestInput);
  assert.equal(createdRequest.state, "awaiting-approval");
  assert.equal(createdRequest.replayed, false);
  assert.match(createdRequest.requestFingerprint, /^[0-9a-f]{64}$/);

  const replayedRequest = await changeRequests.createRequest(createRequestInput);
  assert.equal(replayedRequest.id, createdRequest.id);
  assert.equal(replayedRequest.replayed, true);

  await assert.rejects(
    changeRequests.createRequest({
      ...createRequestInput,
      payload: { environment: "production", variableName: "API_ENDPOINT" },
    }),
    /Change request creation failed/,
  );
  const idempotencyCount = await pool.query(
    "SELECT count(*)::int AS count FROM control_plane.change_requests WHERE requester_id = $1 AND idempotency_key = $2",
    [userId, createRequestInput.idempotencyKey],
  );
  assert.equal(idempotencyCount.rows[0].count, 1);
  await assert.rejects(
    pool.query(
      "UPDATE control_plane.change_requests SET idempotency_key = $2 WHERE id = $1",
      [createdRequest.id, "ci-change-create-0002"],
    ),
    (error) => error.code === "23514",
  );

  await assert.rejects(
    changeRequests.decideRequest({
      changeRequestId: createdRequest.id,
      approverId: userId,
      decision: "approved",
      reason: "Self-approval must be blocked.",
    }),
    /Change request decision failed/,
  );

  const approval = await changeRequests.decideRequest({
    changeRequestId: createdRequest.id,
    approverId,
    decision: "approved",
    reason: "Reviewed the request and approved the change.",
    requestId: "ci-change-approve",
  });
  assert.equal(approval.state, "approved");

  const persistedRequest = await pool.query(
    "SELECT state, request_fingerprint FROM control_plane.change_requests WHERE id = $1",
    [createdRequest.id],
  );
  assert.equal(persistedRequest.rows[0].state, "approved");
  assert.equal(persistedRequest.rows[0].request_fingerprint, createdRequest.requestFingerprint);

  const decisionCount = await pool.query(
    "SELECT count(*)::int AS count FROM control_plane.approvals WHERE change_request_id = $1",
    [createdRequest.id],
  );
  assert.equal(decisionCount.rows[0].count, 1);

  const changeAudit = await pool.query(
    "SELECT action FROM control_plane.audit_events WHERE target_reference = $1 ORDER BY occurred_at",
    ["vercel:project:preview:API_ENDPOINT"],
  );
  assert.deepEqual(changeAudit.rows.map((row) => row.action).sort(), [
    "admin.change_request.approved",
    "admin.change_request.created",
    "admin.change_request.replayed",
  ]);

  const rejectedRequest = await changeRequests.createRequest({
    requesterId: userId,
    idempotencyKey: "ci-change-reject-0001",
    operation: "demo_data.remove",
    targetReference: "demo-dataset:ci-rejected-fixture",
    changeReason: "Remove the isolated synthetic CI fixture after review.",
    requestId: "ci-change-reject-create",
    payload: { datasetId: "ci-rejected-fixture", synthetic: true },
  });
  const rejection = await changeRequests.decideRequest({
    changeRequestId: rejectedRequest.id,
    approverId,
    decision: "rejected",
    reason: "Rejected because the requested cleanup window is not approved.",
    requestId: "ci-change-reject",
  });
  assert.equal(rejection.state, "rejected");

  const cancelledRequest = await changeRequests.createRequest({
    requesterId: userId,
    idempotencyKey: "ci-change-cancel-0001",
    operation: "demo_data.hide",
    targetReference: "demo-dataset:ci-fixture",
    changeReason: "Hide the synthetic CI demo dataset after verification.",
    requestId: "ci-change-cancel-create",
    payload: { datasetId: "ci-fixture", synthetic: true },
  });
  await assert.rejects(
    changeRequests.decideRequest({
      changeRequestId: cancelledRequest.id,
      approverId: inactiveUserId,
      decision: "approved",
      reason: "Inactive administrators must not approve requests.",
    }),
    /Change request decision failed/,
  );
  const cancellation = await changeRequests.cancelRequest({
    changeRequestId: cancelledRequest.id,
    requesterId: userId,
    reason: "The demo dataset is no longer needed.",
    requestId: "ci-change-cancel",
  });
  assert.equal(cancellation.state, "cancelled");

  await assert.rejects(
    changeRequests.createRequest({
      requesterId: userId,
      idempotencyKey: "ci-change-secret-0001",
      operation: "environment_variable.set",
      targetReference: "vercel:project:preview:API_SECRET",
      changeReason: "Attempt to place a raw secret value into the request.",
      payload: { environment: "preview", value: "raw-secret-value" },
    }),
    /forbidden field/,
  );

  const sessions = createPostgresAdminSessionService(pool, {
    idleTimeoutSeconds: 900,
    absoluteTimeoutSeconds: 28_800,
  });
  const sessionAuthTime = Math.floor(Date.now() / 1000) - 5;
  const createdSession = await sessions.createSession({
    adminUserId: userId,
    issuer,
    subject: "ci-rbac-active-subject",
    authTime: sessionAuthTime,
    mfaContext: "urn:odei:mfa",
  });
  assert.match(createdSession.sessionId, /^[A-Za-z0-9_-]{43}$/);
  assert.match(createdSession.csrfToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(createdSession.session.adminUserId, userId);

  const storedSessionCredentials = await pool.query(
    "SELECT session_id_hash, csrf_token_hash FROM control_plane.admin_sessions WHERE id = $1",
    [createdSession.session.id],
  );
  assert.equal(storedSessionCredentials.rows.length, 1);
  assert.match(storedSessionCredentials.rows[0].session_id_hash, /^[0-9a-f]{64}$/);
  assert.match(storedSessionCredentials.rows[0].csrf_token_hash, /^[0-9a-f]{64}$/);
  assert.notEqual(storedSessionCredentials.rows[0].session_id_hash, createdSession.sessionId);
  assert.notEqual(storedSessionCredentials.rows[0].csrf_token_hash, createdSession.csrfToken);

  const loadedSession = await sessions.getSession(createdSession.sessionId);
  assert.equal(loadedSession.id, createdSession.session.id);
  assert.equal(loadedSession.authTime, sessionAuthTime);
  assert.equal(typeof loadedSession.authTime, "number");
  assert.equal(await sessions.verifyCsrfToken(createdSession.sessionId, createdSession.csrfToken), true);
  assert.equal(await sessions.verifyCsrfToken(createdSession.sessionId, "A".repeat(43)), false);

  // A disabled administrator cannot revoke another administrator's session.
  await assert.rejects(
    sessions.revokeSession({
      sessionId: createdSession.sessionId,
      actorId: inactiveUserId,
      reason: "administrator_revocation",
    }),
    /Administrative session revocation failed/,
  );
  assert.equal((await sessions.getSession(createdSession.sessionId)).id, createdSession.session.id);

  assert.equal(await sessions.revokeSession({
    sessionId: createdSession.sessionId,
    actorId: userId,
    reason: "administrator_logout",
  }), true);
  assert.equal(await sessions.getSession(createdSession.sessionId), null);
  assert.equal(await sessions.verifyCsrfToken(createdSession.sessionId, createdSession.csrfToken), false);
  assert.equal(await sessions.revokeSession({
    sessionId: createdSession.sessionId,
    actorId: userId,
    reason: "administrator_logout",
  }), false);

  const sessionAudit = await pool.query(
    "SELECT action, metadata FROM control_plane.audit_events WHERE target_reference = $1 ORDER BY occurred_at",
    [`admin-session:${createdSession.session.id}`],
  );
  assert.deepEqual(sessionAudit.rows.map((row) => row.action), [
    "admin.session.created",
    "admin.session.revoked",
  ]);
  assert.equal(JSON.stringify(sessionAudit.rows).includes(createdSession.sessionId), false);
  assert.equal(JSON.stringify(sessionAudit.rows).includes(createdSession.csrfToken), false);

  // A successful follow-up query proves the adapter released its pooled client.
  const probe = await pool.query("SELECT 1 AS healthy");
  assert.equal(probe.rows[0].healthy, 1);
});
