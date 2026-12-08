import { requirePermission, currentAdmin } from "../session.ts";
import { listAccounts } from "../../../lib/customers.ts";
import { can } from "../../../lib/permissions.ts";
import { decideWholesaler } from "./actions.ts";

export const dynamic = "force-dynamic";

export default async function WholesalersPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requirePermission("view_orders");
  const admin = await currentAdmin();
  const canDecide = Boolean(admin && can(admin, "approve_wholesalers"));
  const { notice, error } = await searchParams;
  const pending = await listAccounts("pending");
  const decided = (await listAccounts()).filter((a) => a.status !== "pending");

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <h1 className="admin-title">Wholesale applications</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      <h2 style={{ fontSize: "var(--text-lg)" }}>Waiting for approval ({pending.length})</h2>
      {pending.length === 0 && <p className="panel" style={{ color: "var(--ink-soft)" }}>No applications waiting.</p>}
      {pending.map((a) => (
        <div key={a.id} className="panel" style={{ display: "grid", gap: "0.5rem" }}>
          <strong>{a.shopName}</strong>
          <span style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
            {[a.fullName, a.phone, a.email, a.location].join(", ")}
          </span>
          {canDecide && (
            <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.4rem" }}>
              <form action={decideWholesaler.bind(null, a.id, "approved")}><button className="btn" type="submit">Approve</button></form>
              <form action={decideWholesaler.bind(null, a.id, "rejected")}><button className="btn btn--ghost" type="submit">Reject</button></form>
            </div>
          )}
        </div>
      ))}

      {decided.length > 0 && (
        <>
          <h2 style={{ fontSize: "var(--text-lg)" }}>Decided</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.4rem" }}>
            {decided.map((a) => (
              <li key={a.id} style={{ fontSize: "var(--text-sm)" }}>
                {a.shopName} <span className={`pill ${a.status === "approved" ? "pill--done" : "pill--muted"}`}>{a.status === "approved" ? "Approved" : "Rejected"}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
