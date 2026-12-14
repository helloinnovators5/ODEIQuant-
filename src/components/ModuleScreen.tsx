import { statusClass, workstreamLabelForStatus, type QuantModule } from "../data/modules";
import { workbenchSpecFor } from "../data/workbench";
import type { AdminModule } from "../lib/adminApi";
import type { ModuleReport, ObservationValue } from "../lib/moduleReports";
import { Workbench } from "./Workbench";

/**
 * One screen per blueprint module.
 *
 * The screen is built so that it is still useful when the read-only report API is not
 * answering: the registry baseline always supplies the identity, division, responsibility
 * and delivery state, and the evidence panels say plainly that they are unavailable rather
 * than rendering an empty shell that looks like a passing module.
 *
 * Nothing here mutates anything. Provider seams are listed as interfaces that need
 * credentials, and every write in the platform still requires an approval path.
 */

export type ModuleReportState = "loading" | "ready" | "unavailable";

interface ModuleScreenProps {
  baseline: QuantModule;
  report: ModuleReport | null;
  reportState: ModuleReportState;
  reportError: string;
  canRunWorkbench?: boolean;
  serverModule?: AdminModule | null;
  onBack: () => void;
}

function Fact({
  label,
  value,
  helper,
  icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <i>{icon}</i>
      </div>
      <strong className="fact-value">{value}</strong>
      <small>{helper}</small>
    </div>
  );
}

function formatObservation(value: ObservationValue): string {
  return Array.isArray(value) ? value.join(", ") : String(value);
}

function trustedEvidenceUrl(reference: string): string | null {
  try {
    const url = new URL(reference);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function SelfCheckPill({ status }: { status: ModuleReport["selfCheck"]["status"] }) {
  const tone = status === "pass" ? "green" : status === "fail" ? "red" : "muted";
  const label = status === "pass" ? "Passing" : status === "fail" ? "Failing" : "Not registered";
  return (
    <span className={`status-pill ${tone}`}>
      <i />
      {label}
    </span>
  );
}

export function ModuleScreen({
  baseline,
  report,
  reportState,
  reportError,
  canRunWorkbench = false,
  serverModule = null,
  onBack,
}: ModuleScreenProps) {
  const seams = report?.integration.providerSeams ?? [];
  const observations = report ? Object.entries(report.selfCheck.observed) : [];
  // A module workbench is shown only when the caller has granted research access and the module
  // has a registered stateless calculation contract. The API remains the authorization boundary.
  const workbench = workbenchSpecFor(baseline.id);

  return (
    <section className="page-content module-screen">
      <button type="button" className="text-button back-link" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to registry
      </button>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {baseline.division.toUpperCase()} · {baseline.id}
          </div>
          <h1>{baseline.name}</h1>
          <p>{baseline.responsibility}</p>
        </div>
        <div className="heading-tags">
          <span className={`status-pill ${statusClass[baseline.status]}`}>
            <i />
            {baseline.status}
          </span>
          <span className="subtle-tag">
            Workstream {workstreamLabelForStatus(baseline.status).toLowerCase()}
          </span>
        </div>
      </div>

      <div className="notice">
        <span className="notice-icon">i</span>
        <div>
          <strong>Reads only · every write still needs an approval path</strong>
          <p>
            The workbench below sends inputs to ODEI Quant's stateless calculation API for deterministic,
            read-only calculations. It does not submit orders, mutate tenant data or call external providers.
            Provider-backed operations are not available from this screen; administrative writes use separate
            audited approval workflows.
          </p>
        </div>
      </div>

      {workbench && canRunWorkbench && <Workbench key={workbench.moduleId} spec={workbench} />}

      {serverModule && (
        <section className="panel module-authoritative-evidence" aria-label="Authoritative registry evidence">
          <div className="panel-heading">
            <div>
              <h2>Authoritative registry evidence</h2>
              <p>Server-persisted acceptance records for this module</p>
            </div>
            <span className={`status-pill ${statusClass[serverModule.status]}`}>
              <i />
              {serverModule.status}
            </span>
          </div>
          <dl className="fact-list">
            {serverModule.owner && (
              <div className="fact-row">
                <dt>Owner</dt>
                <dd>{serverModule.owner}</dd>
              </div>
            )}
            {serverModule.health && (
              <div className="fact-row">
                <dt>Runtime health</dt>
                <dd>{serverModule.health}</dd>
              </div>
            )}
          </dl>
          {serverModule.evidence && serverModule.evidence.length > 0 ? (
            <ul className="module-evidence-list" aria-label="Recorded acceptance evidence">
              {serverModule.evidence.map((item) => {
                const evidenceUrl = trustedEvidenceUrl(item.reference);
                return (
                  <li key={`${item.kind}:${item.reference}:${item.recordedAt}`}>
                    <div>
                      <strong>{item.kind.replaceAll("_", " ")}</strong>
                      <small>{new Date(item.recordedAt).toLocaleString()}</small>
                    </div>
                    {evidenceUrl ? (
                      <a href={evidenceUrl} target="_blank" rel="noopener noreferrer">
                        {item.reference}
                      </a>
                    ) : (
                      <code>{item.reference}</code>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="detail-note">
              No passing acceptance evidence is recorded for this module in the authoritative registry.
            </p>
          )}
          <p className="detail-note">
            Evidence references are displayed as supplied by the server; this screen does not infer a passing
            build, security review or production deployment from a self-check.
          </p>
        </section>
      )}

      {report ? (
        <>
          <div className="metrics-grid">
            <Fact
              label="Exported functions"
              value={String(report.implementation.exportCount)}
              helper="Domain service surface"
              icon="⌘"
            />
            <Fact
              label="Self-check"
              value={report.selfCheck.status === "pass" ? "PASS" : "FAIL"}
              helper="Executed on request"
              icon={report.selfCheck.status === "pass" ? "✓" : "!"}
            />
            <Fact
              label="Integration"
              value={report.integration.mode === "adapter-interface" ? "ADAPTER" : "INTERNAL"}
              helper={
                report.integration.mode === "adapter-interface"
                  ? "Provider contract only"
                  : "No external provider required"
              }
              icon="⇄"
            />
            <Fact
              label="Provider seams"
              value={String(seams.length)}
              helper="Awaiting credentials · no call attempted"
              icon="⚿"
            />
          </div>

          <div className="detail-grid">
            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Domain service</h2>
                  <p>The engine that implements {baseline.id}</p>
                </div>
                <span className="subtle-tag">
                  {report.implementation.status === "implemented" ? "Implemented" : "Not implemented"}
                </span>
              </div>
              <p className="engine-path">
                <code>{report.implementation.engine}</code>
              </p>
              <ul className="tag-list" aria-label="Exported functions">
                {report.implementation.exports.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </div>

            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Runtime self-check</h2>
                  <p>Deterministic, executed without a provider call</p>
                </div>
                <SelfCheckPill status={report.selfCheck.status} />
              </div>
              {report.selfCheck.detail && <p className="detail-note">{report.selfCheck.detail}</p>}
              {observations.length > 0 ? (
                <dl className="fact-list">
                  {observations.map(([key, value]) => (
                    <div className="fact-row" key={key}>
                      <dt>{key}</dt>
                      <dd>{formatObservation(value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="detail-note">No observations were recorded by this self-check.</p>
              )}
            </div>
          </div>

          <div className="detail-grid">
            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Provider seams</h2>
                  <p>Adapters required before production use</p>
                </div>
                <span className="subtle-tag">
                  {report.integration.mode === "adapter-interface" ? "Adapter interface" : "Self-contained"}
                </span>
              </div>
              <p className="detail-note">{report.integration.note}</p>
              {seams.length > 0 ? (
                <ul className="seam-list" aria-label="Provider seams">
                  {seams.map((seam) => (
                    <li key={seam}>
                      <span>{seam}</span>
                      <small>Not connected</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="detail-note">No external provider is required for this module.</p>
              )}
            </div>

            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Acceptance scope</h2>
                  <p>Evidence required before this module can be verified</p>
                </div>
              </div>
              <ul className="scope-list">
                {report.acceptanceScope.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="divider" />
              <dl className="fact-list">
                <div className="fact-row">
                  <dt>Depends on</dt>
                  <dd>
                    {report.dependencies.length > 0 ? report.dependencies.join(", ") : "No upstream module"}
                  </dd>
                </div>
                <div className="fact-row">
                  <dt>Registry status</dt>
                  <dd>{report.deliveryStatus}</dd>
                </div>
              </dl>
            </div>
          </div>
        </>
      ) : (
        <div className="panel">
          <div className="empty-state">
            <div className="empty-icon">⌘</div>
            <strong>
              {reportState === "loading"
                ? "Loading implementation evidence"
                : "Implementation evidence unavailable"}
            </strong>
            <p>
              {reportState === "loading"
                ? "The read-only module report is being fetched. The registry baseline above is already authoritative for identity, division and delivery state."
                : reportError ||
                  "The read-only module report API did not answer, so no engine, self-check or provider seam is claimed for this module."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
