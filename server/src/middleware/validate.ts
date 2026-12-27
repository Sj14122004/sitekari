import type { ZodType } from "zod";
import { HttpError } from "./errors.js";

/** Returns clean data, or answers with one plain message per field. Unknown fields are dropped. */
export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  throw new HttpError(400, "Check the highlighted fields and try again.", fields);
}
