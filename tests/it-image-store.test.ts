import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { lstat, mkdir, mkdtemp, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import sharp from "sharp";
import { createImageStore, resolveItStorageDirectory } from "../src/modules/it-access/server/image-store";

async function fixture(t: TestContext) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "it-image-store-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "private", "images");
  return { directory, root, store: createImageStore(root) };
}

function synthetic(width = 32, height = 16) {
  return sharp({ create: { width, height, channels: 3, background: "#808080" } });
}

test("IT storage stays in project Storage for dev and local standalone", () => {
  const project = path.resolve("storage-resolution-fixture");
  const expected = path.join(project, "Storage", "it");
  assert.equal(resolveItStorageDirectory(project), expected);
  assert.equal(resolveItStorageDirectory(path.join(project, ".next", "standalone")), expected);
  const deployed = path.resolve("deployment-fixture");
  assert.equal(resolveItStorageDirectory(deployed), path.join(deployed, "Storage", "it"));
});

test("grouped images use category/item directories and keep legacy flat keys readable", async (t) => {
  const { root, store } = await fixture(t);
  const key = "category01/item01/c123456789012345678901234.webp";
  const source = await synthetic().png().toBuffer();
  const grouped = await store.save(source, key);
  assert.equal(grouped.key, key);
  assert.ok((await lstat(path.join(root, "category01", "item01", "c123456789012345678901234.webp"))).isFile());
  assert.equal((await sharp(await store.read(key)).metadata()).format, "webp");
  const old = await store.save(source);
  assert.equal((await sharp(await store.read(old.key)).metadata()).format, "webp");
  await mkdir(path.join(root, "_legacy"));
  await rename(path.join(root, old.key), path.join(root, "_legacy", old.key));
  assert.equal((await sharp(await store.read(old.key)).metadata()).format, "webp");
  for (const invalid of ["../item01/c123456789012345678901234.webp", "category01/../../c123456789012345678901234.webp", "category01\\item01\\c123456789012345678901234.webp"]) {
    await assert.rejects(store.save(source, invalid), { code: "INVALID_IMAGE" });
    await assert.rejects(store.read(invalid), { code: "IMAGE_NOT_FOUND" });
  }
});

test("grouped image writes reject a linked category directory", async (t) => {
  const { directory, root, store } = await fixture(t);
  const outside = path.join(directory, "outside");
  await mkdir(root, { recursive: true }); await mkdir(outside);
  if (!await makeSymlink(t, outside, path.join(root, "category01"), true)) return;
  await assert.rejects(store.save(await synthetic().png().toBuffer(), "category01/item01/c123456789012345678901234.webp"));
  assert.deepEqual(await readdir(outside), []);
});

async function makeSymlink(t: TestContext, target: string, link: string, directory = false) {
  try {
    await symlink(target, link, directory ? "junction" : "file");
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && ["EPERM", "EACCES", "ENOTSUP"].includes(String(error.code))) {
      t.skip("Host does not permit this symlink type.");
      return false;
    }
    throw error;
  }
}

test("image store decodes JPEG, PNG and WebP and persists normalized private WebP", async (t) => {
  const { root, store } = await fixture(t);
  for (const format of ["jpeg", "png", "webp"] as const) {
    const source = await synthetic(2000, 1000).withMetadata({ orientation: 1 }).toFormat(format).toBuffer();
    const stored = await store.save(source);
    assert.match(stored.key, /^[0-9a-f-]{36}\.webp$/);
    assert.equal(stored.mime, "image/webp");
    assert.equal(stored.width, 1600);
    assert.equal(stored.height, 800);
    const bytes = await createImageStore(root).read(stored.key);
    assert.equal(bytes.byteLength, stored.size);
    assert.ok(stored.size <= 8 * 1024 * 1024);
    const metadata = await sharp(bytes).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 1600);
    assert.equal(metadata.height, 800);
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.icc, undefined);
    await sharp(bytes).raw().toBuffer();
    if (process.platform !== "win32") {
      assert.equal((await lstat(path.join(root, stored.key))).mode & 0o777, 0o600);
    }
  }
  assert.equal((await readdir(root)).length, 3);
  if (process.platform !== "win32") assert.equal((await lstat(root)).mode & 0o777, 0o700);
});

test("image store preserves small dimensions and applies EXIF orientation", async (t) => {
  const { store } = await fixture(t);
  const small = await store.save(await synthetic().png().toBuffer());
  assert.deepEqual([small.width, small.height], [32, 16]);
  const rotated = await store.save(await synthetic(100, 50).withMetadata({ orientation: 6 }).jpeg().toBuffer());
  assert.deepEqual([rotated.width, rotated.height], [50, 100]);
});

test("image store rejects empty, oversize, unsupported and malformed input without writes", async (t) => {
  const { root, store } = await fixture(t);
  const cases = [
    Buffer.alloc(0),
    Buffer.alloc(8 * 1024 * 1024 + 1),
    Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><rect width='10' height='10'/></svg>"),
    await synthetic().gif().toBuffer(),
    await synthetic().tiff().toBuffer(),
    Buffer.from("not an image"),
    (await synthetic().png().toBuffer()).subarray(0, 40),
    await synthetic(4001, 4000).png().toBuffer(),
  ];
  for (const bytes of cases) await assert.rejects(store.save(bytes), { code: "INVALID_IMAGE" });
  await assert.rejects(lstat(root), { code: "ENOENT" });
});

test("image store rejects traversal, unknown keys and directories", async (t) => {
  const { root, store } = await fixture(t);
  for (const key of ["../outside.webp", "..\\outside.webp", "/absolute.webp", "image.webp", `${randomUUID()}.webp`, `${randomUUID()}.webp\n`]) {
    await assert.rejects(store.read(key), { code: "IMAGE_NOT_FOUND" });
  }
  await mkdir(root, { recursive: true });
  const directoryKey = `${randomUUID()}.webp`;
  await mkdir(path.join(root, directoryKey));
  await assert.rejects(store.read(directoryKey), { code: "IMAGE_NOT_FOUND" });
});

test("image store does not read a symlink image", async (t) => {
  const { directory, root, store } = await fixture(t);
  await mkdir(root, { recursive: true });
  const outside = path.join(directory, "outside.webp");
  await writeFile(outside, "must not be read");
  const key = `${randomUUID()}.webp`;
  if (!await makeSymlink(t, outside, path.join(root, key))) return;
  await assert.rejects(store.read(key), { code: "IMAGE_NOT_FOUND" });
});

test("image store accepts the exact decoded pixel limit", async (t) => {
  const { store } = await fixture(t);
  const image = await store.save(await synthetic(4000, 4000).png().toBuffer());
  assert.deepEqual([image.width, image.height], [1600, 1600]);
});

test("image store leaves a non-directory storage target intact", async (t) => {
  const { directory } = await fixture(t);
  const root = path.join(directory, "not-a-directory");
  await writeFile(root, "existing content");
  const store = createImageStore(root);
  await assert.rejects(store.save(await synthetic().png().toBuffer()), { message: "Image storage unavailable." });
  assert.equal((await lstat(root)).isFile(), true);
});

test("image store rejects a symlink root and symlink ancestors without writing through them", async (t) => {
  const { directory } = await fixture(t);
  const outside = path.join(directory, "outside");
  const link = path.join(directory, "linked");
  await mkdir(outside);
  if (!await makeSymlink(t, outside, link, true)) return;
  const source = await synthetic().png().toBuffer();
  for (const root of [link, path.join(link, "child")]) {
    const store = createImageStore(root);
    await assert.rejects(store.save(source), { message: "Image storage unavailable." });
    await assert.rejects(store.read(`${randomUUID()}.webp`), { message: "Image storage unavailable." });
  }
  assert.deepEqual(await readdir(outside), []);
});

test("concurrent image saves publish distinct complete images without temporary leftovers", async (t) => {
  const { root, store } = await fixture(t);
  const source = await synthetic().png().toBuffer();
  const saved = await Promise.all(Array.from({ length: 12 }, () => store.save(source)));
  assert.equal(new Set(saved.map((image) => image.key)).size, 12);
  assert.deepEqual((await readdir(root)).sort(), saved.map((image) => image.key).sort());
  for (const image of saved) {
    const bytes = await store.read(image.key);
    assert.equal(bytes.byteLength, image.size);
    assert.equal((await sharp(bytes).metadata()).format, "webp");
  }
});
