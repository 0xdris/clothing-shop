// Sets in the cart, the duplicate and sold-out checks, and wholesale ordering rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { expandCart } from "../src/lib/cart.ts";
import { createSet, archiveSetById } from "../src/lib/setStore.ts";
import { getItem, sellItems, returnItems } from "../src/lib/itemStore.ts";
import { canPlaceWholesaleOrder } from "../src/lib/wholesale.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

test("A set in the bag expands to its pieces at the set price", async () => {
  const r = await expandCart(["set:set-01"]);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(r.itemIds.sort(), ["shirt-01", "shirt-02", "shirt-03"]);
    assert.equal(r.totalNgn, 24000); // the fixed set price, not three single prices
  }
});

test("A piece in a set and also bought alone is refused as a duplicate", async () => {
  const r = await expandCart(["set:set-01", "shirt-01"]);
  assert.equal(r.ok, false);
});

test("A set that has been taken off the shop is refused", async () => {
  const set = await createSet("Gone set", ["cap-01"], 5000);
  await archiveSetById(set.id);
  const r = await expandCart([`set:${set.id}`]);
  assert.equal(r.ok, false);
});

test("A piece sold elsewhere makes the bag fail until it is removed", async () => {
  await sellItems(["cap-01"], "ORD-ELSEWHERE");
  const r = await expandCart(["cap-01"]);
  assert.equal(r.ok, false);
  await returnItems(["cap-01"]);
  assert.equal((await expandCart(["cap-01"])).ok, true);
});

test("Wholesale minimum counts pieces, not bundles", async () => {
  // two bundles of 6 = 12 pieces: allowed; one bundle of 6 = not allowed
  assert.equal(canPlaceWholesaleOrder(6 * 2), true);
  assert.equal(canPlaceWholesaleOrder(6), false);
  assert.ok(await getItem("shirt-01"));
});
