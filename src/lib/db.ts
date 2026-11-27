// The one MongoDB connection for the app. The client is cached on globalThis so hot
// reloads in development reuse it instead of opening a new pool each time.
//
// On the first connection in a process, indexes are made (a no-op when they already
// exist) and the demo data is seeded, but only into empty collections. Nothing is
// re-seeded on later requests.
//
// Documents keep the app's own ids (item ids, order codes and so on), each with a unique
// index. Mongo's own _id is never returned to the app: stores read with NO_ID.
import { MongoBulkWriteError, MongoClient, MongoServerError, type Collection, type Db, type Document } from "mongodb";
import { SEED_ITEMS, SEED_SETS, SEED_WHOLESALE_BUNDLES } from "../data/seed.ts";
import { hashPassword } from "./auth.ts";

export const DB_NAME = "clothing_shop";

// Projection that leaves out Mongo's _id, so documents match the app's types exactly
// (and can be passed to client components, which can't take an ObjectId).
export const NO_ID = { projection: { _id: 0 } } as const;

type Cache = { client: MongoClient; db: Promise<Db> };
const g = globalThis as unknown as { __mongo?: Cache };

function connect(): Cache {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local (see .env.example).");
  // ignoreUndefined: a field set to undefined is left out, as it was in the in-memory
  // stores, instead of being saved as null.
  const client = new MongoClient(uri, { ignoreUndefined: true });
  const cache: Cache = {
    client,
    db: client.connect().then(async (c) => {
      const db = c.db(DB_NAME);
      await ensureIndexes(db);
      await ensureSeeded(db);
      return db;
    }),
  };
  // If the first connection fails, forget it so the next request tries again.
  cache.db.catch(() => {
    if (g.__mongo === cache) g.__mongo = undefined;
    void client.close().catch(() => {});
  });
  return cache;
}

export async function getDb(): Promise<Db> {
  g.__mongo ??= connect();
  return g.__mongo.db;
}

// The connected client, for multi-document transactions.
export async function getClient(): Promise<MongoClient> {
  await getDb();
  return g.__mongo!.client;
}

export async function collection<T extends Document>(name: string): Promise<Collection<T>> {
  return (await getDb()).collection<T>(name);
}

// Closes the cached client. Used by the tests; the app keeps its connection open.
export async function closeDb(): Promise<void> {
  const cache = g.__mongo;
  g.__mongo = undefined;
  if (cache) await cache.client.close();
}

export const isDuplicateKey = (e: unknown) => e instanceof MongoServerError && e.code === 11000;

async function ensureIndexes(db: Db): Promise<void> {
  // Admin names are matched without case ("owner" signs in as "Owner"), so the unique
  // index uses the same case-insensitive collation as findAdminByName.
  await Promise.all([
    db.collection("items").createIndex({ id: 1 }, { unique: true }),
    db.collection("sets").createIndex({ id: 1 }, { unique: true }),
    db.collection("bundles").createIndex({ id: 1 }, { unique: true }),
    db.collection("orders").createIndex({ code: 1 }, { unique: true }),
    db.collection("orders").createIndex({ placedAt: -1 }),
    db.collection("wholesale_accounts").createIndex({ id: 1 }, { unique: true }),
    db.collection("wholesale_accounts").createIndex({ email: 1 }, { unique: true }),
    db.collection("admins").createIndex({ id: 1 }, { unique: true }),
    db.collection("admins").createIndex({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } }),
    db.collection("activity_log").createIndex({ at: -1 }),
    db.collection("sale_records").createIndex({ id: 1 }, { unique: true }),
    db.collection("sale_records").createIndex({ pieceId: 1 }),
    db.collection("retail_accounts").createIndex({ id: 1 }, { unique: true }),
    db.collection("retail_accounts").createIndex({ phone: 1 }, { unique: true }),
    // Email is optional on retail accounts, so only accounts that have one are checked.
    db.collection("retail_accounts").createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } }),
  ]);
}

// Inserts in order (so listing by _id keeps the seed order) and ignores rows another
// process inserted first.
async function insertMissing(col: Collection<Document>, docs: Document[]): Promise<void> {
  if (docs.length === 0) return;
  try {
    await col.insertMany(docs.map((d) => ({ ...d })), { ordered: false });
  } catch (e) {
    const dupesOnly = e instanceof MongoBulkWriteError && Object.values(e.writeErrors).every((w) => w.code === 11000);
    if (!dupesOnly) throw e;
  }
}

const isEmpty = async (col: Collection<Document>) => (await col.countDocuments({}, { limit: 1 })) === 0;

// Demo data goes in only when the items collection is empty, so a seller's real catalogue
// is never touched. The owner is created only when there are no admins at all, from the
// environment, so the first sign-in never depends on a password in the code.
export async function ensureSeeded(db: Db): Promise<void> {
  const items = db.collection("items");
  if (await isEmpty(items)) {
    await insertMissing(items, SEED_ITEMS);
    await insertMissing(db.collection("sets"), SEED_SETS);
    await insertMissing(db.collection("bundles"), SEED_WHOLESALE_BUNDLES);
  }
  const admins = db.collection("admins");
  if (process.env.ADMIN_OWNER_PASSWORD && (await isEmpty(admins))) {
    await insertMissing(admins, [{
      id: "owner",
      name: process.env.ADMIN_OWNER_NAME ?? "Owner",
      role: "owner",
      passwordHash: hashPassword(process.env.ADMIN_OWNER_PASSWORD),
      permissions: [],
    }]);
  }
}
