import { useEffect, useRef, useState, type FormEvent } from "react";
import { workbenchDefaults, type WorkbenchSpec } from "../data/workbench";
import { runModuleWorkbench, type WorkbenchResponse } from "../lib/workbench";

/** One line per value; objects are shown as JSON because the schema is not fixed. */
function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)));
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return value.map((item) => formatValue(item)).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Runs a self-contained module against the stateless calculation API.
 *
 * The form is a description of the server contract, not a trust boundary: each
 * field the operator changes is re-validated server-side, and the whole payload
 * is rejected if it names a different module.
 */
export function Workbench({ spec }: { spec: WorkbenchSpec }) {
  const [values, setValues] = useState<Record<string, string>>(() => workbenchDefaults(spec));
  const [state, setState] = useState<"idle" | "running" | "ready" | "error">("idle");
  const [response, setResponse] = useState<WorkbenchResponse | null>(null);
  const [error, setError] = useState("");
  const requestController = useRef<AbortController | null>(null);
  const requestGeneration = useRef(0);

  useEffect(() => {
    return () => {
      requestGeneration.current += 1;
      requestController.current?.abort();
      requestController.current = null;
    };
  }, []);

  const update = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setResponse(null);
    setError("");
    setState("idle");
  };

  const run = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestController.current) return;
    const controller = new AbortController();
    const generation = ++requestGeneration.current;
    requestController.current = controller;
    setState("running");
    setResponse(null);
    setError("");
    try {
      const result = await runModuleWorkbench(spec.moduleId, values, { signal: controller.signal });
      if (requestGeneration.current !== generation) return;
      setResponse(result);
      setState("ready");
    } catch (cause) {
      if (requestGeneration.current !== generation || controller.signal.aborted) return;
      setResponse(null);
      setError(cause instanceof Error ? cause.message : "The workbench calculation failed.");
      setState("error");
    } finally {
      if (requestGeneration.current === generation) {
        requestController.current = null;
      }
    }
  };

  return (
    <section className="panel workbench" aria-label={`${spec.moduleId} workbench`}>
      <div className="panel-heading">
        <div>
          <h2>Deterministic workbench</h2>
          <p>{spec.summary}</p>
        </div>
        <span className="subtle-tag">Stateless API · no provider</span>
      </div>
      <form onSubmit={run}>
        <div className="workbench-grid">
          {spec.fields.map((field) => {
            const fieldId = `wb-${spec.moduleId}-${field.name}`;
            return (
              <label className="workbench-field" key={field.name} htmlFor={fieldId}>
                <span>{field.label}</span>
                {field.options ? (
                  <select
                    id={fieldId}
                    value={values[field.name] ?? ""}
                    onChange={(event) => update(field.name, event.target.value)}
                    disabled={state === "running"}
                  >
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={fieldId}
                    value={values[field.name] ?? ""}
                    onChange={(event) => update(field.name, event.target.value)}
                    spellCheck={false}
                    autoComplete="off"
                    disabled={state === "running"}
                  />
                )}
                {field.hint && <small>{field.hint}</small>}
              </label>
            );
          })}
        </div>
        <div className="workbench-actions">
          <button type="submit" className="identity-action" disabled={state === "running"}>
            {state === "running" ? "Running…" : spec.action}
          </button>
          <span className="detail-note">
            Sent to the stateless ODEI Quant API as a read-only calculation; no external provider is called
            and no tenant record is read.
          </span>
        </div>
      </form>
      {error && (
        <div className="identity-alert workbench-alert" role="alert">
          <strong>Calculation refused</strong>
          <span>{error}</span>
        </div>
      )}
      {response ? (
        <dl
          className="fact-list workbench-result"
          aria-label="Workbench result"
          aria-live="polite"
          aria-atomic="true"
        >
          {Object.entries(response.result).map(([key, value]) => (
            <div className="fact-row" key={key}>
              <dt>{key}</dt>
              <dd>{formatValue(value)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        state !== "error" && (
          <p className="detail-note" role="status" aria-live="polite" aria-atomic="true">
            {state === "running"
              ? "Running the deterministic engine."
              : `Press “${spec.action}” to run the deterministic engine against the defaults.`}
          </p>
        )
      )}
    </section>
  );
}
