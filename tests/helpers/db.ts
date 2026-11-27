// A throwaway MongoDB for a test file, so the suite needs no Atlas account.
//
// One in-memory server per test file. It is a single-node replica set because the sale in
// itemStore.sellItems runs in a transaction, which needs one (Atlas always is one).
// Before each test every collection is emptied and the demo data seeded again, so tests
// can't leak into each other.
import { after, before, beforeEach } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { closeDb, ensureSeeded, getDb } from "../../src/lib/db.ts";

export function useTestDatabase(): void {
  let server: MongoMemoryReplSet | undefined;

  before(async () => {
    // Every test file starts its own server at the same time, so allow longer than the
    // default 10 seconds for mongod to come up on a busy machine.
    server = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
      instanceOpts: [{ launchTimeout: 60_000 }],
    });
    process.env.MONGODB_URI = server.getUri();
  });

  beforeEach(async () => {
    const db = await getDb();
    for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
      await db.collection(name).deleteMany({});
    }
    await ensureSeeded(db);
  });

  after(async () => {
    await closeDb();
    await server?.stop();
  });
}
