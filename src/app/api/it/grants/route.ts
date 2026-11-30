import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
export async function GET(request: Request) { await connection(); return itResponse("it.grants", async () => itService.users(await itSubject(), new URL(request.url).searchParams)); }
