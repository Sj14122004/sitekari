/** Sends emails and saves backups, apart from the API. Set RUN_JOBS=false on the API when this runs. */
import { connectDb, disconnectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { log } from "./config/log.js";
import { scheduleBackups } from "./ops/backup.js";
import { startJobs, stopJobs } from "./services/queue.js";

await connectDb();
startJobs();
const backups = env.BACKUP_DIR ? scheduleBackups(env.BACKUP_DIR, env.BACKUP_HOURS) : undefined;
log.info({ backups: Boolean(backups) }, "Worker ready");
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => { clearInterval(backups); void stopJobs().then(disconnectDb).finally(() => process.exit(0)); });
}
