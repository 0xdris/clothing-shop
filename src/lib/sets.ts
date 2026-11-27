// What happens to a retail set when customers buy from it.
//
// Rules from the seller:
// - Buying 2 or more items from a set removes the set. The admin is told which
//   items were bought and which were not.
// - Buying 1 item keeps the set. The admin is told which item was bought and
//   decides what to do with the set.
// - Items left over from a removed set stay in stock as individual items.

import type { RetailSet } from "./types.ts";

export interface SetPurchaseResult {
  set: RetailSet;
  setRemoved: boolean;
  boughtItemIds: string[];
  unboughtItemIds: string[]; // only meaningful when the set is removed
  adminNotice: string;
}

export function applySetPurchase(set: RetailSet, boughtItemIds: string[]): SetPurchaseResult {
  const inSet = new Set(set.itemIds);
  const bought = boughtItemIds.filter((id) => inSet.has(id));
  const unbought = set.itemIds.filter((id) => !bought.includes(id));

  if (bought.length >= 2) {
    return {
      set: { ...set, archived: true },
      setRemoved: true,
      boughtItemIds: bought,
      unboughtItemIds: unbought,
      adminNotice: `Set "${set.name}" removed. Bought: ${bought.join(", ")}. Not bought (back in stock): ${unbought.join(", ") || "none"}.`,
    };
  }

  if (bought.length === 1) {
    return {
      set,
      setRemoved: false,
      boughtItemIds: bought,
      unboughtItemIds: [],
      adminNotice: `Item ${bought[0]} from set "${set.name}" was bought. The set is still live; please decide what to do with it.`,
    };
  }

  return { set, setRemoved: false, boughtItemIds: [], unboughtItemIds: [], adminNotice: "" };
}
