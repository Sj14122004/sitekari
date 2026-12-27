import { model, Schema } from "mongoose";

const jobSchema = new Schema({
  kind: { type: String, required: true },
  /** Only ids and addresses, never secrets. */
  data: { type: Schema.Types.Mixed, required: true },
  /** When it may run next. Moved ahead while a worker has it, so a crashed worker's job is picked up again. */
  runAt: { type: Date, required: true },
  attempts: { type: Number, default: 0, required: true },
  state: { type: String, enum: ["waiting", "failed"], default: "waiting", required: true },
  lastError: String,
}, { timestamps: true });
jobSchema.index({ state: 1, runAt: 1 });
export const Job = model("Job", jobSchema);
