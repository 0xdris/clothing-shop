// End-to-end checks on the order placement logic (no browser needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { placeOrder, reportPayment } from "../src/app/actions.ts";
import { getOrder } from "../src/lib/orderStore.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

const form = (items: string[], overrides: Record<string, string> = {}) => {
  const fd = new FormData();
  for (const id of items) fd.append("itemId", id);
  const base: Record<string, string> = {
    fullName: "Ada Obi",
    phone: "0801 234 5678",
    deliveryAddress: "12 Allen Avenue, Ikeja, Lagos",
    ...overrides,
  };
  for (const [k, v] of Object.entries(base)) fd.set(k, v);
  return fd;
};

test("Empty bag is refused", async () => {
  const r = await placeOrder({}, form([]));
  assert.ok(r.errors?.bag);
});

test("A sold piece is refused, so a stale cart cannot sell it twice", async () => {
  const r = await placeOrder({}, form(["tee-02"]));
  assert.match(r.errors?.bag ?? "", /just sold/);
});

test("Bad details are refused with field errors", async () => {
  const r = await placeOrder({}, form(["shirt-01"], { phone: "123" }));
  assert.ok(r.errors?.phone);
});

test("Valid order is created with a server-side total and an order code", async () => {
  const r = await placeOrder({}, form(["shirt-01", "shirt-02"]));
  assert.ok(r.orderCode?.startsWith("ORD-"));
  const order = await getOrder(r.orderCode!);
  assert.equal(order?.totalNgn, 18000); // taken from the catalogue, not the browser
  assert.equal(order?.status, "pending");
  assert.equal(order?.phone, "+2348012345678");
});

test("Customer's 'I've paid' moves a pending order to payment_reported", async () => {
  const r = await placeOrder({}, form(["cap-01"]));
  await reportPayment(r.orderCode!);
  assert.equal((await getOrder(r.orderCode!))?.status, "payment_reported");
});
