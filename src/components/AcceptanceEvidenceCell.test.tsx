import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { REQUIRED_ACCEPTANCE_EVIDENCE_KINDS } from "../lib/moduleAcceptanceEvidence";
import { AcceptanceEvidenceCell } from "./AcceptanceEvidenceCell";

describe("AcceptanceEvidenceCell", () => {
  it("shows unavailable when the authoritative registry row is missing", () => {
    render(
      <table>
        <tbody>
          <tr>
            <AcceptanceEvidenceCell record={null} />
          </tr>
        </tbody>
      </table>,
    );

    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });

  it("shows incomplete evidence coverage without styling it as complete", () => {
    render(
      <table>
        <tbody>
          <tr>
            <AcceptanceEvidenceCell
              record={{
                id: "OQ-01",
                name: "Core",
                status: "In progress",
                evidence: [{ kind: "unit_tests", reference: "ci/123", recordedAt: "2026-12-13T08:00:00Z" }],
              }}
            />
          </tr>
        </tbody>
      </table>,
    );

    expect(screen.getByText("1/6 recorded")).toBeInTheDocument();
    expect(screen.getByText("1/6 recorded").closest("span")).toHaveClass("muted");
  });

  it("shows complete coverage only when all six distinct required kinds are present", () => {
    render(
      <table>
        <tbody>
          <tr>
            <AcceptanceEvidenceCell
              record={{
                id: "OQ-01",
                name: "Core",
                status: "Verified built",
                evidence: REQUIRED_ACCEPTANCE_EVIDENCE_KINDS.map((kind) => ({
                  kind,
                  reference: `ci/${kind}`,
                  recordedAt: "2026-12-13T08:00:00Z",
                })),
              }}
            />
          </tr>
        </tbody>
      </table>,
    );

    expect(screen.getByText("6/6 recorded")).toBeInTheDocument();
    expect(screen.getByText("6/6 recorded").closest("span")).toHaveClass("green");
  });
});
