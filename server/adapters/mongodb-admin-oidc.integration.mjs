import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createEnvironmentAesGcmKms } from "./environment-oidc-secrets.mjs";
import { createMongoAdminOidcTransactionStore } from "./mongodb-admin-oidc-transactions.mjs";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";
import { createMongoWorkspaceInvitationStore } from "./mongodb-workspace-invitations.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_oidc_replica_test_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
const issuer = "https://identity.example.test";
const redirectUri = "https://admin.odeiquant.example/v1/auth/oidc/callback";
const nowMs = Date.parse("2027-01-01T00:00:00.000Z");
const nowSeconds = Math.floor(nowMs / 1000);
let client;
let database;

after(async () => {
  if (database) {
    try {
      await database.dropDatabase();
    } catch {
      // Preserve the original test failure.
    }
  }
  if (client) await client.close();
});

test("MongoDB replica set persists one-time workspace invitations and encrypted OIDC state atomically", {
  skip: !uri,
}, async () => {
  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 10,
    retryWrites: true,
  });
  await client.connect();
  database = client.db(databaseName);
  await database.command({ ping: 1 });

  const audit = createMongoAuditWriter({ collection: database.collection("audit_events") });
  await audit.ensureIndexes();

  const actorId = "11111111-1111-4111-8111-111111111111";
  const tenantId = "22222222-2222-4222-8222-222222222222";
  const workspaceId = "33333333-3333-4333-8333-333333333333";
  const adminUsers = database.collection("admin_users");
  const memberships = database.collection("tenant_workspace_memberships");
  const tenants = database.collection("tenants");
  const workspaces = database.collection("workspaces");
  const invitations = database.collection("workspace_invitations");

  await Promise.all([
    tenants.insertOne({ id: tenantId, state: "active" }),
    workspaces.insertOne({ id: workspaceId, tenantId, state: "active" }),
    adminUsers.insertOne({
      id: actorId,
      externalIssuer: issuer,
      externalSubject: "workspace-admin-subject",
      email: "admin@example.test",
      active: true,
    }),
    memberships.insertOne({
      id: randomUUID(),
      adminUserId: actorId,
      tenantId,
      workspaceId,
      roleKey: "workspace_admin",
      state: "active",
    }),
  ]);

  const invitationStore = createMongoWorkspaceInvitationStore({
    client,
    invitations,
    adminUsers,
    memberships,
    tenants,
    workspaces,
    auditWriter: audit,
    now: () => nowMs,
  });
  await invitationStore.ensureIndexes();

  const created = await invitationStore.create({
    tenantId,
    workspaceId,
    actorId,
    issuer,
    email: "New.Member@example.test",
    role: "workspace_member",
    expiresInSeconds: 3_600,
  });
  assert.match(created.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(created.email, "new.member@example.test");
  assert.equal(created.deliveryState, "not_configured");

  const storedInvitation = await invitations.findOne({ id: created.invitationId });
  assert.equal(storedInvitation.tokenHash, createHash("sha256").update(created.token).digest("hex"));
  assert.equal(Object.hasOwn(storedInvitation, "token"), false);

  const listed = await invitationStore.list({ tenantId, workspaceId, actorId, issuer, limit: 10 });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].invitationId, created.invitationId);
  assert.equal(Object.hasOwn(listed[0], "tokenHash"), false);

  const accepted = await invitationStore.accept({
    token: created.token,
    verifiedIdentity: {
      issuer,
      subject: "new-member-subject",
      email: "new.member@example.test",
      emailVerified: true,
      displayName: "New Member",
    },
  });
  assert.equal(accepted.tenantId, tenantId);
  assert.equal(accepted.workspaceId, workspaceId);
  assert.equal(accepted.role, "workspace_member");

  const newUser = await adminUsers.findOne({ id: accepted.adminUserId });
  assert.equal(newUser.externalIssuer, issuer);
  assert.equal(newUser.externalSubject, "new-member-subject");
  assert.equal(newUser.email, "new.member@example.test");
  assert.equal(newUser.active, true);

  const newMembership = await memberships.findOne({ id: accepted.membershipId });
  assert.equal(newMembership.state, "active");
  assert.equal(newMembership.roleKey, "workspace_member");

  const consumedInvitation = await invitations.findOne({ id: created.invitationId });
  assert.equal(consumedInvitation.status, "accepted");
  assert.equal(consumedInvitation.tokenHash, null);
  await assert.rejects(
    invitationStore.accept({
      token: created.token,
      verifiedIdentity: {
        issuer,
        subject: "new-member-subject",
        email: "new.member@example.test",
        emailVerified: true,
      },
    }),
  );

  const stateToken = Buffer.alloc(32, 9).toString("base64url");
  const encryptionKey = Buffer.alloc(32, 7).toString("base64");
  const kms = createEnvironmentAesGcmKms({
    keyBase64: encryptionKey,
    keyReference: "integration-oidc-key-v1",
  });
  const oidcTransactions = database.collection("admin_oidc_login_transactions");
  const transactionStore = createMongoAdminOidcTransactionStore(client, oidcTransactions, {
    auditWriter: audit,
    kms,
    clientId: "odei-admin",
    issuer,
    redirectUri,
    authorizationEndpoint: "https://identity.example.test/authorize",
    ttlSeconds: 300,
    maxAuthenticationAgeSeconds: 300,
    now: () => nowSeconds,
  });
  await transactionStore.ensureIndexes();

  const started = await transactionStore.beginLogin({ invitationToken: stateToken });
  const stateHash = createHash("sha256").update(started.state).digest("hex");
  const persisted = await oidcTransactions.findOne({ stateHash });
  const encryptedPayload =
    Buffer.isBuffer(persisted.encryptedPayload) || persisted.encryptedPayload instanceof Uint8Array
      ? Buffer.from(persisted.encryptedPayload)
      : Buffer.from(persisted.encryptedPayload.value(true));
  assert.ok(encryptedPayload.byteLength >= 28);
  assert.equal(Object.hasOwn(persisted, "invitationToken"), false);
  assert.equal(encryptedPayload.includes(Buffer.from(stateToken)), false);

  const consumed = await transactionStore.consumeState({ stateHash, now: nowSeconds });
  assert.equal(consumed.invitationTokenHash, createHash("sha256").update(stateToken).digest("hex"));
  assert.equal(consumed.issuer, issuer);
  assert.equal(await transactionStore.consumeState({ stateHash, now: nowSeconds }), null);

  const auditActions = await database
    .collection("audit_events")
    .find({ action: { $in: ["workspace.invitation.created", "workspace.invitation.accepted"] } })
    .toArray();
  assert.equal(auditActions.length, 2);
});
