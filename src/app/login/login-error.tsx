"use client";

import { useSearchParams } from "next/navigation";

// LEARN: src/app/login/page.tsx render LoginError ใต้ Suspense. ไฟล์ Client Component นี้อ่าน query ของ URL ใน browser ซึ่ง actions.ts redirect มา แล้วเลือกข้อความที่กำหนดไว้เพื่อคืน alert JSX ไม่รับ raw exception จาก server.
// LEARN: Record<string, string> เป็น TypeScript type ของตารางข้อความ ไม่ใช่การรับรองว่า query ทุกค่าอยู่ในตาราง. ค่าที่ค้นไม่พบทำให้ message ไม่มีค่าและ component คืน null.
const errorMessages: Record<string, string> = {
  credentials: "อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชียังไม่ได้รับอนุมัติ",
  google: "ไม่สามารถเข้าสู่ระบบด้วย Google ได้ โปรดลองอีกครั้งหรือติดต่อผู้ดูแลระบบ",
  "google-unavailable": "ยังไม่ได้ตั้งค่า Google Sign-In โปรดติดต่อผู้ดูแลระบบ",
};

// LEARN: React เรียก LoginError โดยไม่มี props. useSearchParams รับ URL ปัจจุบันจาก Next router -> get("error") คืน string|null -> errorMessages เลือกข้อความที่รู้จัก -> JSX role="alert" ให้ผู้ใช้/โปรแกรมอ่านหน้าจอ; ไม่มีข้อความก็ไม่สร้าง UI และไม่มี database side effect.
export function LoginError() {
  const searchParams = useSearchParams();
  const message = errorMessages[searchParams.get("error") ?? ""];

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {message}
    </div>
  );
}
