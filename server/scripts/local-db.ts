/**
 * Runs a MongoDB on this computer without installing one, for development only.
 * The first run downloads MongoDB. Data is kept in server/.data between runs.
 */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const dbPath = resolve(import.meta.dirname, "../.data/db");
mkdirSync(dbPath, { recursive: true });
console.info("Starting MongoDB. The first run downloads it, which can take a few minutes.");
const db = await MongoMemoryServer.create({ instance: { port: 27027, dbPath, storageEngine: "wiredTiger" } });
console.info(`MongoDB is ready at ${db.getUri()}sitekari. Keep this window open. Press Ctrl+C to stop.`);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => { void db.stop({ doCleanup: false }).then(() => process.exit(0)); });
}
