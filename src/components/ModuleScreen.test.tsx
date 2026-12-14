import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { modules } from "../data/modules";
import type { AdminModule } from "../lib/adminApi";
import type { ModuleReport } from "../lib/moduleReports";
import { ModuleScreen } from "./ModuleScreen";

const core = modules[0];
const execution = modules.find((item) => item.id === "OQ-16") ?? modules[15];

function report(overrides: Partial<ModuleReport> = {}): ModuleReport {
  return {
    id: "OQ-01",
    name: core.name,
    division: core.division,
    workstreamState: "active",
    deliveryStatus: "In progress",
    dependencies: [],
    acceptanceScope: ["tenant/workspace isolation", "event contracts and orchestration"],
    implementation: {
      status: "implemented",
      engine: "server/modules/core-context.mjs",
      exports: ["attachCoreRequestContext", "createCoreDomainEvent", "requireCoreRequestContext"],
      exportCount: 3,
    },
    integration: {
      mode: "adapter-interface",
      providerSeams: ["event-bus", "feature-flag-service"],
      note: "Provider contract is implemented; credentials and network access are absent, so no call is attempted.",
    },
    selfCheck: {
      status: "pass",
      observed: { correlationIdBound: true, tenantBound: true },
      detail: null,
    },
    ...overrides,
  };
}

describe("Module screen", () => {
  it.each(modules)("renders the $id module identity and honest evidence fallback", (baseline) => {
    render(
      <ModuleScreen
        baseline={baseline}
        report={null}
        reportState="unavailable"
        reportError="Module report API did not answer."
        onBack={() => {}}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: baseline.name })).toBeInTheDocument();
    expect(screen.getByText(baseline.responsibility)).toBeInTheDocument();
    expect(screen.getByText("Implementation evidence unavailable")).toBeInTheDocument();
    expect(screen.getByText("Module report API did not answer.")).toBeInTheDocument();
  });

  it("renders the registry baseline even when the report API is not answering", () => {
    render(
      <ModuleScreen
        baseline={core}
        report={null}
        reportState="unavailable"
        reportError="Module report API did not answer."
        onBack={() => {}}
      />,
    );

    expect(screen.getByRole("heading", { level: 1, name: core.name })).toBeInTheDocument();
    expect(screen.getByText(core.responsibility)).toBeInTheDocument();
    expect(screen.getByText("Implementation evidence unavailable")).toBeInTheDocument();
    expect(screen.getByText("Module report API did not answer.")).toBeInTheDocument();
    // Nothing may be claimed about an engine it could not read.
    expect(screen.queryByText(/server\/modules\//)).not.toBeInTheDocument();
    expect(screen.queryByText(/Self-check/)).not.toBeInTheDocument();
  });

  it("says it is still loading rather than implying the module has no implementation", () => {
    render(
      <ModuleScreen baseline={core} report={null} reportState="loading" reportError="" onBack={() => {}} />,
    );

    expect(screen.getByText("Loading implementation evidence")).toBeInTheDocument();
  });

  it("shows the engine, its exports, the self-check and the closed provider seams", () => {
    render(
      <ModuleScreen baseline={core} report={report()} reportState="ready" reportError="" onBack={() => {}} />,
    );

    expect(screen.getByText("server/modules/core-context.mjs")).toBeInTheDocument();
    const exports = screen.getByRole("list", { name: "Exported functions" });
    expect(within(exports).getAllByRole("listitem")).toHaveLength(3);
    expect(within(exports).getByText("requireCoreRequestContext")).toBeInTheDocument();

    expect(screen.getByText("PASS")).toBeInTheDocument();
    expect(screen.getByText("correlationIdBound")).toBeInTheDocument();

    const seams = screen.getByRole("list", { name: "Provider seams" });
    expect(within(seams).getAllByRole("listitem")).toHaveLength(2);
    expect(within(seams).getAllByText("Not connected")).toHaveLength(2);
    expect(screen.getByText("No upstream module")).toBeInTheDocument();
  });

  it("renders server-persisted acceptance evidence separately from deterministic self-checks", () => {
    const serverModule: AdminModule = {
      id: "OQ-01",
      name: core.name,
      status: "In progress",
      owner: "Platform Engineering",
      health: "healthy",
      evidence: [
        {
          kind: "unit_tests",
          reference: "https://github.com/helloinnovators5/ODEIQuant-/actions/runs/123",
          recordedAt: "2026-12-13T08:00:00.000Z",
        },
      ],
    };
    render(
      <ModuleScreen
        baseline={core}
        report={report()}
        reportState="ready"
        reportError=""
        serverModule={serverModule}
        onBack={() => {}}
      />,
    );

    expect(screen.getByRole("region", { name: "Authoritative registry evidence" })).toBeInTheDocument();
    expect(screen.getByText("Platform Engineering")).toBeInTheDocument();
    expect(screen.getByText("healthy")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Recorded acceptance evidence" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "https://github.com/helloinnovators5/ODEIQuant-/actions/runs/123",
      }),
    ).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: /actions\/runs\/123/ })).toHaveAttribute("target", "_blank");
    expect(screen.getByText(/does not infer a passing build/)).toBeInTheDocument();
  });

  it("states when the authoritative module has no recorded acceptance evidence", () => {
    render(
      <ModuleScreen
        baseline={core}
        report={report()}
        reportState="ready"
        reportError=""
        serverModule={{ id: "OQ-01", name: core.name, status: "Not started" }}
        onBack={() => {}}
      />,
    );

    expect(
      screen.getByText(
        "No passing acceptance evidence is recorded for this module in the authoritative registry.",
      ),
    ).toBeInTheDocument();
  });

  it("does not turn non-HTTPS evidence references into clickable links", () => {
    render(
      <ModuleScreen
        baseline={core}
        report={report()}
        reportState="ready"
        reportError=""
        serverModule={{
          id: "OQ-01",
          name: core.name,
          status: "In progress",
          evidence: [
            {
              kind: "unit_tests",
              reference: "http://example.invalid/test-run",
              recordedAt: "2026-12-13T08:00:00.000Z",
            },
          ],
        }}
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("http://example.invalid/test-run").tagName).toBe("CODE");
    expect(screen.queryByRole("link", { name: "http://example.invalid/test-run" })).not.toBeInTheDocument();
  });

  it("keeps the fail-closed statement visible on every module", () => {
    render(
      <ModuleScreen
        baseline={execution}
        report={report({ id: execution.id, name: execution.name })}
        reportState="ready"
        reportError=""
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("Reads only · every write still needs an approval path")).toBeInTheDocument();
    expect(
      screen.getByText(/sends inputs to ODEI Quant.s stateless calculation API/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not submit orders, mutate tenant data or call external providers/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/without network access/i)).not.toBeInTheDocument();
  });

  it("reports a failing self-check instead of styling it as a pass", () => {
    render(
      <ModuleScreen
        baseline={core}
        report={report({
          selfCheck: { status: "fail", observed: {}, detail: "Journal entry did not balance." },
        })}
        reportState="ready"
        reportError=""
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("FAIL")).toBeInTheDocument();
    expect(screen.getByText("Journal entry did not balance.")).toBeInTheDocument();
    expect(screen.getByText("No observations were recorded by this self-check.")).toBeInTheDocument();
  });

  it("renders a list-valued observation as readable text instead of an array dump", () => {
    render(
      <ModuleScreen
        baseline={core}
        report={report({
          selfCheck: {
            status: "pass",
            observed: { metrics: ["annualizedSharpeRatio", "maxDrawdown"], periods: 4 },
            detail: null,
          },
        })}
        reportState="ready"
        reportError=""
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("annualizedSharpeRatio, maxDrawdown")).toBeInTheDocument();
    expect(screen.getByText("metrics")).toBeInTheDocument();
  });

  it("returns to the registry from the screen's own control", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <ModuleScreen baseline={core} report={report()} reportState="ready" reportError="" onBack={onBack} />,
    );

    await user.click(screen.getByRole("button", { name: /Back to registry/ }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("does not expose a registered workbench without explicit research access", () => {
    render(
      <ModuleScreen
        baseline={execution}
        report={report({ id: execution.id, name: execution.name })}
        reportState="ready"
        reportError=""
        canRunWorkbench={false}
        onBack={() => {}}
      />,
    );

    expect(screen.queryByRole("region", { name: "OQ-16 workbench" })).not.toBeInTheDocument();
  });

  it("exposes the registered workbench when research access is granted", () => {
    render(
      <ModuleScreen
        baseline={execution}
        report={report({ id: execution.id, name: execution.name })}
        reportState="ready"
        reportError=""
        canRunWorkbench
        onBack={() => {}}
      />,
    );

    expect(screen.getByRole("region", { name: "OQ-16 workbench" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resolve mode" })).toBeInTheDocument();
  });

  it("resets workbench inputs when navigating directly between module screens", () => {
    const view = render(
      <ModuleScreen
        baseline={core}
        report={null}
        reportState="unavailable"
        reportError=""
        canRunWorkbench
        onBack={() => {}}
      />,
    );

    const eventType = screen.getByRole("textbox", { name: /Event type/ });
    expect(eventType).toHaveValue("order.placed");

    view.rerender(
      <ModuleScreen
        baseline={execution}
        report={null}
        reportState="unavailable"
        reportError=""
        canRunWorkbench
        onBack={() => {}}
      />,
    );

    expect(screen.queryByRole("textbox", { name: /Event type/ })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Requested mode/ })).toHaveValue("sandbox");
    expect(screen.getByRole("button", { name: "Resolve mode" })).toBeInTheDocument();
  });

  it("lists dependencies when the module has them", () => {
    render(
      <ModuleScreen
        baseline={execution}
        report={report({ id: execution.id, dependencies: ["OQ-01", "OQ-06"] })}
        reportState="ready"
        reportError=""
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("OQ-01, OQ-06")).toBeInTheDocument();
  });
});
