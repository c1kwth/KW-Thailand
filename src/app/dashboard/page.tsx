// LEARN: Next route /dashboard เรียกไฟล์นี้บน server DashboardContent อ่านบัญชีผ่าน src/lib/auth/current-user.ts แล้วส่ง user และ JSX เนื้อหาให้ WorkspaceShell เพื่อ render กลับ browser.
import { connection } from "next/server";
import { CircleCheck } from "lucide-react";
import { Suspense } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { requireActiveUser } from "@/lib/auth/current-user";

// LEARN: DashboardPage ไม่มี input จากฟอร์ม คืน JSX Suspense ให้ React โดยใช้ DashboardLoading เป็น fallback และ DashboardContent เป็นงาน async ยังไม่ได้คืนข้อมูล user จากตัว wrapper นี้.
export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}

// LEARN: Suspense ใน DashboardPage ให้ React เรียก DashboardLoading ระหว่างรอ Content ผลเป็น JSX ข้อความรอเท่านั้น ไม่เรียก auth และไม่ใช่หลักฐานว่าเข้าถึงข้อมูลได้.
function DashboardLoading() {
  return (
    <main
      aria-busy="true"
      className="grid min-h-screen place-items-center bg-background px-5"
    >
      <p className="text-sm text-muted-foreground">กำลังตรวจสอบบัญชี…</p>
    </main>
  );
}

// LEARN: React render DashboardContent จาก wrapper โดยไม่มี props รอ connection แล้ว requireActiveUser อ่าน safe user หรือ redirect /login ผลสำเร็จคืน JSX ที่ส่ง user/activeSection/children ให้ WorkspaceShell ไม่ส่ง session ดิบ.
async function DashboardContent() {
  // LEARN: connection รอ request จริง แล้ว requireActiveUser ตรวจบัญชีก่อนสร้าง UI ของหน้านี้ ไม่ใช่ middleware ที่คุ้มครองทุก route.
  await connection();
  const user = await requireActiveUser();

  return (
    // LEARN: WorkspaceShell ใช้กรอบเมนูร่วมกัน แต่เนื้อหาและการตรวจสิทธิ์ยังเป็นหน้าที่ของแต่ละหน้า.
    <WorkspaceShell user={user} activeSection="dashboard">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:grid-cols-12 xl:items-start">
        <section
          aria-labelledby="welcome-heading"
          className="bh-surface rounded-2xl border border-border p-6 sm:p-8 lg:p-10 xl:col-span-8"
        >
          <div aria-hidden="true" className="bh-cosmos bh-fade-bottom" />
          <div className="bh-content max-w-2xl">
            <p className="bh-eyebrow">Office Workspace</p>
            <h1 id="welcome-heading" className="mt-4 text-3xl sm:text-4xl">
              ยินดีต้อนรับ{user.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 opacity-80 sm:text-base">
              บัญชีของคุณพร้อมใช้งานใน Office Workspace
            </p>
          </div>
        </section>

        <section
          aria-labelledby="account-summary-heading"
          className="xl:col-span-4"
        >
          <Card>
            <CardHeader>
              <p className="overline text-muted-foreground">บัญชีของฉัน</p>
              <h2
                id="account-summary-heading"
                className="font-heading text-lg font-semibold leading-snug"
              >
                ข้อมูลบัญชี
              </h2>
            </CardHeader>
            <CardContent className="pb-5">
              <dl className="grid gap-5 sm:grid-cols-2">
                {user.name ? (
                  <div className="min-w-0">
                    <dt className="text-sm text-muted-foreground">ชื่อ</dt>
                    <dd className="mt-1 break-words font-medium">{user.name}</dd>
                  </div>
                ) : null}
                <div className="min-w-0">
                  <dt className="text-sm text-muted-foreground">อีเมล</dt>
                  <dd className="mt-1 break-all font-medium">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">บทบาทบัญชี</dt>
                  <dd className="mt-1 font-medium">{user.role}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">สถานะบัญชี</dt>
                  <dd className="mt-1.5">
                    <span className="inline-flex items-center gap-2 rounded-full bg-success/10 px-2.5 py-1 text-sm font-medium text-success">
                      <CircleCheck aria-hidden="true" className="size-4" />
                      {user.status === "ACTIVE" ? "ใช้งานอยู่" : user.status}
                    </span>
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </section>
      </div>
    </WorkspaceShell>
  );
}
