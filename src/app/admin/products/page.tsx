import { requirePermission } from "../session.ts";
import { listItems } from "../../../lib/itemStore.ts";
import { can } from "../../../lib/permissions.ts";
import { currentAdmin } from "../session.ts";
import { ProductManager, type OutsideSaleView } from "../../../components/admin/ProductManager.tsx";
import { activeOutsideSaleFor } from "../../../lib/saleStore.ts";
import { canUndoSale } from "../../../lib/catalogEdits.ts";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requirePermission("view_orders");
  const admin = await currentAdmin();
  const { notice, error } = await searchParams;
  const canEdit = Boolean(admin && can(admin, "manage_products"));
  const items = (await listItems()).sort((a, b) => a.name.localeCompare(b.name));

  // Outside sales behind sold pieces, with whether this admin may undo each one right now.
  const now = new Date();
  const outsideSales: Record<string, OutsideSaleView> = {};
  for (const item of items) {
    if (item.status !== "sold") continue;
    const sale = await activeOutsideSaleFor(item.id);
    if (!sale) continue;
    const allowed = admin ? canUndoSale(sale, admin, now) : { ok: false as const, error: "" };
    outsideSales[item.id] = {
      saleId: sale.id,
      priceNgn: sale.priceNgn,
      orderCode: sale.orderCode,
      recordedBy: sale.recordedBy,
      soldAt: sale.soldAt,
      canUndo: allowed.ok,
      undoBlockedReason: allowed.ok ? undefined : allowed.error,
    };
  }

  return (
    <section style={{ display: "grid", gap: "1.4rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <h1 style={{ fontSize: "var(--text-xl)" }}>Pieces</h1>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      <ProductManager items={items} canEdit={canEdit} outsideSales={outsideSales} />
    </section>
  );
}
