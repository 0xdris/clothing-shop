// Sale records for pieces sold outside the app, in the "sale_records" collection.
// There is no delete: an undo flips `undone` and keeps the record for the books.
import { collection, NO_ID } from "./db.ts";
import type { SaleRecord } from "./types.ts";

const sales = () => collection<SaleRecord>("sale_records");

export async function addSale(data: Omit<SaleRecord, "id" | "undone">): Promise<SaleRecord> {
  const id = `sale-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const sale: SaleRecord = { ...data, id, undone: false };
  await (await sales()).insertOne({ ...sale });
  return sale;
}

export async function getSale(id: string): Promise<SaleRecord | undefined> {
  return (await (await sales()).findOne({ id }, NO_ID)) ?? undefined;
}

// Oldest first; records with the same time stay in the order they were written.
export async function listSales(): Promise<SaleRecord[]> {
  return (await sales()).find({}, NO_ID).sort({ soldAt: 1, _id: 1 }).toArray();
}

export async function markSaleUndone(id: string, by: string, at: string): Promise<SaleRecord | undefined> {
  return (await (await sales()).findOneAndUpdate({ id }, { $set: { undone: true, undoneAt: at, undoneBy: by } }, { ...NO_ID, returnDocument: "after" })) ?? undefined;
}

// The live (not undone) outside sale behind a sold piece, if there is one. The newest wins.
export async function activeOutsideSaleFor(pieceId: string): Promise<SaleRecord | undefined> {
  return (await (await sales()).findOne({ pieceId, source: "outside", undone: false }, { ...NO_ID, sort: { soldAt: -1, _id: -1 } })) ?? undefined;
}
