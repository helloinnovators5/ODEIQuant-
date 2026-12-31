import { expect, test } from "@playwright/test";

test("workspace invite fragment is cleared and token is sent only in the OIDC start body", async ({
  page,
}) => {
  const invitationToken = Buffer.alloc(32, 42).toString("base64url");
  let postedBody;

  await page.route("**/v1/auth/oidc/start", async (route) => {
    expect(route.request().method()).toBe("POST");
    postedBody = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        authorizationUrl: "https://identity.example.test/authorize?client_id=odei-admin&state=opaque",
      }),
    });
  });
  await page.route("https://identity.example.test/authorize**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<title>Mock identity provider</title>",
    });
  });

  await page.goto(`/#/invite?token=${encodeURIComponent(invitationToken)}`);
  await expect(page.getByRole("heading", { name: "Accept workspace invitation" })).toBeVisible();
  await expect(page).toHaveURL(/#\/invite$/);
  expect(page.url()).not.toContain(invitationToken);

  await page.getByRole("button", { name: "Continue to secure sign-in" }).click();
  await expect.poll(() => postedBody).toEqual({ invitationToken });
  await expect(page).toHaveURL(/identity\.example\.test\/authorize/);
});
