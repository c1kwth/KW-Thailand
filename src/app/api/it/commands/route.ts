import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { checkWriteOrigin, itResponse, readLimitedBody } from "@/modules/it-access/server/http-common";
import { ItError } from "@/modules/it-access/domain";
export async function POST(request: Request) {
  return itResponse("it.command", async () => {
    const subject = await itSubject();
    await itService.access(subject, "MANAGE");
    checkWriteOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ItError("INVALID_INPUT", 415, "ส่งข้อมูลเป็น JSON เท่านั้น");
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(await readLimitedBody(request, 65536))); }
    catch (error) { if (error instanceof ItError) throw error; throw new ItError("INVALID_INPUT", 400, "JSON ไม่ถูกต้อง"); }
    return itService.command(subject, body, request.headers.get("idempotency-key") ?? "");
  });
}
