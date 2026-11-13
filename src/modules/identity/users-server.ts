// LEARN: composition root ฝั่ง server สำหรับหน้า dashboard/users/page.tsx และ api/users/route.ts ประกอบตัวอ่าน session/บัญชีจริง repository และ HTTP adapter ไม่ส่ง Prisma ไป browser.
import "server-only";
import { getCurrentActiveUser } from "@/lib/auth/current-user";
import { createUserDirectory } from "./users";
import { createUsersGetController } from "./users-http";
import { userDirectoryRepository } from "./users-repository";

// LEARN: ไฟล์ server-only นี้เป็นจุดประกอบ service กับตัวอ่านบัญชีและ Prisma repository ของจริง แทนของจำลองที่ใช้ใน tests.
// LEARN: listUsers ที่ export เป็น function reference ที่ factory ประกอบ dependencies ไว้แล้ว ไม่ใช่การใช้ .bind() หน้า users เรียกด้วย URLSearchParams เพื่อรับ DTO/result ไม่ได้ fetch API และไม่ได้รับ Response.
// LEARN: getCurrentActiveUser จาก src/lib/auth/current-user.ts อ่าน id จาก auth session แล้ว select บัญชี MySQL ปัจจุบันและตรวจ ACTIVE คืน safe fields/null ไม่ใช้ role จาก JWT เป็นสิทธิ์ปัจจุบัน.
export const listUsers = createUserDirectory({
  getCurrentActiveUser,
  repository: userDirectoryRepository,
});

// LEARN: หน้า server ใช้ listUsers โดยตรง ส่วน API ใช้ getUsers ที่ห่อ service เดียวกันด้วยรูปแบบ HTTP และ diagnostic logger.
// LEARN: getUsers เป็น function reference ของ controller ที่ API GET ส่ง Request ให้ ส่วน callback รับ UserDirectoryDiagnostic จาก users-http.ts แล้วส่งเฉพาะ JSON metadata เข้า console.error ไม่มีการเขียน audit ลงฐานข้อมูล.
export const getUsers = createUsersGetController(listUsers, (event) => {
  console.error(JSON.stringify(event));
});
