import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const testEnv = parseEnv(readFileSync(".env.it-test", "utf8"));
const url = new URL(testEnv.DATABASE_URL ?? "");
if (url.hostname !== "127.0.0.1" || url.port !== "3308" || url.pathname !== "/office_it_test" || !testEnv.IT_TEST_PASSWORD || process.env.NODE_ENV === "production") throw new Error("Browser fixtures require the isolated IT database.");
const require = createRequire(import.meta.url);
const { createItService } = require("../.it-test-build/src/modules/it-access/server/service.js");
const db = new PrismaClient({ datasourceUrl: url.toString(), log: [] });
try {
  const run = randomUUID();
  const passwordHash = await bcrypt.hash(testEnv.IT_TEST_PASSWORD, 12);
  const accounts = {};
  for (const [label, role, status] of [["admin", "SUPER_ADMIN", "ACTIVE"], ["manager", "USER", "ACTIVE"], ["reader", "USER", "ACTIVE"], ["ungranted", "USER", "ACTIVE"], ["disabled", "USER", "DISABLED"]]) {
    const user = await db.user.create({ data: { email: `browser-${label}-${run}@example.invalid`, name: `Browser QA ${label}`, passwordHash, role, status } });
    accounts[label] = { id: user.id, email: user.email };
  }
  const service = createItService(db);
  const send = (command) => service.command(accounts.admin.id, command, randomUUID());
  await send({ type: "grant.set", userId: accounts.manager.id, level: "MANAGE" });
  await send({ type: "grant.set", userId: accounts.reader.id, level: "READ" });
  const category = await send({ type: "category.create", name: `Browser QA ${run.slice(0, 8)}` });
  const location = await send({ type: "location.create", name: `Browser store ${run.slice(0, 8)}` });
  const custodian = await send({ type: "custodian.create", name: `Browser recipient ${run.slice(0, 8)}`, reference: `QA-${run.slice(0, 8)}` });
  await mkdir(".workspace-data", { recursive: true });
  await writeFile(".workspace-data/it-browser-fixtures.json", JSON.stringify({ run, accounts, categoryId: category.id, locationId: location.id, custodianId: custodian.id }), { mode: 0o600 });
  console.log(JSON.stringify({ fixtures: "created", environment: "isolated MySQL", privateMetadata: ".workspace-data/it-browser-fixtures.json" }));
} finally { await db.$disconnect(); }
