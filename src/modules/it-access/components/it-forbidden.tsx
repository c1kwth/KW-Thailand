import Link from "next/link";

export function ItForbidden() {
  return <main className="space-y-4 p-6"><h1 className="text-xl">ไม่มีสิทธิ์เข้าถึง IT Workspace</h1><p className="text-muted-foreground">สิทธิ์ของบัญชีอาจมีการเปลี่ยนแปลง ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์ที่เหมาะสม</p><Link href="/dashboard" className="text-info underline">กลับ Workspace</Link></main>;
}
