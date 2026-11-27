import type { ReactNode } from "react";
import Link from "next/link";
import { currentAdmin } from "./session.ts";
import { can } from "../../lib/permissions.ts";
import { logout } from "./actions.ts";

// Pages guard themselves with requirePermission, so this layout only decides
// whether to show the navigation. It never grants access on its own.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await currentAdmin();

  return (
    <div className="admin-shell">
      {admin && (
        <header className="admin-bar container" style={{ width: "100%", maxWidth: "none", paddingInline: "1.25rem" }}>
          <nav aria-label="Admin">
            <Link href="/admin">Orders</Link>
            {can(admin, "view_orders") && <Link href="/admin/products">Pieces</Link>}
            {can(admin, "view_orders") && <Link href="/admin/sets">Sets</Link>}
            {can(admin, "view_orders") && <Link href="/admin/bundles">Bundles</Link>}
            {can(admin, "view_orders") && <Link href="/admin/wholesalers">Wholesale</Link>}
            {can(admin, "manage_admins") && <Link href="/admin/team">Team</Link>}
            {can(admin, "view_activity") && <Link href="/admin/activity">Activity</Link>}
            {can(admin, "view_monthly_files") && <Link href="/admin/export">Monthly files</Link>}
          </nav>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center", fontSize: "var(--text-sm)" }}>
            <span style={{ color: "var(--ink-soft)" }}>{admin.name}</span>
            <form action={logout}>
              <button className="btn btn--ghost" type="submit">Sign out</button>
            </form>
          </div>
        </header>
      )}
      <div className="container" style={{ paddingBlock: "2rem 4rem" }}>{children}</div>
    </div>
  );
}
