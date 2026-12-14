import os from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

// Each run gets its own database, created and removed by tests/globalSetup.ts.
const server = process.env.TEST_DATABASE_SERVER ?? "mysql://root@127.0.0.1:3307";
const database = `tdcc_test_${Date.now()}`;

export default defineConfig({
  test: {
    globalSetup: "./tests/globalSetup.ts",
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: `${server}/${database}`,
      DATA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      OTP_PROVIDER: "fixed",
      FIXED_OTP: "111111",
      STORAGE_DIR: path.join(os.tmpdir(), database),
    },
  },
});
