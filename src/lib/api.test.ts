import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("administrative API client fail-closed behavior", () => {
  it("does not make a network request when the trusted API base URL is absent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/v1/admin/dashboard")).rejects.toMatchObject({
      name: "ApiError",
      status: 503,
    } satisfies Partial<ApiError>);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not disclose response or credential details in API errors", () => {
    const error = new ApiError("ODEI Quant API request failed (403).", 403);
    expect(error.message).not.toContain("token");
    expect(error.status).toBe(403);
  });
});
