"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { UserListResult } from "../users";

const statusItems = [
  { value: "", label: "ทุกสถานะ" },
  { value: "ACTIVE", label: "ใช้งานอยู่" },
  { value: "PENDING", label: "รออนุมัติ" },
  { value: "DISABLED", label: "ระงับการใช้งาน" },
];
const roleItems = [
  { value: "", label: "ทุกบทบาท" },
  { value: "SUPER_ADMIN", label: "Super Admin" },
  { value: "USER", label: "User" },
];

export function UserDirectoryFilters({ query, pageSize }: { query: UserListResult["query"]; pageSize: number }) {
  const pageSizeItems = [...new Set([10, 20, 50, 100, pageSize])].sort((a, b) => a - b)
    .map((size) => ({ value: String(size), label: `${size} รายการ` }));
  return <form action="/dashboard/users" method="get" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "0.75rem" }}>
    <div className="grid gap-2" style={{ flex: "1 1 16rem", minWidth: 0 }}>
      <Label htmlFor="user-search">ค้นหาผู้ใช้งาน</Label>
      <InputGroup className="h-10">
        <InputGroupInput id="user-search" name="q" defaultValue={query.q} maxLength={100} placeholder="ชื่อหรืออีเมล..." className="h-full" />
        <InputGroupAddon><Search aria-hidden="true" className="size-4" /></InputGroupAddon>
      </InputGroup>
    </div>
    <div className="grid gap-2" style={{ flex: "0 1 9rem", minWidth: 0 }}>
      <Label id="user-status-label" htmlFor="user-status">สถานะบัญชี</Label>
      <Select name="status" defaultValue={query.status ?? ""} items={statusItems}>
        <SelectTrigger id="user-status" className="w-full data-[size=default]:h-10"><SelectValue /></SelectTrigger>
        <SelectContent aria-labelledby="user-status-label">{statusItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <div className="grid gap-2" style={{ flex: "0 1 9rem", minWidth: 0 }}>
      <Label id="user-role-label" htmlFor="user-role">บทบาทบัญชี</Label>
      <Select name="role" defaultValue={query.role ?? ""} items={roleItems}>
        <SelectTrigger id="user-role" className="w-full data-[size=default]:h-10"><SelectValue /></SelectTrigger>
        <SelectContent aria-labelledby="user-role-label">{roleItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <div className="grid gap-2" style={{ flex: "0 1 7rem", minWidth: 0 }}>
      <Label id="user-page-size-label" htmlFor="user-page-size">ต่อหน้า</Label>
      <Select name="pageSize" defaultValue={String(pageSize)} items={pageSizeItems}>
        <SelectTrigger id="user-page-size" className="w-full data-[size=default]:h-10"><SelectValue /></SelectTrigger>
        <SelectContent aria-labelledby="user-page-size-label">{pageSizeItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <input type="hidden" name="page" value="1" />
    <div style={{ display: "flex", flex: "0 0 auto", gap: "0.5rem", whiteSpace: "nowrap" }}>
      <Button type="submit" className="h-10">ค้นหา</Button>
      <Button nativeButton={false} render={<Link href="/dashboard/users" />} variant="outline" className="h-10">ล้าง</Button>
    </div>
  </form>;
}
