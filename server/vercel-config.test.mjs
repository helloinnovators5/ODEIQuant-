import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("Vercel Vite + Nitro routing configuration", () => {
  it("leaves API routing to Nitro and keeps only the SPA deep-link fallback", async () => {
    const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
    expect(config.rewrites).toEqual([
      {
        source: "/(.*)",
        destination: "/index.html",
      },
    ]);
    const nitroConfig = await readFile(new URL("../nitro.config.ts", import.meta.url), "utf8");
    expect(nitroConfig).toContain('serverDir: "./nitro-server"');
    const apiRoute = await readFile(
      new URL("../nitro-server/routes/v1/[...path].ts", import.meta.url),
      "utf8",
    );
    expect(apiRoute).toContain("dispatchNodeHttpRequest");
    expect(apiRoute).toContain("createServerRuntime");
  });
});
