import { Suspense } from "react";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { googleSignInEnabled } from "@/auth";
import { LoginError } from "@/app/login/login-error";
import {
  signInWithCredentials,
  signInWithGoogle,
} from "@/app/login/actions";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.33 2.98-7.37Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.4l-3.24-2.52c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.59-4.13H3.06v2.6A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 13.91a6.01 6.01 0 0 1 0-3.82v-2.6H3.06a10 10 0 0 0 0 9.02l3.35-2.6Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.96c1.47 0 2.79.5 3.82 1.5l2.86-2.86C16.96 2.97 14.7 2 12 2a10 10 0 0 0-8.94 5.49l3.35 2.6C7.2 7.72 9.4 5.96 12 5.96Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-background md:grid-cols-2">
      <section
        aria-label="Office Workspace"
        className="bh-surface relative flex min-h-[18rem] flex-col justify-between p-7 sm:p-10 md:min-h-screen md:p-14"
      >
        <div aria-hidden="true" className="bh-cosmos" />
        <div className="bh-content flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl border border-white/20 bg-white/10 text-sm font-semibold tracking-wide text-white">
            KW
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-white">
              KW Thailand
            </p>
            <p className="text-xs text-white/60">Office Workspace</p>
          </div>
        </div>

        <div className="bh-content max-w-xl py-10 md:py-0">
          <p className="bh-eyebrow mb-5">A focused place to work</p>
          <h2 className="bh-display text-4xl text-white sm:text-5xl md:text-6xl">
            One workspace.
            <br />
            Clear focus.
          </h2>
          <p className="mt-6 max-w-md text-sm leading-7 text-white/70 sm:text-base">
            พื้นที่ทำงานภายในสำหรับทีม KW Thailand รวมการเข้าถึงเครื่องมือและข้อมูลที่จำเป็นไว้ในที่เดียว
          </p>
        </div>

        <div className="bh-content flex items-center gap-2 text-xs text-white/55">
          <ShieldCheck aria-hidden="true" className="size-4" />
          <span>ระบบสำหรับพนักงานที่ได้รับอนุมัติเท่านั้น</span>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-18rem)] items-center justify-center px-5 py-12 sm:px-10 md:min-h-screen md:px-12">
        <div className="w-full max-w-md">
          <div className="mb-8 md:hidden">
            <p className="text-sm font-semibold">KW Thailand</p>
            <p className="text-xs text-muted-foreground">Office Workspace</p>
          </div>

          <div className="mb-8">
            <p className="overline text-muted-foreground">Staff access</p>
            <h1 className="mt-3 text-3xl">เข้าสู่ระบบ</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              ลงชื่อเข้าใช้ด้วยบัญชีพนักงานที่ได้รับอนุมัติ
            </p>
          </div>

          <Suspense fallback={null}>
            <LoginError />
          </Suspense>

          <form action={signInWithCredentials} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">อีเมลบริษัท</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={320}
                placeholder="name@company.com"
                className="h-11 bg-card px-3"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="password">รหัสผ่าน</Label>
                <LockKeyhole
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={1024}
                className="h-11 bg-card px-3"
              />
            </div>

            <Button type="submit" className="h-11 w-full justify-between px-4">
              <span>เข้าสู่ระบบด้วยอีเมล</span>
              <ArrowRight aria-hidden="true" />
            </Button>
          </form>

          <div className="my-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">หรือ</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form action={signInWithGoogle}>
            <Button
              type="submit"
              variant="outline"
              disabled={!googleSignInEnabled}
              className="h-11 w-full gap-3 bg-card"
            >
              <GoogleMark />
              <span>เข้าสู่ระบบด้วย Google</span>
            </Button>
          </form>

          {!googleSignInEnabled ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Google Sign-In ยังไม่พร้อมใช้งาน
            </p>
          ) : null}

          <p className="mt-8 text-center text-xs leading-6 text-muted-foreground">
            ไม่มีบัญชีหรือเข้าใช้งานไม่ได้? โปรดติดต่อผู้ดูแลระบบ
            <br />
            ไม่มีการเปิดสมัครสมาชิกด้วยตนเอง
          </p>
        </div>
      </section>
    </main>
  );
}
