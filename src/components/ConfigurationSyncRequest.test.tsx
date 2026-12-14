import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigurationSyncRequest } from "./ConfigurationSyncRequest";
import { requestVercelConfigurationSync, type EnvironmentVariableMetadata } from "../lib/adminApi";

vi.mock("../lib/adminApi", () => ({
  requestVercelConfigurationSync: vi.fn(),
}));

const rows: EnvironmentVariableMetadata[] = [
  {
    name: "API_KEY",
    classification: "secret",
    scope: "admin-api",
    environment: "preview",
    secretReference: "secret://odei/preview/api-key",
    targets: [],
    syncState: "not-synced",
  },
  {
    name: "PUBLIC_ORIGIN",
    classification: "public",
    scope: "web",
    environment: "development",
    secretReference: "vault://odei/development/public-origin",
    targets: [],
    syncState: "not-synced",
  },
];

describe("ConfigurationSyncRequest", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => "vercel-sync-request-000001") });
    vi.mocked(requestVercelConfigurationSync).mockResolvedValue({
      operationId: "00000000-0000-4000-8000-000000000091",
      state: "awaiting-approval",
      acceptedAt: "2026-12-12T00:00:00.000Z",
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("submits only selected opaque references for independent approval", async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn().mockResolvedValue(undefined);
    render(<ConfigurationSyncRequest rows={rows} onSubmitted={onSubmitted} />);

    await user.type(screen.getByLabelText("Vercel project ID"), "prj_odeiquant_preview");
    await user.click(screen.getByRole("checkbox", { name: /API_KEY/ }));
    await user.type(
      screen.getByLabelText("Change reason"),
      "Synchronize the preview API key after its rotation.",
    );
    await user.click(screen.getByRole("button", { name: "Submit for independent approval" }));

    await waitFor(() =>
      expect(requestVercelConfigurationSync).toHaveBeenCalledWith(
        {
          targetId: "prj_odeiquant_preview",
          environment: "preview",
          variableReferences: ["secret://odei/preview/api-key"],
          changeReason: "Synchronize the preview API key after its rotation.",
        },
        "vercel-sync-request-000001",
      ),
    );
    expect(onSubmitted).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "No Vercel environment was changed by this request.",
    );
  });

  it("changes the eligible reference list and clears selection when the target environment changes", async () => {
    const user = userEvent.setup();
    render(<ConfigurationSyncRequest rows={rows} onSubmitted={vi.fn()} />);
    await user.click(screen.getByRole("checkbox", { name: /API_KEY/ }));
    await user.selectOptions(screen.getByLabelText("Target environment"), "development");
    expect(screen.queryByRole("checkbox", { name: /API_KEY/ })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /PUBLIC_ORIGIN/ })).toBeInTheDocument();
    expect(screen.getByText("0 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit for independent approval" })).toBeDisabled();
  });

  it("does not submit without a target, opaque reference or valid reason", () => {
    render(<ConfigurationSyncRequest rows={rows} onSubmitted={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Submit for independent approval" })).toBeDisabled();
    expect(requestVercelConfigurationSync).not.toHaveBeenCalled();
  });
  it("reports the recorded approval request when the inventory refresh fails", async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn().mockRejectedValue(new Error("refresh unavailable"));
    render(<ConfigurationSyncRequest rows={rows} onSubmitted={onSubmitted} />);

    await user.type(screen.getByLabelText("Vercel project ID"), "prj_odeiquant_preview");
    await user.click(screen.getByRole("checkbox", { name: /API_KEY/ }));
    await user.type(
      screen.getByLabelText("Change reason"),
      "Synchronize the preview API key after rotation.",
    );
    await user.click(screen.getByRole("button", { name: "Submit for independent approval" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Approval request 00000000-0000-4000-8000-000000000091 was recorded, but the inventory refresh failed",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestVercelConfigurationSync).toHaveBeenCalledOnce();
  });
});
