import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelector } from "./WorkspaceSelector";
import { getAdminWorkspaces, type WorkspaceDiscoverySnapshot } from "../lib/adminApi";
import { selectAdminWorkspace } from "../lib/api";

vi.mock("../lib/adminApi", () => ({
  getAdminWorkspaces: vi.fn(),
}));
vi.mock("../lib/api", () => ({
  selectAdminWorkspace: vi.fn(),
}));

const workspace = {
  tenantId: "00000000-0000-4000-8000-000000000021",
  tenantName: "Example Tenant",
  workspaceId: "00000000-0000-4000-8000-000000000022",
  workspaceName: "Research Workspace",
  membershipId: "00000000-0000-4000-8000-000000000023",
  role: "workspace_admin",
};

describe("WorkspaceSelector", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads server-authoritative memberships and persists a selected workspace", async () => {
    const user = userEvent.setup();
    const onSelected = vi.fn().mockResolvedValue(undefined);
    const onRoleChanged = vi.fn();
    vi.mocked(getAdminWorkspaces).mockResolvedValue({
      items: [workspace],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: false,
      nextCursor: null,
    });
    vi.mocked(selectAdminWorkspace).mockResolvedValue({
      tenantId: workspace.tenantId,
      workspaceId: workspace.workspaceId,
      membershipId: workspace.membershipId,
      role: workspace.role,
    });

    render(<WorkspaceSelector authenticated onSelected={onSelected} onRoleChanged={onRoleChanged} />);
    const selector = await screen.findByRole("combobox", { name: "Select workspace" });
    expect(selector).toHaveDisplayValue("Choose a workspace");
    await user.selectOptions(selector, workspace.workspaceId);

    await waitFor(() => expect(selectAdminWorkspace).toHaveBeenCalledWith(workspace.workspaceId));
    expect(onSelected).toHaveBeenCalledOnce();
    expect(onRoleChanged).toHaveBeenCalledWith(workspace.role);
    expect(selector).toHaveValue(workspace.workspaceId);
    expect(screen.getByRole("status")).toHaveTextContent("Workspace selection was confirmed by the server.");
  });

  it("restores the server-selected workspace role from the first discovery response", async () => {
    const onRoleChanged = vi.fn();
    vi.mocked(getAdminWorkspaces).mockResolvedValue({
      items: [workspace],
      selectedWorkspaceId: workspace.workspaceId,
      selectedWorkspaceRole: workspace.role,
      hasMore: false,
      nextCursor: null,
    });
    render(<WorkspaceSelector authenticated onSelected={vi.fn()} onRoleChanged={onRoleChanged} />);
    await screen.findByRole("combobox", { name: "Select workspace" });
    await waitFor(() => expect(onRoleChanged).toHaveBeenCalledWith(workspace.role));
  });

  it("loads additional workspace pages without duplicating existing memberships", async () => {
    const user = userEvent.setup();
    const nextWorkspace = {
      ...workspace,
      workspaceId: "00000000-0000-4000-8000-000000000024",
      workspaceName: "Execution Workspace",
      membershipId: "00000000-0000-4000-8000-000000000025",
    };
    vi.mocked(getAdminWorkspaces)
      .mockResolvedValueOnce({
        items: [workspace],
        selectedWorkspaceId: null,
        selectedWorkspaceRole: null,
        hasMore: true,
        nextCursor: workspace.workspaceId,
      })
      .mockResolvedValueOnce({
        items: [workspace, nextWorkspace],
        selectedWorkspaceId: null,
        selectedWorkspaceRole: null,
        hasMore: false,
        nextCursor: null,
      });

    render(<WorkspaceSelector authenticated onSelected={vi.fn()} onRoleChanged={vi.fn()} />);
    const selector = await screen.findByRole("combobox", { name: "Select workspace" });
    await user.click(screen.getByRole("button", { name: "Load more workspaces" }));

    await waitFor(() => expect(getAdminWorkspaces).toHaveBeenNthCalledWith(2, workspace.workspaceId));
    expect(screen.getByRole("option", { name: /Execution Workspace/ })).toBeInTheDocument();
    expect(screen.getAllByRole("option", { name: /Research Workspace/ })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Load more workspaces" })).not.toBeInTheDocument();
    expect(selector).toBeInTheDocument();
  });

  it("discards a pending workspace page after the session becomes unauthenticated", async () => {
    const user = userEvent.setup();
    let resolvePage: (snapshot: WorkspaceDiscoverySnapshot) => void = () => {};
    const pendingPage = new Promise<WorkspaceDiscoverySnapshot>((resolve) => {
      resolvePage = resolve;
    });
    vi.mocked(getAdminWorkspaces)
      .mockResolvedValueOnce({
        items: [workspace],
        selectedWorkspaceId: null,
        selectedWorkspaceRole: null,
        hasMore: true,
        nextCursor: workspace.workspaceId,
      })
      .mockReturnValueOnce(pendingPage);
    const { rerender } = render(
      <WorkspaceSelector authenticated onSelected={vi.fn()} onRoleChanged={vi.fn()} />,
    );
    await screen.findByRole("combobox", { name: "Select workspace" });
    await user.click(screen.getByRole("button", { name: "Load more workspaces" }));

    rerender(<WorkspaceSelector authenticated={false} onSelected={vi.fn()} onRoleChanged={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Sign in to load memberships");

    await act(async () => {
      resolvePage({
        items: [
          {
            ...workspace,
            workspaceId: "00000000-0000-4000-8000-000000000026",
            workspaceName: "Private Workspace",
            membershipId: "00000000-0000-4000-8000-000000000027",
          },
        ],
        selectedWorkspaceId: null,
        selectedWorkspaceRole: null,
        hasMore: false,
        nextCursor: null,
      });
      await pendingPage;
    });

    expect(screen.queryByText(/Private Workspace/)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Select workspace" })).not.toBeInTheDocument();
  });

  it("discards a pending workspace selection when the session becomes unauthenticated", async () => {
    const user = userEvent.setup();
    let resolveSelection: (selection: {
      tenantId: string;
      workspaceId: string;
      membershipId: string;
      role: string;
    }) => void = () => {};
    const pendingSelection = new Promise<{
      tenantId: string;
      workspaceId: string;
      membershipId: string;
      role: string;
    }>((resolve) => {
      resolveSelection = resolve;
    });
    const onSelected = vi.fn().mockResolvedValue(undefined);
    const onRoleChanged = vi.fn();
    vi.mocked(getAdminWorkspaces).mockResolvedValue({
      items: [workspace],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: false,
      nextCursor: null,
    });
    vi.mocked(selectAdminWorkspace).mockReturnValue(pendingSelection);

    const { rerender } = render(
      <WorkspaceSelector authenticated onSelected={onSelected} onRoleChanged={onRoleChanged} />,
    );
    const selector = await screen.findByRole("combobox", { name: "Select workspace" });
    await user.selectOptions(selector, workspace.workspaceId);
    await waitFor(() => expect(selectAdminWorkspace).toHaveBeenCalledWith(workspace.workspaceId));

    rerender(
      <WorkspaceSelector authenticated={false} onSelected={onSelected} onRoleChanged={onRoleChanged} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Sign in to load memberships");

    await act(async () => {
      resolveSelection({
        tenantId: workspace.tenantId,
        workspaceId: workspace.workspaceId,
        membershipId: workspace.membershipId,
        role: workspace.role,
      });
      await pendingSelection;
    });

    expect(onRoleChanged).not.toHaveBeenCalledWith(workspace.role);
    expect(onSelected).not.toHaveBeenCalled();
    expect(screen.queryByRole("combobox", { name: "Select workspace" })).not.toBeInTheDocument();
  });

  it("does not query memberships before authentication", () => {
    render(<WorkspaceSelector authenticated={false} onSelected={vi.fn()} onRoleChanged={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Sign in to load memberships");
    expect(getAdminWorkspaces).not.toHaveBeenCalled();
  });

  it("shows unavailable membership data without inventing a workspace", async () => {
    vi.mocked(getAdminWorkspaces).mockRejectedValue(new Error("private server detail"));
    render(<WorkspaceSelector authenticated onSelected={vi.fn()} onRoleChanged={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Workspace memberships could not be loaded for this session.",
    );
    expect(screen.queryByRole("combobox", { name: "Select workspace" })).not.toBeInTheDocument();
  });

  it("does not change the selected workspace when the server rejects selection", async () => {
    const user = userEvent.setup();
    vi.mocked(getAdminWorkspaces).mockResolvedValue({
      items: [workspace],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: false,
      nextCursor: null,
    });
    vi.mocked(selectAdminWorkspace).mockRejectedValue(new Error("Workspace access denied."));
    render(<WorkspaceSelector authenticated onSelected={vi.fn()} onRoleChanged={vi.fn()} />);
    const selector = await screen.findByRole("combobox", { name: "Select workspace" });
    await user.selectOptions(selector, workspace.workspaceId);
    expect(await screen.findByRole("alert")).toHaveTextContent("Workspace access denied.");
    expect(selector).toHaveValue("");
  });
});
