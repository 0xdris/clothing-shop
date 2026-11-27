// Seed photo addresses: checks the format only, never the network, so the suite
// runs offline. Each address must be an https photo on images.unsplash.com or a
// file the admin uploaded under /uploads/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEED_ITEMS, HERO_IMAGES } from "../src/data/seed.ts";

function isAllowedImageUrl(url: string): boolean {
  // Uploaded files: one file name under /uploads/, with no way to climb out of it.
  if (url.startsWith("/")) return /^\/uploads\/[\w.-]+$/.test(url) && !url.includes("..");
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "images.unsplash.com" && u.username === "" && u.port === "";
  } catch {
    return false;
  }
}

test("Every seed image is an https images.unsplash.com address or a local /uploads/ file", () => {
  const all = [
    ...SEED_ITEMS.flatMap((item) => item.imageUrls.map((url) => ({ where: item.id, url }))),
    ...HERO_IMAGES.map((url) => ({ where: "hero", url })),
  ];
  const bad = all.filter(({ url }) => !isAllowedImageUrl(url));
  assert.deepEqual(bad, [], `These image addresses are not allowed: ${bad.map((b) => `${b.where}: ${b.url}`).join(", ")}`);
});
