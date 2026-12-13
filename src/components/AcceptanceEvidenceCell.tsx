import type { AdminModule } from "../lib/adminApi";
import { summarizeAcceptanceEvidence } from "../lib/moduleAcceptanceEvidence";

export function AcceptanceEvidenceCell({ record }: { record: AdminModule | null }) {
  if (!record) {
    return (
      <td>
        <span className="status-pill muted">
          <i />
          Unavailable
        </span>
      </td>
    );
  }

  const summary = summarizeAcceptanceEvidence(record.evidence);
  return (
    <td>
      <span
        className={`status-pill ${summary.complete ? "green" : "muted"}`}
      >
        <i />
        {summary.recorded}/{summary.required} recorded
      </span>
    </td>
  );
}
