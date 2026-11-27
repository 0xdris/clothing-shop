// Optional retail accounts: guest checkout still works, saving details links the order,
// customers only see their own orders, and sign-in failures don't reveal accounts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { placeOrder } from "../src/app/actions.ts";
import { getOrder } from "../src/lib/orderStore.ts";
import {
  canViewOrder,
  createAccountFromGuestOrder,
  createRetailAccount,
  linkableGuestOrders,
  linkGuestOrder,
  listOrdersForAccount,
  signInRetail,
  SIGN_IN_FAILED,
  SIGN_IN_LIMITED,
  SIGN_UP_FAILED,
} from "../src/lib/retailCustomers.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

// Each test uses its own phone numbers and pieces, because the stores are shared.
const orderForm = (items: string[], phone: string) => {
  const fd = new FormData();
  for (const id of items) fd.append("itemId", id);
  fd.set("fullName", "Chioma Eze");
  fd.set("phone", phone);
  fd.set("deliveryAddress", "4 Bode Thomas Street, Surulere, Lagos");
  return fd;
};

test("A guest can still place an order with no account", async () => {
  const r = await placeOrder({}, orderForm(["shirt-04"], "0802 000 1001"));
  assert.ok(r.orderCode, "the order is placed");
  const order = await getOrder(r.orderCode!);
  assert.equal(order?.accountId, undefined, "a guest order is not tied to any account");
  assert.equal(order?.customerType, "retail");
});

test("Creating an account from the confirmation page links the order to the new account", async () => {
  const r = await placeOrder({}, orderForm(["tee-01"], "0802 000 1002"));
  const code = r.orderCode!;

  // Without proof that this browser placed the order, the order can't be claimed.
  const stranger = await createAccountFromGuestOrder(code, { password: "a-strong-password" }, []);
  assert.equal(stranger.ok, false);
  assert.equal((await getOrder(code))?.accountId, undefined);

  // The browser that placed it (its signed guest-orders cookie lists the code) can.
  const saved = await createAccountFromGuestOrder(code, { password: "a-strong-password", email: "Chioma@Example.com" }, [code]);
  assert.ok(saved.ok);
  if (!saved.ok) return;
  assert.equal((await getOrder(code))?.accountId, saved.account.id);
  assert.equal(saved.account.phone, "+2348020001002", "details come from the order");
  assert.equal(saved.account.email, "chioma@example.com");
  assert.ok(!saved.account.passwordHash.includes("a-strong-password"), "only a hash is stored");
  assert.deepEqual((await listOrdersForAccount(saved.account.id)).map((o) => o.code), [code]);

  // Once linked, the order can't be claimed again by anyone.
  assert.equal((await createAccountFromGuestOrder(code, { password: "another-password" }, [code])).ok, false);
});

test("A signed-in customer sees only their own orders", async () => {
  const a = await createRetailAccount({ name: "Ade One", phone: "0802 000 1003", defaultAddress: "1 Awolowo Road, Ikoyi, Lagos", password: "password-one-123" });
  const b = await createRetailAccount({ name: "Bisi Two", phone: "0802 000 1004", defaultAddress: "2 Adeola Odeku, Victoria Island", password: "password-two-123" });
  assert.ok(a.ok && b.ok);
  if (!a.ok || !b.ok) return;

  const ra = await placeOrder({}, orderForm(["jog-01"], "0802 000 1003"));
  const rb = await placeOrder({}, orderForm(["short-02"], "0802 000 1004"));
  assert.ok(await linkGuestOrder(ra.orderCode!, a.account.id, [ra.orderCode!]));
  assert.ok(await linkGuestOrder(rb.orderCode!, b.account.id, [rb.orderCode!]));

  assert.deepEqual((await listOrdersForAccount(a.account.id)).map((o) => o.code), [ra.orderCode]);
  assert.deepEqual((await listOrdersForAccount(b.account.id)).map((o) => o.code), [rb.orderCode]);

  // The order page rule: the owner can view, another account can't, and nor can a signed-out visitor.
  const orderA = (await getOrder(ra.orderCode!))!;
  assert.equal(canViewOrder(orderA, { retailAccountId: a.account.id }), true);
  assert.equal(canViewOrder(orderA, { retailAccountId: b.account.id }), false);
  assert.equal(canViewOrder(orderA, { retailAccountId: null }), false);

  // Matching phone alone is not enough to pull in someone else's guest order.
  const rc = await placeOrder({}, orderForm(["pant-01"], "0802 000 1003"));
  assert.deepEqual(await linkableGuestOrders(a.account, []), [], "orders from another device are never offered");
  assert.deepEqual((await linkableGuestOrders(a.account, [rc.orderCode!])).map((o) => o.code), [rc.orderCode]);
});

test("Sign-in with a wrong password gives the same message as an unknown email", async () => {
  const made = await createRetailAccount({ name: "Tolu Three", phone: "0802 000 1005", email: "tolu@example.com", defaultAddress: "5 Ozumba Mbadiwe, Lagos", password: "correct-password-1" });
  assert.ok(made.ok);

  const wrongPassword = await signInRetail("tolu@example.com", "not-the-password");
  const unknownEmail = await signInRetail("nobody-here@example.com", "not-the-password");
  assert.equal(wrongPassword.ok, false);
  assert.equal(unknownEmail.ok, false);
  if (wrongPassword.ok || unknownEmail.ok) return;
  assert.equal(wrongPassword.error, unknownEmail.error);
  assert.equal(wrongPassword.error, SIGN_IN_FAILED);

  // The right password works, by email or by phone.
  assert.equal((await signInRetail("TOLU@example.com", "correct-password-1")).ok, true);
  assert.equal((await signInRetail("0802 000 1005", "correct-password-1")).ok, true);

  // Signing up again with a used phone doesn't say whether that's because an account exists.
  const again = await createRetailAccount({ name: "Someone", phone: "0802 000 1005", defaultAddress: "6 Some Street, Yaba, Lagos", password: "whatever-password" });
  assert.equal(again.ok, false);
  if (!again.ok) assert.equal(again.error, SIGN_UP_FAILED);
});

test("Sign-in is limited to five failures per email in 15 minutes", async () => {
  const start = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 5; i++) assert.equal((await signInRetail("limit@example.com", "wrong", start + i)).ok, false);
  const sixth = await signInRetail("limit@example.com", "wrong", start + 10);
  assert.ok(!sixth.ok && sixth.error === SIGN_IN_LIMITED);
  // The limit applies whether or not the account exists, so it reveals nothing either.
  assert.equal((await signInRetail("limit@example.com", "wrong", start + 16 * 60_000)).ok, false);
  const after = await signInRetail("limit@example.com", "wrong", start + 16 * 60_000 + 1);
  assert.ok(!after.ok && after.error === SIGN_IN_FAILED, "the window clears after 15 minutes");
});
