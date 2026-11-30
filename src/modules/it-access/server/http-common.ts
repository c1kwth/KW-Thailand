import { Prisma } from "@prisma/client";
import { ModuleAccessError } from "../../identity/module-access";
import { ItError } from "../domain";

export function checkWriteOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) throw new ItError("INVALID_ORIGIN", 403, "คำขอไม่ผ่านการตรวจสอบแหล่งที่มา");
}

export async function readLimitedBody(request: Request, maximum: number): Promise<Uint8Array> {
  const reader = request.body?.getReader();
  if (!reader) throw new ItError("INVALID_INPUT", 400, "ไม่พบข้อมูลในคำขอ");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > maximum) { await reader.cancel(); throw new ItError("TOO_LARGE", 413, "ข้อมูลใหญ่เกินกำหนด"); }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

export async function itResponse(operation: string, work: () => Promise<unknown | Response>) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId, "X-Content-Type-Options": "nosniff" };
  try {
    const result = await work();
    if (result instanceof Response) { for (const [key, value] of Object.entries(headers)) result.headers.set(key, value); return result; }
    return Response.json({ success: true, data: result }, { headers });
  } catch (error) {
    if (error instanceof ItError || error instanceof ModuleAccessError) return Response.json({ success: false, error: { code: error.code, message: error.message, ...("fields" in error && error.fields ? { fields: error.fields } : {}) }, requestId }, { status: error.status, headers });
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
    if (code === "P2002" || code === "P2034") return Response.json({ success: false, error: { code: "CONFLICT", message: "ข้อมูลซ้ำหรือมีการเปลี่ยนแปลงพร้อมกัน กรุณาโหลดใหม่" }, requestId }, { status: 409, headers });
    const imageCode = error instanceof Error && "code" in error ? error.code : undefined;
    if (imageCode === "INVALID_IMAGE" || imageCode === "IMAGE_NOT_FOUND") return Response.json({ success: false, error: { code: imageCode, message: imageCode === "INVALID_IMAGE" ? "ไฟล์ภาพไม่ถูกต้องหรือขนาดเกินกำหนด" : "ไม่พบรูปภาพ" }, requestId }, { status: imageCode === "INVALID_IMAGE" ? 400 : 404, headers });
    // Only allowlisted error classifications leave this boundary. Never log SQL or request bodies.
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), severity: "error", operation, requestId, code: code ?? "INTERNAL_ERROR", cause: error instanceof Error ? error.name : "UnknownError" }));
    return Response.json({ success: false, error: { code: "INTERNAL_ERROR", message: "ระบบไม่สามารถดำเนินการได้ กรุณาลองใหม่" }, requestId }, { status: 500, headers });
  }
}
