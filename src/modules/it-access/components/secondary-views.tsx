"use client";

import { useState } from "react";
import { FileSpreadsheet, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AssetDetail } from "./asset-detail";
import { CatalogManagement } from "./catalog-management";
import { useItPreview } from "./it-preview-provider";
import { EmptyPreview } from "./preview-primitives";
import { ReportExport } from "./report-export";

export function CategoryOverview() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg">หมวดหมู่และคลังอุปกรณ์</h2>
        <p className="mt-1 text-sm text-muted-foreground">จัดการหมวดหมู่ สถานที่ และรายชื่อผู้รับอุปกรณ์</p>
      </div>
      <CatalogManagement />
    </div>
  );
}

export function MaintenanceOverview() {
  const { bootstrap: { repairs, repairTotal }, canManage } = useItPreview();
  const [detailId, setDetailId] = useState<string | null>(null);
  return <div className="space-y-4"><div><h2 className="text-lg">ประวัติการซ่อมบำรุง</h2><p className="mt-1 text-sm text-muted-foreground">แสดงล่าสุด {repairs.length} จาก {repairTotal} รายการ เปิดรายละเอียดอุปกรณ์เพื่อดูประวัติและปิดงานซ่อม</p>{repairTotal > repairs.length && <p role="status" className="mt-2 text-xs text-warning">รายการนี้ไม่ใช่ประวัติซ่อมทั้งหมด ใช้ทะเบียนค้นหาอุปกรณ์หรือส่งออกรายงาน</p>}</div>{canManage && <ReportExport kind="repairs" />}<div className="overflow-hidden rounded-xl border bg-card"><Table className="min-w-[760px]"><TableHeader><TableRow><TableHead className="px-5">Ticket / อุปกรณ์</TableHead><TableHead>อาการและศูนย์บริการ</TableHead><TableHead>สถานะ</TableHead><TableHead>วันที่บันทึก</TableHead><TableHead>รายละเอียด</TableHead></TableRow></TableHeader><TableBody>{repairs.map((repair) => <TableRow key={repair.id}><TableCell className="px-5 py-5"><p className="font-mono text-xs text-info">{repair.id}</p><p className="mt-1 text-xs text-muted-foreground">{repair.tag}</p></TableCell><TableCell><p className="text-sm">{repair.issue}</p><p className="mt-1 text-xs text-muted-foreground">{repair.vendor}</p>{repair.resolution && <p className="mt-1 text-xs">{repair.resolution}</p>}</TableCell><TableCell><Badge variant="outline"><Wrench aria-hidden="true" className="size-3" />{repair.closedAt ? "ปิดงานแล้ว" : "อยู่ระหว่างซ่อม"}</Badge></TableCell><TableCell className="text-xs text-muted-foreground">{new Date(repair.openedAt).toLocaleDateString("th-TH")}</TableCell><TableCell><Button variant="outline" onClick={() => setDetailId(repair.assetId)}>เปิดอุปกรณ์</Button></TableCell></TableRow>)}</TableBody></Table>{!repairs.length && <EmptyPreview>ยังไม่มีประวัติการซ่อม</EmptyPreview>}</div>
    <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}><SheetContent className="w-full! overflow-y-auto sm:max-w-3xl!"><SheetHeader><SheetTitle>รายละเอียดอุปกรณ์และงานซ่อม</SheetTitle><SheetDescription>ตรวจสอบข้อมูลล่าสุดก่อนดำเนินการ</SheetDescription></SheetHeader>{detailId && <AssetDetail key={detailId} id={detailId} />}</SheetContent></Sheet>
  </div>;
}

export function ReportCatalog() {
  const { canManage } = useItPreview();
  const reports = [{ kind: "assets", title: "ทะเบียนครุภัณฑ์", description: "รายการอุปกรณ์ หมวดหมู่ สถานที่และสถานะ" }, { kind: "assignments", title: "ประวัติการถือครอง", description: "การมอบหมายและการรับคืนอุปกรณ์" }, { kind: "repairs", title: "ประวัติการซ่อมบำรุง", description: "อาการเสีย ศูนย์บริการ และผลการซ่อม" }] as const;
  return <div className="space-y-4"><div><h2 className="text-lg">รายงานและการส่งออก</h2><p className="mt-1 text-sm text-muted-foreground">ส่งออก CSV สูงสุด 10,000 รายการต่อครั้ง ใช้ทะเบียนเพื่อส่งออกตามตัวกรอง</p></div><div className="grid gap-4 md:grid-cols-3">{reports.map((report) => <Card key={report.kind} className="border shadow-none ring-0"><CardHeader><div className="mb-3 flex items-center justify-between"><FileSpreadsheet aria-hidden="true" className="size-6 text-primary" /><Badge variant="outline">CSV</Badge></div><CardTitle>{report.title}</CardTitle></CardHeader><CardContent className="flex flex-1 flex-col gap-5"><p className="flex-1 text-sm text-muted-foreground">{report.description}</p>{canManage ? <ReportExport kind={report.kind} /> : <p className="text-xs text-muted-foreground">ต้องมีสิทธิ์ MANAGE เพื่อส่งออก</p>}</CardContent></Card>)}</div></div>;
}
