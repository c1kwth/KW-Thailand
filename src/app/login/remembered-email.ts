import { z } from "zod";

// LEARN: src/app/login/credentials-form.tsx เรียก readRememberedEmail/saveRememberedEmail จาก browser โดยส่ง localStorage หรือ null. helper ตรวจรูปแบบแล้วคืนอีเมลหรือ status ให้ UI ไม่เรียก auth/server และไม่แตะ cookie.
export const REMEMBERED_EMAIL_KEY = "office-workspace.remembered-email";

// LEARN: EmailStorage เป็น TypeScript type ที่เลือกเพียง getItem/setItem/removeItem จาก Storage ไม่ได้สร้าง storage ใหม่. browserStorage ใน credentials-form.tsx เป็นแหล่ง object จริงที่ส่งเข้ามา.
type EmailStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// LEARN: emailSchema ใช้กฎ trim/ความยาว/email/lowercase แบบเดียวกับ email ใน credentialsSchema ของ src/lib/auth/credentials.ts แต่ไม่ import โมดูล server-only มาฝั่ง browser. transform รับ string ที่ Zod ตรวจแล้วและคืน lowercase เป็น parsed.data.
const emailSchema = z.string().trim().min(1).max(320).email()
  .transform((email) => email.toLowerCase());

// LEARN: storage เป็นข้อมูลที่ผู้ใช้แก้เองได้ จึงตรวจด้วย Zod แม้เคยบันทึกจากแอป ค่าที่อ่านได้เป็นแค่ email ไม่ใช่ session.
// LEARN: getSnapshot ใน credentials-form.tsx ส่ง EmailStorage|null ให้ readRememberedEmail. อ่าน REMEMBERED_EMAIL_KEY แล้วคืน string ที่ normalize ให้ savedEmail; ไม่มีค่า/ค่าไม่ผ่านคืน "" ส่วนอ่านไม่ได้คืน null เพื่อให้ UI แสดงคำเตือน ต่างจากอีเมลว่าง.
export function readRememberedEmail(storage: EmailStorage | null): string | null {
  if (!storage) return null;
  try {
    const saved = storage.getItem(REMEMBERED_EMAIL_KEY);
    if (saved === null) return "";
    const parsed = emailSchema.safeParse(saved);
    return parsed.success ? parsed.data : "";
  } catch {
    return null;
  }
}

// LEARN: updatePreference ใน credentials-form.tsx ส่ง storage, email จาก FormData หรือ "", และ remember boolean ให้ saveRememberedEmail ก่อนทราบผล login. คืน union ของ string status ให้ผู้เรียก ไม่ใช่ boolean ที่แปลว่าเข้าสู่ระบบสำเร็จ.
// LEARN: remember=false ลบ key; true ตรวจ unknown email ด้วย safeParse แล้วเขียนเฉพาะ parsed.data. invalid ไม่เขียนทับค่าเดิม ส่วน storage exception/null กลายเป็น unavailable ไม่ขัดการส่ง credentials ไป Server Action.
export function saveRememberedEmail(
  storage: EmailStorage | null,
  email: unknown,
  remember: boolean,
): "saved" | "removed" | "invalid" | "unavailable" {
  // LEARN: จำเฉพาะอีเมลที่ปรับรูปแบบแล้วเมื่อเลือก remember เท่านั้น การยกเลิกจะลบค่าเดิมก่อนตรวจอีเมล.
  if (!storage) return "unavailable";
  try {
    if (!remember) {
      storage.removeItem(REMEMBERED_EMAIL_KEY);
      return "removed";
    }
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return "invalid";
    storage.setItem(REMEMBERED_EMAIL_KEY, parsed.data);
    return "saved";
  } catch {
    // LEARN: แปลงข้อผิดพลาดของ storage เป็นผลลัพธ์ให้ UI แจ้งเตือน โดยไม่โยน exception ไปขัดจังหวะการส่งข้อมูล login.
    return "unavailable";
  }
}
