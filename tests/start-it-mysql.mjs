import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

const password = randomBytes(24).toString("base64url");
const name = `office-it-test-${Date.now()}`;
execFileSync("docker", ["run", "--detach", "--name", name, "--publish", "127.0.0.1:3308:3306", "--env", `MYSQL_ROOT_PASSWORD=${password}`, "--env", "MYSQL_DATABASE=office_it_test", "mysql:8.4"], { stdio: ["ignore", "pipe", "inherit"] });
const url = `mysql://root:${password}@127.0.0.1:3308/office_it_test`;
const db = new PrismaClient({ datasourceUrl: url, log: [] });
let ready = false;
for (let attempt = 0; attempt < 45; attempt++) {
  try { await db.$queryRaw`SELECT 1`; ready = true; break; }
  catch { await new Promise((resolve) => setTimeout(resolve, 2000)); }
}
await db.$disconnect();
if (!ready) throw new Error("Isolated MySQL did not become ready. Existing databases were not touched.");
const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });
if (result.status !== 0) process.exitCode = 1;
else {
  await writeFile(".env.it-test", `DATABASE_URL=${JSON.stringify(url)}\nIT_TEST_PASSWORD=${randomBytes(24).toString("base64url")}\nIT_TEST_CONTAINER=${name}\n`, { mode: 0o600 });
  console.log(JSON.stringify({ container: name, host: "127.0.0.1:3308", database: "office_it_test", migrations: "applied", credentials: "stored privately in .env.it-test", existingDatabase: "untouched" }));
}
