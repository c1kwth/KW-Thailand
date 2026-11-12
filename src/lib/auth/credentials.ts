import "server-only";
import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

// LEARN: src/app/login/actions.ts ใช้ credentialsSchema ตรวจ FormData และ src/auth.ts ส่ง authorizeCredentials เป็น provider callback ให้ Auth.js เรียกบน server. ข้อมูลเข้า unknown -> Zod -> throttle/MySQL/bcrypt -> user เฉพาะ id/email/name หรือ null กลับ Auth.js.
// LEARN: ไฟล์นี้ไม่คืน HTTP Response หรือ redirect เอง. ผล null หมายถึงไม่ผ่านการยืนยันตัวตนให้ Auth.js/actions จัดการต่อ ส่วน error ของ config/database ถูกโยนต่อ ไม่ส่ง hash หรือรายละเอียดภายในให้ browser.
const MAX_FAILED_ATTEMPTS = 5;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const BCRYPT_MAX_BYTES = 72;

// LEARN: credentialsSchema เป็น Zod schema object ไม่ใช่ TypeScript type อย่างเดียว. safeParse ของ actions.ts และ authorizeCredentials ตรวจข้อมูล runtime; transform รับ email string ที่ผ่านกฎแล้วคืน lowercase ส่วน password ไม่ trim เพื่อรักษาค่าที่ผู้ใช้กรอก.
export const credentialsSchema = z.object({
  email: z.string().trim().min(1).max(320).email().transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(1024),
});

// LEARN: dummyPasswordHash เก็บ Promise ของ bcrypt hash จำลองไว้ reuse ฝั่ง server ไม่ใช่รหัสผ่านผู้ดูแล/ผู้ใช้จริง. ใช้ให้กรณีไม่มี user/passwordHash ยังต้องทำ bcrypt.compare แทนเส้นทางที่ตอบกลับเร็วเพราะไม่ตรวจ hash เลย.
let dummyPasswordHash: Promise<string> | undefined;

// LEARN: authorizeCredentials ส่ง email ที่ normalize แล้วให้ getThrottleKey. อ่าน AUTH_SECRET บน server ทำ HMAC-SHA256 คืน hex string เป็น key ของ CredentialLoginThrottle ไม่ใช่ password hash และไม่ใช่การบันทึก email ดิบ; ไม่มี secret จะ throw ให้ผู้เรียก.
function getThrottleKey(email: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required for credential login throttling.");
  }

  return createHmac("sha256", secret).update(email).digest("hex");
}

// LEARN: authorizeCredentials ส่ง emailHash จาก HMAC กับ Date ของความพยายามครั้งนี้ให้ isThrottled. อ่าน prisma.credentialLoginThrottle แล้วคืน boolean ว่าต้องหยุดหรือไม่; ไม่พบ bucket คืน false, ล็อกยังไม่หมดคืน true, หน้าต่างเก่าลบทิ้งแล้วคืน false.
// LEARN: การลบ bucket ที่หมดหน้าต่างเป็น database side effect ที่มีอยู่จริง ไม่ใช่ cache browser. query/delete ล้มเหลวจะ reject กลับ authorizeCredentials ไม่แสร้งว่า login ผ่าน.
async function isThrottled(emailHash: string, now: Date) {
  const attempt = await prisma.credentialLoginThrottle.findUnique({
    where: { emailHash },
  });

  if (!attempt) return false;
  if (attempt.lockedUntil && attempt.lockedUntil > now) return true;

  if (now.getTime() - attempt.windowStartedAt.getTime() >= FAILURE_WINDOW_MS) {
    await prisma.credentialLoginThrottle.deleteMany({ where: { emailHash } });
    return false;
  }

  return attempt.failedAttempts >= MAX_FAILED_ATTEMPTS;
}

// LEARN: authorizeCredentials เรียก recordFailedAttempt เมื่อไม่พบ user, ไม่ ACTIVE, ไม่มี hash หรือ password ไม่ตรง. รับ emailHash/now เดิม เขียนตัวนับและเวลาล็อกใน MySQL แล้วคืน Promise<void> ให้ผู้เรียกรอก่อนคืน null.
// LEARN: Prisma เรียก transaction callback พร้อม transaction client ที่ใช้ใน callback เท่านั้น. อ่าน bucket ปัจจุบันแล้ว upsert เริ่มหน้าต่างใหม่หรือ increment พร้อม lockedUntil เมื่อถึงเกณฑ์; transaction error rollback และ reject กลับผู้เรียก ไม่ได้เขียนข้อมูล session.
async function recordFailedAttempt(emailHash: string, now: Date) {
  await prisma.$transaction(async (transaction) => {
    const current = await transaction.credentialLoginThrottle.findUnique({
      where: { emailHash },
    });

    if (
      !current ||
      now.getTime() - current.windowStartedAt.getTime() >= FAILURE_WINDOW_MS
    ) {
      await transaction.credentialLoginThrottle.upsert({
        where: { emailHash },
        create: {
          emailHash,
          failedAttempts: 1,
          windowStartedAt: now,
        },
        update: {
          failedAttempts: 1,
          windowStartedAt: now,
          lockedUntil: null,
        },
      });
      return;
    }

    const nextAttempt = current.failedAttempts + 1;
    await transaction.credentialLoginThrottle.update({
      where: { emailHash },
      data: {
        failedAttempts: { increment: 1 },
        lockedUntil:
          nextAttempt >= MAX_FAILED_ATTEMPTS
            ? new Date(now.getTime() + LOCKOUT_MS)
            : null,
      },
    });
  });
}

// LEARN: Credentials provider ใน src/auth.ts ให้ Auth.js เรียก authorizeCredentials ด้วยข้อมูล credentials ที่ยังเชื่อถือไม่ได้. safeParse ตรวจ email/password และ Buffer.byteLength จำกัด bcrypt ที่ 72 UTF-8 bytes; ไม่ผ่านคืน null โดยไม่ query ผู้ใช้.
// LEARN: ผ่าน validation แล้วสร้าง throttle key/เวลา ตรวจ isThrottled ก่อน prisma.user.findUnique(email). select passwordHash เฉพาะใช้ compare บน server พร้อมตรวจ status; ไม่ผ่านบันทึก recordFailedAttempt ก่อนคืน null.
// LEARN: สำเร็จลบ throttle bucket แล้วคืน object {id,email,name} ให้ Auth.js ใช้ signIn callback ใน src/auth.ts ต่อ ไม่คืน passwordHash, ไม่สร้าง session ด้วยตัวเอง และไม่ส่งผลโดยตรงเข้า CredentialsForm.
export async function authorizeCredentials(credentials: unknown) {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success || Buffer.byteLength(parsed.data.password, "utf8") > BCRYPT_MAX_BYTES) {
    return null;
  }

  const { email, password } = parsed.data;
  const emailHash = getThrottleKey(email);
  const now = new Date();

  if (await isThrottled(emailHash, now)) return null;

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      status: true,
    },
  });

  const passwordHash =
    user?.passwordHash ??
    (dummyPasswordHash ??= bcrypt.hash("not-a-real-workspace-password", 12));
  const passwordMatches = await bcrypt.compare(password, await passwordHash);

  if (!user || user.status !== "ACTIVE" || !user.passwordHash || !passwordMatches) {
    await recordFailedAttempt(emailHash, now);
    return null;
  }

  await prisma.credentialLoginThrottle.deleteMany({ where: { emailHash } });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
  };
}
