// LEARN: Next route /dashboard/users ส่ง URL searchParams ให้ Server Component นี้ ตรวจบัญชีและเรียก bound listUsers จาก users-server.ts โดยตรง แล้วแปลง UserListResult เป็นตาราง/ลิงก์ใน WorkspaceShell ส่ง renderer/browser ไม่ผ่าน fetch API.
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireActiveUser } from "@/lib/auth/current-user";
import { canReadUsers, UserDirectoryError, type UserListResult } from "@/modules/identity/users";
import { listUsers } from "@/modules/identity/users-server";
import UsersLoading from "./loading";

// LEARN: UsersPageProps เป็น TypeScript contract ของ props จาก Next searchParams เป็น Promise ของค่า URL แบบ string/string[]/undefined ไม่ใช่ Query ที่ผ่าน validation หรือผล MySQL.
type UsersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// LEARN: statusLabels/roleLabels แปลง enum จาก DTO เป็นข้อความใน cell ของตารางเท่านั้น ไม่ได้กำหนด permission หรือเปลี่ยน role/status ที่เก็บในฐานข้อมูล.
const statusLabels = { PENDING: "รออนุมัติ", ACTIVE: "ใช้งานอยู่", DISABLED: "ระงับการใช้งาน" };
const roleLabels = { SUPER_ADMIN: "ผู้ดูแลระบบสูงสุด", USER: "ผู้ใช้งาน" };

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

  // LEARN: ลิงก์เปลี่ยนหน้าคง q และ pageSize ไว้ ส่วนฟอร์ม GET ด้านล่างส่ง page=1 เพื่อเริ่มค้นหาใหม่จากหน้าแรก.
  // LEARN: JSX Link ด้านล่างเรียก pageHref ด้วยเลขหน้าก่อน/ถัดไป อ่าน q จาก params ที่ตรวจสำเร็จแล้วและ pageSize จาก result คืน string URL ให้ href ไม่ query DB เอง ใช้เฉพาะ branch ที่มี result.
  function pageHref(page: number) {
    const query = new URLSearchParams({ q: params.get("q")?.trim() ?? "", page: String(page), pageSize: String(result!.pageSize) });
    return `/dashboard/users?${query}`;
  }

  const lastPage = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  return (
    <WorkspaceShell user={user} activeSection="users">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl">ผู้ใช้งาน</h1>
          <p className="text-sm text-muted-foreground">รายชื่อบัญชี Workspace ทุกสถานะ สำหรับดูข้อมูลเท่านั้น</p>
        </div>
        {/* LEARN: browser submit form GET ส่ง q จาก Input พร้อม page=1/pageSize กลับ URL /dashboard/users ให้ Next เรียก UsersPage ใหม่ เป็น native form ไม่ใช่ inline onSubmit หรือ mutation ส่วนล้างค้นหาไป URL ไม่มี query. */}
        <form action="/dashboard/users" method="get" className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-0 flex-1 gap-2 sm:max-w-md">
            <Label htmlFor="user-search">ค้นหาชื่อหรืออีเมล</Label>
            <Input id="user-search" name="q" defaultValue={result ? params.get("q")?.trim() ?? "" : ""} maxLength={100} className="h-10" />
          </div>
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="pageSize" value={result?.pageSize ?? 20} />
          <Button type="submit" size="lg" className="h-10">ค้นหา</Button>
          <Button nativeButton={false} render={<Link href="/dashboard/users" />} variant="outline" size="lg" className="h-10">ล้างการค้นหา</Button>
        </form>
        {message ? (
          <div role="alert" className="space-y-3 rounded-lg border border-border p-6">
            <p>{message}</p>
            <Link href="/dashboard/users" className="text-sm underline underline-offset-4">โหลดรายชื่อใหม่</Link>
          </div>
        ) : null}
        {result ? (
          <>
            <div className="min-w-0 rounded-lg border border-border p-2">
              <Table>
                <TableCaption>รายชื่อผู้ใช้งานทั้งหมด {result.total.toLocaleString("th-TH")} บัญชี</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">ชื่อ</TableHead><TableHead scope="col">อีเมล</TableHead>
                    <TableHead scope="col">บทบาทบัญชี</TableHead><TableHead scope="col">สถานะบัญชี</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* LEARN: map รับ UserListItem แต่ละรายการจาก local result.items แล้วคืน TableRow JSX ให้ TableBody ชื่อว่างใช้ข้อความแทน role/status ผ่าน label maps เพื่อแสดงผล ไม่ยกระดับสิทธิ์หรือบันทึกข้อมูล. */}
                  {result.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.name || "ไม่ระบุชื่อ"}</TableCell><TableCell>{item.email}</TableCell>
                      <TableCell>{roleLabels[item.role]}</TableCell><TableCell>{statusLabels[item.status]}</TableCell>
                    </TableRow>
                  ))}
                  {!result.items.length ? (
                    <TableRow><TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                      {result.page > lastPage ? "ไม่มีข้อมูลในหน้านี้ กรุณากลับไปหน้าก่อนหน้า" : "ไม่พบผู้ใช้งานที่ตรงกับการค้นหา"}
                    </TableCell></TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
            <nav aria-label="หน้ารายชื่อผู้ใช้" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">หน้า {result.page.toLocaleString("th-TH")} จาก {lastPage.toLocaleString("th-TH")}</p>
              <div className="flex gap-2">
                {result.page > 1 ? <Button nativeButton={false} render={<Link href={pageHref(Math.min(result.page - 1, lastPage))} />} variant="outline" size="lg">หน้าก่อนหน้า</Button> : <Button disabled variant="outline" size="lg">หน้าก่อนหน้า</Button>}
                {result.page < lastPage && result.page < 1000 ? <Button nativeButton={false} render={<Link href={pageHref(result.page + 1)} />} variant="outline" size="lg">หน้าถัดไป</Button> : <Button disabled variant="outline" size="lg">หน้าถัดไป</Button>}
              </div>
            </nav>
          </>
        ) : null}
      </div>
    </WorkspaceShell>
  );
}
