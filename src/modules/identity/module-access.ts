import type { Prisma } from "@prisma/client";

export type ItLevel = "READ" | "MANAGE";
export type ModuleActor = { id: string; role: "SUPER_ADMIN" | "USER"; status: "ACTIVE" | "PENDING" | "DISABLED" };
export class ModuleAccessError extends Error {
  constructor(public code: string, public status: number, message: string) { super(message); }
}
export function requireItAccess(actor: ModuleActor | null, level: ItLevel | null, required: ItLevel = "READ") {
  if (!actor || actor.status !== "ACTIVE") throw new ModuleAccessError("UNAUTHENTICATED", 401, "กรุณาเข้าสู่ระบบด้วยบัญชีที่พร้อมใช้งาน");
  if (actor.role === "SUPER_ADMIN") return;
  if (!level || (required === "MANAGE" && level !== "MANAGE")) throw new ModuleAccessError("FORBIDDEN", 403, "คุณไม่มีสิทธิ์ดำเนินการใน IT");
}

/** Identity owns grant administration; callers supply a trusted server session subject. */
export async function readItAccess(tx: Prisma.TransactionClient, userId: string | null, required: ItLevel = "READ") {
  const actor = userId ? await tx.user.findUnique({ where: { id: userId }, select: { id: true, role: true, status: true } }) : null;
  const grant = actor ? await tx.moduleGrant.findUnique({ where: { userId_module: { userId: actor.id, module: "IT_ACCESS" } }, select: { level: true } }) : null;
  requireItAccess(actor, grant?.level ?? null, required);
  return { actor: actor!, level: actor!.role === "SUPER_ADMIN" ? "MANAGE" as const : grant!.level };
}

export async function setItGrant(tx: Prisma.TransactionClient, actorId: string, targetId: string, level: ItLevel | "NONE") {
  const { actor } = await readItAccess(tx, actorId, "MANAGE");
  if (actor.role !== "SUPER_ADMIN") throw new ModuleAccessError("FORBIDDEN", 403, "เฉพาะ SUPER_ADMIN เท่านั้นที่กำหนดสิทธิ์ได้");
  const target = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!target) throw new ModuleAccessError("NOT_FOUND", 404, "ไม่พบบัญชีผู้ใช้");
  if (target.role !== "USER") throw new ModuleAccessError("INVALID_INPUT", 400, "ไม่สามารถเปลี่ยนสิทธิ์โมดูลของ SUPER_ADMIN");
  const previous = await tx.moduleGrant.findUnique({ where: { userId_module: { userId: targetId, module: "IT_ACCESS" } }, select: { level: true } });
  if (level === "NONE") await tx.moduleGrant.deleteMany({ where: { userId: targetId, module: "IT_ACCESS" } });
  else await tx.moduleGrant.upsert({ where: { userId_module: { userId: targetId, module: "IT_ACCESS" } }, create: { userId: targetId, module: "IT_ACCESS", level }, update: { level } });
  return { previousLevel: previous?.level ?? "NONE", level };
}
