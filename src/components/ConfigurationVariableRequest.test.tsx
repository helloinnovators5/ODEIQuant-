import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigurationVariableRequest } from "./ConfigurationVariableRequest";
import { requestConfigurationVariableChange } from "../lib/adminApi";

vi.mock("../lib/adminApi", () => ({
  requestConfigurationVariableChange: vi.fn(),
}));

describe("ConfigurationVariableRequest", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => "configuration-variable-000001") });
    vi.mocked(requestConfigurationVariableChange).mockResolvedValue({
      operationId: "00000000-0000-4000-8000-000000000092",
      state: "awaiting-approval",
      acceptedAt: "2026-12-12T00:00:00.000Z",
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("submits variable metadata and an opaque reference for independent approval", async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn().mockResolvedValue(undefined);
    render(<ConfigurationVariableRequest onSubmitted={onSubmitted} />);

    await user.type(screen.getByLabelText("Variable name"), "API_ENDPOINT");
    await user.selectOptions(screen.getByLabelText("Classification"), "confidential");
    await user.type(screen.getByLabelText("Secret-manager reference"), "secret://odei/preview/api-endpoint");
    await user.type(
      screen.getByLabelText("Change reason"),
      "Register the approved preview API endpoint reference.",
    );
    await user.click(screen.getByRole("button", { name: "Submit metadata change for approval" }));

    await waitFor(() =>
      expect(requestConfigurationVariableChange).toHaveBeenCalledWith(
        {
          variableName: "API_ENDPOINT",
          classification: "confidential",
          scope: "admin-api",
          environment: "preview",
          secretReference: "secret://odei/preview/api-endpoint",
          changeReason: "Register the approved preview API endpoint reference.",
        },
        "configuration-variable-000001",
      ),
    );
    expect(onSubmitted).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("no Vercel environment was changed");
  });

  it("keeps the submit action disabled until an opaque reference and reason are supplied", async () => {
    const user = userEvent.setup();
    render(<ConfigurationVariableRequest onSubmitted={vi.fn()} />);
    const submit = screen.getByRole("button", { name: "Submit metadata change for approval" });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText("Variable name"), "API_ENDPOINT");
    expect(submit).toBeDisabled();
    expect(requestConfigurationVariableChange).not.toHaveBeenCalled();
  });
  it("reports the recorded variable request when the inventory refresh fails", async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn().mockRejectedValue(new Error("refresh unavailable"));
    render(<ConfigurationVariableRequest onSubmitted={onSubmitted} />);

    await user.type(screen.getByLabelText("Variable name"), "API_ENDPOINT");
    await user.type(screen.getByLabelText("Secret-manager reference"), "secret://odei/preview/api-endpoint");
    await user.type(screen.getByLabelText("Change reason"), "Register the approved preview API endpoint.");
    await user.click(screen.getByRole("button", { name: "Submit metadata change for approval" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Change request 00000000-0000-4000-8000-000000000092 was recorded, but the inventory refresh failed",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requestConfigurationVariableChange).toHaveBeenCalledOnce();
  });
});
