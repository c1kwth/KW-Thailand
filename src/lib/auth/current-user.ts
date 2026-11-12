import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// LEARN: src/app/dashboard/page.tsx และ dashboard/users/page.tsx ใช้ requireActiveUser สำหรับหน้า server; src/modules/identity/users-server.ts ส่ง getCurrentActiveUser ให้ users.ts ตรวจสิทธิ์ใน service โดยไม่ใช้ helper redirect ของหน้า.
// LEARN: auth() จาก src/auth.ts -> session.user.id -> prisma.user.findUnique -> เฉพาะข้อมูลผู้ใช้ที่ select แล้วหรือ null. ข้อมูลนี้อยู่ฝั่ง server จนผู้เรียกเลือกนำไปใช้ ไม่ได้ส่ง passwordHash ให้ UI.
// LEARN: getCurrentActiveUser เป็นฟังก์ชันที่ React cache ห่อ callback async ไม่มี argument. ใช้ reuse ผลระหว่าง server render/request เดียวตามบริบท React ไม่ใช่ global role cache ร่วมผู้ใช้ข้าม request.
// LEARN: callback อ่าน session จาก cookie ผ่าน auth ไม่รับ userId จาก client. ไม่มี id, ไม่พบแถว หรือ status ไม่ ACTIVE คืน null ให้ service/page ตัดสินใจ; database/auth exception ไม่ถูกกลืนเป็น null และส่งต่อผู้เรียก.
export const getCurrentActiveUser = cache(async () => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
    },
  });

  if (!user || user.status !== "ACTIVE") return null;
  return user;
});

// LEARN: หน้า dashboard ทั้งสองเรียก requireActiveUser() บน server โดยไม่ส่ง parameter. await getCurrentActiveUser แล้วคืน object {id,name,email,role,status} ให้หน้าสร้าง UI; ถ้า null ใช้ redirect("/login") ยุติการ render ไม่ใช่ return URL เป็น string.
export async function requireActiveUser() {
  const user = await getCurrentActiveUser();
  if (!user) redirect("/login");
  return user;
}
