"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Eye, RefreshCw, ShieldCheck, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { UserListItem } from "../users";
import { usersToCsv } from "../users-csv";
import { UserModuleAccess } from "./user-module-access";

export const roleLabels = { SUPER_ADMIN: "Super Admin", USER: "User" } satisfies Record<UserListItem["role"], string>;
export const statusLabels = { ACTIVE: "ใช้งานอยู่", PENDING: "รออนุมัติ", DISABLED: "ระงับการใช้งาน" } satisfies Record<UserListItem["status"], string>;

function downloadUsers(items: readonly UserListItem[], scope: "page" | "selected") {
  const url = URL.createObjectURL(new Blob([usersToCsv(items)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `workspace-users-${scope}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function UserDirectoryActions({ items }: { items: UserListItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <div className="flex flex-wrap gap-2">
    <Button variant="outline" className="h-10" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      <RefreshCw aria-hidden="true" className={pending ? "animate-spin motion-reduce:animate-none" : ""} />{pending ? "กำลังโหลด" : "รีเฟรช"}
    </Button>
    <Button className="h-10" disabled={!items.length} onClick={() => downloadUsers(items, "page")}>
      <Download aria-hidden="true" />CSV หน้านี้
    </Button>
  </div>;
}

function initials(item: UserListItem): string {
  return (item.name?.trim() || item.email).split(/\s+/u).slice(0, 2).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase();
}

export function UsersTable({ items, total, page, pageSize }: { items: UserListItem[]; total: number; page: number; pageSize: number }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const selectedItems = items.filter((item) => selected.has(item.id));
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const partiallySelected = selectedItems.length > 0 && !allSelected;
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  return <Card className="min-w-0 gap-0 py-0">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
      <div className="flex items-center gap-3">
        <h2 className="text-base font-semibold">บัญชีผู้ใช้งาน</h2>
        <Badge variant="secondary" className="tabular-nums">{total.toLocaleString("th-TH")}</Badge>
      </div>
      <span className="text-xs text-muted-foreground">แสดง {items.length.toLocaleString("th-TH")} รายการในหน้านี้</span>
    </div>
    <Table className="min-w-[720px]">
      <TableCaption className="sr-only">รายชื่อบัญชี Workspace เลือกรายละเอียดบัญชีเพื่อจัดการสิทธิ์ IT เลือกแถวได้เฉพาะรายการในหน้านี้</TableCaption>
      <TableHeader className="bg-muted/40">
        <TableRow>
          <TableHead scope="col" className="w-12 pl-5">
            <Checkbox aria-label="เลือกผู้ใช้ทั้งหมดในหน้านี้"
              checked={allSelected} indeterminate={partiallySelected} disabled={!items.length}
              onCheckedChange={(checked) => setSelected(checked ? new Set(items.map((item) => item.id)) : new Set())} />
          </TableHead>
          <TableHead scope="col">ผู้ใช้งาน / User</TableHead>
          <TableHead scope="col">บทบาท / Role</TableHead>
          <TableHead scope="col">สถานะ / Status</TableHead>
          <TableHead scope="col">Module Access</TableHead>
          <TableHead scope="col" className="pr-5 text-right">รายละเอียด</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id} data-state={selected.has(item.id) ? "selected" : undefined}>
            <TableCell className="pl-5">
              <Checkbox aria-label={`เลือก ${item.email}`}
                checked={selected.has(item.id)}
                onCheckedChange={(checked) => setSelected((current) => {
                  const next = new Set(current);
                  if (checked) next.add(item.id);
                  else next.delete(item.id);
                  return next;
                })} />
            </TableCell>
            <TableCell className="py-3">
              <div className="flex items-center gap-3">
                <Avatar aria-hidden="true" className="size-9"><AvatarFallback className="text-xs font-medium">{initials(item)}</AvatarFallback></Avatar>
                <div className="min-w-0">
                  <p className="max-w-72 truncate font-medium">{item.name || "ไม่ระบุชื่อ"}</p>
                  <p className="max-w-72 truncate text-xs text-muted-foreground">{item.email}</p>
                </div>
              </div>
            </TableCell>
            <TableCell>
              <Badge variant="outline">
                {item.role === "SUPER_ADMIN" ? <ShieldCheck className="size-3" aria-hidden="true" /> : null}
                {roleLabels[item.role]}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge variant={item.status === "ACTIVE" ? "secondary" : "outline"}>
                {statusLabels[item.status]}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge variant="secondary" className="text-muted-foreground">{item.role === "SUPER_ADMIN" ? "จัดการ IT ตามบทบาท" : "ดูสิทธิ์ IT ในรายละเอียด"}</Badge>
            </TableCell>
            <TableCell className="pr-5 text-right">
              <Dialog>
                <DialogTrigger render={<Button variant="ghost" size="icon" aria-label={`ดูรายละเอียด ${item.email}`} />}>
                  <Eye aria-hidden="true" />
                </DialogTrigger>
                <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>รายละเอียดผู้ใช้งาน</DialogTitle>
                    <DialogDescription>ข้อมูลบัญชีและการกำหนดสิทธิ์เข้าโมดูล</DialogDescription>
                  </DialogHeader>
                  <dl className="grid gap-4 text-sm">
                    {[["ชื่อ", item.name || "ไม่ระบุชื่อ"], ["อีเมล", item.email], ["บทบาท", roleLabels[item.role]], ["สถานะ", statusLabels[item.status]], ["รหัสบัญชี", item.id]].map(([label, value]) => (
                      <div key={label} className="grid gap-1">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <UserModuleAccess user={item} />
                </DialogContent>
              </Dialog>
            </TableCell>
          </TableRow>
        ))}
        {!items.length ? (
          <TableRow>
            <TableCell colSpan={6} className="h-40 text-center text-muted-foreground">
              {page > lastPage ? "ไม่มีข้อมูลในหน้านี้ ใช้ลิงก์ด้านล่างเพื่อกลับไปหน้าที่มีข้อมูล" : "ไม่พบผู้ใช้งานที่ตรงกับตัวกรอง ลองเปลี่ยนหรือล้างตัวกรอง"}
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/25 px-5 py-3">
      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
        เลือก <span className="font-medium text-foreground tabular-nums">{selectedItems.length}</span> จาก {items.length} รายการในหน้านี้
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" disabled={!selectedItems.length} onClick={() => setSelected(new Set())}>
          <X aria-hidden="true" />ล้างที่เลือก
        </Button>
        <Button variant="outline" size="sm" disabled={!selectedItems.length} onClick={() => downloadUsers(selectedItems, "selected")}>
          <Download aria-hidden="true" />CSV ที่เลือก
        </Button>
      </div>
    </div>
  </Card>;
}
