// Admin edits of pieces, sets and bundles whatever their status, and proof that edits
// never rewrite past orders or the monthly file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createItem, getItem, getItems, sellItems, archiveItem } from "../src/lib/itemStore.ts";
import { createSet, getSet, archiveSetById } from "../src/lib/setStore.ts";
import { listBundles, getBundle } from "../src/lib/bundleStore.ts";
import { saveOrder, getOrder } from "../src/lib/orderStore.ts";
import { monthlyCsv } from "../src/lib/monthlyReport.ts";
import { expandCart } from "../src/lib/cart.ts";
import { record, recentActivity } from "../src/lib/activityLog.ts";
import {
  editPiece, restorePiece, markPieceSold, editSet, restoreSet, archiveSet, editBundle, setBundleArchived, setWarnings, type PieceDetails,
} from "../src/lib/catalogEdits.ts";
import type { Item, Order } from "../src/lib/types.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

const base = { name: "Edit tee", brand: "X", category: "t-shirts" as const, colour: "Red", size: "M", singlePriceNgn: 6000, imageUrls: ["/uploads/a.png"] };
const details = (item: Item, patch: Partial<PieceDetails> = {}): PieceDetails => ({
  name: item.name, brand: item.brand, category: item.category, colour: item.colour, size: item.size,
  singlePriceNgn: item.singlePriceNgn, imageUrls: item.imageUrls, trending: item.trending, description: item.description, ...patch,
});
const owner = { id: "owner", name: "Owner", role: "owner" as const };
const sell = (id: string, orderCode: string, priceNgn: unknown = 6000) => markPieceSold(id, { orderCode, priceNgn }, owner);
const paidOrder = async (code: string, itemIds: string[], totalNgn: number, paidAt: string): Promise<Order> => {
  const items = await getItems(itemIds);
  return {
    code, customerType: "retail", customerName: "Ada", phone: "+2348000000000", deliveryAddress: "12 Allen Avenue, Ikeja",
    placedAt: paidAt, paidAt, status: "paid", itemIds, itemNames: itemIds.map((id) => items.get(id)!.name), totalNgn,
  };
};

test("Editing a sold piece's name and price works and keeps soldInOrderCode", async () => {
  const item = await createItem(base);
  await sellItems([item.id], "ORD-SOLD1");
  const r = await editPiece(item.id, details((await getItem(item.id))!, { name: "Renamed tee", singlePriceNgn: 7500 }));
  assert.equal(r.ok, true);
  const after = (await getItem(item.id))!;
  assert.equal(after.name, "Renamed tee");
  assert.equal(after.singlePriceNgn, 7500);
  assert.equal(after.status, "sold");
  assert.equal(after.soldInOrderCode, "ORD-SOLD1");
  if (r.ok) {
    assert.deepEqual(r.changes, [
      { field: "Name", from: "Edit tee", to: "Renamed tee" },
      { field: "Price", from: r.changes[1].from, to: r.changes[1].to },
    ]);
    assert.match(r.changes[1].from, /6,000/);
    assert.match(r.changes[1].to, /7,500/);
  }
});

test("An edit can't sneak in a status change", async () => {
  const item = await createItem(base);
  await sellItems([item.id], "ORD-SNEAK");
  await editPiece(item.id, { ...details(item), status: "available", soldInOrderCode: undefined } as PieceDetails);
  assert.equal((await getItem(item.id))?.status, "sold");
  assert.equal((await getItem(item.id))?.soldInOrderCode, "ORD-SNEAK");
});

test("Editing an archived piece's details works and keeps it archived", async () => {
  const item = await createItem(base);
  await archiveItem(item.id);
  const r = await editPiece(item.id, details(item, { colour: "Blue", size: "L", trending: true, imageUrls: ["/uploads/b.png"] }));
  assert.equal(r.ok, true);
  const after = (await getItem(item.id))!;
  assert.equal(after.status, "archived");
  assert.equal(after.colour, "Blue");
  assert.equal(after.size, "L");
  assert.equal(after.trending, true);
  assert.deepEqual(after.imageUrls, ["/uploads/b.png"]);
});

test("Put back on shop changes an archived piece to available, and nothing else", async () => {
  const item = await createItem({ ...base, trending: true, description: "Soft cotton." });
  await archiveItem(item.id);
  const before = { ...(await getItem(item.id))! };
  const r = await restorePiece(item.id);
  assert.equal(r.ok, true);
  assert.deepEqual(await getItem(item.id), { ...before, status: "available" });

  // Only archived pieces can be put back: a sold piece stays sold.
  const sold = await createItem(base);
  await sellItems([sold.id], "ORD-KEEP");
  assert.equal((await restorePiece(sold.id)).ok, false);
  assert.equal((await getItem(sold.id))?.status, "sold");
  assert.equal((await getItem(sold.id))?.soldInOrderCode, "ORD-KEEP");
});

test("Put back on shop doesn't touch the sets that hold the piece", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const set = await createSet("Restore pair", [a.id, b.id], 9000);
  await archiveSetById(set.id);
  await archiveItem(a.id);
  await restorePiece(a.id);
  assert.equal((await getSet(set.id))?.archived, true);
});

test("Mark as sold runs the all-or-nothing check", async () => {
  const item = await createItem(base);
  await sellItems([item.id], "ORD-FIRST");
  const r = await sell(item.id, "IG-0001");
  assert.equal(r.ok, false);
  assert.equal((await getItem(item.id))?.soldInOrderCode, "ORD-FIRST");

  const archived = await createItem(base);
  await archiveItem(archived.id);
  assert.equal((await sell(archived.id, "IG-0002")).ok, false);
  assert.equal((await getItem(archived.id))?.status, "archived");
});

test("Mark as sold needs a valid order code that isn't an in-app order", async () => {
  const item = await createItem(base);
  // The code is optional now, but a code that is given must be clean.
  assert.equal((await sell(item.id, "=SUM(A1)")).ok, false);
  assert.equal((await sell(item.id, "AB")).ok, false);
  await saveOrder(await paidOrder("ORD-INAPP", [], 1000, "2026-11-02T10:00:00+01:00"));
  assert.equal((await sell(item.id, "ord-inapp")).ok, false);
  assert.equal((await getItem(item.id))?.status, "available");

  const ok = await sell(item.id, " ig-0412 ");
  assert.equal(ok.ok, true);
  assert.equal((await getItem(item.id))?.status, "sold");
  assert.equal((await getItem(item.id))?.soldInOrderCode, "IG-0412");
});

test("Mark as sold applies the set rules: one piece from a live set keeps it live and tells the admin", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const c = await createItem(base);
  const set = await createSet("Offline trio", [a.id, b.id, c.id], 15000);

  const first = await sell(a.id, "WA-100");
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.deepEqual(first.sets.removedSetIds, []);
    assert.match(first.sets.notices[0], /still live/);
  }
  assert.equal((await getSet(set.id))?.archived, false);

  // Each "Mark as sold" is its own sale of one piece, like a one-piece order, so the set stays
  // live and the admin decides what to do with it.
  const second = await sell(b.id, "WA-101");
  assert.equal(second.ok, true);
  assert.equal((await getSet(set.id))?.archived, false);
  assert.equal((await getItem(c.id))?.status, "available");
});

test("Editing a set rejects a piece that is already in another live set", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const c = await createItem(base);
  const d = await createItem(base);
  await createSet("Other set", [c.id, d.id], 10000);
  const set = await createSet("Edit me", [a.id, b.id], 10000);

  const r = await editSet(set.id, { name: "Edit me", setPriceNgn: 10000, itemIds: [a.id, b.id, c.id], description: "" });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /already in the set "Other set"/);
  assert.deepEqual((await getSet(set.id))?.itemIds, [a.id, b.id]);
});

test("Editing a set: at least two pieces, only available pieces can be added, sold pieces can stay", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const soldOutside = await createItem(base);
  await sellItems([soldOutside.id], "ORD-ELSE");
  const set = await createSet("Rules set", [a.id, b.id], 10000);

  assert.equal((await editSet(set.id, { name: "Rules set", setPriceNgn: 10000, itemIds: [a.id], description: "" })).ok, false);
  assert.equal((await editSet(set.id, { name: "Rules set", setPriceNgn: 10000, itemIds: [a.id, a.id], description: "" })).ok, false);
  const add = await editSet(set.id, { name: "Rules set", setPriceNgn: 10000, itemIds: [a.id, b.id, soldOutside.id], description: "" });
  assert.equal(add.ok, false);

  // b sells after the set was built: the set can still be saved with b in it, with a warning.
  await sellItems([b.id], "ORD-B");
  const keep = await editSet(set.id, { name: "Rules set, renamed", setPriceNgn: 9000, itemIds: [a.id, b.id], description: "" });
  assert.equal(keep.ok, true);
  if (keep.ok) {
    assert.equal(keep.warnings.length, 1);
    assert.match(keep.warnings[0], /has sold in ORD-B/);
  }
  assert.equal((await getSet(set.id))?.name, "Rules set, renamed");
  assert.equal((await setWarnings((await getSet(set.id))!)).length, 1);
});

test("Editing a set's price doesn't change any existing order", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const set = await createSet("Priced pair", [a.id, b.id], 10000);
  const cart = await expandCart([`set:${set.id}`]);
  assert.equal(cart.ok, true);
  if (!cart.ok) return;
  await sellItems(cart.itemIds, "ORD-SETPRICE");
  await saveOrder(await paidOrder("ORD-SETPRICE", cart.itemIds, cart.totalNgn, "2026-10-10T12:00:00+01:00"));
  const csvBefore = await monthlyCsv("2026-10");

  // Both pieces have sold; the set can still be edited (kept pieces may be sold).
  const r = await editSet(set.id, { name: "Priced pair", setPriceNgn: 14000, itemIds: [a.id, b.id], description: "" });
  assert.equal(r.ok, true);
  assert.equal((await getSet(set.id))?.setPriceNgn, 14000);
  assert.equal((await getOrder("ORD-SETPRICE"))?.totalNgn, 10000);
  assert.equal(await monthlyCsv("2026-10"), csvBefore);
  assert.match(csvBefore, /Month total,10000/);
});

test("Editing a piece's price after an order is paid doesn't change the order total or the monthly CSV", async () => {
  const item = await createItem({ ...base, name: "Paid tee", singlePriceNgn: 8000 });
  const paidAt = "2026-09-15T12:00:00+01:00";
  await sellItems([item.id], "ORD-PRICEEDIT");
  await saveOrder(await paidOrder("ORD-PRICEEDIT", [item.id], 8000, paidAt));
  const csvBefore = await monthlyCsv("2026-09");
  assert.match(csvBefore, /Month total,8000/);

  const r = await editPiece(item.id, details((await getItem(item.id))!, { singlePriceNgn: 12000, name: "Paid tee, renamed" }));
  assert.equal(r.ok, true);
  assert.equal((await getItem(item.id))?.singlePriceNgn, 12000);
  assert.equal((await getOrder("ORD-PRICEEDIT"))?.totalNgn, 8000);
  assert.equal(await monthlyCsv("2026-09"), csvBefore);
});

test("Archiving and putting back a set", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const set = await createSet("Round trip", [a.id, b.id], 10000);
  assert.equal((await archiveSet(set.id)).ok, true);
  assert.equal((await getSet(set.id))?.archived, true);
  assert.equal((await archiveSet(set.id)).ok, false);
  assert.equal((await restoreSet(set.id)).ok, true);
  assert.equal((await getSet(set.id))?.archived, false);
  assert.equal((await restoreSet(set.id)).ok, false);
});

test("A set can't go back on the shop with a sold piece or a piece in another live set", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  const c = await createItem(base);
  const set = await createSet("Blocked", [a.id, b.id], 10000);
  await archiveSet(set.id);

  await createSet("Took b", [b.id, c.id], 10000);
  const clash = await restoreSet(set.id);
  assert.equal(clash.ok, false);
  if (!clash.ok) assert.match(clash.error, /now in the set "Took b"/);

  // Editing an archived set is allowed even though b is in a live set; it isn't live, so no clash.
  const d = await createItem(base);
  await sellItems([a.id], "ORD-A");
  assert.equal((await editSet(set.id, { name: "Blocked", setPriceNgn: 10000, itemIds: [a.id, d.id], description: "" })).ok, true);
  const sold = await restoreSet(set.id);
  assert.equal(sold.ok, false);
  if (!sold.ok) assert.match(sold.error, /is sold/);
  assert.equal((await getSet(set.id))?.archived, true);
});

test("Bundles can be archived and brought back; archived bundles are hidden from wholesalers", async () => {
  const r = await setBundleArchived("wb-01", true);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.changes, [{ field: "Status", from: "on the wholesale page", to: "archived" }]);
  assert.equal((await listBundles()).some((b) => b.id === "wb-01"), false);
  assert.equal((await listBundles(true)).some((b) => b.id === "wb-01"), true);
  assert.equal((await setBundleArchived("wb-01", true)).ok, false);
  assert.equal((await setBundleArchived("wb-01", false)).ok, true);
  assert.equal((await listBundles()).some((b) => b.id === "wb-01"), true);
});

test("Bundle edits report old and new values", async () => {
  const before = (await getBundle("wb-02"))!;
  const r = await editBundle("wb-02", { pricePerBundleNgn: before.pricePerBundleNgn + 5000, inStock: !before.inStock });
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.changes.map((c) => c.field), ["Price per bundle", "Stock"]);
});

test("The activity log keeps old and new values", async () => {
  await record("Owner", "Edited Test tee", [{ field: "Price", from: "₦6,000", to: "₦7,000" }]);
  const entry = (await recentActivity(1))[0];
  assert.equal(entry.actor, "Owner");
  assert.deepEqual(entry.changes, [{ field: "Price", from: "₦6,000", to: "₦7,000" }]);
});
