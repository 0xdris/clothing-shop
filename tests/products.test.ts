// Product admin rules: stock functions and photo checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createItem, updateItem, archiveItem, getItem, sellItems } from "../src/lib/itemStore.ts";
import { saveImage, MAX_IMAGE_BYTES } from "../src/lib/storage.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

const base = { name: "Test tee", brand: "X", category: "t-shirts" as const, colour: "Red", size: "M", singlePriceNgn: 6000, imageUrls: ["/uploads/a.png"] };

test("New pieces start available with a random id", async () => {
  const a = await createItem(base);
  const b = await createItem(base);
  assert.equal(a.status, "available");
  assert.notEqual(a.id, b.id);
});

test("Editing keeps the sale record and status", async () => {
  const item = await createItem(base);
  await sellItems([item.id], "ORD-EDIT");
  const after = await updateItem(item.id, { singlePriceNgn: 7000 });
  assert.equal(after?.status, "sold");
  assert.equal(after?.soldInOrderCode, "ORD-EDIT");
  assert.equal(after?.singlePriceNgn, 7000);
});

test("Archiving only works on pieces still in stock", async () => {
  const item = await createItem(base);
  await archiveItem(item.id);
  assert.equal((await getItem(item.id))?.status, "archived");
  const sold = await createItem(base);
  await sellItems([sold.id], "ORD-X");
  await archiveItem(sold.id);
  assert.equal((await getItem(sold.id))?.status, "sold");
});

test("A file renamed to .jpg but not actually a JPEG is refused", async () => {
  const fake = new File([new Uint8Array([1, 2, 3, 4, 5])], "photo.jpg", { type: "image/jpeg" });
  const r = await saveImage(fake);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /not a valid image/);
});

test("Unsupported types and oversized files are refused before being read", async () => {
  const gif = new File([new Uint8Array([0x47, 0x49, 0x46])], "a.gif", { type: "image/gif" });
  assert.equal((await saveImage(gif)).ok, false);
  const big = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "big.png", { type: "image/png" });
  const r = await saveImage(big);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /over 3 MB/);
});
