// Retail sets: fixed groups of specific unique items, built by the admin.
// Stored in the "sets" collection.
import { collection, NO_ID } from "./db.ts";
import type { RetailSet } from "./types.ts";

const sets = () => collection<RetailSet>("sets");

export async function listSets(includeArchived = false): Promise<RetailSet[]> {
  return (await sets()).find(includeArchived ? {} : { archived: { $ne: true } }, NO_ID).sort({ _id: 1 }).toArray();
}

export async function getSet(id: string): Promise<RetailSet | undefined> {
  return (await (await sets()).findOne({ id }, NO_ID)) ?? undefined;
}

export async function createSet(name: string, itemIds: string[], setPriceNgn: number, description = ""): Promise<RetailSet> {
  const id = `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const set: RetailSet = { id, name, itemIds, setPriceNgn, archived: false, description };
  await (await sets()).insertOne({ ...set });
  return set;
}

async function patchSet(id: string, patch: Partial<RetailSet>): Promise<RetailSet | undefined> {
  const { id: _id, ...rest } = patch;
  const set = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  if (Object.keys(set).length === 0) return getSet(id);
  return (await (await sets()).findOneAndUpdate({ id }, { $set: set }, { ...NO_ID, returnDocument: "after" })) ?? undefined;
}

// Edits a set's details. Orders already placed keep the total stored on the order, so a new
// price only applies to checkouts from now on. Rule checks live in catalogEdits.ts.
export async function updateSet(id: string, patch: Partial<Pick<RetailSet, "name" | "itemIds" | "setPriceNgn" | "description">>): Promise<RetailSet | undefined> {
  return patchSet(id, patch);
}

export async function updateSetDescription(id: string, description: string): Promise<RetailSet | undefined> {
  return patchSet(id, { description });
}

export async function archiveSetById(id: string): Promise<void> {
  await patchSet(id, { archived: true });
}

export async function restoreSetById(id: string): Promise<void> {
  await patchSet(id, { archived: false });
}

// Sets that contain any of the given items and are still live.
export async function setsContaining(itemIds: string[]): Promise<RetailSet[]> {
  if (itemIds.length === 0) return [];
  return (await sets()).find({ archived: { $ne: true }, itemIds: { $in: itemIds } }, NO_ID).sort({ _id: 1 }).toArray();
}
