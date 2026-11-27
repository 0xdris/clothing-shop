import { requirePermission } from "../session.ts";
import { listAdmins } from "../../../lib/adminStore.ts";
import { PERMISSIONS, PERMISSION_LABELS } from "../../../lib/permissions.ts";
import { createStaff, togglePermission } from "../actions.ts";

export const dynamic = "force-dynamic";

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission("manage_admins");
  const { error, notice } = await searchParams;
  const staff = (await listAdmins()).filter((a) => a.role === "staff");
  const owner = (await listAdmins()).find((a) => a.role === "owner");

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Team</h1>
      <p style={{ color: "var(--ink-soft)", maxWidth: "62ch" }}>
        The owner always has every permission. For each staff member, switch on only what they need.
      </p>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      <div className="panel">
        <p><strong>{owner?.name ?? "Owner"}</strong> · owner · all permissions</p>
      </div>

      {staff.map((member) => (
        <div key={member.id} className="panel" style={{ display: "grid", gap: "0.8rem" }}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>{member.name}</h2>
          <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {PERMISSIONS.map((perm) => {
              const on = member.permissions.includes(perm);
              return (
                <form key={perm} action={togglePermission.bind(null, member.id, perm)}>
                  <button
                    type="submit"
                    aria-pressed={on}
                    className="btn btn--ghost"
                    style={{
                      width: "100%",
                      justifyContent: "space-between",
                      display: "flex",
                      background: on ? "var(--indigo-tint)" : undefined,
                      transition: "background 240ms var(--ease-out)",
                    }}
                  >
                    <span>{PERMISSION_LABELS[perm]}</span>
                    <span aria-hidden="true">{on ? "On" : "Off"}</span>
                  </button>
                </form>
              );
            })}
          </div>
        </div>
      ))}

      <form action={createStaff} className="panel" style={{ display: "grid", gap: "0.9rem", maxWidth: "480px" }}>
        <h2 style={{ fontSize: "var(--text-lg)" }}>Add a staff member</h2>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Name</span>
          <input className="field-input" name="name" required />
        </label>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Starting password (at least 10 characters)</span>
          <input className="field-input" name="password" type="password" minLength={10} required />
        </label>
        <button className="btn" type="submit">Add staff</button>
      </form>
    </section>
  );
}
