// Monthly transaction report. Covers every order paid in the month, including ones
// since shipped or cancelled, plus every sale recorded outside the app, so the seller's
// books match everything she sells.
import { listOrders } from "./orderStore.ts";
import { getItems } from "./itemStore.ts";
import { listSales } from "./saleStore.ts";

// Lagos month boundaries. The month key is "YYYY-MM" in Lagos time.
function lagosMonthOf(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const cell = (v: string | number) => {
  const s = String(v);
  // Quote anything that could break a CSV row, and guard against spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

type Row = { at: string; cells: (string | number)[]; counts: number };
const lagosTime = (iso: string) => new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos" });

export async function monthlyCsv(month: string): Promise<string> {
  const header = ["Order code", "Paid (Lagos)", "Customer", "Phone", "Delivery address", "Pieces", "Total (NGN)", "Status", "Customer type", "Delivery day"];

  const paid = (await listOrders()).filter((o) => o.paidAt && lagosMonthOf(o.paidAt) === month);
  // Current names, only needed for older orders saved without itemNames.
  const items = await getItems(paid.filter((o) => !o.itemNames).flatMap((o) => o.itemIds));
  const orderRows: Row[] = paid
    .map((o) => ({
      at: o.paidAt!,
      counts: o.totalNgn,
      cells: [
        o.code,
        lagosTime(o.paidAt!),
        o.customerName,
        o.phone,
        o.deliveryAddress,
        // Names as they were when the order was placed; older orders fall back to the current name.
        (o.itemNames ?? o.itemIds.map((id) => items.get(id)?.name ?? id)).join("; "),
        o.totalNgn,
        o.status,
        o.customerType,
        o.deliveryDay ? new Date(o.deliveryDay).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" }) : "",
      ],
    }));

  // Outside sales, in the month they were recorded. Undone ones stay in the file so the books
  // show what happened, but they don't count toward the total.
  const outsideRows: Row[] = (await listSales())
    .filter((s) => s.source === "outside" && lagosMonthOf(s.soldAt) === month)
    .map((s) => ({
      at: s.soldAt,
      counts: s.undone ? 0 : s.priceNgn,
      cells: [
        s.orderCode ?? "none",
        lagosTime(s.soldAt),
        "Outside sale",
        "",
        "",
        `${s.pieceName} (${s.colour}, ${s.size})`,
        s.priceNgn,
        s.undone ? "undone" : "sold",
        "outside",
        "",
      ],
    }));

  const rows = [...orderRows, ...outsideRows].sort((a, b) => a.at.localeCompare(b.at));
  const total = rows.reduce((sum, r) => sum + r.counts, 0);
  const lines = rows.map((r) => r.cells);
  lines.push(["", "", "", "", "", "Month total", total, "", "", ""]);
  return [header, ...lines].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
