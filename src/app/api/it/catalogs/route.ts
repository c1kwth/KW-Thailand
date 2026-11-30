import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
export async function GET(request: Request) {
  await connection();
  return itResponse("it.catalogs.list", async () => itService.catalogs(await itSubject(), new URL(request.url).searchParams));
}
