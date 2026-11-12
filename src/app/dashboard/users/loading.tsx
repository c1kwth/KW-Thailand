// LEARN: Next loading boundary ของ /dashboard/users และ Suspense ใน page.tsx เรียกไฟล์นี้เพื่อส่ง JSX สถานะรอให้ renderer/browser โดยไม่มี query หรือบัญชีเป็น input.
// LEARN: loading UI ใช้ระหว่างรอ Suspense เท่านั้น ไม่ได้ตรวจบัญชีหรือยืนยันว่าผู้ใช้มีสิทธิ์ดูข้อมูล.
// LEARN: UsersLoading ไม่รับ props และคืน JSX main/p ให้ framework render ระหว่างรอ async content ไม่เรียก repository และไม่ทำให้การตรวจสิทธิ์สำเร็จ.
export default function UsersLoading() {
  return (
    <main aria-busy="true" className="grid min-h-screen place-items-center bg-background px-5">
      <p role="status" className="text-sm text-muted-foreground">กำลังโหลดรายชื่อผู้ใช้…</p>
    </main>
  );
}
