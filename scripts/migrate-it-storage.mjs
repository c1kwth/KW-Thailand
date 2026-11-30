import assert from "node:assert/strict";
import { constants } from "node:fs";
import { lstat, mkdir, open, readdir, readFile, rename, link, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("..", import.meta.url));
const storage = path.join(project, "Storage", "it");
const destination = path.join(storage, "_legacy");
const sources = [path.join(project, ".workspace-data", "it"), path.join(project, ".next", "standalone", ".workspace-data", "it")];
const imageKey = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function safeDirectory(directory, create = false) {
  const volume = path.parse(directory).root;
  let current = volume;
  for (const segment of directory.slice(volume.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    if (create) { try { await mkdir(current, { mode: 0o700 }); } catch (error) { if (error.code !== "EEXIST") throw error; } }
    const entry = await lstat(current);
    assert.ok(entry.isDirectory() && !entry.isSymbolicLink(), "Storage migration refuses linked or non-directory paths.");
  }
}

async function safeRead(filename) {
  const before = await lstat(filename);
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.size <= 8 * 1024 * 1024, "Unexpected legacy image file.");
  const handle = await open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const after = await handle.stat();
    assert.ok(after.isFile() && before.dev === after.dev && before.ino === after.ino, "Legacy image changed during migration.");
    return await handle.readFile();
  } finally { await handle.close(); }
}

await safeDirectory(destination, true);
const planned = new Map();
for (const source of sources) {
  try { await safeDirectory(source); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (!imageKey.test(entry.name)) continue;
    const bytes = await safeRead(path.join(source, entry.name));
    assert.ok(!planned.has(entry.name) || digest(planned.get(entry.name)) === digest(bytes), "Conflicting legacy image keys; no existing file is overwritten.");
    planned.set(entry.name, bytes);
  }
}
for (const [key, bytes] of planned) {
  try { assert.equal(digest(await safeRead(path.join(destination, key))), digest(bytes), "Destination image conflict; refusing overwrite."); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}
let copied = 0;
let moved = 0;
for (const [key, bytes] of planned) {
  try { await lstat(path.join(destination, key)); continue; } catch (error) { if (error.code !== "ENOENT") throw error; }
  try {
    const flat = path.join(storage, key);
    assert.equal(digest(await safeRead(flat)), digest(bytes), "Flat image conflict; refusing relocation.");
    await rename(flat, path.join(destination, key)); moved++; continue;
  } catch (error) { if (error.code !== "ENOENT") throw error; }
  const temporary = path.join(destination, `.${randomUUID()}.migration`);
  const handle = await open(temporary, "wx", 0o600);
  try {
    await handle.writeFile(bytes); await handle.sync(); await handle.close();
    // Publish without replacing any existing file; the only removal is our own temporary hard-link name.
    await link(temporary, path.join(destination, key));
    assert.equal(digest(await readFile(path.join(destination, key))), digest(bytes));
    copied++;
  } finally { await handle.close(); await unlink(temporary); }
}
console.log(JSON.stringify({ storage: "Storage/it/_legacy", copied, moved, alreadyPresent: planned.size - copied - moved, originals: "preserved", databaseWrites: 0 }));
