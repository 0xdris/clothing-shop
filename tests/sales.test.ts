// Outside sales: sale records, the monthly file, and undoing a mistaken "Mark as sold".
import { test } from "node:test";
import assert from "node:assert/strict";
import { createItem, getItem, sellItems } from "../src/lib/itemStore.ts";
import { createSet } from "../src/lib/setStore.ts";
import { saveOrder } from "../src/lib/orderStore.ts";
import { listSales, getSale } from "../src/lib/saleStore.ts";
import { monthlyCsv } from "../src/lib/monthlyReport.ts";
import { markPieceSold, undoOutsideSale, editPiece, applySetRulesAfterSale } from "../src/lib/catalogEdits.ts";
import type { Order } from "../src/lib/types.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

const owner = { id: "owner", name: "Owner", role: "owner" as const };
const ada = { id: "staff-ada", name: "Ada", role: "staff" as const };
const bola = { id: "staff-bola", name: "Bola", role: "staff" as const };
const base = { name: "Sale tee", brand: "", category: "t-shirts" as const, colour: "Red", size: "M", singlePriceNgn: 6000, imageUrls: ["/uploads/a.png"] };
const at = (iso: string) => new Date(iso);
const HOUR = 3600_000;

const monthTotal = (csv: string) => Number(csv.match(/Month total,(\d+)/)![1]);
const paidOrder = (code: string, totalNgn: number, paidAt: string): Order => ({
  code, customerType: "retail", customerName: "Chi", phone: "+2348000000000", deliveryAddress: "4 Awolowo Road, Ikoyi",
  placedAt: paidAt, paidAt, status: "paid", itemIds: [], itemNames: [], totalNgn,
});

test("Outside sale creates a SaleRecord with the price she entered", async () => {
  const item = await createItem({ ...base, name: "Linen shirt", colour: "Sand", size: "L", singlePriceNgn: 11000 });
  const r = await markPieceSold(item.id, { orderCode: "IG-77", priceNgn: "9500" }, ada, at("2026-11-20T10:00:00+01:00"));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const sale = (await getSale(r.sale.id))!;
  assert.equal(sale.priceNgn, 9500);
  assert.equal(sale.pieceId, item.id);
  assert.equal(sale.pieceName, "Linen shirt");
  assert.equal(sale.colour, "Sand");
  assert.equal(sale.size, "L");
  assert.equal(sale.source, "outside");
  assert.equal(sale.orderCode, "IG-77");
  assert.equal(sale.recordedBy, "Ada");
  assert.equal(sale.undone, false);
  assert.equal(sale.soldAt, "2026-11-20T09:00:00.000Z");
  assert.equal((await getItem(item.id))?.status, "sold");
});

test("The order code is optional; the price must be a positive whole number", async () => {
  const item = await createItem(base);
  for (const bad of ["", "0", "-500", "12.5", "abc", "1e3", undefined]) {
    assert.equal((await markPieceSold(item.id, { orderCode: "", priceNgn: bad }, ada)).ok, false, `price ${String(bad)}`);
  }
  assert.equal((await getItem(item.id))?.status, "available");
  assert.equal((await listSales()).some((s) => s.pieceId === item.id), false);

  const r = await markPieceSold(item.id, { orderCode: "  ", priceNgn: "6000" }, ada);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.sale.orderCode, undefined);
});

test("Sales paid through an order don't create a sale record", async () => {
  const before = (await listSales()).length;
  const item = await createItem(base);
  await sellItems([item.id], "ORD-APPPAID");
  await applySetRulesAfterSale([item.id], "ORD-APPPAID");
  assert.equal((await listSales()).length, before);
});

test("A month's CSV total is paid orders plus outside sales; other months are excluded", async () => {
  await saveOrder(paidOrder("ORD-MAR1", 20000, "2026-03-05T12:00:00+01:00"));
  await saveOrder(paidOrder("ORD-MAR2", 15000, "2026-03-20T12:00:00+01:00"));
  const a = await createItem({ ...base, name: "March cap" });
  const b = await createItem({ ...base, name: "March tee" });
  const c = await createItem({ ...base, name: "April tee" });
  await markPieceSold(a.id, { orderCode: "WA-1", priceNgn: 4000 }, ada, at("2026-03-10T12:00:00+01:00"));
  await markPieceSold(b.id, { priceNgn: 7000 }, ada, at("2026-03-31T23:30:00+01:00")); // still March in Lagos
  await markPieceSold(c.id, { orderCode: "WA-2", priceNgn: 9000 }, ada, at("2026-04-01T00:30:00+01:00")); // April in Lagos

  const csv = await monthlyCsv("2026-03");
  assert.equal(monthTotal(csv), 20000 + 15000 + 4000 + 7000);
  // The piece cell is quoted because it contains a comma.
  assert.match(csv, /WA-1,[^\r\n]*,Outside sale,,,"March cap \(Red, M\)",4000,sold,outside,/);
  assert.match(csv, /none,[^\r\n]*,Outside sale,,,"March tee \(Red, M\)",7000,sold,outside,/);
  assert.equal(csv.includes("April tee"), false);
  assert.equal(monthTotal(await monthlyCsv("2026-04")), 9000);
});

test("Undo returns the piece, marks the record undone, and takes it out of the total", async () => {
  const item = await createItem({ ...base, name: "Undo jeans" });
  const r = await markPieceSold(item.id, { orderCode: "IG-UNDO", priceNgn: 12000 }, ada, at("2026-05-10T12:00:00+01:00"));
  assert.ok(r.ok);
  assert.equal(monthTotal(await monthlyCsv("2026-05")), 12000);

  const u = await undoOutsideSale(r.sale.id, ada, at("2026-05-10T15:00:00+01:00"));
  assert.equal(u.ok, true);
  assert.equal((await getItem(item.id))?.status, "available");
  assert.equal((await getItem(item.id))?.soldInOrderCode, undefined);
  const sale = (await getSale(r.sale.id))!;
  assert.equal(sale.undone, true);
  assert.equal(sale.undoneBy, "Ada");
  assert.equal(sale.priceNgn, 12000); // the record is kept as it was

  const csv = await monthlyCsv("2026-05");
  assert.equal(monthTotal(csv), 0);
  assert.match(csv, /IG-UNDO,[^\r\n]*"Undo jeans \(Red, M\)",12000,undone,outside,/);
  assert.equal((await undoOutsideSale(r.sale.id, owner)).ok, false); // can't undo twice
});

test("Undo is refused for a different admin unless they're the owner, and after 24 hours", async () => {
  const soldAt = at("2026-06-01T10:00:00+01:00");
  const item = await createItem(base);
  const r = await markPieceSold(item.id, { priceNgn: 6000 }, ada, soldAt);
  assert.ok(r.ok);

  const other = await undoOutsideSale(r.sale.id, bola, new Date(soldAt.getTime() + HOUR));
  assert.equal(other.ok, false);
  if (!other.ok) assert.match(other.error, /Only Ada/);
  // Same name, different account: still refused.
  assert.equal((await undoOutsideSale(r.sale.id, { ...bola, name: "Ada" }, new Date(soldAt.getTime() + HOUR))).ok, false);

  const late = await undoOutsideSale(r.sale.id, ada, new Date(soldAt.getTime() + 24 * HOUR + 1));
  assert.equal(late.ok, false);
  if (!late.ok) assert.match(late.error, /more than 24 hours/);
  assert.equal((await getItem(item.id))?.status, "sold");

  // The owner can undo after 24 hours, and someone else's sale.
  assert.equal((await undoOutsideSale(r.sale.id, owner, new Date(soldAt.getTime() + 72 * HOUR))).ok, true);
  assert.equal((await getItem(item.id))?.status, "available");

  // The recorder can undo right up to the 24-hour mark.
  const again = await markPieceSold(item.id, { priceNgn: 6000 }, ada, soldAt);
  assert.ok(again.ok);
  assert.equal((await undoOutsideSale(again.sale.id, ada, new Date(soldAt.getTime() + 24 * HOUR))).ok, true);
});

test("Undoing a piece that is in a live set returns it and tells the admin the set needs a decision", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  await createSet("Undo pair", [a.id, b.id], 10000);
  const r = await markPieceSold(a.id, { priceNgn: 5000 }, ada);
  assert.ok(r.ok);
  const u = await undoOutsideSale(r.sale.id, ada);
  assert.equal(u.ok, true);
  if (u.ok) {
    assert.equal(u.setNotices.length, 1);
    assert.match(u.setNotices[0], /"Undo pair". The set still needs a decision/);
  }
  assert.equal((await getItem(a.id))?.status, "available");
});

test("Editing a piece's price after an outside sale doesn't change the recorded price", async () => {
  const item = await createItem({ ...base, name: "Priced hoodie", singlePriceNgn: 13000 });
  const r = await markPieceSold(item.id, { priceNgn: 12500 }, ada, at("2026-07-04T12:00:00+01:00"));
  assert.ok(r.ok);
  const csvBefore = await monthlyCsv("2026-07");

  const p = (await getItem(item.id))!;
  const e = await editPiece(item.id, { name: "Priced hoodie, renamed", brand: p.brand, category: p.category, colour: "Rust", size: "XL", singlePriceNgn: 20000, imageUrls: p.imageUrls, trending: p.trending, description: p.description });
  assert.equal(e.ok, true);
  assert.equal((await getSale(r.sale.id))?.priceNgn, 12500);
  assert.equal((await getSale(r.sale.id))?.pieceName, "Priced hoodie");
  assert.equal(await monthlyCsv("2026-07"), csvBefore);
  assert.equal(monthTotal(csvBefore), 12500);
});
