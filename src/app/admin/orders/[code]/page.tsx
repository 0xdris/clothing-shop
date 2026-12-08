import { notFound } from "next/navigation";
import { currentAdmin } from "../../session.ts";
import { can } from "../../../../lib/permissions.ts";
import { getOrder } from "../../../../lib/orderStore.ts";
import { getItems } from "../../../../lib/itemStore.ts";
import { confirmPayment, markShipped, cancelOrder } from "../../actions.ts";
import { requirePermission } from "../../session.ts";
import { OrderStatusBadge } from "../../../../components/admin/OrderStatusBadge.tsx";

export const dynamic = "force-dynamic";
const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export default async function AdminOrder({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const admin = await requirePermission("view_orders");
  const { code } = await params;
  const { error, notice } = await searchParams;
  const order = await getOrder(code);
  if (!order) notFound();
  const items = await getItems(order.itemIds);

  const open = order.status === "pending" || order.status === "payment_reported";
  const showConfirm = open && can(admin, "confirm_payments");
  const showShip = order.status === "paid" && can(admin, "mark_shipped");
  const showCancel = order.status !== "shipped" && order.status !== "cancelled" && can(admin, "cancel_orders");

  return (
    <section className="admin-order">
      <header className="admin-order__head">
        <div>
          <p className="page__eyebrow">Order</p>
          <h1 className="admin-title">{order.code}</h1>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      <div className="panel" style={{ display: "grid", gap: "0.5rem" }}>
        <h2 className="panel__title">Customer</h2>
        <p><strong>{order.customerName}</strong>, {order.phone}</p>
        <p style={{ color: "var(--ink-soft)" }}>{order.deliveryAddress}</p>
        {order.paidAt && <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>Paid {new Date(order.paidAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}</p>}
      </div>

      <div className="panel">
        <h2 className="panel__title" style={{ marginBottom: "0.8rem" }}>Pieces</h2>
        <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.35rem" }}>
          {order.itemIds.map((id) => {
            const item = items.get(id);
            return (
              <li key={id}>
                {item ? `${item.name}, ${item.colour}, size ${item.size}` : id}
                {item && item.status === "sold" && item.soldInOrderCode !== order.code && (
                  <span className="pill pill--attention" style={{ marginLeft: "0.5rem" }}>Sold to {item.soldInOrderCode}</span>
                )}
              </li>
            );
          })}
        </ul>
        <p style={{ marginTop: "1rem", fontWeight: 600 }}>Total {naira.format(order.totalNgn)}</p>
      </div>

      {/* Stays at the bottom of the screen while the order is read, so the next step is always in reach. */}
      {(showConfirm || showShip || showCancel) && (
      <div className="admin-actions" role="group" aria-label="Order actions">
        {showConfirm && (
          <form action={confirmPayment.bind(null, order.code)}>
            <button className="btn" type="submit">Confirm payment</button>
          </form>
        )}
        {showShip && (
          <form action={markShipped.bind(null, order.code)}>
            <button className="btn" type="submit">Mark shipped</button>
          </form>
        )}
        {showCancel && (
          <form action={cancelOrder.bind(null, order.code)}>
            <button className="btn btn--ghost" type="submit">Cancel order</button>
          </form>
        )}
      </div>
      )}
    </section>
  );
}
