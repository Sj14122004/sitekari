import { createApp, setClosing } from "./app.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { log } from "./config/log.js";
import { redis } from "./config/redis.js";
import { reportSpeed } from "./middleware/observe.js";
import { scheduleBackups } from "./ops/backup.js";
import { paymentsReady } from "./services/payments.js";
import { addSampleProducts } from "./seed/products.js";
import { startJobs, stopJobs } from "./services/queue.js";

try {
  await connectDb();
} catch (error) {
  log.fatal({ err: error }, "Could not connect to MongoDB. Check MONGODB_URI in server/.env and that the database is running.");
  process.exit(1);
}
await addSampleProducts().catch((error) => log.error({ err: error }, "The sample products could not be added"));

const server = createApp().listen(env.PORT, () => {
  log.info(`API ready at http://localhost:${env.PORT}`);
  if (!paymentsReady()) log.info("Payments are off: add your Razorpay test keys to server/.env.");
  if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD) log.info("Email is off: add your Gmail address and app password to server/.env. Until then emails are printed here.");
});
server.headersTimeout = 15_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 65_000; // longer than a load balancer keeps its side open
reportSpeed();
const backups = env.RUN_JOBS && env.BACKUP_DIR ? scheduleBackups(env.BACKUP_DIR, env.BACKUP_HOURS) : undefined;
if (env.RUN_JOBS) startJobs();

/** Stops taking new visitors, finishes the current ones, then closes everything. */
async function close() {
  setTimeout(() => process.exit(1), 15_000).unref();
  setClosing();
  clearInterval(backups);
  await new Promise((resolve) => { server.close(resolve); server.closeIdleConnections(); });
  await stopJobs();
  redis?.disconnect();
  await disconnectDb();
  await (globalThis as { stopTracing?: () => Promise<void> }).stopTracing?.();
  process.exit(0);
}
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => { void close(); });
