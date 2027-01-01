import { describe, expect, it } from "vitest";
import { buildAppRoute, parseAppRoute, shouldDeferRouteAuthorization } from "./routes";

describe("frontend hash routes", () => {
  it("parses top-level destinations", () => {
    expect(parseAppRoute("#/knowledge-base")).toEqual({ page: "knowledge-base", moduleId: null });
    expect(parseAppRoute("#/approvals")).toEqual({ page: "approvals", moduleId: null });
    expect(parseAppRoute("#/configuration")).toEqual({ page: "configuration", moduleId: null });
    expect(parseAppRoute("#/notices")).toEqual({ page: "notices", moduleId: null });
    expect(parseAppRoute("#/integrations")).toEqual({ page: "integrations", moduleId: null });
  });

  it("restores a known module deep link", () => {
    expect(parseAppRoute("#/modules/OQ-07")).toEqual({ page: "modules", moduleId: "OQ-07" });
  });

  it("falls back safely for unknown pages and unknown module identifiers", () => {
    expect(parseAppRoute("#/unknown")).toEqual({ page: "dashboard", moduleId: null });
    expect(parseAppRoute("#/modules/OQ-99")).toEqual({ page: "modules", moduleId: null });
    expect(parseAppRoute("#/modules/OQ-07/extra")).toEqual({ page: "dashboard", moduleId: null });
  });

  it("serializes only known destinations and modules", () => {
    expect(buildAppRoute("modules", "OQ-07")).toBe("#/modules/OQ-07");
    expect(buildAppRoute("modules", "OQ-99")).toBe("#/modules");
    expect(buildAppRoute("dashboard")).toBe("#/dashboard");
    expect(buildAppRoute("knowledge-base")).toBe("#/knowledge-base");
    expect(buildAppRoute("notices")).toBe("#/notices");
    expect(buildAppRoute("integrations")).toBe("#/integrations");
  });
  it("defers protected-route decisions until authentication and permissions are restored", () => {
    expect(shouldDeferRouteAuthorization("checking", null)).toBe(true);
    expect(shouldDeferRouteAuthorization("authenticated", null)).toBe(true);
    expect(shouldDeferRouteAuthorization("authenticated", [])).toBe(false);
    expect(shouldDeferRouteAuthorization("signed-out", null)).toBe(false);
    expect(shouldDeferRouteAuthorization("unconfigured", null)).toBe(false);
    expect(shouldDeferRouteAuthorization("error", null)).toBe(false);
  });
});
