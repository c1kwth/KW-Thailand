import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";

export async function GET(request: Request) {
  await connection();
  return itResponse("it.reports.export", async () => {
    const report = await itService.report(await itSubject(), new URL(request.url).searchParams);
    return new Response(report.csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${report.filename}"` } });
  });
}
