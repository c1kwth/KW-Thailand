import "server-only";
import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const MAX_FAILED_ATTEMPTS = 5;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const BCRYPT_MAX_BYTES = 72;

export const credentialsSchema = z.object({
  email: z.string().trim().min(1).max(320).email().transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(1024),
});

let dummyPasswordHash: Promise<string> | undefined;

function getThrottleKey(email: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required for credential login throttling.");
  }

  return createHmac("sha256", secret).update(email).digest("hex");
}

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
