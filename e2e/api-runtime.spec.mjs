import { expect, test } from "@playwright/test";

test("Nitro API health and readiness endpoints return JSON, not the SPA shell", async ({ request }) => {
  const health = await request.get("/v1/health");
  expect(health.status()).toBe(200);
  expect(health.headers()["content-type"]).toContain("application/json");
  await expect(health.json()).resolves.toMatchObject({ status: "ok" });

  const readiness = await request.get("/v1/ready");
  expect([200, 503]).toContain(readiness.status());
  expect(readiness.headers()["content-type"]).toContain("application/json");
  const readinessBody = await readiness.json();
  expect(["ready", "not_ready"]).toContain(readinessBody.status);
  if (readiness.status() === 200) expect(readinessBody.status).toBe("ready");
  if (readiness.status() === 503) expect(readinessBody.status).toBe("not_ready");
});

test("Nitro API rejects oversized request bodies before dispatch", async ({ request }) => {
  const response = await request.post("/v1/webhooks/provider", {
    headers: { "content-type": "application/json" },
    data: "x".repeat(1_048_577),
  });
  expect(response.status()).toBe(413);
  expect(response.headers()["content-type"]).toContain("application/json");
  await expect(response.json()).resolves.toMatchObject({
    error: { code: "REQUEST_BODY_TOO_LARGE" },
  });
});
