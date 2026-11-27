// Tests for the business rules. Times are written in Lagos time (UTC+1) and
// converted to instants, so the tests read like the seller's own rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { assignDeliveryDay, releaseTimeForUnpaidOrder, paymentCutoffFor } from "../src/lib/cutoffs.ts";
import { applySetPurchase } from "../src/lib/sets.ts";
import { canPlaceWholesaleOrder, showWholesalePrices } from "../src/lib/wholesale.ts";
import type { RetailSet } from "../src/lib/types.ts";

// "2026-11-17 14:00 Lagos" -> real instant
const lagos = (iso: string) => new Date(`${iso}+01:00`);
const lagosDate = (d: Date) => new Date(d.getTime() + 3600000).toISOString().slice(0, 10);

test("Monday payment goes to Wednesday's delivery", () => {
  // 2026-11-16 is a Monday
  assert.equal(lagosDate(assignDeliveryDay(lagos("2026-11-16T10:00:00"))), "2026-11-18");
});

test("Payment at 11:59:59pm Tuesday still makes Wednesday", () => {
  // 2026-11-17 is a Tuesday
  assert.equal(lagosDate(assignDeliveryDay(lagos("2026-11-17T23:59:59"))), "2026-11-18");
});

test("Payment just after the Tuesday cutoff rolls over to Saturday", () => {
  assert.equal(lagosDate(assignDeliveryDay(lagos("2026-11-18T00:00:01"))), "2026-11-21");
});

test("Friday 11:59:59pm makes Saturday; Saturday morning rolls to next Wednesday", () => {
  // 2026-11-20 is a Friday, 2026-11-21 Saturday, 2026-11-25 next Wednesday
  assert.equal(lagosDate(assignDeliveryDay(lagos("2026-11-20T23:59:59"))), "2026-11-21");
  assert.equal(lagosDate(assignDeliveryDay(lagos("2026-11-21T08:00:00"))), "2026-11-25");
});

test("Unpaid order is released at the cutoff of its delivery day", () => {
  // Placed Monday -> target Wednesday -> release at Tuesday 23:59:59
  const release = releaseTimeForUnpaidOrder(lagos("2026-11-16T10:00:00"));
  assert.equal(release.getTime(), paymentCutoffFor({ year: 2026, month: 10, day: 18 }).getTime());
});

test("Cutoff is 11:59:59pm Lagos time the day before delivery", () => {
  const cutoff = paymentCutoffFor({ year: 2026, month: 10, day: 18 });
  assert.equal(cutoff.toISOString(), lagos("2026-11-17T23:59:59").toISOString());
});

const set: RetailSet = { id: "s1", name: "Summer 3", itemIds: ["a", "b", "c"], setPriceNgn: 45000, archived: false };

test("Buying one item keeps the set live and tells the admin", () => {
  const r = applySetPurchase(set, ["a"]);
  assert.equal(r.setRemoved, false);
  assert.match(r.adminNotice, /still live/);
});

test("Buying two items removes the set and reports bought vs not bought", () => {
  const r = applySetPurchase(set, ["a", "b"]);
  assert.equal(r.setRemoved, true);
  assert.deepEqual(r.unboughtItemIds, ["c"]);
  assert.match(r.adminNotice, /removed/);
});

test("Items not in the set are ignored", () => {
  const r = applySetPurchase(set, ["x"]);
  assert.equal(r.setRemoved, false);
  assert.deepEqual(r.boughtItemIds, []);
});

test("Wholesale minimum is 12 pieces", () => {
  assert.equal(canPlaceWholesaleOrder(11), false);
  assert.equal(canPlaceWholesaleOrder(12), true);
});

test("Wholesale prices need an approved wholesale account", () => {
  assert.equal(showWholesalePrices({ type: "wholesale", approved: false }), false);
  assert.equal(showWholesalePrices({ type: "retail", approved: true }), false);
  assert.equal(showWholesalePrices({ type: "wholesale", approved: true }), true);
});
