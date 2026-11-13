// LEARN: users-server.ts หรือ tests/users.test.ts ประกอบฟังก์ชันในไฟล์นี้เพื่ออ่าน actor ตรวจ query และเลือก DTO ก่อนส่งผลให้ users-http.ts หรือหน้า dashboard/users/page.tsx ไม่สร้าง HTTP/JSX เอง.
import { z } from "zod";

// LEARN: UserListItem เป็น DTO หรือรูปข้อมูลสำหรับส่งออก ไม่ใช่ทั้งแถวในฐานข้อมูล จึงไม่มี passwordHash หรือ session.
// LEARN: repository คืนแถวรูปนี้ให้ listUsers ซึ่งส่ง items ต่อให้ controller และหน้า users ไม่ใช่คำสั่งอ่านหรือเขียน MySQL.
// LEARN: WorkspaceShell ใช้ type รูปเดียวกันกับ actor ที่มาจาก requireActiveUser ไม่ได้รับรายการ items จาก listUsers ต้องแยกผู้ขอใช้งานออกจากบัญชีที่แสดงในตาราง.
export type UserListItem = {
  id: string;
  name: string | null;
  email: string;
  role: "SUPER_ADMIN" | "USER";
  status: "PENDING" | "ACTIVE" | "DISABLED";
};

// LEARN: UserListQuery คือผลที่ parser ตรวจแล้ว q เป็นข้อความ trim ส่วน page/pageSize เป็น number ส่งเข้า repository.list ไม่ใช่ค่าข้อความดิบจาก URL.
export type UserListQuery = {
  q: string;
  role: UserListItem["role"] | null;
  status: UserListItem["status"] | null;
  page: number;
  pageSize: number;
};
export type UserDirectorySummary = {
  scope: "all_accounts";
  total: number;
  active: number;
  pending: number;
  disabled: number;
};
// LEARN: UserListResult เป็นสัญญาผล listUsers ให้ controller ทำ JSON หรือหน้า users ทำตาราง items คือ DTO ส่วน total/page/pageSize เป็น metadata สำหรับแบ่งหน้า ไม่ใช่ Response.
export type UserListResult = {
  items: UserListItem[];
  page: number;
  pageSize: number;
  total: number;
  query: Pick<UserListQuery, "q" | "role" | "status">;
  summary: UserDirectorySummary;
};

// LEARN: users-server.ts ส่งฟังก์ชันจริงเข้ารูปนี้ ส่วน fixture ส่งฟังก์ชันจำลอง getCurrentActiveUser ไม่มี argument และคืน Promise ของ actor/null ส่วน repository.list รับ Query แล้วคืน items/total/summary.
export type UserDirectoryDependencies = {
  getCurrentActiveUser: () => Promise<UserListItem | null>;
  repository: {
    list: (query: UserListQuery) => Promise<{ items: UserListItem[]; total: number; summary: UserDirectorySummary }>;
  };
};

// LEARN: parser/listUsers สร้าง error ชนิดนี้เพื่อให้ users-http.ts อ่าน status/code/fields เป็น HTTP และหน้า users แยก redirect กับข้อความ alert ไม่ใช่ผลลัพธ์สำเร็จหรือข้อมูลฐานข้อมูล.
export class UserDirectoryError extends Error {
  // LEARN: constructor รับ code/status/message และ fields ที่อาจไม่มีจากจุด throw ด้านล่าง เก็บรายละเอียดที่ปลอดภัยบน error แล้วผู้เรียกต้อง throw เอง constructor ไม่ส่ง HTTP.
  constructor(
    public readonly code: "UNAUTHENTICATED" | "FORBIDDEN" | "INVALID_QUERY",
    public readonly status: 401 | 403 | 400,
    message: string,
    public readonly fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}

// LEARN: listUsers หน้า users และ WorkspaceShell ส่ง actor เข้ามา ฟังก์ชันคืน boolean จาก ACTIVE+SUPER_ADMIN ให้ผู้เรียกเลือกปฏิเสธข้อมูลหรือซ่อนเมนู ไม่โหลด session และไม่อ่าน header/query เพื่อเชื่อสิทธิ์.
export function canReadUsers(actor: UserListItem | null): boolean {
  return actor?.status === "ACTIVE" && actor.role === "SUPER_ADMIN";
}

// LEARN: userListQuerySchema เรียก helper นี้ด้วยเพดาน number และค่าเริ่มต้น string ผลคืนคือ Zod schema ไม่ใช่เลขหน้า โดย schema จะตรวจ string บวก แปลง Number และตรวจเพดานเมื่อ parser เรียก safeParse.
function pageNumber(max: number, fallback: string) {
  return z.string().regex(/^[1-9][0-9]*$/, "ต้องเป็นจำนวนเต็มบวก")
    .default(fallback).transform(Number).pipe(z.number().int().min(1).max(max));
}

// LEARN: parseUserListQuery ส่ง object ค่าดิบจาก URL เข้า strict schema นี้ ค่าที่ไม่มีได้ defaults ส่วนค่าที่มีต้องถูกต้อง ผลสำเร็จคืน q ที่ trim และ page/pageSize ตัวเลข ไม่ยอมรับ key เกิน.
const userListQuerySchema = z.strictObject({
  q: z.string().trim().max(100, "คำค้นหาต้องไม่เกิน 100 ตัวอักษร").default(""),
  role: z.enum(["SUPER_ADMIN", "USER", ""]).default("").transform((value) => value || null),
  status: z.enum(["PENDING", "ACTIVE", "DISABLED", ""]).default("").transform((value) => value || null),
  page: pageNumber(1000, "1"),
  pageSize: pageNumber(100, "20"),
});

// LEARN: listUsers รับ URLSearchParams ที่ controller สร้างจาก Request.url หรือหน้า users สร้างจาก searchParams แล้วส่งต่อมาที่นี่ คืน Query ให้ repository หรือ throw INVALID_QUERY พร้อม fields กลับผู้เรียก.
export function parseUserListQuery(params: URLSearchParams): UserListQuery {
  // LEARN: ตรวจชื่อและค่าซ้ำก่อน Object.fromEntries เพราะการแปลงเป็น object จะทับ key ซ้ำ จากนั้น Zod จำกัดรูปแบบและขนาดการค้นหา.
  const fields: Record<string, string[]> = {};
  const allowed = new Set(["q", "role", "status", "page", "pageSize"]);
  for (const key of params.keys()) {
    if (!allowed.has(key)) fields.query = ["มีพารามิเตอร์ที่ไม่รองรับ"];
    else if (params.getAll(key).length > 1) fields[key] = ["ระบุค่าได้เพียงครั้งเดียว"];
  }

  const parsed = userListQuerySchema.safeParse(Object.fromEntries(params));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "query");
      fields[key] ??= [];
      fields[key].push(issue.message);
    }
  }
  if (!parsed.success || Object.keys(fields).length) {
    throw new UserDirectoryError("INVALID_QUERY", 400, "ข้อมูลการค้นหาไม่ถูกต้อง", fields);
  }
  return parsed.data;
}

// LEARN: users-server.ts/fixture ส่ง object ของ function references เข้า factory ครั้งประกอบระบบ ผลคืนคือฟังก์ชัน async listUsers ที่ยังไม่อ่านรายชื่อจน controller หรือหน้า users เรียกมัน.
export function createUserDirectory(dependencies: UserDirectoryDependencies) {
  // LEARN: controller หรือหน้า users ส่ง URLSearchParams ต่อการเรียก listUsers จะ await actor จาก dependency ก่อน parse/query repository แล้วคืน Promise<UserListResult> โดย error ส่งต่อให้ catch ของผู้เรียก ไม่เชื่อ role จาก request.
  return async function listUsers(params: URLSearchParams): Promise<UserListResult> {
    // LEARN: ฉีด dependencies เพื่อสลับของจริงกับของทดสอบได้ แต่เรียกหาบัญชีใหม่ทุก request และปฏิเสธก่อนตรวจ query หรืออ่านรายชื่อผ่าน repository.
    const actor = await dependencies.getCurrentActiveUser();
    if (!actor || actor.status !== "ACTIVE") {
      throw new UserDirectoryError("UNAUTHENTICATED", 401, "กรุณาเข้าสู่ระบบด้วยบัญชีที่พร้อมใช้งาน");
    }
    if (!canReadUsers(actor)) {
      throw new UserDirectoryError("FORBIDDEN", 403, "คุณไม่มีสิทธิ์ดูรายชื่อผู้ใช้");
    }
    const query = parseUserListQuery(params);
    const result = await dependencies.repository.list(query);
    return {
      // LEARN: เลือกฟิลด์ส่งออกจริงอีกชั้น เพราะ TypeScript ไม่ได้ลบฟิลด์ส่วนเกินของ object ตอนรัน จึงไม่ spread ข้อมูลจาก repository.
      // LEARN: callback map รับแต่ละ object จาก result.items ของ repository แล้วสร้าง object ใหม่ห้าฟิลด์เข้า items ของผลคืน นี่คือ runtime allowlist ที่ตัดฟิลด์เกินจริง ไม่ใช่แค่ประกาศ type.
      items: result.items.map(({ id, name, email, role, status }) => ({
        id, name, email, role, status,
      })),
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
      query: { q: query.q, role: query.role, status: query.status },
      summary: {
        scope: "all_accounts", total: result.summary.total,
        active: result.summary.active, pending: result.summary.pending,
        disabled: result.summary.disabled,
      },
    };
  };
}
