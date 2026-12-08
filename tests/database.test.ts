// Rules that depend on the database itself: the all-or-nothing sale under competing
// orders, photos stored in GridFS and served back, and seeding only empty collections.
import { test } from "node:test";
import assert from "node:assert/strict";
import { placeOrder } from "../src/app/actions.ts";
import { getOrder } from "../src/lib/orderStore.ts";
import { getItem, sellItems, updateItem } from "../src/lib/itemStore.ts";
import { saveImage } from "../src/lib/storage.ts";
import { ensureSeeded, getDb } from "../src/lib/db.ts";
import { GET as getPhoto } from "../src/app/api/photos/[id]/route.ts";
import { GET as releaseCron } from "../src/app/api/cron/release-orders/route.ts";
import { saveOrder } from "../src/lib/orderStore.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

const orderForm = (items: string[], phone: string) => {
  const fd = new FormData();
  for (const id of items) fd.append("itemId", id);
  fd.set("fullName", "Ngozi Bello");
  fd.set("phone", phone);
  fd.set("deliveryAddress", "9 Admiralty Way, Lekki Phase 1, Lagos");
  return fd;
};

test("A piece's sale is refused when another order sold it first, and nothing in the losing order is sold", async () => {
  // Two customers check out with the same piece before either has paid; both orders are allowed.
  const first = await placeOrder({}, orderForm(["shirt-04"], "0803 000 2001"));
  const second = await placeOrder({}, orderForm(["shirt-04", "jean-01"], "0803 000 2002"));
  const a = (await getOrder(first.orderCode!))!;
  const b = (await getOrder(second.orderCode!))!;

  assert.deepEqual(await sellItems(a.itemIds, a.code), { ok: true });
  const late = await sellItems(b.itemIds, b.code);
  assert.deepEqual(late, { ok: false, conflicts: ["shirt-04"] });

  assert.equal((await getItem("shirt-04"))?.soldInOrderCode, a.code);
  const other = await getItem("jean-01");
  assert.equal(other?.status, "available", "the losing order's other piece is not sold");
  assert.equal(other?.soldInOrderCode, undefined);
});

test("When two payments are confirmed at the same moment, exactly one gets the piece", async () => {
  const results = await Promise.all([
    sellItems(["short-01", "tee-03"], "ORD-RACE-A"),
    sellItems(["tee-03", "jog-02"], "ORD-RACE-B"),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1, "one sale wins");
  const winner = results[0].ok ? "ORD-RACE-A" : "ORD-RACE-B";
  assert.equal((await getItem("tee-03"))?.soldInOrderCode, winner);

  // The loser's other piece was rolled back with the rest of its sale.
  const loserOnly = winner === "ORD-RACE-A" ? "jog-02" : "short-01";
  assert.equal((await getItem(loserOnly))?.status, "available");
});

test("A photo uploaded through saveImage can be read back through the photo route", async () => {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array.from({ length: 300 }, (_, i) => i % 256)]);
  const saved = await saveImage(new File([bytes], "front.png", { type: "image/png" }));
  assert.ok(saved.ok);
  if (!saved.ok) return;
  assert.match(saved.url, /^\/api\/photos\/[0-9a-f-]{36}$/);

  const id = saved.url.split("/").pop()!;
  const res = await getPhoto(new Request(`http://shop.test${saved.url}`), { params: Promise.resolve({ id }) });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Type"), "image/png");
  assert.match(res.headers.get("Cache-Control") ?? "", /max-age=\d+/);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes);

  // Unknown and malformed ids are a plain 404; nothing else is served.
  const missing = await getPhoto(new Request("http://shop.test/api/photos/x"), { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000000" }) });
  assert.equal(missing.status, 404);
  const junk = await getPhoto(new Request("http://shop.test/api/photos/x"), { params: Promise.resolve({ id: "../../etc/passwd" }) });
  assert.equal(junk.status, 404);
});

test("The cron route releases overdue orders only when called with the secret", async () => {
  const placedAt = "2026-01-05T09:00:00+01:00"; // long past its cutoff
  await saveOrder({ code: "ORD-CRON01", customerType: "retail", customerName: "Cron", phone: "+2348000000000", deliveryAddress: "1 Test Street, Ikeja", placedAt, status: "pending", itemIds: [], totalNgn: 1000 });
  const call = (auth?: string) => releaseCron(new Request("http://shop.test/api/cron/release-orders", auth ? { headers: { authorization: auth } } : {}));

  const before = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal((await call("Bearer anything")).status, 401, "shut when no secret is configured");

    process.env.CRON_SECRET = "cron-secret-for-tests-0123456789";
    assert.equal((await call()).status, 401);
    assert.equal((await call("Bearer wrong-secret-for-tests-000000")).status, 401);
    assert.equal((await getOrder("ORD-CRON01"))?.status, "pending", "a refused call changes nothing");

    const ok = await call("Bearer cron-secret-for-tests-0123456789");
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { released: 1 });
    assert.equal((await getOrder("ORD-CRON01"))?.status, "released");
  } finally {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  }
});

test("Seeding only fills empty collections, so the seller's edits survive a restart", async () => {
  await updateItem("cap-01", { name: "Renamed cap" });
  await ensureSeeded(await getDb()); // what a restart does
  assert.equal((await getItem("cap-01"))?.name, "Renamed cap");
  assert.equal(await (await getDb()).collection("items").countDocuments({ id: "cap-01" }), 1);
});
