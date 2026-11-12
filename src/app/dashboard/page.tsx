import Link from "next/link";
import { connection } from "next/server";
import { CircleCheck, Building2, LayoutDashboard, LogOut } from "lucide-react";
import { Suspense, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { requireActiveUser } from "@/lib/auth/current-user";
import { signOutOfWorkspace } from "@/app/login/actions";

const sidebarStyle = {
  "--sidebar-width": "var(--workspace-sidebar-width)",
  "--sidebar-width-icon": "var(--workspace-sidebar-collapsed)",
} as CSSProperties;

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}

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

async function DashboardContent() {
  await connection();
  const user = await requireActiveUser();

  return (
    <SidebarProvider style={sidebarStyle}>
      <Sidebar collapsible="icon">
        <SidebarHeader className="min-h-(--workspace-header-height) flex-row items-center justify-between border-b border-sidebar-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <Building2 aria-hidden="true" className="size-4" />
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-semibold">KW Thailand</p>
              <p className="truncate text-xs text-muted-foreground">
                Office Workspace
              </p>
            </div>
          </div>
          <SidebarTrigger
            aria-label="ปิดเมนูนำทาง"
            className="ml-auto md:hidden"
            title="ปิดเมนูนำทาง"
          />
        </SidebarHeader>
        <SidebarContent>
          <nav aria-label="เมนูหลัก">
            <SidebarGroup className="px-3 py-4">
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    aria-current="page"
                    isActive
                    render={<Link href="/dashboard" />}
                    size="lg"
                  >
                    <LayoutDashboard aria-hidden="true" />
                    <span>ภาพรวม</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </nav>
        </SidebarContent>
      </Sidebar>

      <SidebarInset className="min-w-0">
        <header className="flex h-(--workspace-header-height) shrink-0 items-center gap-3 border-b bg-background px-4 sm:px-6">
          <SidebarTrigger aria-label="เปิดหรือยุบเมนูนำทาง" />
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="hidden truncate text-sm text-muted-foreground sm:inline">
              Office Workspace
            </span>
            <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">
              /
            </span>
            <p className="truncate text-sm font-semibold">ภาพรวม</p>
          </div>
          <form action={signOutOfWorkspace}>
            <Button type="submit" variant="outline" size="lg" className="h-10 gap-2">
              <LogOut aria-hidden="true" />
              <span>ออกจากระบบ</span>
            </Button>
          </form>
        </header>

        <div className="min-w-0 flex-1 bg-background">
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
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
