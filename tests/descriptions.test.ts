// Descriptions on pieces, sets and bundles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEED_ITEMS, SEED_SETS, SEED_WHOLESALE_BUNDLES } from "../src/data/seed.ts";
import { cleanDescription, MAX_DESCRIPTION_LENGTH } from "../src/lib/validation.ts";
import { createItem } from "../src/lib/itemStore.ts";
import { createSet, updateSetDescription } from "../src/lib/setStore.ts";
import { useTestDatabase } from "./helpers/db.ts";

useTestDatabase();

test("Every seed piece, set and bundle has a description within the limit", () => {
  const all = [
    ...SEED_ITEMS.map((i) => ({ id: i.id, d: i.description })),
    ...SEED_SETS.map((s) => ({ id: s.id, d: s.description ?? "" })),
    ...SEED_WHOLESALE_BUNDLES.map((b) => ({ id: b.id, d: b.description })),
  ];
  const missing = all.filter((x) => x.d.trim().length === 0).map((x) => x.id);
  assert.deepEqual(missing, [], `Missing descriptions: ${missing.join(", ")}`);
  const tooLong = all.filter((x) => x.d.length > MAX_DESCRIPTION_LENGTH).map((x) => x.id);
  assert.deepEqual(tooLong, []);
});

test("Descriptions are tidied and length-checked on the server", async () => {
  const tidy = cleanDescription("  Soft cotton.\r\n\r\n\r\n\r\nFits true to size.   ");
  assert.ok(tidy.ok && tidy.value === "Soft cotton.\n\nFits true to size.");
  assert.equal(cleanDescription(null).ok, true, "a description is optional");
  const long = cleanDescription("x".repeat(MAX_DESCRIPTION_LENGTH + 1));
  assert.equal(long.ok, false);

  // New pieces and sets without one start empty; a set's description can be edited later.
  assert.equal((await createItem({ name: "Plain tee", brand: "", category: "t-shirts", colour: "White", size: "M", singlePriceNgn: 5000, imageUrls: [] })).description, "");
  const set = await createSet("Test pair", ["shirt-02", "shirt-03"], 15000);
  assert.equal(set.description, "");
  assert.equal((await updateSetDescription(set.id, "Two shirts."))?.description, "Two shirts.");
});
