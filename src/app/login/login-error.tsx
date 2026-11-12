"use client";

import { useSearchParams } from "next/navigation";

const errorMessages: Record<string, string> = {
  credentials: "อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชียังไม่ได้รับอนุมัติ",
  google: "ไม่สามารถเข้าสู่ระบบด้วย Google ได้ โปรดลองอีกครั้งหรือติดต่อผู้ดูแลระบบ",
  "google-unavailable": "ยังไม่ได้ตั้งค่า Google Sign-In โปรดติดต่อผู้ดูแลระบบ",
};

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
