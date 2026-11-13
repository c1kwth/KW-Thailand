import "server-only";
import { PrismaClient } from "@prisma/client";

// LEARN: src/auth.ts, src/lib/auth/credentials.ts, current-user.ts และ src/modules/identity/users-repository.ts import prisma ฝั่ง server เพื่อ query MySQL. PrismaClient ใช้ DATABASE_URL จาก env ตาม prisma/schema.prisma ไม่ส่ง URL หรือ client นี้เข้า browser.
// LEARN: globalForPrisma เป็น type assertion ของ globalThis ไม่ใช่ cache แถวผู้ใช้. เก็บ instance PrismaClient เพื่อให้ hot reload ใน development นำ client เดิมกลับมาใช้แทนสร้าง connection pool ใหม่ทุกครั้ง.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// LEARN: export prisma เป็น object ไม่ใช่ฟังก์ชันหรือผล query. ผู้เรียกเลือก method เช่น prisma.user.findUnique แล้ว await ผลเอง; ถ้าไม่มี instance เดิมจึง new PrismaClient และ error ของ query ส่งกลับผู้เรียกจัดการ.
export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
