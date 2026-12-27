/**
 * Follows a request through the API, the database and Redis. Loaded before everything else ("npm start" does that) and
 * off unless OTEL_EXPORTER_OTLP_ENDPOINT names a collector such as Jaeger or Grafana Tempo.
 */
import "dotenv/config";
import { register } from "node:module";

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);
  const [{ NodeSDK }, { OTLPTraceExporter }, { HttpInstrumentation }, { ExpressInstrumentation }, { MongoDBInstrumentation }, { IORedisInstrumentation }] = await Promise.all([
    import("@opentelemetry/sdk-node"), import("@opentelemetry/exporter-trace-otlp-http"), import("@opentelemetry/instrumentation-http"),
    import("@opentelemetry/instrumentation-express"), import("@opentelemetry/instrumentation-mongodb"), import("@opentelemetry/instrumentation-ioredis"),
  ]);
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME ?? "sitekari-api",
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation({ ignoreIncomingRequestHook: ({ url }) => /^\/(api\/(health|ready)|metrics)/.test(url ?? "") }),
      new ExpressInstrumentation(), new MongoDBInstrumentation(), new IORedisInstrumentation({ dbStatementSerializer: (command) => command }), // names only, no values
    ],
  });
  sdk.start();
  process.once("beforeExit", () => { void sdk.shutdown(); });
  (globalThis as { stopTracing?: () => Promise<void> }).stopTracing = () => sdk.shutdown();
}
