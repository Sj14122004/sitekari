import { log } from "../config/log.js";
import { Job } from "../models/Job.js";
import { handlers, type JobData } from "./jobs.js";

/** Slow work waits in the database, so visitors never wait for it and a restart never loses it. */
const LEASE = 90_000, ATTEMPTS = 6, IDLE = 2000;
let timer: NodeJS.Timeout | null = null, running: Promise<void> | null = null, on = false;

export async function enqueue<K extends keyof JobData>(kind: K, data: JobData[K]) {
  await Job.create({ kind, data, runAt: new Date() });
  if (on) wake(0);
}

/** Runs one job that is due. Several workers can do this together: each job goes to one of them. */
async function runOne() {
  const now = Date.now();
  const job = await Job.findOneAndUpdate({ state: "waiting", runAt: { $lte: new Date(now) } }, { $set: { runAt: new Date(now + LEASE) }, $inc: { attempts: 1 } }, { sort: { runAt: 1 }, returnDocument: "after" });
  if (!job) return false;
  const mine = { _id: job._id, attempts: job.attempts };
  try {
    const run = handlers[job.kind as keyof JobData] as ((data: unknown) => Promise<void>) | undefined;
    if (!run) throw new Error(`No handler for ${job.kind}`);
    await run(job.data);
    await Job.deleteOne(mine);
  } catch (error) {
    const last = job.attempts >= ATTEMPTS, wait = 15_000 * 2 ** job.attempts;
    log[last ? "error" : "warn"]({ err: error, job: job.id, kind: job.kind, attempt: job.attempts }, last ? "Job failed for good" : "Job failed; it will be tried again");
    await Job.updateOne(mine, { $set: { state: last ? "failed" : "waiting", runAt: new Date(Date.now() + wait), lastError: error instanceof Error ? error.message.slice(0, 300) : "unknown" } });
  }
  return true;
}
/** Runs everything that is due now. */
export async function drainJobs() { while (await runOne()); }

function wake(delay: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    if (running) return wake(200);
    running = drainJobs().catch((error) => log.error({ err: error }, "The job queue could not be read")).finally(() => { running = null; if (on) wake(IDLE); });
  }, delay);
}
export const startJobs = () => { on = true; wake(0); };
export async function stopJobs() { on = false; if (timer) clearTimeout(timer); await running; }
