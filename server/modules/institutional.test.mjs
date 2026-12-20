import { describe, expect, it } from "vitest";
import {
  MANDATE_LOCKED_FIELDS,
  assertDeskIsolation,
  describeInstitutionalControls,
  evaluateMandate,
} from "./institutional.mjs";

const mandate = {
  maxNotionalMinor: 10_000_000,
  allowedInstruments: ["AAPL", "MSFT"],
  allowedDesks: ["desk-north", "desk-south"],
  secondApprovalAboveMinor: 5_000_000,
};

describe("OQ-24 institutional and white label", () => {
  it("permits an order inside the mandate and flags the second-approval band", () => {
    expect(
      evaluateMandate({
        mandate,
        order: { instrument: "AAPL", notionalMinor: 1_000_000, deskId: "desk-north" },
      }),
    ).toEqual({ allowed: true, requiresSecondApproval: false, reasons: [] });
    expect(
      evaluateMandate({
        mandate,
        order: { instrument: "MSFT", notionalMinor: 6_000_000, deskId: "desk-south" },
      }),
    ).toMatchObject({ allowed: true, requiresSecondApproval: true });
  });

  it("refuses instruments, desks and notionals outside the mandate", () => {
    expect(
      evaluateMandate({ mandate, order: { instrument: "TSLA", notionalMinor: 1_000, deskId: "desk-north" } })
        .reasons,
    ).toEqual(["instrument_not_in_mandate"]);
    expect(
      evaluateMandate({ mandate, order: { instrument: "AAPL", notionalMinor: 1_000, deskId: "desk-east" } })
        .reasons,
    ).toEqual(["desk_not_in_mandate"]);
    expect(
      evaluateMandate({
        mandate,
        order: { instrument: "AAPL", notionalMinor: 20_000_000, deskId: "desk-north" },
      }).reasons,
    ).toEqual(["notional_above_mandate"]);
  });

  it("enforces desk isolation as an error rather than a filter", () => {
    expect(assertDeskIsolation({ actorDeskId: "desk-north", resourceDeskId: "desk-north" })).toEqual({
      isolated: true,
      deskId: "desk-north",
    });
    expect(() => assertDeskIsolation({ actorDeskId: "desk-north", resourceDeskId: "desk-south" })).toThrow(
      /Cross-desk/,
    );
    expect(() => assertDeskIsolation({ actorDeskId: "", resourceDeskId: "desk-north" })).toThrow(
      /actorDeskId/,
    );
  });

  it("publishes the locked mandate fields and isolation dimensions", () => {
    const controls = describeInstitutionalControls();
    expect(controls.lockedMandateFields).toEqual(MANDATE_LOCKED_FIELDS);
    expect(controls.isolationDimensions).toEqual(["tenant", "workspace", "desk"]);
    expect(() => evaluateMandate({ mandate: { ...mandate, maxNotionalMinor: 0 }, order: {} })).toThrow(
      /maxNotionalMinor/,
    );
  });
});

describe("OQ-24 strict institutional mandate schema", () => {
  it("rejects empty, duplicated and malformed instrument or desk scopes", () => {
    expect(() =>
      evaluateMandate({
        mandate: { ...mandate, allowedInstruments: [] },
        order: { instrument: "AAPL", notionalMinor: 1_000, deskId: "desk-north" },
      }),
    ).toThrow(/unique, valid allowed instruments/);
    expect(() =>
      evaluateMandate({
        mandate: { ...mandate, allowedDesks: ["desk-north", "desk-north"] },
        order: { instrument: "AAPL", notionalMinor: 1_000, deskId: "desk-north" },
      }),
    ).toThrow(/unique, valid allowed desks/);
    expect(() =>
      evaluateMandate({
        mandate: { ...mandate, secondApprovalAboveMinor: 20_000_000 },
        order: { instrument: "AAPL", notionalMinor: 1_000, deskId: "desk-north" },
      }),
    ).toThrow(/within the notional limit/);
  });
});
