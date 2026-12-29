import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Integrations } from "./Integrations";

const api = vi.hoisted(() => ({
  getDeveloperApiKeys: vi.fn(),
  getWooCommerceStores: vi.fn(),
  issueDeveloperApiKey: vi.fn(),
  registerWooCommerceStore: vi.fn(),
  revokeDeveloperApiKey: vi.fn(),
  rotateDeveloperApiKey: vi.fn(),
  setWooCommerceStoreStatus: vi.fn(),
}));
vi.mock("../lib/adminApi", () => api);

const key = {
  id: "c4c6c3b0-92e6-4c10-a24c-7c9f39d3ef21",
  prefix: "odq_sandbox_0123456789ab",
  environment: "sandbox" as const,
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  scopes: ["workbench:read"],
  createdAt: "2026-12-29T10:00:00.000Z",
  expiresAt: null,
  revokedAt: null,
  createdBy: "3c6b3b0c-92e6-4c10-a24c-7c9f39d3ef21",
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getDeveloperApiKeys.mockResolvedValue({ items: [] });
  api.getWooCommerceStores.mockResolvedValue({ items: [] });
  api.issueDeveloperApiKey.mockResolvedValue({
    key,
    secret: "odq_sandbox_once.secret-value",
  });
  api.registerWooCommerceStore.mockResolvedValue({
    id: key.id,
    storeUrl: "https://shop.example.com",
    status: "active",
  });
});

describe("Integrations", () => {
  it("loads workspace API-key inventory and exposes the one-time issued secret", async () => {
    const user = userEvent.setup();
    render(
      <Integrations
        canReadDeveloperKeys
        canManageDeveloperKeys
        canReadWooCommerce={false}
        canManageWooCommerce={false}
      />,
    );
    expect(
      await screen.findByText("No API keys are registered for this workspace."),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Allowed scopes"), "workbench:read");
    await user.click(screen.getByRole("button", { name: "Create API key" }));
    expect(api.issueDeveloperApiKey).toHaveBeenCalledWith({
      environment: "sandbox",
      scopes: ["workbench:read"],
      expiresAt: null,
    });
    expect(await screen.findByText("odq_sandbox_once.secret-value")).toBeInTheDocument();
    expect(screen.getByText(/cannot be retrieved again/i)).toBeInTheDocument();
  });

  it("registers WooCommerce using secret references rather than credential values", async () => {
    const user = userEvent.setup();
    render(
      <Integrations
        canReadDeveloperKeys={false}
        canManageDeveloperKeys={false}
        canReadWooCommerce
        canManageWooCommerce
      />,
    );
    await screen.findByText("No WooCommerce stores are registered for this workspace.");
    await user.type(screen.getByLabelText("Store URL"), "https://shop.example.com");
    await user.type(
      screen.getByLabelText("Consumer key reference"),
      "vault://commerce/shop/key",
    );
    await user.type(
      screen.getByLabelText("Consumer secret reference"),
      "vault://commerce/shop/secret",
    );
    await user.type(
      screen.getByLabelText("Webhook secret reference"),
      "vault://commerce/shop/webhook",
    );
    await user.click(screen.getByRole("button", { name: "Register store" }));
    await waitFor(() =>
      expect(api.registerWooCommerceStore).toHaveBeenCalledWith({
        storeUrl: "https://shop.example.com",
        consumerKeyReference: "vault://commerce/shop/key",
        consumerSecretReference: "vault://commerce/shop/secret",
        webhookSecretReference: "vault://commerce/shop/webhook",
      }),
    );
  });

  it("does not fetch or expose integration inventories without server read grants", async () => {
    render(
      <Integrations
        canReadDeveloperKeys={false}
        canManageDeveloperKeys={false}
        canReadWooCommerce={false}
        canManageWooCommerce={false}
      />,
    );
    expect(await screen.findByText("No integration permissions")).toBeInTheDocument();
    expect(api.getDeveloperApiKeys).not.toHaveBeenCalled();
    expect(api.getWooCommerceStores).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Create API key" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Register store" })).not.toBeInTheDocument();
  });

  it("shows a safe error when an inventory request is unavailable", async () => {
    api.getDeveloperApiKeys.mockRejectedValueOnce(new Error("offline"));
    render(
      <Integrations
        canReadDeveloperKeys
        canManageDeveloperKeys={false}
        canReadWooCommerce={false}
        canManageWooCommerce={false}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  });
});
