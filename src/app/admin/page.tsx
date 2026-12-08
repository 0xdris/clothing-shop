import Link from "next/link";
import { requirePermission } from "./session.ts";
import { listOrders } from "../../lib/orderStore.ts";
import { releaseOverdueOrders } from "../../lib/sweep.ts";
import { OrderStatusBadge } from "../../components/admin/OrderStatusBadge.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
export const dynamic = "force-dynamic";

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; notice?: string }>;
}) {
  await requirePermission("view_orders");
  const { q = "", error, notice } = await searchParams;
  await releaseOverdueOrders();

  const needle = q.trim().toUpperCase();
  const orders = (await listOrders()).filter(
    (o) => !needle || o.code.includes(needle) || o.phone.includes(needle.replace(/\s/g, "")),
  );

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: "1rem", flexWrap: "wrap" }}>
        <h1 className="admin-title">Orders</h1>
        {/* Search by order code or phone, which is how the seller finds an order from a message. */}
        <form action="/admin" className="admin-search">
          <input className="field-input" name="q" defaultValue={q} placeholder="Order code or phone" aria-label="Search orders" />
          <button className="btn btn--ghost" type="submit">Search</button>
        </form>
      </div>

      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      {orders.length === 0 ? (
        <p className="panel" style={{ color: "var(--ink-soft)" }}>
          {needle ? `No order matches "${q}".` : "No orders yet. They will appear here as customers check out."}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col">Placed</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.code}>
                  <td><Link href={`/admin/orders/${o.code}`}><strong>{o.code}</strong></Link></td>
                  <td>{o.customerName}<br /><span style={{ color: "var(--ink-soft)" }}>{o.phone}</span></td>
                  <td style={{ fontVariantNumeric: "tabular-nums" }}>{naira.format(o.totalNgn)}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td style={{ color: "var(--ink-soft)" }}>{new Date(o.placedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
