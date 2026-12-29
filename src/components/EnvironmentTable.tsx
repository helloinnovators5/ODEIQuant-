import type { EnvironmentVariableMetadata } from "../lib/adminApi";

function formatLastSyncedAt(value?: string): string {
  if (!value) return "Not synced";
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return "Invalid timestamp";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

export function EnvironmentTable({ rows }: { rows: EnvironmentVariableMetadata[] }) {
  return (
    <div className="table-scroll">
      <table aria-label="Environment variable sync inventory">
        <thead>
          <tr>
            <th>VARIABLE</th>
            <th>CLASSIFICATION</th>
            <th>SCOPE / ENVIRONMENT</th>
            <th>VERCEL TARGETS</th>
            <th>SYNC STATE</th>
            <th>LAST SYNCED</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={`${item.name}:${item.scope}:${item.environment}`}>
              <td>
                <span className="module-id">{item.name}</span>
                <strong>Opaque reference</strong>
              </td>
              <td>{item.classification}</td>
              <td>
                {item.scope} · {item.environment}
              </td>
              <td>{item.targets.length > 0 ? item.targets.join(", ") : "No target assigned"}</td>
              <td>
                <span className={`sync-state sync-state-${item.syncState}`}>{item.syncState}</span>
              </td>
              <td>{formatLastSyncedAt(item.lastSyncedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
