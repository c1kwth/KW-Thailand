import assert from "node:assert/strict";
import { cp, lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(".next", "standalone");
assert.ok((await lstat(path.join(root, "server.js"))).isFile(), "Expected the generated standalone server.");
const entries = await readdir(root, { withFileTypes: true });
assert.ok(!entries.some((entry) => [".workspace-data", "Storage"].includes(entry.name)), "Private runtime data was traced into the release artifact.");
let removedEnvCopies = 0;
for (const entry of entries) {
  if (entry.name === ".env" || entry.name.startsWith(".env.")) {
    assert.ok(entry.isFile() && !entry.isSymbolicLink(), "Unexpected environment-copy file type in generated output.");
    // Next copies loaded env files into standalone output. Keep runtime secrets outside the artifact.
    await unlink(path.join(root, entry.name));
    removedEnvCopies++;
  }
}
await cp(path.resolve(".next", "static"), path.join(root, ".next", "static"), { recursive: true });
await cp(path.resolve("public"), path.join(root, "public"), { recursive: true });
console.log(JSON.stringify({ standalone: "prepared", privateRuntimeData: "excluded", removedEnvCopies, sourceEnvironmentFiles: "unchanged" }));
