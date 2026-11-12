import { Suspense } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireActiveUser } from "@/lib/auth/current-user";
import { signOutOfWorkspace } from "@/app/login/actions";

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
  const user = await requireActiveUser();

  return (
    <main className="min-h-screen bg-background">
      <header className="flex h-16 items-center justify-between border-b bg-card px-5 sm:px-8">
        <div>
          <p className="text-sm font-semibold">KW Thailand</p>
          <p className="text-xs text-muted-foreground">Office Workspace</p>
        </div>
        <form action={signOutOfWorkspace}>
          <Button type="submit" variant="outline" className="h-10 gap-2">
            <LogOut aria-hidden="true" />
            <span>ออกจากระบบ</span>
          </Button>
        </form>
      </header>

      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <ShieldCheck aria-hidden="true" className="size-5" />
          </div>
          <p className="overline text-muted-foreground">Workspace Core</p>
          <h1 className="mt-2">ยินดีต้อนรับ{user.name ? `, ${user.name}` : ""}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{user.email}</p>
          <p className="mt-6 border-t pt-5 text-sm leading-6 text-muted-foreground">
            เข้าสู่ระบบสำเร็จ บัญชีของคุณมีสิทธิ์ระดับ {user.role}.
          </p>
        </div>
      </section>
    </main>
  );
}
