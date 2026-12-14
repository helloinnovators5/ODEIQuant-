import { describe, expect, it } from "vitest";
import { getDeploymentEnvironmentLabel } from "./deploymentEnvironment";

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
