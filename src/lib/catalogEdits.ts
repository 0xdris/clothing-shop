// Admin edits to pieces, sets and bundles, kept apart from the server actions so the rules
// can be tested without a request. Every function here returns the old and new value of
// each changed field, so the caller can write them to the activity log.
//
// Rules:
// - A piece can be edited whatever its status. Editing never changes its status or sale record.
// - Order totals are stored on the order, so price edits never change a past order.
// - "Mark as sold" goes through sellItems (all-or-nothing), then the set rules, and always
//   writes a SaleRecord. Only outside sales can be undone here; order sales are undone by
//   cancelling the order.
// - A piece is in one live set at most, and a set has at least two pieces. Only available
//   pieces can join a set, but a set may keep a piece already in it even if it has sold.
import type { FieldChange } from "./activityLog.ts";
import { getItem, getItems, restoreItem, returnItems, sellItems, updateItem } from "./itemStore.ts";
import { addSale, getSale, markSaleUndone } from "./saleStore.ts";
import type { AdminUser } from "./permissions.ts";
import { archiveSetById, getSet, listSets, restoreSetById, setsContaining, updateSet } from "./setStore.ts";
import { getBundle, updateBundle } from "./bundleStore.ts";
import { getOrder } from "./orderStore.ts";
import type { Item, RetailSet, SaleRecord, WholesaleBundle } from "./types.ts";

type Fail = { ok: false; error: string };

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s) || "(empty)";
const yesNo = (b: boolean) => (b ? "yes" : "no");
const fileName = (url: string) => url.split("/").pop() ?? url;

function change(changes: FieldChange[], field: string, from: string, to: string): void {
  if (from !== to) changes.push({ field, from, to });
}

// ---------- Pieces ----------

export type PieceDetails = Pick<Item, "name" | "brand" | "category" | "colour" | "size" | "singlePriceNgn" | "imageUrls" | "trending" | "description">;

export function pieceChanges(before: Item, after: PieceDetails): FieldChange[] {
  const c: FieldChange[] = [];
  change(c, "Name", before.name, after.name);
  change(c, "Brand", before.brand || "(none)", after.brand || "(none)");
  change(c, "Category", before.category, after.category);
  change(c, "Size", before.size, after.size);
  change(c, "Colour", before.colour, after.colour);
  change(c, "Price", naira.format(before.singlePriceNgn), naira.format(after.singlePriceNgn));
  change(c, "Photos", before.imageUrls.map(fileName).join(", ") || "(none)", after.imageUrls.map(fileName).join(", ") || "(none)");
  change(c, "Feature in Trending", yesNo(before.trending), yesNo(after.trending));
  change(c, "Description", short(before.description), short(after.description));
  return c;
}

// Edits a piece of any status. Status and soldInOrderCode are left exactly as they were.
export async function editPiece(id: string, details: PieceDetails): Promise<{ ok: true; item: Item; changes: FieldChange[] } | Fail> {
  const before = await getItem(id);
  if (!before) return { ok: false, error: "Piece not found." };
  const changes = pieceChanges(before, details);
  const item = (await updateItem(id, details))!;
  return { ok: true, item, changes };
}

// "Put back on shop" for an archived piece. Only the piece's own status changes:
// sets that held it are not touched.
export async function restorePiece(id: string): Promise<{ ok: true; item: Item; changes: FieldChange[] } | Fail> {
  const item = await getItem(id);
  if (!item) return { ok: false, error: "Piece not found." };
  if (item.status !== "archived") return { ok: false, error: `${item.name} is ${item.status}, not archived, so there is nothing to put back.` };
  if (!(await restoreItem(id))) return { ok: false, error: `${item.name} changed just now. Reload the page and try again.` };
  return { ok: true, item: (await getItem(id))!, changes: [{ field: "Status", from: "archived", to: "available" }] };
}

// Codes for sales made outside the app. Optional: an empty code means none was given.
// Letters, digits, spaces and - _ / only, so the code reads cleanly in the admin and the CSV.
export async function cleanOrderCode(raw: unknown): Promise<{ ok: true; value: string | undefined } | Fail> {
  const value = String(raw ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  if (value.length === 0) return { ok: true, value: undefined };
  if (value.length < 3 || value.length > 40 || !/^[A-Z0-9][A-Z0-9 _/-]*$/.test(value)) {
    return { ok: false, error: "Use 3 to 40 letters, numbers, spaces, dashes or slashes for the order code, or leave it empty." };
  }
  // An in-app order sells its pieces when its payment is confirmed; reusing its code here
  // would tie this piece to an order that never included it.
  if (await getOrder(value)) return { ok: false, error: `${value} is an order placed in the shop. Use a different code for a sale made outside the app.` };
  return { ok: true, value };
}

// The amount she actually received. A positive whole number of naira.
export function cleanPriceReceived(raw: unknown): { ok: true; value: number } | Fail {
  const text = String(raw ?? "").trim();
  const value = Number(text);
  if (text === "" || !/^\d+$/.test(text) || !Number.isSafeInteger(value) || value <= 0) {
    return { ok: false, error: "Enter the price you received in whole naira, for example 9000." };
  }
  return { ok: true, value };
}

export interface SetRuleOutcome {
  removedSetIds: string[];
  notices: string[]; // for the admin, one per affected set
}

// The set rules after a sale: two or more pieces from a live set removes the set; one piece
// keeps it live and the admin decides. Shared by confirmPayment and "Mark as sold".
export async function applySetRulesAfterSale(soldIds: string[], orderCode: string): Promise<SetRuleOutcome> {
  const sets = await setsContaining(soldIds);
  const items = await getItems(sets.flatMap((s) => s.itemIds));
  const name = (id: string) => items.get(id)?.name ?? id;
  const out: SetRuleOutcome = { removedSetIds: [], notices: [] };
  for (const set of sets) {
    const bought = set.itemIds.filter((id) => soldIds.includes(id));
    const notBought = set.itemIds.filter((id) => !soldIds.includes(id));
    if (bought.length >= 2) {
      await archiveSetById(set.id);
      out.removedSetIds.push(set.id);
      out.notices.push(`Set "${set.name}" removed by ${orderCode}. Bought: ${bought.map(name).join(", ")}. Back in stock: ${notBought.map(name).join(", ") || "none"}.`);
    } else if (bought.length === 1) {
      out.notices.push(`${orderCode} bought one piece from set "${set.name}". The set is still live; please decide what to do with it.`);
    }
  }
  return out;
}

export interface SaleActor {
  id: string;
  name: string;
  role: AdminUser["role"];
}

// "Mark as sold" for a sale made outside the app. Same all-or-nothing check as an in-app
// payment, then the same set rules. Always writes a SaleRecord with the price she received,
// so the sale shows in the monthly file.
export async function markPieceSold(
  id: string,
  input: { orderCode?: unknown; priceNgn: unknown },
  admin: SaleActor,
  now = new Date(),
): Promise<{ ok: true; item: Item; sale: SaleRecord; changes: FieldChange[]; sets: SetRuleOutcome } | Fail> {
  const item = await getItem(id);
  if (!item) return { ok: false, error: "Piece not found." };
  const code = await cleanOrderCode(input.orderCode);
  if (!code.ok) return code;
  const price = cleanPriceReceived(input.priceNgn);
  if (!price.ok) return price;
  const sold = await sellItems([id], code.value);
  if (!sold.ok) {
    // Read again: the piece may have been sold between the first read and the sale.
    const latest = (await getItem(id)) ?? item;
    return { ok: false, error: latest.status === "sold" ? `${latest.name} is already sold${latest.soldInOrderCode ? ` in ${latest.soldInOrderCode}` : ""}.` : `${latest.name} is ${latest.status}, so it can't be marked as sold.` };
  }
  const sale = await addSale({
    pieceId: id,
    pieceName: item.name,
    colour: item.colour,
    size: item.size,
    priceNgn: price.value,
    soldAt: now.toISOString(),
    source: "outside",
    ...(code.value ? { orderCode: code.value } : {}),
    recordedBy: admin.name,
    recordedById: admin.id,
  });
  const sets = await applySetRulesAfterSale([id], code.value ?? "An outside sale");
  return {
    ok: true,
    item: (await getItem(id))!,
    sale,
    changes: [
      { field: "Status", from: "available", to: "sold" },
      { field: "Sold in", from: "(none)", to: code.value ?? "outside sale, no code" },
      { field: "Price received", from: "(none)", to: naira.format(price.value) },
    ],
    sets,
  };
}

export const UNDO_WINDOW_MS = 24 * 3600_000;

// Who may undo an outside sale: the owner at any time; the admin who recorded it within 24 hours.
export function canUndoSale(sale: SaleRecord, admin: SaleActor, now = new Date()): { ok: true } | Fail {
  if (sale.source !== "outside") return { ok: false, error: "Sales paid through the shop are undone by cancelling the order." };
  if (sale.undone) return { ok: false, error: "This sale has already been undone." };
  if (admin.role === "owner") return { ok: true };
  if (sale.recordedById !== admin.id) return { ok: false, error: `Only ${sale.recordedBy}, who recorded this sale, or the owner can undo it.` };
  if (now.getTime() - new Date(sale.soldAt).getTime() > UNDO_WINDOW_MS) {
    return { ok: false, error: "This sale was recorded more than 24 hours ago. Ask the owner to undo it." };
  }
  return { ok: true };
}

// Undo a mistaken outside sale: the record is kept and marked undone, and the piece goes back
// on the shelf through returnItems, the same reverse step a cancelled order uses.
export async function undoOutsideSale(
  saleId: string,
  admin: SaleActor,
  now = new Date(),
): Promise<{ ok: true; sale: SaleRecord; item: Item; changes: FieldChange[]; setNotices: string[] } | Fail> {
  const sale = await getSale(saleId);
  if (!sale) return { ok: false, error: "Sale not found." };
  const allowed = canUndoSale(sale, admin, now);
  if (!allowed.ok) return allowed;
  const item = await getItem(sale.pieceId);
  // The piece must still be sold under this sale; otherwise returning it would undo something else.
  if (!item || item.status !== "sold" || item.soldInOrderCode !== sale.orderCode) {
    return { ok: false, error: `${sale.pieceName} is no longer sold under this sale, so it can't be undone here.` };
  }
  await returnItems([sale.pieceId]);
  const undone = (await markSaleUndone(saleId, admin.name, now.toISOString()))!;
  const setNotices = (await setsContaining([sale.pieceId])).map(
    (set) => `${sale.pieceName} is back on the shelf and is in the live set "${set.name}". The set still needs a decision.`,
  );
  return {
    ok: true,
    sale: undone,
    item: (await getItem(sale.pieceId))!,
    changes: [
      { field: "Status", from: "sold", to: "available" },
      { field: "Sale", from: `${sale.orderCode ?? "outside sale"}, ${naira.format(sale.priceNgn)}`, to: "undone" },
    ],
    setNotices,
  };
}
// ---------- Sets ----------

export interface SetDetails {
  name: string;
  setPriceNgn: number;
  itemIds: string[];
  description: string;
}

// "Name (colour, size)" for a piece, from a map of pieces already read.
const labelFrom = (items: Map<string, Item>) => (id: string) => {
  const i = items.get(id);
  return i ? `${i.name} (${i.colour}, ${i.size})` : id;
};

// Pieces in a set that can't be bought right now. Shown as warnings on the Sets page.
// Pass the pieces when they've already been read, to save a query per set.
export async function setWarnings(set: RetailSet, known?: Map<string, Item>): Promise<string[]> {
  const items = known ?? (await getItems(set.itemIds));
  const pieceLabel = labelFrom(items);
  return set.itemIds.flatMap((id) => {
    const i = items.get(id);
    if (!i) return [`A piece in this set (${id}) is missing from the shop.`];
    if (i.status === "sold") return [`${pieceLabel(id)} has sold${i.soldInOrderCode ? ` in ${i.soldInOrderCode}` : ""}. Customers can't buy this set until you take it out.`];
    if (i.status === "archived") return [`${pieceLabel(id)} is off the shop. Customers can't buy this set until you take it out or put the piece back.`];
    return [];
  });
}

// The live set, other than `exceptSetId`, that already holds this piece.
function otherLiveSetWith(liveSets: RetailSet[], itemId: string, exceptSetId: string): RetailSet | undefined {
  return liveSets.find((s) => s.id !== exceptSetId && s.itemIds.includes(itemId));
}

export async function editSet(id: string, input: SetDetails): Promise<{ ok: true; set: RetailSet; changes: FieldChange[]; warnings: string[] } | Fail> {
  const before = await getSet(id);
  if (!before) return { ok: false, error: "Set not found." };
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Give the set a name." };
  if (!Number.isInteger(input.setPriceNgn) || input.setPriceNgn < 100) return { ok: false, error: "Enter the set price in naira." };
  const itemIds = [...new Set(input.itemIds)];
  if (itemIds.length < 2) return { ok: false, error: "A set needs at least two pieces." };

  const items = await getItems([...before.itemIds, ...itemIds]);
  const pieceLabel = labelFrom(items);
  const liveSets = before.archived ? [] : await listSets();
  for (const itemId of itemIds) {
    const item = items.get(itemId);
    if (!item) return { ok: false, error: "One of the chosen pieces is no longer in the shop." };
    const alreadyIn = before.itemIds.includes(itemId);
    // A piece already in the set may stay even if it has since sold, so old sets can be fixed.
    if (!alreadyIn && item.status !== "available") return { ok: false, error: `${pieceLabel(itemId)} is ${item.status}. Only pieces in stock can be added to a set.` };
    // An archived set isn't live, so it can't clash; the check runs again when it is put back.
    if (!before.archived) {
      const other = otherLiveSetWith(liveSets, itemId, id);
      if (other) return { ok: false, error: `${pieceLabel(itemId)} is already in the set "${other.name}". A piece can be in only one live set.` };
    }
  }

  const c: FieldChange[] = [];
  change(c, "Name", before.name, name);
  change(c, "Set price", naira.format(before.setPriceNgn), naira.format(input.setPriceNgn));
  change(c, "Pieces", before.itemIds.map(pieceLabel).join(", "), itemIds.map(pieceLabel).join(", "));
  change(c, "Description", short(before.description ?? ""), short(input.description));
  const set = (await updateSet(id, { name, setPriceNgn: input.setPriceNgn, itemIds, description: input.description }))!;
  return { ok: true, set, changes: c, warnings: await setWarnings(set) };
}

// "Put back on shop" for an archived set. Every piece must be buyable and in no other live
// set, or customers would see a set they can't check out.
export async function restoreSet(id: string): Promise<{ ok: true; set: RetailSet; changes: FieldChange[] } | Fail> {
  const set = await getSet(id);
  if (!set) return { ok: false, error: "Set not found." };
  if (!set.archived) return { ok: false, error: `"${set.name}" is already on the shop.` };
  if (set.itemIds.length < 2) return { ok: false, error: `"${set.name}" has fewer than two pieces. Edit it first.` };
  const items = await getItems(set.itemIds);
  const pieceLabel = labelFrom(items);
  const liveSets = await listSets();
  for (const itemId of set.itemIds) {
    const item = items.get(itemId);
    if (!item || item.status !== "available") {
      return { ok: false, error: `${pieceLabel(itemId)} is ${item?.status ?? "missing"}. Edit the set to take it out before putting the set back on the shop.` };
    }
    const other = otherLiveSetWith(liveSets, itemId, id);
    if (other) return { ok: false, error: `${pieceLabel(itemId)} is now in the set "${other.name}". Edit one of the sets first.` };
  }
  await restoreSetById(id);
  return { ok: true, set: (await getSet(id))!, changes: [{ field: "Status", from: "off the shop", to: "on the shop" }] };
}

export async function archiveSet(id: string): Promise<{ ok: true; set: RetailSet; changes: FieldChange[] } | Fail> {
  const set = await getSet(id);
  if (!set) return { ok: false, error: "Set not found." };
  if (set.archived) return { ok: false, error: `"${set.name}" is already off the shop.` };
  await archiveSetById(id);
  return { ok: true, set: (await getSet(id))!, changes: [{ field: "Status", from: "on the shop", to: "off the shop" }] };
}

// ---------- Wholesale bundles ----------

export type BundleDetails = Pick<WholesaleBundle, "name" | "pieces" | "pricePerBundleNgn" | "inStock" | "description">;

export async function editBundle(id: string, details: Partial<BundleDetails>): Promise<{ ok: true; bundle: WholesaleBundle; changes: FieldChange[] } | Fail> {
  const before = await getBundle(id);
  if (!before) return { ok: false, error: "Bundle not found." };
  const after = { ...before, ...details };
  const c: FieldChange[] = [];
  change(c, "Name", before.name, after.name);
  change(c, "Pieces", String(before.pieces), String(after.pieces));
  change(c, "Price per bundle", naira.format(before.pricePerBundleNgn), naira.format(after.pricePerBundleNgn));
  change(c, "Stock", before.inStock ? "in stock" : "out of stock", after.inStock ? "in stock" : "out of stock");
  change(c, "Description", short(before.description), short(after.description));
  await updateBundle(id, details);
  return { ok: true, bundle: (await getBundle(id))!, changes: c };
}

export async function setBundleArchived(id: string, archived: boolean): Promise<{ ok: true; bundle: WholesaleBundle; changes: FieldChange[] } | Fail> {
  const before = await getBundle(id);
  if (!before) return { ok: false, error: "Bundle not found." };
  if (Boolean(before.archived) === archived) return { ok: false, error: `${before.name} is already ${archived ? "archived" : "on the wholesale page"}.` };
  await updateBundle(id, { archived });
  const label = (a: boolean) => (a ? "archived" : "on the wholesale page");
  return { ok: true, bundle: (await getBundle(id))!, changes: [{ field: "Status", from: label(!archived), to: label(archived) }] };
}
