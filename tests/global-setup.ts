import { execSync } from "node:child_process";
import { config } from "dotenv";

/** Brings the test database up to the latest migration before any test runs. */
export default function setup() {
  config({ path: ".env.local", quiet: true });
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) throw new Error("TEST_DATABASE_URL is not set. Add it to .env.local.");
  if (testUrl === process.env.DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL must point to a different database than DATABASE_URL.");
  }
  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: { ...process.env, PRISMA_TARGET: "test" },
  });
}
