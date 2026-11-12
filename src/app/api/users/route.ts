// LEARN: Next.js เรียก GET ของ /api/users บน server พร้อม Request จริง ไฟล์นี้รอ request boundary แล้วส่งให้ controller getUsers จาก users-server.ts ก่อนส่ง Response กลับ Next/browser/API client.
import { connection } from "next/server";
import { getUsers } from "@/modules/identity/users-server";

// LEARN: GET รับ native Request จาก Next คืน Promise ของ HTTP Response จาก getUsers โดย connection มาก่อนการตรวจบัญชีและสร้าง random requestId ในสาย controller ไม่ใช่ global middleware.
export async function GET(request: Request) {
  // LEARN: route เป็นตัวเชื่อม Next.js กับ controller โดยรอ request จริงก่อนตรวจบัญชีและสร้าง crypto requestId จึงไม่ทำงานเหล่านี้ตอน prerender.
  await connection();
  return getUsers(request);
}
