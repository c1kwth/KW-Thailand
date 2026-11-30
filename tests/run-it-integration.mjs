import { spawnSync } from "node:child_process";
import { loadEnvFile } from "node:process";

loadEnvFile(".env.it-test");
const target = new URL(process.env.DATABASE_URL ?? "");
if (target.protocol !== "mysql:" || !["localhost", "127.0.0.1"].includes(target.hostname) || target.port !== "3308" || target.pathname !== "/office_it_test" || !process.env.IT_TEST_PASSWORD) {
  throw new Error("Integration tests require the explicitly isolated IT database.");
}
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env: process.env });
  if (result.error) throw result.error;
  return result.status ?? 1;
}
const compiled = run(["node_modules/typescript/bin/tsc", "-p", "tsconfig.it-integration.json"]);
process.exitCode = compiled || run(["--test", "--test-concurrency=1", ".it-test-build/tests/it-integration.test.js"]);
