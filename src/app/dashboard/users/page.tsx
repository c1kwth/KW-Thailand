// LEARN: Next route /dashboard/users ส่ง URL searchParams ให้ Server Component นี้ ตรวจบัญชีและเรียก bound listUsers จาก users-server.ts โดยตรง แล้วแปลง UserListResult เป็นตาราง/ลิงก์ใน WorkspaceShell ส่ง renderer/browser ไม่ผ่าน fetch API.
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Button } from "@/components/ui/button";
import { requireActiveUser } from "@/lib/auth/current-user";
import { canReadUsers, UserDirectoryError, type UserListResult } from "@/modules/identity/users";
import { listUsers } from "@/modules/identity/users-server";
import { UserDirectoryView } from "@/modules/identity/components/user-directory-view";
import UsersLoading from "./loading";

// LEARN: UsersPageProps เป็น TypeScript contract ของ props จาก Next searchParams เป็น Promise ของค่า URL แบบ string/string[]/undefined ไม่ใช่ Query ที่ผ่าน validation หรือผล MySQL.
type UsersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// LEARN: UserDirectoryView ส่ง DTO ให้ UsersTable แปลง enum เป็นข้อความเท่านั้น ไม่ได้กำหนด permission หรือเปลี่ยน role/status ที่เก็บในฐานข้อมูล.

// LEARN: Next เรียก UsersPage พร้อม props ของ URL ฟังก์ชันส่ง props เดิมให้ UsersContent และคืน Suspense JSX ให้ React ใช้ UsersLoading ขณะรอ ไม่ได้ resolve query ใน wrapper.
export default function UsersPage(props: UsersPageProps) {
  return <Suspense fallback={<UsersLoading />}><UsersContent {...props} /></Suspense>;
}

// LEARN: UsersPage ส่ง promised searchParams เข้า UsersContent บน server ตรวจ requireActiveUser และ canReadUsers ก่อนสร้าง URLSearchParams เรียก listUsers ผล result ใช้เฉพาะ local render ตารางและ metadata ไม่เขียนข้อมูล.
// LEARN: บัญชี USER ที่ยัง ACTIVE ได้ JSX ไม่มีสิทธิ์ใน Shell โดยไม่อ่านรายชื่อ ถ้าไม่มีบัญชี requireActiveUser จะ redirect /login ไม่ใช่คืน JSX แจ้งสิทธิ์.
async function UsersContent({ searchParams }: UsersPageProps) {
  // LEARN: ตรวจบัญชีและสิทธิ์บน server ของหน้านี้เอง เพราะผู้ใช้เปิด URL ตรงได้แม้ sidebar จะซ่อนเมนูไว้.
  await connection();
  const user = await requireActiveUser();
  if (!canReadUsers(user)) {
    return (
      <WorkspaceShell user={user} activeSection="users">
        <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="text-2xl">ไม่มีสิทธิ์เข้าถึง</h1>
          <p className="text-muted-foreground">เฉพาะผู้ดูแลระบบสูงสุดเท่านั้นที่สามารถดูรายชื่อผู้ใช้ได้</p>
          <Button nativeButton={false} render={<Link href="/dashboard" />} variant="outline">กลับไปภาพรวม</Button>
        </div>
      </WorkspaceShell>
    );
  }

  // LEARN: await searchParams แล้วใช้ append เก็บค่าซ้ำไว้ให้ service ปฏิเสธ ไม่เลือกค่าใดค่าหนึ่งจนข้อมูลผิดรูปแบบหายไป.
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      params.append(key, entry);
    }
  }

  let result: UserListResult | undefined;
  let message: string | undefined;
  try {
    // LEARN: Server Component เรียก listUsers โดยตรง ไม่ต้องยิง HTTP กลับหา API ของตัวเอง และ service ยังตรวจสิทธิ์ซ้ำที่ขอบเขตข้อมูล.
    result = await listUsers(params);
    // LEARN: error จาก listUsers แยกเป็น 401 ที่ redirect /login, domain error อื่นเป็น message สำหรับ alert และ error ทั่วไปที่ log เฉพาะ metadata แล้วแสดงข้อความกลาง ไม่ส่ง stack หรือ query ให้ browser.
  } catch (error) {
    if (error instanceof UserDirectoryError) {
      if (error.status === 401) redirect("/login");
      message = error.message;
    } else {
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(), severity: "error",
        operation: "identity.users.list", requestId: crypto.randomUUID(), code: "INTERNAL_ERROR",
      }));
      message = "ไม่สามารถโหลดรายชื่อผู้ใช้ได้ กรุณาลองอีกครั้ง";
    }
  }

  // LEARN: UserDirectoryView เป็นผู้สร้าง pageHref จาก query ที่ตรวจสำเร็จแล้ว โดยคง q/role/status/pageSize ส่วนฟอร์ม GET ส่ง page=1 เพื่อเริ่มค้นหาใหม่.
  return (
    <WorkspaceShell user={user} activeSection="users">
      {/* LEARN: browser submit form GET ใน UserDirectoryView ส่ง q/role/status พร้อม page=1/pageSize กลับ route นี้ ไม่มี mutation ส่วนล้างค้นหาไป URL ไม่มี query. */}
      {message ? (
        <div role="alert" className="mx-auto my-8 max-w-6xl space-y-3 rounded-lg border border-border bg-card p-6">
          <h1 className="text-2xl">User Management</h1>
          <p>{message}</p>
          <Link href="/dashboard/users" className="text-sm underline underline-offset-4">โหลดรายชื่อใหม่</Link>
        </div>
      ) : null}
      {/* LEARN: UsersTable map DTO แต่ละรายการเป็น TableRow JSX ใช้ชื่อสำรองและ label maps โดยไม่บันทึกข้อมูล ไม่ส่ง credential หรือ repository เข้า client. */}
      {result ? <UserDirectoryView result={result} /> : null}
    </WorkspaceShell>
  );
}
