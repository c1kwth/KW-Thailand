import { connection } from "next/server";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { itResponse } from "@/modules/it-access/server/http-common";
import { ItError } from "@/modules/it-access/domain";
export async function GET(request: Request) {
  await connection();
  return itResponse("it.models", async () => {
    const subject = await itSubject();
    await itService.access(subject);
    const params = new URL(request.url).searchParams;
    if (params.getAll("brand").length > 1 || [...params.keys()].some((key) => key !== "brand")) throw new ItError("INVALID_QUERY", 400, "ตัวกรองแบรนด์ไม่ถูกต้อง");
    return itService.models(subject, params.get("brand") ?? "");
  });
}
