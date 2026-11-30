import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import sharp, { type OutputInfo } from "sharp";

export type StoredImage = {
  key: string;
  mime: "image/webp";
  size: number;
  width: number;
  height: number;
};

const maxBytes = 8 * 1024 * 1024;
const maxPixels = 16_000_000;
const imageKey = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;
const groupedImageKey = /^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/c[a-z0-9]{24}\.webp$/;
function validKey(key: string) { return typeof key === "string" && key.length <= 80 && (imageKey.test(key) || groupedImageKey.test(key)); }

function invalidImage() {
  return Object.assign(new Error("Invalid image."), { code: "INVALID_IMAGE" });
}

function imageNotFound() {
  return Object.assign(new Error("Image not found."), { code: "IMAGE_NOT_FOUND" });
}

function hasCode(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

export function createImageStore(rootDirectory: string) {
  const root = path.resolve(rootDirectory);

  async function checkRoot(create: boolean, directory = root) {
    const volume = path.parse(directory).root;
    let current = volume;
    // Check ancestors too, so a symlink above the store cannot redirect private writes.
    for (const segment of directory.slice(volume.length).split(path.sep).filter(Boolean)) {
      current = path.join(current, segment);
      if (create) {
        try {
          await mkdir(current, { mode: 0o700 });
        } catch (error) {
          if (!hasCode(error, "EEXIST")) throw error;
        }
      }
      const info = await lstat(current);
      if (info.isSymbolicLink() || !info.isDirectory()) {
        throw new Error("Image storage unavailable.");
      }
    }
  }

  async function save(bytes: Uint8Array, reservedKey?: string): Promise<StoredImage> {
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) throw invalidImage();

    let normalized: { data: Buffer; info: OutputInfo };
    try {
      const input = sharp(Buffer.from(bytes), { limitInputPixels: maxPixels, failOn: "warning" });
      const metadata = await input.metadata();
      if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)
        || !metadata.width || !metadata.height || metadata.width * metadata.height > maxPixels
        || (metadata.pages ?? 1) > 1) {
        throw invalidImage();
      }
      normalized = await input.rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer({ resolveWithObject: true });
      if (normalized.data.byteLength === 0 || normalized.data.byteLength > maxBytes) throw invalidImage();
    } catch {
      throw invalidImage();
    }

    const key = reservedKey ?? `${randomUUID()}.webp`;
    if (!validKey(key)) throw invalidImage();
    const filename = path.join(root, ...key.split("/"));
    const directory = path.dirname(filename);
    await checkRoot(true, directory);
    const temporary = path.join(directory, `.${randomUUID()}.tmp`);
    let ownsTemporary = false;
    try {
      const file = await open(temporary, "wx", 0o600);
      ownsTemporary = true;
      try {
        await file.writeFile(normalized.data);
        await file.sync();
      } finally {
        await file.close();
      }
      await checkRoot(false, directory);
      await rename(temporary, filename);
      ownsTemporary = false;
    } finally {
      if (ownsTemporary) {
        try {
          await unlink(temporary);
        } catch (error) {
          if (!hasCode(error, "ENOENT")) throw error;
        }
      }
    }
    return {
      key,
      mime: "image/webp",
      size: normalized.data.byteLength,
      width: normalized.info.width,
      height: normalized.info.height,
    };
  }

  async function read(key: string): Promise<Buffer> {
    if (!validKey(key)) throw imageNotFound();
    try {
      await checkRoot(false);
      let filename = path.join(root, ...key.split("/"));
      if (imageKey.test(key)) {
        try { await lstat(filename); }
        catch (error) { if (!hasCode(error, "ENOENT")) throw error; filename = path.join(root, "_legacy", key); }
      }
      await checkRoot(false, path.dirname(filename));
      const before = await lstat(filename);
      if (before.isSymbolicLink() || !before.isFile()) throw imageNotFound();
      // These validated runtime files are mounted separately, not bundled deployment inputs.
      const file = await open(/* turbopackIgnore: true */ filename, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
      try {
        const after = await file.stat();
        // Compare the opened handle as well when O_NOFOLLOW is unavailable on the host.
        if (!after.isFile() || before.dev !== after.dev || before.ino !== after.ino) throw imageNotFound();
        return await file.readFile();
      } finally {
        await file.close();
      }
    } catch (error) {
      if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR") || hasCode(error, "ELOOP")) throw imageNotFound();
      throw error;
    }
  }

  return { save, read };
}

export function resolveItStorageDirectory(workingDirectory: string) {
  const directory = path.resolve(workingDirectory);
  // Next's local standalone server changes cwd to .next/standalone; runtime files belong above .next.
  const localStandalone = path.basename(directory) === "standalone" && path.basename(path.dirname(directory)) === ".next";
  const applicationRoot = localStandalone ? path.resolve(directory, "..", "..") : directory;
  return path.join(applicationRoot, "Storage", "it");
}

export const imageStore = createImageStore(resolveItStorageDirectory(process.cwd()));
