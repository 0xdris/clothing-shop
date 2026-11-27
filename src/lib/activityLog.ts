// Who did what, and when. Every admin change writes here so the seller can trace
// a disputed order back to the person who handled it. Stored in "activity_log".
import { collection, NO_ID } from "./db.ts";

export interface ActivityEntry {
  at: string; // ISO timestamp
  actor: string; // admin name
  action: string; // plain words, e.g. "Confirmed payment for ORD-204118"
  changes?: FieldChange[]; // old and new values for edits
}

export interface FieldChange {
  field: string; // plain label, e.g. "Price"
  from: string;
  to: string;
}

const log = () => collection<ActivityEntry>("activity_log");

export async function record(actor: string, action: string, changes?: FieldChange[]): Promise<void> {
  await (await log()).insertOne({ at: new Date().toISOString(), actor, action, ...(changes && changes.length > 0 ? { changes } : {}) });
}

// Newest first. _id breaks ties between entries written in the same millisecond.
export async function recentActivity(limit = 100): Promise<ActivityEntry[]> {
  return (await log()).find({}, NO_ID).sort({ at: -1, _id: -1 }).limit(limit).toArray();
}
