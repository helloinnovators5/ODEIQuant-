import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Workbench } from "./Workbench";
import { WORKBENCH_SPECS, workbenchDefaults, workbenchSpecFor } from "../data/workbench";
import { runModuleWorkbench } from "../lib/workbench";

vi.mock("../lib/workbench", () => ({
  runModuleWorkbench: vi.fn(),
}));

describe("Workbench request lifecycle", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("labels its provider-free calculation surface as deterministic", () => {
    const spec = workbenchSpecFor("OQ-01");
    if (!spec) throw new Error("OQ-01 workbench spec missing");
    render(<Workbench spec={spec} />);

    expect(screen.getByRole("heading", { name: "Deterministic workbench" })).toBeInTheDocument();
    expect(screen.getByText("Stateless API · no provider")).toBeInTheDocument();
  });

  it("clears an earlier result while a new calculation is running", async () => {
    const user = userEvent.setup();
    vi.mocked(runModuleWorkbench)
      .mockResolvedValueOnce({ module: "OQ-01", result: { first: "result" } })
      .mockImplementationOnce(() => new Promise(() => {}));
    const spec = workbenchSpecFor("OQ-01");
    if (!spec) throw new Error("OQ-01 workbench spec missing");
    render(<Workbench spec={spec} />);

    await user.click(screen.getByRole("button", { name: spec.action }));
    expect(screen.getByText("result")).toBeInTheDocument();

    await user.clear(screen.getByRole("textbox", { name: /Event type/ }));
    await user.type(screen.getByRole("textbox", { name: /Event type/ }), "order.updated");
    expect(screen.queryByText("result")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: spec.action }));
    expect(screen.queryByText("result")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Running the deterministic engine.");
  });

  it.each(Object.values(WORKBENCH_SPECS))(
    "renders and submits the complete $moduleId workbench contract",
    async (spec) => {
      const user = userEvent.setup();
      vi.mocked(runModuleWorkbench).mockResolvedValue({
        module: spec.moduleId,
        result: { accepted: true },
      });
      render(<Workbench spec={spec} />);

      expect(screen.getByRole("heading", { name: "Deterministic workbench" })).toBeInTheDocument();
      for (const field of spec.fields) {
        const fieldId = `wb-${spec.moduleId}-${field.name}`;
        const fieldElement = document.getElementById(fieldId);
        expect(fieldElement).toBeInTheDocument();
        expect(fieldElement?.closest("label")).toHaveAttribute("for", fieldId);
      }

      await user.click(screen.getByRole("button", { name: spec.action }));

      expect(runModuleWorkbench).toHaveBeenCalledWith(
        spec.moduleId,
        workbenchDefaults(spec),
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
      expect(await screen.findByText("true", { selector: "dd" })).toBeInTheDocument();
      expect(screen.getByLabelText("Workbench result")).toHaveAttribute("aria-live", "polite");
    },
  );

  it("aborts an in-flight request when its module screen unmounts", async () => {
    const user = userEvent.setup();
    let requestSignal: AbortSignal | undefined;
    vi.mocked(runModuleWorkbench).mockImplementation((_moduleId, _values, options) => {
      requestSignal = options?.signal;
      return new Promise(() => {});
    });
    const spec = workbenchSpecFor("OQ-01");
    if (!spec) throw new Error("OQ-01 workbench spec missing");
    const view = render(<Workbench spec={spec} />);

    await user.click(screen.getByRole("button", { name: spec.action }));
    expect(requestSignal?.aborted).toBe(false);
    view.unmount();
    expect(requestSignal?.aborted).toBe(true);
  });
});
