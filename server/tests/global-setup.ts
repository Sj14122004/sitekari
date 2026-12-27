import { MongoMemoryServer } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

declare module "vitest" { interface ProvidedContext { mongoUri: string } }

/** One temporary MongoDB for the whole run; each test file uses its own database in it. */
export default async function setup(project: TestProject) {
  const db = await MongoMemoryServer.create();
  project.provide("mongoUri", db.getUri());
  return () => db.stop();
}
