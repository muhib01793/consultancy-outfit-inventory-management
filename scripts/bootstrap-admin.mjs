import "dotenv/config";

import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { createInterface, emitKeypressEvents } from "node:readline";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const terminal = createInterface({ input: process.stdin, output: process.stdout });

function ask(question) {
  return new Promise((resolve) => terminal.question(question, resolve));
}

function askPassword(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
      reject(new Error("Run this command in an interactive terminal to enter the initial password securely."));
      return;
    }

    terminal.pause();
    process.stdout.write(question);
    emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    let value = "";
    const onKeypress = (character, key) => {
      if (key.ctrl && key.name === "c") {
        process.stdin.setRawMode(false);
        process.stdin.off("keypress", onKeypress);
        process.exit(130);
      }
      if (key.name === "return") {
        process.stdin.setRawMode(false);
        process.stdin.off("keypress", onKeypress);
        process.stdin.pause();
        process.stdout.write("\n");
        resolve(value);
        return;
      }
      if (key.name === "backspace") {
        value = value.slice(0, -1);
        return;
      }
      if (!key.ctrl && !key.meta && character) value += character;
    };

    process.stdin.on("keypress", onKeypress);
  });
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be configured.");
  const name = (await ask("Administrator name: ")).trim();
  const email = (await ask("Administrator email: ")).trim().toLowerCase();
  const password = await askPassword("Administrator password (hidden): ");
  terminal.close();

  if (name.length < 2 || name.length > 120) throw new Error("Name must contain 2-120 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
    throw new Error("Enter a valid email address.");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("Password must contain 12-128 characters.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(604198231)");
    const existing = await client.query('SELECT 1 FROM "User" LIMIT 1');
    if (existing.rowCount) throw new Error("An account already exists; bootstrap is only available for the first administrator.");

    const roleId = randomUUID();
    await client.query(
      `INSERT INTO "Role" ("id", "code", "name", "description", "isSystem", "updatedAt")
       VALUES ($1, 'SUPER_ADMIN', 'Super Admin', 'Full system administration access.', true, CURRENT_TIMESTAMP)
       ON CONFLICT ("code") DO NOTHING`,
      [roleId],
    );
    const role = await client.query('SELECT "id" FROM "Role" WHERE "code" = $1', ["SUPER_ADMIN"]);
    const userId = randomUUID();
    await client.query(
      `INSERT INTO "User" ("id", "name", "email", "passwordHash", "updatedAt")
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)`,
      [userId, name, email, passwordHash],
    );
    await client.query(
      `INSERT INTO "UserRole" ("userId", "roleId") VALUES ($1, $2)`,
      [userId, role.rows[0].id],
    );
    await client.query("COMMIT");
    console.log("Initial administrator created. Sign in through the application.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Initial administrator setup failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    terminal.close();
    await pool.end();
  });
