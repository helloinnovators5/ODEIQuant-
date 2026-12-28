import { describe, expect, it } from "vitest";
import { parseSettlementLedgerWorkerConfig } from "./settlement-ledger-worker-config.mjs";

const tenantId = "00000000-0000-4000-8000-000000000201";
const workspaceId = "00000000-0000-4000-8000-000000000202";
const base = {
  SETTLEMENT_LEDGER_TENANT_ID: tenantId,
  SETTLEMENT_LEDGER_WORKSPACE_ID: workspaceId,
  SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: JSON.stringify({
    USD: { debitAccount: "ASSET.CLEARING.USD", creditAccount: "ASSET.CASH.USD" },
    EUR: { debitAccount: "ASSET.CLEARING.EUR", creditAccount: "ASSET.CASH.EUR" },
  }),
};

describe("settlement ledger worker configuration", () => {
  it("requires explicit tenant/workspace scope and currency-qualified account mappings", () => {
    const config = parseSettlementLedgerWorkerConfig(base);
    expect(config).toMatchObject({
      tenantId,
      workspaceId,
      intervalMs: 15_000,
      batchSize: 100,
    });
    expect(
      config.resolveAccounts({
        settlementId: "00000000-0000-4000-8000-000000000203",
        tenantId,
        workspaceId,
        accountId: "00000000-0000-4000-8000-000000000204",
        currency: "EUR",
        state: "settled",
      }),
    ).toEqual({ debitAccount: "ASSET.CLEARING.EUR", creditAccount: "ASSET.CASH.EUR" });
  });

  it("accepts bounded polling and batch overrides", () => {
    expect(
      parseSettlementLedgerWorkerConfig({
        ...base,
        SETTLEMENT_LEDGER_WORKER_INTERVAL_MS: "1000",
        SETTLEMENT_LEDGER_WORKER_BATCH_SIZE: "500",
      }),
    ).toMatchObject({ intervalMs: 1000, batchSize: 500 });
  });

  it.each([
    [{ ...base, SETTLEMENT_LEDGER_TENANT_ID: "not-a-uuid" }],
    [{ ...base, SETTLEMENT_LEDGER_WORKSPACE_ID: undefined }],
    [{ ...base, SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: "not-json" }],
    [{ ...base, SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: "{}" }],
    [
      {
        ...base,
        SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: JSON.stringify({
          usd: { debitAccount: "A.USD", creditAccount: "B.USD" },
        }),
      },
    ],
    [
      {
        ...base,
        SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: JSON.stringify({
          USD: { debitAccount: "A.EUR", creditAccount: "B.USD" },
        }),
      },
    ],
    [
      {
        ...base,
        SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON: JSON.stringify({
          USD: { debitAccount: "A.USD", creditAccount: "A.USD" },
        }),
      },
    ],
    [{ ...base, SETTLEMENT_LEDGER_WORKER_INTERVAL_MS: "999" }],
    [{ ...base, SETTLEMENT_LEDGER_WORKER_BATCH_SIZE: "501" }],
  ])("rejects incomplete or unsafe worker configuration", (env) => {
    expect(() => parseSettlementLedgerWorkerConfig(env)).toThrow();
  });

  it("rejects a pending settlement outside configured scope or without a currency mapping", () => {
    const config = parseSettlementLedgerWorkerConfig(base);
    expect(() =>
      config.resolveAccounts({
        tenantId,
        workspaceId: "00000000-0000-4000-8000-000000000299",
        currency: "USD",
      }),
    ).toThrow(/outside/);
    expect(() =>
      config.resolveAccounts({
        tenantId,
        workspaceId,
        currency: "GBP",
      }),
    ).toThrow(/mapping/);
  });

  it("rejects accessor-backed pending settlement data without invoking the getter", () => {
    const config = parseSettlementLedgerWorkerConfig(base);
    let invoked = false;
    const settlement = { tenantId, workspaceId };
    Object.defineProperty(settlement, "currency", {
      enumerable: true,
      get() {
        invoked = true;
        throw new Error("must not execute");
      },
    });
    expect(() => config.resolveAccounts(settlement)).toThrow(/accessor/);
    expect(invoked).toBe(false);
  });
});
