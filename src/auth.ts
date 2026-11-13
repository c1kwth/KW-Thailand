import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import NextAuth from "next-auth";
import { authorizeCredentials } from "@/lib/auth/credentials";
import { prisma } from "@/lib/prisma";

// LEARN: ไฟล์ server-only นี้ประกอบ config ให้ NextAuth ไม่ใช่ HTTP endpoint. actions.ts ใช้ signIn/signOut/auth; current-user.ts ใช้ auth; api/auth/[...nextauth]/route.ts นำ handlers ไปผูก GET/POST.
// LEARN: googleSignInEnabled เป็น boolean จากการมี env ทั้งสอง ส่งให้ src/app/login/page.tsx และ actions.ts ตัดสินใจเปิดใช้ Google. ไม่ส่ง client secret เข้า Client Component; PrismaAdapter ใช้ prisma จัดการข้อมูลบัญชีบน server.
export const googleSignInEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

// LEARN: NextAuth ใช้ providers เป็นทะเบียนวิธี login. credentials.authorize เป็น function reference authorizeCredentials ไม่ใช่ผลการตรวจรหัสผ่านตอนโหลดไฟล์; Auth.js จะเรียกเมื่อรับ credentials จริง ส่วน Google ถูกเพิ่มเฉพาะเมื่อมี config.
const providers = [
  Credentials({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    authorize: authorizeCredentials,
  }),
  ...(googleSignInEnabled
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID!,
          clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          allowDangerousEmailAccountLinking: false,
        }),
      ]
    : []),
];

const prismaAdapter = PrismaAdapter(prisma);

// LEARN: NextAuth รับ config object แล้วคืน function/object ให้ผู้ใช้ตามเส้นทางด้านบน. session.strategy="jwt" เก็บสถานะ session ด้วย JWT ใน cookie ไม่ได้ใช้แถว Session ใน MySQL เป็นแหล่ง session แม้ Prisma schema จะมี model นี้.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: {
    ...prismaAdapter,
    // LEARN: Auth.js เรียก adapter.createUser ถ้ากระบวนการ provider ต้องสร้างผู้ใช้ใหม่. override นี้ไม่รับข้อมูลไปบันทึก แต่ throw เพื่อห้ามสมัครเอง; ไม่ได้เปลี่ยน flow ผู้ดูแลสร้างบัญชีที่อยู่นอก adapter.
    async createUser() {
      throw new Error("Self-service account creation is disabled.");
    },
  },
  providers,
  secret: process.env.AUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
    updateAge: 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    // LEARN: Auth.js เรียก signIn callback หลัง provider ระบุตัวตน โดยส่ง {user, account, profile} ไม่ใช่ FormData. คืน boolean ให้ Auth.js อนุญาต/ปฏิเสธ session ไม่ได้คืน user ให้ CredentialsForm.
    // LEARN: user.id ใช้ค้น email/status ล่าสุดจาก prisma.user; ปฏิเสธ id/account ที่ขาด, ผู้ใช้ไม่ ACTIVE หรืออีเมลไม่ตรงข้อมูลหลัก. credentials ผ่านเงื่อนไขนี้แล้วจึงคืน true ส่วน provider อื่นนอกจาก Google คืน false.
    async signIn({ user, account, profile }) {
      if (!user.id || !account) return false;

      const approvedUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, status: true },
      });

      if (
        !approvedUser ||
        approvedUser.status !== "ACTIVE" ||
        approvedUser.email.toLowerCase() !== user.email?.trim().toLowerCase()
      ) {
        return false;
      }

      if (account.provider === "credentials") return true;
      if (account.provider !== "google") return false;

      const googleProfile = profile as { email_verified?: unknown } | undefined;
      // LEARN: as เป็นการบอก TypeScript ถึงรูปทรงที่คาด ไม่ได้ตรวจ runtime. จึงยังต้องเทียบ email_verified === true แล้วค้น prisma.account ด้วย provider/providerAccountId จาก Auth.js ให้ชี้ user.id เดียวกัน.
      if (googleProfile?.email_verified !== true) return false;

      const linkedAccount = await prisma.account.findUnique({
        where: {
          provider_providerAccountId: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        },
        select: { userId: true },
      });

      // LEARN: Google ต้องมี Account ที่ผูกไว้ก่อน ไม่อนุมัติจากอีเมลตรงกันอย่างเดียว. allowDangerousEmailAccountLinking=false และ createUser ที่ปิดไว้ไม่ใช่ระบบ auto-link/เปิดลงทะเบียนสาธารณะ.
      return linkedAccount?.userId === user.id;
    },
    // LEARN: Auth.js เรียก session callback เมื่อสร้างข้อมูล session ส่งให้ผู้เรียก auth(). token.sub คือ subject/id ที่มากับ JWT; คัดลอกเข้า session.user.id แล้วคืน session ให้ current-user.ts และ actions.ts ใช้ระบุตัวตน ไม่คัดลอก passwordHash/role จากฟอร์ม.
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
