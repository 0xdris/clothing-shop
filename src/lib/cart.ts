// Cart rules shared by the checkout and the tests. Pure logic, no server-only code,
// so it can live outside the "use server" action file.
import { getItems } from "./itemStore.ts";
import { getSet } from "./setStore.ts";

// A cart line is either a single piece ("item-…") or a whole retail set ("set:set-…").
export async function expandCart(lineIds: string[]): Promise<{ ok: true; itemIds: string[]; totalNgn: number } | { ok: false; error: string }> {
  const seen = new Set<string>();
  // Every single piece is looked up in one query; set pieces are checked further down.
  const singles = await getItems(lineIds.filter((l) => !l.startsWith("set:")));
  let total = 0;
  for (const line of lineIds) {
    if (line.startsWith("set:")) {
      const set = await getSet(line.slice(4));
      if (!set || set.archived) return { ok: false, error: "One of the sets in your bag is no longer available. Remove it and try again." };
      for (const id of set.itemIds) {
        if (seen.has(id)) return { ok: false, error: "A piece appears twice in your bag. Remove one and try again." };
        seen.add(id);
      }
      total += set.setPriceNgn;
    } else {
      if (seen.has(line)) return { ok: false, error: "A piece appears twice in your bag. Remove one and try again." };
      seen.add(line);
      const item = singles.get(line);
      if (!item) return { ok: false, error: "One of these pieces is no longer in the shop. Remove it and try again." };
      total += item.singlePriceNgn;
    }
  }
  // Every piece must still be free. This is checked again at payment, which is what counts.
  const all = await getItems([...seen]);
  for (const id of seen) {
    const item = all.get(id);
    if (!item || item.status !== "available") {
      return { ok: false, error: "One of these pieces has just sold. Remove it from your bag and try again." };
    }
  }
  return { ok: true, itemIds: [...seen], totalNgn: total };
}

