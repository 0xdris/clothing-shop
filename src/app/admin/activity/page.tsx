import { requirePermission } from "../session.ts";
import { recentActivity } from "../../../lib/activityLog.ts";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  await requirePermission("view_activity");
  const entries = await recentActivity();

  return (
    <section style={{ display: "grid", gap: "1.2rem" }}>
      <h1 className="admin-title">Activity</h1>
      {entries.length === 0 ? (
        <p className="panel" style={{ color: "var(--ink-soft)" }}>Nothing yet. Actions show up here as admins use the shop.</p>
      ) : (
        <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">When (Lagos)</th>
              <th scope="col">Who</th>
              <th scope="col">What</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={i}>
                <td style={{ color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{new Date(e.at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}</td>
                <td>{e.actor}</td>
                <td>
                  {e.action}
                  {e.changes && (
                    <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.1rem", color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
                      {e.changes.map((c, j) => (
                        <li key={j}>{c.field}: {c.from} → {c.to}</li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </section>
  );
}
