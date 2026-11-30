import { Prisma, type PrismaClient } from "@prisma/client";
import { readItAccess } from "../../identity/module-access";
import { ItError } from "../domain";
import { imageStore } from "./image-store";

export function createPhotoService(db: PrismaClient, store = imageStore) {
  async function upload(userId: string | null, assetId: string, bytes: Uint8Array) {
    const reservation = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM identity_users WHERE id = ${userId ?? ""} FOR UPDATE`;
      await readItAccess(tx, userId, "MANAGE");
      await tx.$queryRaw`SELECT id FROM it_assets WHERE id = ${assetId} FOR UPDATE`;
      const asset = await tx.itAsset.findUnique({ where: { id: assetId } });
      if (!asset) throw new ItError("NOT_FOUND", 404, "ไม่พบอุปกรณ์");
      if (asset.status === "retired") throw new ItError("INVALID_STATE", 409, "อุปกรณ์ยุติการใช้งานแล้ว");
      const expired = await tx.itPhoto.updateMany({ where: { assetId, state: "PENDING", createdAt: { lt: new Date(Date.now() - 15 * 60 * 1000) } }, data: { state: "FAILED" } });
      if (expired.count) await tx.itAuditEvent.create({ data: { actorId: userId!, action: "photo.expire", targetId: assetId, details: { count: expired.count, result: "SUCCESS" } } });
      const count = await tx.itPhoto.count({ where: { assetId, state: { in: ["READY", "PENDING"] } } });
      if (count >= 5) throw new ItError("PHOTO_LIMIT", 409, "อุปกรณ์มีรูปได้สูงสุด 5 รูป");
      const updated = await tx.itAsset.updateMany({ where: { id: assetId, version: asset.version }, data: { version: { increment: 1 } } });
      if (!updated.count) throw new ItError("CONFLICT", 409, "มีการเปลี่ยนรูปพร้อมกัน กรุณาลองใหม่");
      // Reserve the filename before writing so an interrupted upload keeps a durable file reference.
      const photo = await tx.itPhoto.create({ data: { assetId } });
      // Persist the category/item path at upload time so later category edits cannot break photo reads.
      const storageKey = `${asset.categoryId}/${asset.tag}/${photo.id}.webp`;
      if (storageKey.length > 80) throw new ItError("STORAGE_PATH_LIMIT", 500, "ไม่สามารถสร้างตำแหน่งจัดเก็บรูปได้");
      return tx.itPhoto.update({ where: { id: photo.id }, data: { storageKey } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    try {
      const stored = await store.save(bytes, reservation.storageKey!);
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM identity_users WHERE id = ${userId ?? ""} FOR UPDATE`;
        await readItAccess(tx, userId, "MANAGE");
        const assets = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM it_assets WHERE id = ${assetId} FOR UPDATE`;
        if (assets[0]?.status === "retired") throw new ItError("INVALID_STATE", 409, "อุปกรณ์ยุติการใช้งานระหว่างอัปโหลด กรุณาโหลดข้อมูลล่าสุด");
        const finalized = await tx.itPhoto.updateMany({ where: { id: reservation.id, state: "PENDING" }, data: { state: "READY", storageKey: stored.key, mime: stored.mime, size: stored.size } });
        if (!finalized.count) throw new ItError("UPLOAD_EXPIRED", 409, "คำขออัปโหลดหมดอายุ กรุณาโหลดรายการรูปใหม่");
        await tx.itAuditEvent.create({ data: { actorId: userId!, action: "photo.add", targetId: assetId, details: { photoId: reservation.id, result: "SUCCESS" } } });
      });
      return { id: reservation.id };
    } catch (error) {
      try { await db.itPhoto.updateMany({ where: { id: reservation.id, state: "PENDING" }, data: { state: "FAILED" } }); }
      catch {
        // Keep the original failure; a pending reservation remains visible to reconciliation.
        console.error(JSON.stringify({ timestamp: new Date().toISOString(), severity: "error", operation: "it.photos.compensate", code: "PHOTO_COMPENSATION_FAILED", photoId: reservation.id }));
      }
      throw error;
    }
  }
  async function download(userId: string | null, photoId: string) {
    await readItAccess(db, userId);
    const photo = await db.itPhoto.findUnique({ where: { id: photoId }, select: { storageKey: true, state: true } });
    if (!photo || photo.state !== "READY" || !photo.storageKey) throw new ItError("NOT_FOUND", 404, "ไม่พบรูปภาพ");
    return store.read(photo.storageKey);
  }
  return { upload, download };
}
