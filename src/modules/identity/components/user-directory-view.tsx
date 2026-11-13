import Link from "next/link";
import { CircleCheck, Clock3, ShieldOff, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UserListResult } from "../users";
import { UserDirectoryFilters } from "./user-directory-filters";
import { UserDirectoryActions, UsersTable } from "./users-table";

export function UserDirectoryView({ result }: { result: UserListResult }) {
  const { query, summary } = result;
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
  const accessibleLastPage = Math.min(1000, lastPage);
  // LEARN: ฟอร์ม GET ส่ง page=1 ส่วน pagination ใช้ query ที่ service ตรวจแล้ว ไม่อ่านหรือเขียนฐานข้อมูลใน view.
  function pageHref(page: number) {
    const params = new URLSearchParams({ q: query.q, role: query.role ?? "", status: query.status ?? "", page: String(page), pageSize: String(result.pageSize) });
    return `/dashboard/users?${params}`;
  }
  const stats = [
    { label: "บัญชีทั้งหมด", value: summary.total, icon: Users, detail: "Total accounts" },
    { label: "ใช้งานอยู่", value: summary.active, icon: CircleCheck, detail: "Active accounts" },
    { label: "รออนุมัติ", value: summary.pending, icon: Clock3, detail: "Pending accounts" },
    { label: "ระงับการใช้งาน", value: summary.disabled, icon: ShieldOff, detail: "Disabled accounts" },
  ];
  const datasetKey = JSON.stringify([query, result.page, result.pageSize, result.total, result.items]);
  return <div className="mx-auto grid min-w-0 w-full max-w-[1400px] gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Access Directory</p>
        <h1 className="font-sans text-2xl font-semibold tracking-tight sm:text-3xl">User Management</h1>
        <p className="text-sm text-muted-foreground">ภาพรวมบัญชีและสิทธิ์เข้าใช้งาน Office Workspace</p>
      </div>
      <UserDirectoryActions items={result.items} />
    </header>
    <section aria-label="สถิติบัญชีทั้งหมด ไม่ขึ้นกับตัวกรอง" className="gap-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))" }}>
      {stats.map(({ label, value, icon: Icon, detail }) => (
        <Card key={detail} className="py-4 sm:py-5">
          <CardContent className="px-4 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{label}</p>
              <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value.toLocaleString("th-TH")}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
          </CardContent>
        </Card>
      ))}
    </section>
    <section aria-label="ตัวกรองรายชื่อ">
      <Card className="py-4 sm:py-5">
        <CardContent className="px-4 sm:px-5">
          <UserDirectoryFilters key={JSON.stringify([query, result.pageSize])} query={query} pageSize={result.pageSize} />
        </CardContent>
      </Card>
    </section>
    <UsersTable key={datasetKey} items={result.items} total={result.total} page={result.page} pageSize={result.pageSize} />
    <nav aria-label="หน้ารายชื่อผู้ใช้" className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
      <p>หน้า {result.page.toLocaleString("th-TH")} จาก {lastPage.toLocaleString("th-TH")} · พบ {result.total.toLocaleString("th-TH")} บัญชีตามตัวกรอง</p>
      <div className="flex gap-2">
        {result.page > 1
          ? <Button nativeButton={false} render={<Link href={pageHref(Math.min(result.page - 1, accessibleLastPage))} />} variant="outline">หน้าก่อนหน้า</Button>
          : <Button disabled variant="outline">หน้าก่อนหน้า</Button>}
        {result.page < accessibleLastPage
          ? <Button nativeButton={false} render={<Link href={pageHref(result.page + 1)} />} variant="outline">หน้าถัดไป</Button>
          : <Button disabled variant="outline">หน้าถัดไป</Button>}
      </div>
    </nav>
    <p className="text-xs text-muted-foreground">Directory แบบอ่านอย่างเดียว · สถิตินับทุกบัญชี ไม่ขึ้นกับตัวกรอง · การเชิญ แก้ไขบทบาท และกำหนดสิทธิ์โมดูลยังไม่เปิดใช้งาน</p>
  </div>;
}
