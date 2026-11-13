"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { auth, googleSignInEnabled, signIn, signOut } from "@/auth";
import { credentialsSchema } from "@/lib/auth/credentials";

// LEARN: Next เรียก Server Actions ในไฟล์นี้จาก form ของ page.tsx/credentials-form.tsx และ src/components/layout/workspace-shell.tsx. ข้อมูลเข้าเป็น FormData หรือไม่มี argument -> src/auth.ts signIn/signOut -> redirect ให้ browser ไปหน้าปลายทาง.
// LEARN: "use server" ทำให้ exported async functions เป็นงานบน server ไม่ใช่โค้ดตรวจรหัสผ่านใน browser. การเรียก signIn ภายในนี้ไม่จำเป็นต้องยิง HTTP ผ่าน src/app/api/auth/[...nextauth]/route.ts เอง.
// LEARN: CredentialsForm ได้ function reference นี้ผ่าน LoginPage. ตอน submit Next ส่ง FormData จากช่อง name="email"/"password" ให้ signInWithCredentials; safeParse ตรวจชนิด/normalize email แล้วตรวจเพดาน bcrypt เป็น byte ไม่ใช่จำนวนตัวอักษร.
// LEARN: input ไม่ผ่านส่ง redirect ไป /login?error=credentials. ผ่านแล้ว signIn("credentials") เรียก authorizeCredentials ใน src/lib/auth/credentials.ts และ callbacks ใน src/auth.ts; สำเร็จให้ Auth.js จัด session cookie และ redirect /dashboard ไม่คืน user/password ให้ฟอร์ม.
export async function signInWithCredentials(formData: FormData) {
  const credentials = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (
    !credentials.success ||
    Buffer.byteLength(credentials.data.password, "utf8") > 72
  ) {
    redirect("/login?error=credentials");
  }

  try {
    await signIn("credentials", {
      email: credentials.data.email,
      password: credentials.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    // LEARN: AuthError กลายเป็นรหัส error กลางใน URL ให้ LoginError แสดงข้อความไม่แยกว่ามีบัญชีหรือไม่. redirect ของ Next ใช้การ throw เป็น control flow จึงต้อง throw error อื่นต่อ ไม่กลืน redirect หรือแปลงข้อผิดพลาดทุกชนิดเป็น login ล้มเหลว.
    if (error instanceof AuthError) {
      redirect("/login?error=credentials");
    }
    throw error;
  }
}

// LEARN: form ใน src/app/login/page.tsx ให้ Next เรียก signInWithGoogle โดยไม่ใช้ข้อมูลช่อง email/password. ตรวจ googleSignInEnabled บน server อีกครั้ง แล้ว signIn("google") เริ่ม OAuth ของ Auth.js ซึ่งกลับมาผ่าน auth route/callbacks ก่อนอนุญาตเข้าหน้า dashboard.
// LEARN: ไม่มี config ส่ง google-unavailable; AuthError ส่ง google ให้ LoginError อ่านจาก URL. error อื่นถูกโยนต่อเพื่อรักษา redirect control flow และไม่ซ่อนปัญหาที่ไม่ใช่ AuthError.
export async function signInWithGoogle() {
  if (!googleSignInEnabled) redirect("/login?error=google-unavailable");

  try {
    await signIn("google", { redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=google");
    }
    throw error;
  }
}

// LEARN: form ส่วนท้ายของ src/components/layout/workspace-shell.tsx ให้ Next เรียก signOutOfWorkspace โดยไม่รับ userId จาก browser. auth() อ่าน session ปัจจุบันบน server; ไม่มี session.user.id ก็ redirect /login ทันที.
// LEARN: เมื่อมี session เรียก signOut ของ src/auth.ts ให้ Auth.js จัดการยกเลิก session cookie ของ JWT strategy แล้ว redirect /login ไม่ลบ User หรืออีเมลที่ localStorage จำไว้ และไม่ได้ส่งคำสั่งเพิกถอน JWT ทุกอุปกรณ์.
export async function signOutOfWorkspace() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  await signOut({ redirectTo: "/login" });
}
