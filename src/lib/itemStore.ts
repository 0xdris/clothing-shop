// Item stock, stored in the "items" collection. Every change to an item's status goes
// through the functions here, so the rule "a piece sold once is never sold again" lives
// in one place.
import type { Collection } from "mongodb";
import { collection, getClient, NO_ID } from "./db.ts";
import type { Item } from "./types.ts";

const items = () => collection<Item>("items");

// Drops keys whose value is undefined, so a patch never sends an empty or partial $set.
function defined<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export async function getItem(id: string): Promise<Item | undefined> {
  return (await (await items()).findOne({ id }, NO_ID)) ?? undefined;
}

// In the order the pieces were added, so later in the list means newer.
export async function listItems(): Promise<Item[]> {
  return (await items()).find({}, NO_ID).sort({ _id: 1 }).toArray();
}

// Several pieces at once, keyed by id. Missing ids are simply absent from the map.
export async function getItems(ids: string[]): Promise<Map<string, Item>> {
  if (ids.length === 0) return new Map();
  const found = await (await items()).find({ id: { $in: [...new Set(ids)] } }, NO_ID).toArray();
  return new Map(found.map((i) => [i.id, i]));
}

class NotAllAvailable extends Error {}

// Marks pieces as sold to one order. All-or-nothing: if any piece is no longer
// available, nothing changes and the conflicting ids are returned to the caller.
// The order code is optional only for outside sales recorded without one.
//
// One update matches only pieces still marked available, and the matched count decides.
// It runs in a transaction so a short count is rolled back rather than leaving some of the
// order's pieces sold. Two payments racing for the same piece can't both match it: the
// second one sees it as sold (or hits a write conflict, is retried, and then sees it sold).
export async function sellItems(ids: string[], orderCode: string | undefined): Promise<{ ok: true } | { ok: false; conflicts: string[] }> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return { ok: true };
  const col = await items();
  const session = (await getClient()).startSession();
  try {
    await session.withTransaction(async () => {
      const update = orderCode
        ? { $set: { status: "sold" as const, soldInOrderCode: orderCode } }
        : { $set: { status: "sold" as const }, $unset: { soldInOrderCode: "" as const } };
      const r = await col.updateMany({ id: { $in: wanted }, status: "available" }, update, { session });
      if (r.matchedCount !== wanted.length) throw new NotAllAvailable();
    });
    return { ok: true };
  } catch (e) {
    if (!(e instanceof NotAllAvailable)) throw e;
    return { ok: false, conflicts: await unavailable(col, ids) };
  } finally {
    await session.endSession();
  }
}

// Which of these ids can't be sold now. Only used to explain a refusal: the refusal
// itself was decided by the update's matched count.
async function unavailable(col: Collection<Item>, ids: string[]): Promise<string[]> {
  const free = new Set((await col.find({ id: { $in: ids }, status: "available" }, { projection: { _id: 0, id: 1 } }).toArray()).map((i) => i.id));
  const conflicts = ids.filter((id) => !free.has(id));
  // A conflicting piece may have been put back in the moment since; still report something.
  return conflicts.length > 0 ? conflicts : [...new Set(ids)];
}

// Used when a paid order is cancelled and refunded: the pieces go back on the shelf.
export async function returnItems(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await (await items()).updateMany({ id: { $in: ids }, status: "sold" }, { $set: { status: "available" }, $unset: { soldInOrderCode: "" } });
}

// Creates a new one-of-one piece. Ids are random so they can't be guessed.
export async function createItem(data: Omit<Item, "id" | "status" | "trending" | "description"> & { trending?: boolean; description?: string }): Promise<Item> {
  const id = `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const item: Item = { ...data, trending: data.trending ?? false, description: data.description ?? "", id, status: "available" };
  // insertOne adds _id to the object it's given, so it gets a copy.
  await (await items()).insertOne({ ...item });
  return item;
}

// Edits details and photos, whatever the piece's status. Sold pieces keep their sale record
// and archived pieces stay archived: status and sale fields are dropped from the patch even
// if a caller slips them in, so an edit can never sell, unsell or restore a piece.
export async function updateItem(id: string, patch: Partial<Omit<Item, "id" | "status" | "soldInOrderCode">>): Promise<Item | undefined> {
  const { id: _id, status: _status, soldInOrderCode: _sold, ...details } = patch as Partial<Item>;
  const set = defined(details);
  if (Object.keys(set).length === 0) return getItem(id);
  return (await (await items()).findOneAndUpdate({ id }, { $set: set }, { ...NO_ID, returnDocument: "after" })) ?? undefined;
}

// Archiving takes a piece off the shop without deleting its record for the monthly files.
export async function archiveItem(id: string): Promise<void> {
  await (await items()).updateOne({ id, status: "available" }, { $set: { status: "archived" } });
}

// "Put back on shop": an archived piece becomes available again. Only its status changes.
export async function restoreItem(id: string): Promise<boolean> {
  const r = await (await items()).updateOne({ id, status: "archived" }, { $set: { status: "available" } });
  return r.matchedCount === 1;
}
