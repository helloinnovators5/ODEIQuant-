import { describe, expect, it, vi } from "vitest";
import { createTelegramAccountLinkService } from "./telegram-account-linking.mjs";

const tenantId = "00000000-0000-4000-8000-000000000001";
const workspaceId = "00000000-0000-4000-8000-000000000002";
const adminUserId = "00000000-0000-4000-8000-000000000003";
const now = new Date("2026-12-27T00:00:00.000Z");

describe("Telegram account-linking service", () => {
  it("creates a short-lived one-time challenge and stores only its SHA-256 digest", async () => {
    const createChallenge = vi.fn(async () => ({ created: true }));
    const service = createTelegramAccountLinkService({
      store: { createChallenge, consumeChallenge: vi.fn() },
      clock: () => now,
    });
    const result = await service.createChallenge({ tenantId, workspaceId, adminUserId });
    expect(result.created).toBe(true);
    expect(result.token).toMatch(/^odqlink_[A-Za-z0-9_-]{43}$/);
    expect(result.expiresAt).toBe("2026-12-27T00:10:00.000Z");
    expect(createChallenge).toHaveBeenCalledOnce();
    const stored = createChallenge.mock.calls[0][0];
    expect(stored.tokenDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.tokenDigest).not.toContain(result.token);
    expect(stored).toMatchObject({ tenantId, workspaceId, adminUserId, createdAtMs: now.getTime() });
  });

  it("does not return a token when the active membership check fails", async () => {
    const service = createTelegramAccountLinkService({
      store: {
        createChallenge: async () => ({ created: false, reason: "membership_inactive" }),
        consumeChallenge: vi.fn(),
      },
      clock: () => now,
    });
    await expect(service.createChallenge({ tenantId, workspaceId, adminUserId })).resolves.toEqual({
      created: false,
      reason: "membership_inactive",
    });
  });

  it("consumes only a token digest and returns the durable store decision", async () => {
    const consumeChallenge = vi.fn(async () => ({
      linked: true,
      linkId: "00000000-0000-4000-8000-000000000004",
      tenantId,
      workspaceId,
      adminUserId,
      telegramUserId: "123456789",
      telegramUsername: "odei_user",
      linkedAt: now.toISOString(),
    }));
    const service = createTelegramAccountLinkService({
      store: {
        createChallenge: vi.fn(),
        consumeChallenge,
      },
      clock: () => now,
    });
    const token = `odqlink_${"A".repeat(43)}`;
    await expect(
      service.consumeChallenge({ token, telegramUserId: "123456789", telegramUsername: "odei_user" }),
    ).resolves.toEqual({
      linked: true,
      linkId: "00000000-0000-4000-8000-000000000004",
      tenantId,
      workspaceId,
      adminUserId,
      telegramUserId: "123456789",
      telegramUsername: "odei_user",
      linkedAt: now.toISOString(),
    });
    expect(consumeChallenge).toHaveBeenCalledWith({
      tokenDigest: expect.stringMatching(/^[a-f0-9]{64}$/),
      telegramUserId: "123456789",
      telegramUsername: "odei_user",
      consumedAtMs: now.getTime(),
    });
  });

  it("rejects unsafe records, malformed identifiers and invalid usernames before store access", async () => {
    const consumeChallenge = vi.fn();
    const service = createTelegramAccountLinkService({
      store: { createChallenge: vi.fn(), consumeChallenge },
      clock: () => now,
    });
    let getterCalled = false;
    const unsafe = { workspaceId, adminUserId };
    Object.defineProperty(unsafe, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return tenantId;
      },
    });
    await expect(service.createChallenge(unsafe)).rejects.toThrow(/own data properties/);
    await expect(service.createChallenge({ tenantId: "bad", workspaceId, adminUserId })).rejects.toThrow(
      /UUID/,
    );
    await expect(service.consumeChallenge({ token: "bad", telegramUserId: "123" })).rejects.toThrow(/token/);
    await expect(
      service.consumeChallenge({
        token: `odqlink_${"A".repeat(43)}`,
        telegramUserId: "123",
        telegramUsername: "bad",
      }),
    ).rejects.toThrow(/username/);
    expect(getterCalled).toBe(false);
    expect(consumeChallenge).not.toHaveBeenCalled();
  });

  it("rejects unsafe durable challenge decisions without invoking result getters", async () => {
    let getterCalled = false;
    const unsafeCreation = { created: true };
    Object.defineProperty(unsafeCreation, "challengeId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "unexpected";
      },
    });
    const creationService = createTelegramAccountLinkService({
      store: {
        createChallenge: async () => unsafeCreation,
        consumeChallenge: vi.fn(),
      },
      clock: () => now,
    });
    await expect(creationService.createChallenge({ tenantId, workspaceId, adminUserId })).rejects.toThrow(
      /own data properties/,
    );

    const consumeService = createTelegramAccountLinkService({
      store: {
        createChallenge: vi.fn(),
        consumeChallenge: async () => ({ linked: false, reason: "untrusted_reason" }),
      },
      clock: () => now,
    });
    await expect(
      consumeService.consumeChallenge({
        token: `odqlink_${"A".repeat(43)}`,
        telegramUserId: "123456789",
      }),
    ).rejects.toThrow(/invalid reason/);

    const unsupportedService = createTelegramAccountLinkService({
      store: {
        createChallenge: vi.fn(),
        consumeChallenge: async () => ({ linked: true, injected: true }),
      },
      clock: () => now,
    });
    await expect(
      unsupportedService.consumeChallenge({
        token: `odqlink_${"A".repeat(43)}`,
        telegramUserId: "123456789",
      }),
    ).rejects.toThrow(/supported own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects semantically inconsistent successful link results", async () => {
    const service = createTelegramAccountLinkService({
      store: {
        createChallenge: vi.fn(),
        consumeChallenge: async () => ({
          linked: true,
          linkId: "00000000-0000-4000-8000-000000000004",
          tenantId,
          workspaceId,
          adminUserId,
          telegramUserId: "999999999",
          telegramUsername: "odei_user",
          linkedAt: now.toISOString(),
        }),
      },
      clock: () => now,
    });
    await expect(
      service.consumeChallenge({
        token: `odqlink_${"A".repeat(43)}`,
        telegramUserId: "123456789",
        telegramUsername: "odei_user",
      }),
    ).rejects.toThrow(/inconsistent Telegram user/);
  });

  it("validates the injected Date clock without invoking an overridden instance method", async () => {
    let getterCalled = false;
    const clockValue = new Date("2026-12-27T00:00:00.000Z");
    Object.defineProperty(clockValue, "getTime", {
      get() {
        getterCalled = true;
        throw new Error("untrusted Date getter executed");
      },
    });
    const createChallenge = vi.fn(async () => ({ created: true }));
    const service = createTelegramAccountLinkService({
      store: { createChallenge, consumeChallenge: vi.fn() },
      clock: () => clockValue,
    });

    await expect(service.createChallenge({ tenantId, workspaceId, adminUserId })).resolves.toMatchObject({
      created: true,
      expiresAt: "2026-12-27T00:10:00.000Z",
    });
    expect(createChallenge).toHaveBeenCalledWith(
      expect.objectContaining({ createdAtMs: Date.parse("2026-12-27T00:00:00.000Z") }),
    );
    expect(getterCalled).toBe(false);
  });

  it("fails closed when the injected clock is invalid", async () => {
    const service = createTelegramAccountLinkService({
      store: { createChallenge: vi.fn(), consumeChallenge: vi.fn() },
      clock: () => new Date(Number.NaN),
    });
    await expect(service.createChallenge({ tenantId, workspaceId, adminUserId })).rejects.toThrow(
      /valid Date/,
    );
  });
});
