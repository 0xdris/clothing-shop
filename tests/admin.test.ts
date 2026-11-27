// Admin rules: sessions, passwords, permissions, stock conflicts, releases and CSV export.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, signSession, verifySession } from "../src/lib/auth.ts";
import { can, STAFF_DEFAULTS } from "../src/lib/permissions.ts";
import { sellItems, getItem, returnItems } from "../src/lib/itemStore.ts";
import { saveOrder, getOrder, updateOrder } from "../src/lib/orderStore.ts";
import { releaseOverdueOrders } from "../src/lib/sweep.ts";
import { monthlyCsv } from "../src/lib/monthlyReport.ts";
import type { Order } from "../src/lib/types.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

process.env.SESSION_SECRET = "test-secret-that-is-long-enough-1234567890";

test("Passwords are hashed and verify correctly", () => {
  const stored = hashPassword("correct horse battery");
  assert.notEqual(stored, "correct horse battery");
  assert.equal(verifyPassword("correct horse battery", stored), true);
  assert.equal(verifyPassword("wrong", stored), false);
});

test("Session tokens verify, and tampering or expiry is rejected", () => {
  const now = Date.now();
  const token = signSession("owner", now);
  assert.equal(verifySession(token, now), "owner");
  assert.equal(verifySession(token.replace("owner", "mallory"), now), null);
  assert.equal(verifySession(token, now + 13 * 3600_000), null);
  assert.equal(verifySession(undefined), null);
});

test("Owner can do everything; staff only get their defaults", () => {
  const owner = { role: "owner" as const, permissions: [] };
  const staff = { role: "staff" as const, permissions: [...STAFF_DEFAULTS] };
  assert.equal(can(owner, "edit_bank_details"), true);
  assert.equal(can(staff, "mark_shipped"), true);
  assert.equal(can(staff, "confirm_payments"), false);
  assert.equal(can(staff, "edit_bank_details"), false);
});

test("First confirmed payment wins: a sold piece cannot be sold again", async () => {
  const first = await sellItems(["cap-01"], "ORD-1");
  assert.equal(first.ok, true);
  const second = await sellItems(["cap-01"], "ORD-2");
  assert.equal(second.ok, false);
  if (!second.ok) assert.deepEqual(second.conflicts, ["cap-01"]);
  assert.equal((await getItem("cap-01"))?.soldInOrderCode, "ORD-1");
  await returnItems(["cap-01"]);
  assert.equal((await getItem("cap-01"))?.status, "available");
});

test("Sale is all-or-nothing: one conflict stops the whole order", async () => {
  await sellItems(["jog-01"], "ORD-HOLD");
  const r = await sellItems(["shirt-03", "jog-01"], "ORD-3");
  assert.equal(r.ok, false);
  assert.equal((await getItem("shirt-03"))?.status, "available");
  await returnItems(["jog-01"]);
});

function order(code: string, placedAt: string, status: Order["status"] = "pending"): Order {
  return { code, customerType: "retail", customerName: "Test", phone: "+2348000000000", deliveryAddress: "Somewhere in Lagos", placedAt, status, itemIds: [], totalNgn: 1000 };
}

test("Unpaid orders are released after their cutoff, paid ones are not", async () => {
  // Placed Monday 10am Lagos -> cutoff Tuesday 11:59pm; check Wednesday 00:30
  await saveOrder(order("ORD-OLD", "2026-11-16T09:00:00+01:00"));
  await saveOrder(order("ORD-PAID", "2026-11-16T09:00:00+01:00", "paid"));
  const released = await releaseOverdueOrders(new Date("2026-11-18T00:30:00+01:00"));
  assert.ok(released.includes("ORD-OLD"));
  assert.equal((await getOrder("ORD-OLD"))?.status, "released");
  assert.equal((await getOrder("ORD-PAID"))?.status, "paid");
});

test("Monthly CSV lists paid orders for the month, with a total and safe cells", async () => {
  await saveOrder({ ...order("ORD-CSV", "2026-11-16T09:00:00+01:00", "paid"), customerName: "=HYPERLINK(\"x\")", paidAt: "2026-11-16T12:00:00+01:00", totalNgn: 5000 });
  const csv = await monthlyCsv("2026-11");
  assert.match(csv, /ORD-CSV/);
  assert.match(csv, /'=HYPERLINK/); // formula injection is neutralised
  assert.match(csv, /Month total/);
  assert.equal((await monthlyCsv("2025-01")).includes("ORD-CSV"), false);
  await updateOrder("ORD-CSV", { status: "cancelled" });
});
