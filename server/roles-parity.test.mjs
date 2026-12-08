/**
 * The console's menu is built from `src/data/roles.ts`, which restates the role
 * table the access engine enforces. This is the only place the two meet: if the
 * engine gains or loses a grant and the console does not follow, the operator
 * is shown a destination the API will refuse — or denied one it would allow.
 *
 * The frontend table is imported from TypeScript source on purpose. Vitest
 * transforms it, so the comparison is against the code that actually ships
 * rather than against a copy of it.
 */
import { describe, expect, it } from "vitest";
import { ACCESS_ROLES, permissionsFor } from "./modules/access-control.mjs";
import { DEFAULT_ROLE_ID, USER_ROLES, roleById } from "../src/data/roles.ts";
import { WORKBENCH_MODULE_IDS, runWorkbench } from "./workbench.mjs";
import { WORKBENCH_SPECS, workbenchDefaults } from "../src/data/workbench.ts";

describe("console roles and the access engine", () => {
  it("declares the same roles, in the same order", () => {
    expect(USER_ROLES.map((role) => role.id)).toEqual([...ACCESS_ROLES]);
  });

  it("grants each role exactly what the engine grants it", () => {
    for (const role of USER_ROLES) {
      expect([...role.permissions]).toEqual([...permissionsFor(role.id)]);
    }
  });

  it("opens on a role the engine knows", () => {
    expect(roleById(DEFAULT_ROLE_ID)).not.toBeNull();
    expect(ACCESS_ROLES).toContain(DEFAULT_ROLE_ID);
  });
});

describe("workbench form and workbench server", () => {
  it("describes exactly the modules the server serves", () => {
    expect(Object.keys(WORKBENCH_SPECS)).toEqual([...WORKBENCH_MODULE_IDS]);
  });

  it("sends only parameters the server reads", () => {
    for (const [moduleId, spec] of Object.entries(WORKBENCH_SPECS)) {
      expect(spec.moduleId).toBe(moduleId);
      expect(spec.fields.length).toBeGreaterThan(0);
      expect(new Set(spec.fields.map((field) => field.name)).size).toBe(spec.fields.length);
      for (const field of spec.fields) {
        // A select whose default is not one of its options would run with a value the server refuses.
        if (field.options) expect(field.options).toContain(field.defaultValue);
      }
    }
  });

  it("runs every form default through the engine without a validation error", async () => {
    for (const [moduleId, spec] of Object.entries(WORKBENCH_SPECS)) {
      const run = await runWorkbench(moduleId, new URLSearchParams(workbenchDefaults(spec)));
      expect(run, `${moduleId} is served`).not.toBeNull();
      expect(typeof run.result, `${moduleId} returns a result`).toBe("object");
    }
  });
});
