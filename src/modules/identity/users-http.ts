// LEARN: API route ผ่าน getUsers ใน users-server.ts หรือ test fixture เรียก controller ที่ไฟล์นี้สร้าง บน server/Node รับ Request แล้วส่ง query เข้า listUsers ก่อนคืน native HTTP Response ให้ผู้เรียก.
import { UserDirectoryError, type UserListResult } from "./users";

// LEARN: type ของ metadata ที่ catch ข้อผิดพลาดไม่รู้จักสร้างแล้วส่งให้ logError ใน users-server.ts หรือ logs ของ tests ไม่มี raw exception/query/ข้อมูลบัญชี และไม่ได้หมายความว่ามี audit persistence.
export type UserDirectoryDiagnostic = {
  timestamp: string;
  severity: "error";
  operation: "identity.users.list";
  requestId: string;
  code: "INTERNAL_ERROR";
};

// LEARN: users-server.ts/fixture ส่ง reference ของ listUsers และ logError เข้า factory ได้ reference getUsers กลับไป ยังไม่อ่าน request หรือเรียก logger ระหว่างประกอบ.
export function createUsersGetController(
  listUsers: (params: URLSearchParams) => Promise<UserListResult>,
  logError: (event: UserDirectoryDiagnostic) => void,
) {
  // LEARN: controller แปลงผลของ service เป็น HTTP status, headers และ JSON ไม่ติดต่อฐานข้อมูลเอง จึงทดสอบสัญญา HTTP แยกได้.
  // LEARN: route GET หรือ fixture.request ส่ง Request มา getUsers ใช้ new URL(request.url).searchParams แปลง URL string เป็น query ให้ listUsers แล้วคืน Promise<Response> ไม่ใช่ DTO โดยตรง ไม่สร้าง middleware ครอบ route อื่น.
  return async function getUsers(request: Request): Promise<Response> {
    // LEARN: requestId ใช้เชื่อมเหตุการณ์เพื่อวินิจฉัย ไม่ใช่ audit record ส่วน private, no-store กันการเก็บ response รายชื่อใน cache.
    const requestId = crypto.randomUUID();
    const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId };
    try {
      const data = await listUsers(new URL(request.url).searchParams);
      // LEARN: data คือ UserListResult จาก listUsers ห่อเป็น JSON {success:true,data} สถานะ 200 พร้อม no-store/request-id ให้ route ส่งออก HTTP หรือ test อ่าน response.json().
      return Response.json({ success: true, data }, { headers });
    } catch (error) {
      // LEARN: domain error จาก users.ts กลายเป็น JSON success:false พร้อม error และ requestId ใช้ status 400/401/403 ตาม error โดยไม่ส่ง error object หรือ stack ให้ client.
      if (error instanceof UserDirectoryError) {
        return Response.json({
          success: false,
          error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) },
          requestId,
        }, { status: error.status, headers });
      }
      // LEARN: ข้อผิดพลาดที่ไม่รู้จักส่งข้อความกลางให้ client และ log เฉพาะ metadata ไม่ส่ง raw error ที่อาจมี SQL หรือข้อมูลส่วนตัว.
      // LEARN: callback logError รับเฉพาะ object ที่สร้างตรงนี้ users-server.ts พิมพ์ JSON ส่วน fixture เก็บลง array จากนั้น controller คืน 500 ข้อความกลางแก่ route/ผู้ทดสอบ.
      logError({
        timestamp: new Date().toISOString(),
        severity: "error",
        operation: "identity.users.list",
        requestId,
        code: "INTERNAL_ERROR",
      });
      return Response.json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "ไม่สามารถโหลดรายชื่อผู้ใช้ได้ กรุณาลองอีกครั้ง" },
        requestId,
      }, { status: 500, headers });
    }
  };
}
