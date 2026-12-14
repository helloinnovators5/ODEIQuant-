import { describe, expect, it } from "vitest";
import { getDeploymentEnvironmentLabel, resolveDeploymentEnvironment } from "./deploymentEnvironment";

describe("deployment environment label", () => {
  it.each([
    ["development", "DEVELOPMENT"],
    ["preview", "PREVIEW"],
    ["production", "PRODUCTION"],
    [" PRODUCTION ", "PRODUCTION"],
  ])("uses the configured public environment %s", (configured, expected) => {
    expect(getDeploymentEnvironmentLabel(configured, false)).toBe(expected);
  });

  it("uses development only for a development build without an explicit label", () => {
    expect(getDeploymentEnvironmentLabel(undefined, true)).toBe("DEVELOPMENT");
  });

  it("does not label an unlabeled production build as development", () => {
    expect(getDeploymentEnvironmentLabel(undefined, false)).toBe("UNVERIFIED");
  });

  it("rejects unknown environment values instead of displaying arbitrary text", () => {
    expect(getDeploymentEnvironmentLabel("staging-ish", false)).toBe("UNVERIFIED");
  });
});

describe("build-time deployment environment resolution", () => {
  it("prefers Vercel's environment over a conflicting public override", () => {
    expect(resolveDeploymentEnvironment("production", "development", "production")).toBe("production");
  });

  it("uses VITE_APP_ENV when the build is not running on Vercel", () => {
    expect(resolveDeploymentEnvironment(undefined, "preview", "production")).toBe("preview");
  });

  it("uses development for an unlabeled local dev server", () => {
    expect(resolveDeploymentEnvironment(undefined, undefined, "development")).toBe("development");
  });

  it("keeps unlabeled non-development builds unverified", () => {
    expect(resolveDeploymentEnvironment(undefined, undefined, "production")).toBe("unverified");
  });
});
