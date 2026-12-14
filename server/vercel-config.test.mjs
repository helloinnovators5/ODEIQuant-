import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("Vercel routing configuration", () => {
  it("routes API requests before applying the Vite SPA deep-link fallback", async () => {
    const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));

    expect(config.rewrites).toEqual([
      {
        source: "/v1/:path*",
        destination: "/api/v1/:path*",
      },
      {
        source: "/(.*)",
        destination: "/index.html",
      },
    ]);
  });
});
