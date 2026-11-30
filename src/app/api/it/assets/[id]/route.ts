import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  return itResponse("it.assets.detail", async () => itService.detail(await itSubject(), (await context.params).id));
}
