import { requirePermission } from "../session.ts";

export const dynamic = "force-dynamic";

export default async function ExportPage() {
  await requirePermission("view_monthly_files");
  const now = new Date(Date.now() + 3600_000);
  const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

  return (
    <section style={{ display: "grid", gap: "1.2rem", maxWidth: "520px" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Monthly files</h1>
      <p style={{ color: "var(--ink-soft)" }}>
        Every order paid in the month and every sale recorded outside the app, with totals. Undone sales are listed but not counted. Generated automatically on the first of each month. You can download any month here.
      </p>
      <form action="/admin/export-csv" method="get" className="panel" style={{ display: "grid", gap: "0.8rem" }}>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Month</span>
          {/* pattern only applies in browsers that show a month field as plain text; the CSV route checks again. */}
          <input className="field-input" type="month" name="month" defaultValue={thisMonth} required pattern="\d{4}-(0[1-9]|1[0-2])" placeholder="YYYY-MM" />
        </label>
        <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>Downloads as a spreadsheet file.</p>
        <button className="btn" type="submit" style={{ justifySelf: "start" }}>Download spreadsheet</button>
      </form>
    </section>
  );
}
