import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
export async function GET() { await connection(); return itResponse("it.bootstrap", async () => itService.bootstrap(await itSubject())); }
