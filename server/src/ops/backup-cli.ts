import { connectDb, disconnectDb } from "../config/db.js";
import { env } from "../config/env.js";
import { backupDatabase, restoreDatabase } from "./backup.js";

/** npm run backup                 saves the database to BACKUP_DIR
 *  npm run restore -- <file>      puts a backup into the empty database named in MONGODB_URI */
const [command, file] = process.argv.slice(2);
await connectDb();
try {
  if (command === "restore") {
    if (!file) throw new Error("Name the backup file: npm run restore -- backups/sitekari-....ndjson.gz");
    console.info(`Restored ${(await restoreDatabase(file)).documents} documents.`);
  } else {
    const saved = await backupDatabase(env.BACKUP_DIR || "backups");
    console.info(`Saved ${saved.documents} documents to ${saved.file}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
await disconnectDb();
