// Order storage, in the "orders" collection. The functions below are the only entry
// points, so the pages never talk to the database directly.
import { collection, NO_ID } from "./db.ts";
import type { Order } from "./types.ts";

const orders = () => collection<Order>("orders");

export async function saveOrder(order: Order): Promise<void> {
  // Saving an existing code replaces it, as the in-memory store did. insertOne-style
  // calls add _id to the object they're given, so the caller's object is left alone.
  await (await orders()).replaceOne({ code: order.code }, { ...order }, { upsert: true });
}

export async function getOrder(code: string): Promise<Order | undefined> {
  return (await (await orders()).findOne({ code: code.toUpperCase() }, NO_ID)) ?? undefined;
}

export async function updateOrder(code: string, patch: Partial<Order>): Promise<Order | undefined> {
  const { code: _code, ...rest } = patch;
  const set = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  if (Object.keys(set).length === 0) return getOrder(code);
  return (await (await orders()).findOneAndUpdate({ code: code.toUpperCase() }, { $set: set }, { ...NO_ID, returnDocument: "after" })) ?? undefined;
}

// Newest first.
export async function listOrders(): Promise<Order[]> {
  return (await orders()).find({}, NO_ID).sort({ placedAt: -1 }).toArray();
}
