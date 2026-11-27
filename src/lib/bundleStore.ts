// Wholesale bundles: generic clothing bundles priced for approved wholesalers.
// The admin fills them by hand, so they are not tied to specific items.
// Stored in the "bundles" collection.
import { collection, NO_ID } from "./db.ts";
import type { WholesaleBundle } from "./types.ts";

const bundles = () => collection<WholesaleBundle>("bundles");

// Archived bundles are kept for past orders but hidden from wholesalers.
export async function listBundles(includeArchived = false): Promise<WholesaleBundle[]> {
  return (await bundles()).find(includeArchived ? {} : { archived: { $ne: true } }, NO_ID).sort({ _id: 1 }).toArray();
}

export async function getBundle(id: string): Promise<WholesaleBundle | undefined> {
  return (await (await bundles()).findOne({ id }, NO_ID)) ?? undefined;
}

export async function createBundle(data: Omit<WholesaleBundle, "id" | "description"> & { description?: string }): Promise<WholesaleBundle> {
  const id = `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const bundle: WholesaleBundle = { ...data, description: data.description ?? "", id };
  await (await bundles()).insertOne({ ...bundle });
  return bundle;
}

export async function updateBundle(id: string, patch: Partial<Omit<WholesaleBundle, "id">>): Promise<void> {
  const { id: _id, ...rest } = patch as Partial<WholesaleBundle>;
  const set = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  if (Object.keys(set).length === 0) return;
  await (await bundles()).updateOne({ id }, { $set: set });
}
