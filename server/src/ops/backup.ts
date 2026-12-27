import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import mongoose from "mongoose";
import { log } from "../config/log.js";

const { EJSON } = mongoose.mongo.BSON;
const NAME = /^sitekari-(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d)\.ndjson\.gz$/;
/** Short-lived working data. */
const SKIP = new Set(["jobs", "idempotentreplies"]);
type Line = { c: string; d: Record<string, unknown> };

async function* readBackup(file: string): AsyncGenerator<Line> {
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) if (line) yield EJSON.parse(line, { relaxed: false }) as Line;
}
/** Saves every collection to one compressed file, reads it back to be sure, and keeps the newest `keep` files. */
export async function backupDatabase(folder: string, keep = 14) {
  const db = mongoose.connection.db!;
  await mkdir(folder, { recursive: true });
  const name = `sitekari-${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.ndjson.gz`, file = join(folder, name);
  let documents = 0;
  async function* lines() {
    for (const { name: c } of await db.listCollections({}, { nameOnly: true }).toArray()) {
      if (SKIP.has(c) || c.startsWith("system.")) continue;
      for await (const d of db.collection(c).find()) { documents++; yield `${EJSON.stringify({ c, d }, { relaxed: false })}\n`; }
    }
  }
  await pipeline(Readable.from(lines()), createGzip(), createWriteStream(`${file}.part`, { mode: 0o600 }));
  let read = 0;
  for await (const _line of readBackup(`${file}.part`)) read++;
  if (read !== documents) throw new Error(`The backup has ${read} of ${documents} documents`);
  await rename(`${file}.part`, file);
  const old = (await readdir(folder)).filter((entry) => NAME.test(entry)).sort().slice(0, -keep);
  await Promise.all(old.map((entry) => rm(join(folder, entry))));
  log.info({ file, documents }, "Backup saved");
  return { file, documents };
}
/** Puts a backup into an empty database. It refuses to touch one that has data. */
export async function restoreDatabase(file: string) {
  const db = mongoose.connection.db!;
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (!SKIP.has(name) && (await db.collection(name).findOne())) throw new Error(`The database "${db.databaseName}" already has data in "${name}". Restore into an empty database.`);
  }
  let documents = 0, batch: Line[] = [];
  const save = async () => { if (batch.length) await db.collection(batch[0].c).insertMany(batch.map(({ d }) => d)); documents += batch.length; batch = []; };
  for await (const line of readBackup(file)) { if (batch.length >= 500 || (batch.length && batch[0].c !== line.c)) await save(); batch.push(line); }
  await save();
  return { documents };
}
/** Backs up now if the newest file is too old, then keeps checking. Run it in one place only: the worker. */
export function scheduleBackups(folder: string, hours: number) {
  const check = async () => {
    try {
      const newest = (await readdir(folder).catch(() => [] as string[])).map((entry) => NAME.exec(entry)?.[1]).filter(Boolean).sort().at(-1);
      const age = newest ? Date.now() - Date.parse(`${newest.slice(0, 11)}${newest.slice(11).replaceAll("-", ":")}Z`) : Infinity;
      if (age >= hours * 3_600_000) await backupDatabase(folder);
    } catch (error) { log.error({ err: error }, "The backup failed"); }
  };
  void check();
  return setInterval(check, 10 * 60_000);
}
