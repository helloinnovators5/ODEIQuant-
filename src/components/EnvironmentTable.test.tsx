import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnvironmentTable } from "./EnvironmentTable";
import type { EnvironmentVariableMetadata } from "../lib/adminApi";

const rows: EnvironmentVariableMetadata[] = [
  {
    name: "BROKER_API_URL",
    classification: "confidential",
    scope: "broker-gateway",
    environment: "preview",
    secretReference: "vault://odei/preview/broker-api-url",
    targets: ["prj_odei_preview"],
    syncState: "synced",
    lastSyncedAt: "2026-12-29T10:30:00.000Z",
  },
  {
    name: "MARKET_DATA_TOKEN",
    classification: "secret",
    scope: "market-data",
    environment: "development",
    secretReference: "vault://odei/dev/market-data-token",
    targets: [],
    syncState: "not-synced",
  },
];

describe("EnvironmentTable", () => {
  it("shows Vercel target, sync state and last-sync evidence without revealing secret values", () => {
    render(<EnvironmentTable rows={rows} />);
    expect(screen.getByRole("table", { name: "Environment variable sync inventory" })).toBeInTheDocument();
    expect(screen.getByText("prj_odei_preview")).toBeInTheDocument();
    expect(screen.getByText("synced")).toBeInTheDocument();
    expect(screen.getByText("Not synced")).toBeInTheDocument();
    expect(screen.getByText("No target assigned")).toBeInTheDocument();
    expect(screen.getByText(/Dec 29, 2026/i)).toBeInTheDocument();
    expect(screen.queryByText("vault://odei/preview/broker-api-url")).not.toBeInTheDocument();
    expect(screen.queryByText("vault://odei/dev/market-data-token")).not.toBeInTheDocument();
  });

  it("labels malformed sync timestamps without throwing", () => {
    render(
      <EnvironmentTable
        rows={[{ ...rows[0], lastSyncedAt: "not-a-timestamp" }]}
      />,
    );
    expect(screen.getByText("Invalid timestamp")).toBeInTheDocument();
  });
});
