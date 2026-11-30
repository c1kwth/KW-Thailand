import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
export async function GET(request: Request) { await connection(); return itResponse("it.assets.list", async () => itService.listAssets(await itSubject(), new URL(request.url).searchParams)); }
