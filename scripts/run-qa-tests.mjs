import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import dotenv from "dotenv";
import { Pool } from "pg";

const qaEnvPath = path.resolve(process.cwd(), ".env.qa");
if (!existsSync(qaEnvPath)) {
  console.error("Refusing QA tests: .env.qa does not exist.");
  process.exit(1);
}

const parsed = dotenv.parse(readFileSync(qaEnvPath, "utf8"));
const databaseUrl = parsed.DATABASE_URL?.trim();
const authSecret = parsed.AUTH_SECRET?.trim();

if (!databaseUrl) {
  console.error("Refusing QA tests: DATABASE_URL is missing from .env.qa.");
  process.exit(1);
}
if (!authSecret) {
  console.error("Refusing QA tests: AUTH_SECRET is missing from .env.qa.");
  process.exit(1);
}

let targetDb = "";
try {
  const uri = new URL(databaseUrl);
  targetDb = decodeURIComponent(uri.pathname.replace(/^\//, ""));
  if (targetDb !== "consultancy_outfit_qa") {
    console.error(`Refusing QA tests: target database "${targetDb}" is not consultancy_outfit_qa.`);
    process.exit(1);
  }
  console.log(`Configured QA target: ${uri.hostname}:${uri.port || "5432"}/${targetDb}`);
} catch {
  console.error("Refusing QA tests: DATABASE_URL in .env.qa is not a valid URL.");
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl });
try {
  const result = await pool.query("SELECT current_database() AS db");
  const actualDb = result.rows[0]?.db;
  if (actualDb !== "consultancy_outfit_qa") {
    console.error(`Refusing QA tests: connected database "${actualDb}" is not consultancy_outfit_qa.`);
    process.exit(1);
  }
  console.log(`Verified PostgreSQL connection to ${actualDb}.`);
} catch (error) {
  console.error("QA database connection failed:", error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
} finally {
  await pool.end();
}

const vitestArgs = ["vitest", "run", "tests/qa.integration.test.ts"];
const run = spawnSync("npx", vitestArgs, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    DATABASE_URL: databaseUrl,
    AUTH_SECRET: authSecret,
  },
});

process.exit(run.status ?? 1);
