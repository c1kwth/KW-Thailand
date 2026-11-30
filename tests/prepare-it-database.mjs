import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const source = new URL(process.env.DATABASE_URL ?? "");
if (source.protocol !== "mysql:" || !["localhost", "127.0.0.1", "[::1]"].includes(source.hostname) || process.env.NODE_ENV === "production") throw new Error("Only local development MySQL is allowed.");
const name = `office_it_test_${Date.now()}`;
const target = new URL(source);
target.pathname = `/${name}`;
const db = new PrismaClient({ datasourceUrl: source.toString(), log: [] });
try {
  await db.$executeRawUnsafe(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
} catch (error) {
  console.error(JSON.stringify({ operation: "create-isolated-it-db", name: error?.constructor?.name, code: error?.code ?? error?.errorCode ?? "FAILED", signatures: ["Can't reach database", "Authentication failed", "Access denied", "engine", "CREATE command denied", "Connection refused"].filter((signature) => String(error?.message).includes(signature)) }));
  process.exitCode = 1;
} finally { await db.$disconnect(); }
if (!process.exitCode) {
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: target.toString() }, stdio: "inherit" });
  if (result.status !== 0) process.exitCode = 1;
  else {
    await writeFile(".env.it-test", `DATABASE_URL=${JSON.stringify(target.toString())}\nIT_TEST_PASSWORD=${randomBytes(24).toString("base64url")}\n`, { mode: 0o600 });
    console.log(JSON.stringify({ isolatedDatabase: name, migrations: "applied", credentialsFile: ".env.it-test", originalDatabase: "unchanged" }));
  }
}
