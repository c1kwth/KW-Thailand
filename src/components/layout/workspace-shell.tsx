// LEARN: DashboardContent และ UsersContent ในหน้า dashboard ส่ง safe user/activeSection/children มาให้ Server Component นี้ประกอบ sidebar/header/เนื้อหา แล้วส่ง JSX ผ่าน Sidebar client primitives ให้ browser ใช้เมนู ไม่ query auth เอง.
import Link from "next/link";
import { BriefcaseBusiness, ContactRound, LayoutDashboard, LogOut, MonitorCog, UserRound, Users } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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
import { signOutOfWorkspace } from "@/app/login/actions";
import { canReadUsers, type UserListItem } from "@/modules/identity/users";

// LEARN: map ตัวแปรของ Sidebar ไปหา workspace tokens เดิม เพื่อให้ความกว้างใช้กติกาเดียวกันทุกหน้าที่ใช้กรอบนี้.
const sidebarStyle = {
  "--sidebar-width": "var(--workspace-sidebar-width)",
  "--sidebar-width-icon": "var(--workspace-sidebar-collapsed)",
} as CSSProperties;

// LEARN: navigationRowClassName เป็น string utilities ให้ SidebarMenuButton ใช้ data-active ที่ได้จาก activeSection กำหนดสีตาม tokens ไม่ได้คำนวณสิทธิ์จาก class หรือสร้าง palette ใหม่.
const navigationRowClassName =
  "h-10 gap-3 rounded-lg px-3 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center data-active:bg-sidebar-primary! data-active:text-sidebar-primary-foreground!";

const moduleNavigation = [
  { section: "it-access", title: "IT Access", href: "/dashboard/it-access", icon: MonitorCog },
  { section: "agents", title: "KW Agent", href: "/dashboard/agents", icon: ContactRound },
  { section: "hr", title: "HR", href: "/dashboard/hr", icon: BriefcaseBusiness },
] as const;

// LEARN: WorkspaceShell รับ user:UserListItem, activeSection และ children:ReactNode จากหน้า server เพื่อสร้างกรอบร่วม ไม่ query auth หรือข้อมูลโมดูลเอง.
export function WorkspaceShell({
  user,
  activeSection,
  children,
  navigation,
  workspaceLabel = "Office Workspace",
  headerContent,
}: {
  user: UserListItem;
  activeSection: "dashboard" | "users" | "it-access" | "agents" | "hr";
  children: ReactNode;
  navigation?: ReactNode;
  workspaceLabel?: string;
  headerContent?: ReactNode;
}) {
  // LEARN: Shell รับ UserListItem ที่เลือกฟิลด์ไว้แล้วเพื่อแสดงบัญชี และรับ children จากหน้า ไม่ได้เป็นด่านตรวจสิทธิ์ข้อมูล.
  const title = activeSection === "dashboard"
    ? "ภาพรวม"
    : activeSection === "users"
      ? "ผู้ใช้งาน"
      : moduleNavigation.find((item) => item.section === activeSection)!.title;
  // LEARN: accountName เลือกชื่อที่ trim แล้วหรือ email จาก safe user ที่ caller ส่งมาเพื่อแสดงใน footer/title เป็น string สำหรับ UI ไม่ใช่ session token หรือ identity lookup.
  const accountName = user.name?.trim() || user.email;

  return (
    <SidebarProvider style={sidebarStyle}>
      <Sidebar collapsible="icon">
        <SidebarHeader className="min-h-(--workspace-header-height) flex-row items-center justify-between gap-0 border-b border-sidebar-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex size-10 shrink-0 items-center justify-center font-latin text-xl font-semibold tracking-tighter"
              aria-label="KW Thailand"
            >
              KW
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate font-latin text-sm font-semibold">
                KW Thailand
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {workspaceLabel}
              </p>
            </div>
          </div>
          <SidebarTrigger
            aria-label="ปิดเมนูนำทาง"
            className="ml-auto size-10 md:hidden"
            title="ปิดเมนูนำทาง"
          />
        </SidebarHeader>
        <SidebarContent>
          {navigation ?? <nav aria-label="เมนูหลัก" className="space-y-2 py-4">
            <SidebarGroup className="px-4 py-0">
              <SidebarGroupLabel className="mb-1 px-3 font-latin text-xs">
                Workspace
              </SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    aria-current={activeSection === "dashboard" ? "page" : undefined}
                    isActive={activeSection === "dashboard"}
                    aria-label="ภาพรวม"
                    tooltip="ภาพรวม"
                    render={<Link href="/dashboard" />}
                    className={navigationRowClassName}
                  >
                    <LayoutDashboard aria-hidden="true" />
                    <span className="group-data-[collapsible=icon]:sr-only">
                      ภาพรวม
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
            <SidebarGroup className="px-4 py-0">
              <SidebarGroupLabel className="mb-1 px-3">โมดูล</SidebarGroupLabel>
              <SidebarMenu>
                {moduleNavigation.map((item) => (
                  <SidebarMenuItem key={item.section}>
                    <SidebarMenuButton
                      aria-current={activeSection === item.section ? "page" : undefined}
                      isActive={activeSection === item.section}
                      aria-label={item.title}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                      className={navigationRowClassName}
                    >
                      <item.icon aria-hidden="true" />
                      <span className="group-data-[collapsible=icon]:sr-only">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
            {/* LEARN: ซ่อนลิงก์ช่วยให้เมนูตรงกับสิทธิ์เท่านั้น หน้า users และ service ยังต้องตรวจบน server เพื่อกันการเปิด URL เอง. */}
            {canReadUsers(user) ? (
              <SidebarGroup className="px-4 py-0">
                <SidebarGroupLabel className="mb-1 px-3">
                  การจัดการระบบ
                </SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      aria-current={activeSection === "users" ? "page" : undefined}
                      isActive={activeSection === "users"}
                      aria-label="ผู้ใช้งาน"
                      tooltip="ผู้ใช้งาน"
                      render={<Link href="/dashboard/users" />}
                      className={navigationRowClassName}
                    >
                      <Users aria-hidden="true" />
                      <span className="group-data-[collapsible=icon]:sr-only">
                        ผู้ใช้งาน
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            ) : null}
          </nav>}
        </SidebarContent>
        <SidebarFooter className="gap-3 border-t border-sidebar-border p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground"
              title={accountName}
            >
              <UserRound aria-hidden="true" className="size-4" />
              <span className="sr-only">{accountName}</span>
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-medium" title={accountName}>
                {accountName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.role === "SUPER_ADMIN" ? "ผู้ดูแลระบบ" : "ผู้ใช้งาน"}
              </p>
            </div>
          </div>
          {/* LEARN: รวมข้อมูลบัญชีกับ action ออกจากระบบไว้ใน footer จุดเดียว ทุกหน้าที่ใช้ Shell จึงไม่ต้องสร้างชุดนี้ซ้ำ. */}
          {/* LEARN: action รับ function reference signOutOfWorkspace จาก src/app/login/actions.ts ไม่เรียกตอน render browser submit แล้ว Next ส่งงานไป Server Action เดิมเพื่อออกจากระบบ ไม่ใช่ handler ที่ Shell สร้างหรือ query auth เอง. */}
          <form action={signOutOfWorkspace}>
            <Button
              type="submit"
              variant="ghost"
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
              className="h-10 w-full justify-start gap-3 px-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
            >
              <LogOut aria-hidden="true" />
              <span className="group-data-[collapsible=icon]:sr-only">
                ออกจากระบบ
              </span>
            </Button>
          </form>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="flex h-(--workspace-header-height) shrink-0 items-center gap-3 border-b bg-background px-4 sm:px-6">
          <SidebarTrigger aria-label="เปิดหรือยุบเมนูนำทาง" className="size-10" />
          {headerContent ?? <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="hidden truncate text-sm text-muted-foreground sm:inline">Office Workspace</span>
            <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">/</span>
            <p className="truncate text-sm font-semibold">{title}</p>
          </div>}
        </header>
        <div className="min-w-0 flex-1 bg-background">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
