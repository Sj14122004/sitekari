import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/global-setup.ts",
    hookTimeout: 60_000,
    testTimeout: 20_000,
    // Test values only. Nothing here is a real key.
    env: {
      NODE_ENV: "test", MONGODB_URI: "mongodb://set-by-each-test-file", CLIENT_URL: "http://localhost:3100",
      JWT_SECRET: "test-secret-test-secret-test-secret-1234", RAZORPAY_KEY_ID: "rzp_test_example", RAZORPAY_KEY_SECRET: "test_key_secret", RAZORPAY_WEBHOOK_SECRET: "test_webhook_secret",
      GMAIL_USER: "", GMAIL_APP_PASSWORD: "", ENQUIRY_TO: "owner@example.com",
    },
  },
});
