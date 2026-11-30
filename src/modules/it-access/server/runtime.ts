import "server-only";
import { prisma } from "@/lib/prisma";
import { getCurrentActiveUser } from "@/lib/auth/current-user";
import { createItService } from "./service";

export const itService = createItService(prisma);
export async function itSubject() { return (await getCurrentActiveUser())?.id ?? null; }
