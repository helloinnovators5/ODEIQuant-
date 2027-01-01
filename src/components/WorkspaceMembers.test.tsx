import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceMembers } from "./WorkspaceMembers";

const api = vi.hoisted(() => ({
  createWorkspaceInvitation: vi.fn(),
  getWorkspaceInvitations: vi.fn(),
  revokeWorkspaceInvitation: vi.fn(),
}));

vi.mock("../lib/adminApi", () => api);

const invitation = {
  invitationId: "11111111-1111-4111-8111-111111111111",
  email: "member@example.test",
  role: "workspace_member" as const,
  status: "pending" as const,
  expiresAt: "2027-01-02T00:00:00.000Z",
  deliveryState: "not_configured" as const,
};

describe("WorkspaceMembers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getWorkspaceInvitations.mockResolvedValue({ items: [] });
    api.createWorkspaceInvitation.mockResolvedValue({
      ...invitation,
      invitationToken: "A".repeat(43),
    });
    api.revokeWorkspaceInvitation.mockResolvedValue({ revoked: true });
  });

  it("does not fetch private workspace invitations before authentication", () => {
    render(<WorkspaceMembers authenticated={false} />);
    expect(screen.getByText("Sign in to manage workspace membership.")).toBeInTheDocument();
    expect(api.getWorkspaceInvitations).not.toHaveBeenCalled();
  });

  it("creates a single-use invitation and explains that delivery is not configured", async () => {
    render(<WorkspaceMembers authenticated />);
    await waitFor(() => expect(api.getWorkspaceInvitations).toHaveBeenCalledOnce());

    fireEvent.change(screen.getByLabelText("Recipient email"), {
      target: { value: "new.member@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create one-day invitation" }));

    await waitFor(() =>
      expect(api.createWorkspaceInvitation).toHaveBeenCalledWith({
        email: "new.member@example.test",
        role: "workspace_member",
        expiresInSeconds: 86_400,
      }),
    );
    expect(await screen.findByLabelText("Single-use workspace invitation link")).toHaveValue(
      `${window.location.origin}/#/invite?token=${"A".repeat(43)}`,
    );
    expect(screen.getByText(/not emailed automatically/i)).toBeInTheDocument();
    expect(screen.getByText(/Delivery status: not_configured/i)).toBeInTheDocument();
  });

  it("revokes a pending invitation and refreshes the list", async () => {
    api.getWorkspaceInvitations
      .mockResolvedValueOnce({ items: [invitation] })
      .mockResolvedValueOnce({ items: [] });
    render(<WorkspaceMembers authenticated />);

    expect(await screen.findByText("member@example.test")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(api.revokeWorkspaceInvitation).toHaveBeenCalledWith(invitation.invitationId));
    expect(
      await screen.findByText("Invitation revoked. Its token can no longer be accepted."),
    ).toBeInTheDocument();
    expect(screen.getByText("No pending invitations in this workspace.")).toBeInTheDocument();
  });
});
