"use client";

// LEARN: Next error boundary ของ /dashboard/users เรียก Client Component นี้เมื่อการ render มี error ที่ไม่ถูกจัดการ รับ reset ของ framework แล้วส่งปุ่ม/ข้อความปลอดภัยให้ browser ไม่รับรายละเอียดฐานข้อมูลมาแสดง.
import Link from "next/link";
import { Button } from "@/components/ui/button";

// LEARN: UsersError รับ function reference reset:()=>void จาก Next และคืน JSX alert ให้ React ฝั่ง client ไม่เรียก reset ตอน render และไม่ใช่การ reset password/session.
export default function UsersError({ reset }: { reset: () => void }) {
  // LEARN: error boundary แสดงข้อความปลอดภัยแทนรายละเอียด exception จาก server ส่วน reset ให้ React ลอง render ส่วนที่ผิดพลาดใหม่.
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5">
      <div role="alert" className="space-y-4 rounded-lg border border-border p-6">
        <h1 className="text-xl">ไม่สามารถโหลดรายชื่อผู้ใช้ได้</h1>
        <p className="text-sm text-muted-foreground">กรุณาลองอีกครั้ง หรือกลับไปหน้าภาพรวม</p>
        <div className="flex flex-wrap gap-3">
          {/* LEARN: onClick ส่ง reference reset ของ Next ให้ Button เรียกเมื่อ browser เกิด click เพื่อพยายาม recover/render boundary ใหม่ ไม่ส่ง credentials หรือแก้ข้อมูลบัญชี. */}
          <Button onClick={reset}>ลองอีกครั้ง</Button>
          <Button nativeButton={false} render={<Link href="/dashboard" />} variant="outline">กลับไปภาพรวม</Button>
        </div>
      </div>
    </main>
  );
}
