import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApprovalQueue } from "./ApprovalQueue";
import { cancelChangeRequest, createChangeRequest, decideChangeRequest } from "../lib/adminApi";

vi.mock("../lib/adminApi", () => ({
  cancelChangeRequest: vi.fn(),
  createChangeRequest: vi.fn(),
  decideChangeRequest: vi.fn(),
}));

const row = {
  id: "00000000-0000-4000-8000-000000000071",
  requesterId: "00000000-0000-4000-8000-000000000072",
  operation: "environment_variable.sync",
  targetReference: "vercel:project:preview",
  requestFingerprint: "a".repeat(64),
  changeReason: "Update the preview environment configuration.",
  state: "awaiting-approval" as const,
  createdAt: "2026-12-12T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
  approvalCount: 0,
};

describe("MAC approval workflows", () => {
  beforeEach(() => vi.resetAllMocks());

  it("submits a non-secret JSON request and refreshes the authoritative queue", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    render(<ApprovalQueue rows={[]} canRead canCreate canDecide canCancel onChanged={onChanged} />);

    await user.type(screen.getByLabelText("Change reason"), "Update the preview API configuration.");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    await waitFor(() =>
      expect(createChangeRequest).toHaveBeenCalledWith({
        operation: "environment_variable.sync",
        targetReference: "vercel:project:preview",
        changeReason: "Update the preview API configuration.",
        payload: { environment: "preview", variableReferences: [] },
      }),
    );
    expect(onChanged).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("The server accepted the operation.");
  });

  it("submits independent approval and rejection decisions with a reason", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockResolvedValue(undefined);
    render(<ApprovalQueue rows={[row]} canRead canCreate canDecide canCancel onChanged={onChanged} />);

    await user.type(
      screen.getByLabelText(`Reason for request ${row.id}`),
      "Reviewed against the change policy.",
    );
    await user.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() =>
      expect(decideChangeRequest).toHaveBeenCalledWith(
        row.id,
        "approved",
        "Reviewed against the change policy.",
      ),
    );
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it("submits cancellation through the requester-authorized server route", async () => {
    const user = userEvent.setup();
    render(
      <ApprovalQueue
        rows={[row]}
        canRead
        canCreate
        canDecide
        canCancel
        onChanged={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    await user.type(screen.getByLabelText(`Reason for request ${row.id}`), "Request withdrawn by its owner.");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(cancelChangeRequest).toHaveBeenCalledWith(row.id, "Request withdrawn by its owner."),
    );
  });

  it("keeps the queue read-only when the session has no mutation grants", () => {
    render(
      <ApprovalQueue
        rows={[row]}
        canRead
        canCreate={false}
        canDecide={false}
        canCancel={false}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.getByText(row.changeReason)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit for approval" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reject" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.getByText(/Read-only: no decision or cancellation grant/)).toBeInTheDocument();
  });

  it("allows request creation without granting queue read or decision rights", () => {
    render(
      <ApprovalQueue
        rows={null}
        canRead={false}
        canCreate
        canDecide={false}
        canCancel={false}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Submit for approval" })).toBeInTheDocument();
    expect(screen.getByText("Queue details are not available")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows decision and cancellation actions independently", () => {
    render(
      <ApprovalQueue
        rows={[row]}
        canRead
        canCreate={false}
        canDecide
        canCancel={false}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("does not submit malformed payload JSON", async () => {
    const user = userEvent.setup();
    render(<ApprovalQueue rows={[]} canRead canCreate canDecide canCancel onChanged={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Non-secret request payload (JSON)"), {
      target: { value: "{broken" },
    });
    await user.type(screen.getByLabelText("Change reason"), "Update the preview API configuration.");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));
    expect(createChangeRequest).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Payload must be valid JSON.");
  });
  it("does not misreport an accepted change when the queue refresh fails", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn().mockRejectedValue(new Error("refresh unavailable"));
    vi.mocked(createChangeRequest).mockResolvedValue(undefined);
    render(<ApprovalQueue rows={[]} canRead canCreate canDecide canCancel onChanged={onChanged} />);

    await user.type(screen.getByLabelText("Change reason"), "Update the preview API configuration.");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "The server accepted the operation, but the queue could not be refreshed",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(createChangeRequest).toHaveBeenCalledOnce();
  });
});
