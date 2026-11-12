import { handlers } from "@/auth";

// LEARN: Next router รับ HTTP GET/POST ที่ /api/auth/* แล้วเรียก export ของ route นี้ตาม method. handlers มาจาก NextAuth config ใน src/auth.ts ซึ่งให้ Auth.js ประมวลผลเส้นทาง auth/OAuth callback และส่ง HTTP response/cookie/redirect คืน browser.
// LEARN: destructuring นี้ส่งต่อฟังก์ชัน GET/POST ของ library ไม่ใช่ endpoint ใหม่ /api/login และไม่ได้ตรวจ credentials ซ้ำที่ไฟล์นี้. src/app/login/actions.ts เรียก signIn ฝั่ง server ได้โดยไม่ต้อง fetch route นี้เอง.
export const { GET, POST } = handlers;
