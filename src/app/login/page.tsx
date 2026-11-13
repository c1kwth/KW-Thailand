import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CredentialsForm } from "@/app/login/credentials-form";
import { googleSignInEnabled } from "@/auth";
import { LoginError } from "@/app/login/login-error";
import {
  signInWithCredentials,
  signInWithGoogle,
} from "@/app/login/actions";

// LEARN: เส้นทาง /login ทำให้ Next router เรียก LoginPage บน server. ไฟล์นี้นำ actions.ts และสถานะ Google จาก src/auth.ts มาสร้าง JSX ส่งให้ Next render เป็นหน้า login.
// LEARN: ข้อมูลบัญชียังไม่เข้ามาที่หน้านี้. CredentialsForm ฝั่ง browser เป็นผู้รับการพิมพ์ ส่วน Server Action เป็นปลายทางของ FormData เมื่อ submit.
// LEARN: GoogleMark ถูก LoginPage เรียกผ่าน <GoogleMark /> โดยไม่รับข้อมูล คืน SVG JSX สำหรับตกแต่งปุ่มเท่านั้น ไม่เรียก Google API หรือเปลี่ยนสถานะบัญชี.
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

// LEARN: LoginPage ไม่รับ credentials เป็น parameter และไม่ตรวจรหัสผ่าน. อ่าน googleSignInEnabled เพื่อสร้างปุ่ม แล้วส่ง function reference signInWithCredentials ไปให้ CredentialsForm ไม่ได้เรียก action ระหว่าง render.
export default function LoginPage() {
  // LEARN: LoginPage เป็น Server Component จัดหน้าหลัก ส่วน CredentialsForm รับผิดชอบการโต้ตอบใน browser.
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md gap-8 py-8 shadow-sm sm:py-10">
        <CardHeader className="gap-7 px-6 text-center sm:px-10">
          <div className="space-y-2">
            <p className="font-latin text-4xl font-semibold tracking-tighter">
              KW
              <span className="ml-1 align-top text-sm font-medium tracking-normal">
                th
              </span>
            </p>
            <p className="font-latin text-xs font-medium tracking-wide text-muted-foreground">
              KW Thailand
            </p>
          </div>

          <div>
            <h1 className="text-2xl">เข้าสู่ Office Workspace</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              ใช้บัญชีพนักงานเพื่อเข้าใช้งาน
            </p>
          </div>
        </CardHeader>
        <CardContent className="px-6 sm:px-10">
          {/* LEARN: Suspense ครอบ LoginError ซึ่งอ่าน query ของ URL ใน browser โดยไม่บังคับให้ทั้งหน้าเป็น Client Component. */}
          <Suspense fallback={null}>
            <LoginError />
          </Suspense>

          {/* LEARN: server อ่านการตั้งค่า Google แล้วส่งเพียงสถานะเปิดใช้และ action ให้ UI ไม่ส่งค่าลับของ provider. */}
          <form action={signInWithGoogle}>
            <Button
              type="submit"
              variant="outline"
              disabled={!googleSignInEnabled}
              aria-describedby={!googleSignInEnabled ? "google-config-hint" : undefined}
              className="h-11 w-full gap-3"
            >
              <GoogleMark />
              <span>เข้าสู่ระบบด้วย Google</span>
            </Button>
          </form>

          {!googleSignInEnabled ? (
            <p
              id="google-config-hint"
              className="mt-2 text-center text-xs text-muted-foreground"
            >
              ยังไม่ได้ตั้งค่า Google Sign-In โปรดใช้อีเมลและรหัสผ่าน
            </p>
          ) : null}

          <div className="my-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">หรือใช้อีเมล</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* LEARN: prop นี้ส่งตัวอ้างอิง Server Action ที่มีอยู่ ไม่ใช่ข้อมูลบัญชี ฟอร์มจึงเรียกงานยืนยันตัวตนฝั่ง server ได้. */}
          <CredentialsForm signInAction={signInWithCredentials} />

          <p className="mt-7 border-t border-border pt-5 text-center text-xs leading-6 text-muted-foreground">
            สำหรับพนักงานที่ได้รับอนุมัติเท่านั้น
            <br />
            หากเข้าใช้งานไม่ได้ โปรดติดต่อผู้ดูแลระบบ
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
