import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoDataControls } from "./DemoDataControls";
import { requestDemoDataOperation } from "../lib/adminApi";

vi.mock("../lib/adminApi", () => ({
  requestDemoDataOperation: vi.fn(),
}));

const rows = [
  {
    id: "00000000-0000-4000-8000-000000000071",
    scopeId: "integration-test",
    synthetic: true as const,
    providerKey: "test-fixtures",
    supportedActions: ["seed", "reset", "remove"] as const,
    state: "ready" as const,
    createdAt: "2026-12-12T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000072",
    scopeId: "backtest-fixtures",
    synthetic: true as const,
    providerKey: "test-fixtures",
    supportedActions: ["seed", "reset", "remove"] as const,
    state: "hidden" as const,
    createdAt: "2026-12-11T00:00:00.000Z",
  },
];

describe("DemoDataControls", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    let keyIndex = 0;
    vi.stubGlobal("crypto", {
      randomUUID: vi.fn(() => `demo-operation-key-${String(++keyIndex).padStart(6, "0")}`),
    });
    vi.mocked(requestDemoDataOperation).mockResolvedValue({
      operationId: "00000000-0000-4000-8000-000000000073",
      state: "succeeded",
      acceptedAt: "2026-12-12T00:00:00.000Z",
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("turns off all eligible datasets through server operations and refreshes the snapshot", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    render(<DemoDataControls rows={rows} canManage canRemove onChanged={onChanged} />);

    await user.type(
      screen.getByLabelText("Reason for governed operation"),
      "Disable synthetic datasets after test execution.",
    );
    await user.click(screen.getByRole("button", { name: "Turn OFF all" }));

    await waitFor(() => expect(requestDemoDataOperation).toHaveBeenCalledTimes(2));
    expect(requestDemoDataOperation).toHaveBeenNthCalledWith(
      1,
      {
        action: "disable",
        scopeId: rows[0].scopeId,
        datasetId: rows[0].id,
        changeReason: "Disable synthetic datasets after test execution.",
      },
      "demo-operation-key-000001",
    );
    expect(requestDemoDataOperation).toHaveBeenNthCalledWith(
      2,
      {
        action: "disable",
        scopeId: rows[1].scopeId,
        datasetId: rows[1].id,
        changeReason: "Disable synthetic datasets after test execution.",
      },
      "demo-operation-key-000002",
    );
    expect(onChanged).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("2 dataset operation(s) were accepted");
  });

  it("requires the exact dataset-specific phrase before removal", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    vi.mocked(requestDemoDataOperation).mockResolvedValueOnce({
      operationId: "00000000-0000-4000-8000-000000000074",
      state: "awaiting-approval",
      acceptedAt: "2026-12-12T00:00:00.000Z",
    });
    render(<DemoDataControls rows={[rows[0]]} canManage canRemove onChanged={onChanged} />);
    const remove = screen.getByRole("button", { name: "Remove" });
    expect(remove).toBeDisabled();

    await user.type(
      screen.getByLabelText("Reason for governed operation"),
      "Remove the retired synthetic fixture.",
    );
    await user.type(screen.getByLabelText(`Confirm removal of ${rows[0].id}`), `REMOVE ${rows[0].id}`);
    await user.click(remove);

    await waitFor(() =>
      expect(requestDemoDataOperation).toHaveBeenCalledWith(
        {
          action: "remove",
          scopeId: rows[0].scopeId,
          datasetId: rows[0].id,
          confirmation: `REMOVE ${rows[0].id}`,
          changeReason: "Remove the retired synthetic fixture.",
        },
        "demo-operation-key-000001",
      ),
    );
    expect(onChanged).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dataset removal request accepted. Operation 00000000-0000-4000-8000-000000000074 state: awaiting-approval.",
    );
  });

  it("disables removal until the dataset has a registered cleanup provider", () => {
    const unconfigured = { ...rows[0], providerKey: "unconfigured" };
    render(<DemoDataControls rows={[unconfigured]} canManage canRemove onChanged={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
    expect(screen.getByText("Cleanup provider not configured")).toBeInTheDocument();
  });

  it("exposes seed and reset only when the registered fixture provider supports them", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    render(<DemoDataControls rows={[rows[0]]} canManage canRemove onChanged={onChanged} />);
    await user.type(
      screen.getByLabelText("Reason for governed operation"),
      "Seed the synthetic market-data fixture for autonomous testing.",
    );
    await user.click(screen.getByRole("button", { name: "Seed" }));
    await waitFor(() =>
      expect(requestDemoDataOperation).toHaveBeenCalledWith(
        {
          action: "seed",
          scopeId: rows[0].scopeId,
          datasetId: rows[0].id,
          changeReason: "Seed the synthetic market-data fixture for autonomous testing.",
        },
        "demo-operation-key-000001",
      ),
    );
    expect(onChanged).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });

  it("keeps removal separate from bulk lifecycle management", () => {
    render(<DemoDataControls rows={[rows[0]]} canManage={false} canRemove onChanged={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Turn ON all" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn OFF all" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });

  it("hides lifecycle mutation controls from a read-only administrator", () => {
    render(<DemoDataControls rows={rows} canManage={false} canRemove={false} onChanged={vi.fn()} />);
    expect(screen.getByText(/read-only demo-data access/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn ON all" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn OFF all" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("does not represent seed or reset as available without a fixture provider", () => {
    const unconfigured = { ...rows[0], providerKey: "unconfigured", supportedActions: [] };
    render(<DemoDataControls rows={[unconfigured]} canManage canRemove onChanged={vi.fn()} />);
    expect(screen.getByRole("note")).toHaveTextContent("Seed and reset remain unavailable");
    expect(screen.queryByRole("button", { name: /seed|reset/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });
  it("keeps bulk operation acceptance visible when the inventory refresh fails", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockRejectedValue(new Error("refresh unavailable"));
    render(<DemoDataControls rows={rows} canManage canRemove onChanged={onChanged} />);

    await user.type(
      screen.getByLabelText("Reason for governed operation"),
      "Disable synthetic datasets after test execution.",
    );
    await user.click(screen.getByRole("button", { name: "Turn OFF all" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "2 dataset operation(s) were accepted, but the inventory refresh failed",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestDemoDataOperation).toHaveBeenCalledTimes(2);
  });

  it("keeps removal acceptance visible when the inventory refresh fails", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockRejectedValue(new Error("refresh unavailable"));
    render(<DemoDataControls rows={[rows[0]]} canManage canRemove onChanged={onChanged} />);

    await user.type(
      screen.getByLabelText("Reason for governed operation"),
      "Remove the retired synthetic fixture.",
    );
    await user.type(screen.getByLabelText(`Confirm removal of ${rows[0].id}`), `REMOVE ${rows[0].id}`);
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dataset removal request accepted. Operation 00000000-0000-4000-8000-000000000073 state: succeeded. The inventory refresh failed",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestDemoDataOperation).toHaveBeenCalledOnce();
  });
});
