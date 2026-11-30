"use client";

import { useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { AssetFilters as Filters } from "../asset-preview";
import type { ItAssetRecord } from "../domain";
import { EmptyPreview, PreviewSelect, StatusBadge } from "./preview-primitives";
import { AssetFilters } from "./asset-filters";
import { useItPreview } from "./it-preview-provider";
import { useItQuery } from "./it-api";
import { AssetDetail } from "./asset-detail";
import { ReportExport } from "./report-export";

export function assetQueryString(filters: Filters, page: number, pageSize: number, ascending: boolean) {
  const params = new URLSearchParams({ q: filters.search, page: String(page), pageSize: String(pageSize), direction: ascending ? "asc" : "desc" });
  for (const key of ["category", "location", "status"] as const) for (const value of filters[key]) params.append(key, value);
  return params.toString();
}

export function AssetDirectory() {
  const { revision, canManage, bootstrap } = useItPreview();
  const [filters, setFilters] = useState<Filters>({ search: "", category: [], status: [], location: [] });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [ascending, setAscending] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const query = useItQuery<{ items: ItAssetRecord[]; total: number }>(`/api/it/assets?${assetQueryString(filters, page, pageSize, ascending)}`, revision);
  const visible = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) { setFilters((current) => ({ ...current, [key]: value })); setPage(1); setSelected([]); }
  function toggleSelection(id: string, checked: boolean) { setSelected((current) => checked ? [...new Set([...current, id])] : current.filter((value) => value !== id)); }

  return <div className="space-y-4">
    <AssetFilters filters={filters} selectedCount={selected.length} onChange={updateFilter} onClear={() => { setFilters({ search: "", category: [], status: [], location: [] }); setPage(1); setSelected([]); }} />
    {(bootstrap.catalogTotals.categories > bootstrap.categories.length || bootstrap.catalogTotals.locations > bootstrap.locations.length) && <p className="text-xs text-muted-foreground">ตัวกรองแสดงหมวดหมู่และสถานที่ชุดแรกเท่านั้น ใช้คำค้นหาหรือหน้าจัดการคลังเพื่อค้นหารายการอื่น</p>}
    {canManage && <div className="flex flex-wrap gap-3">{([{ kind: "assets", label: "ทะเบียน CSV" }, { kind: "assignments", label: "การถือครอง CSV" }, { kind: "repairs", label: "ประวัติซ่อม CSV" }] as const).map(({ kind, label }) => <ReportExport key={kind} kind={kind} query={assetQueryString(filters, 1, pageSize, ascending)} label={label} />)}<p className="w-full text-xs text-muted-foreground">ส่งออกตามตัวกรองทั้งหมด ไม่จำกัดเฉพาะแถวที่เลือกหรือหน้าปัจจุบัน</p></div>}
    {query.error && <div role="alert" className="rounded-xl border p-4 text-destructive">{query.error}<Button variant="outline" onClick={query.retry} className="ml-3">ลองใหม่</Button></div>}
    <div className="overflow-hidden rounded-xl border bg-card" aria-busy={query.loading}>
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4"><h2 className="text-base font-semibold">ทะเบียนครุภัณฑ์</h2><span className="numeric text-xs text-muted-foreground">{query.loading ? "กำลังโหลด…" : `${total} รายการ`}</span></div>
      <Table className="min-w-[900px] text-[13px]"><TableHeader className="bg-muted/30"><TableRow>
        <TableHead className="w-12 px-4"><Checkbox aria-label="เลือกทั้งหมดในหน้านี้" checked={visible.length > 0 && visible.every((asset) => selected.includes(asset.id))} indeterminate={visible.some((asset) => selected.includes(asset.id)) && !visible.every((asset) => selected.includes(asset.id))} onCheckedChange={(checked) => setSelected(checked ? visible.map((asset) => asset.id) : [])} /></TableHead>
        <TableHead>รหัส / Serial</TableHead><TableHead aria-sort={ascending ? "ascending" : "descending"}><Button variant="ghost" className="h-10 -ml-2" onClick={() => { setAscending(!ascending); setPage(1); }}>อุปกรณ์<ArrowDownUp aria-hidden="true" /></Button></TableHead><TableHead>ผู้ถือครอง / สถานที่</TableHead><TableHead>สถานะ</TableHead><TableHead>หมดประกัน</TableHead><TableHead className="text-right">รายละเอียด</TableHead>
      </TableRow></TableHeader><TableBody>{visible.map((asset) => <TableRow key={asset.id} data-state={selected.includes(asset.id) ? "selected" : undefined}>
        <TableCell className="px-4"><Checkbox aria-label={`เลือก ${asset.tag}`} checked={selected.includes(asset.id)} onCheckedChange={(checked) => toggleSelection(asset.id, checked === true)} /></TableCell>
        <TableCell className="py-4"><span className="font-mono text-xs text-info">{asset.tag}</span><p className="mt-1 font-mono text-xs text-muted-foreground">{asset.serial || "ไม่มี Serial"}</p></TableCell>
        <TableCell><span className="font-medium">{asset.brand} {asset.model}</span><p className="mt-1 text-xs text-muted-foreground">{asset.category}</p></TableCell>
        <TableCell>{asset.assignee || "ยังไม่มอบหมาย"}<p className="mt-1 text-xs text-muted-foreground">{asset.location}</p></TableCell>
        <TableCell><StatusBadge status={asset.status} /></TableCell><TableCell className="numeric text-xs text-muted-foreground">{asset.warrantyUntil || "ไม่มีข้อมูล"}</TableCell>
        <TableCell className="text-right"><Button variant="ghost" className="size-10" aria-label={`ดูรายละเอียด ${asset.tag}`} onClick={() => setDetailId(asset.id)}><Eye aria-hidden="true" /></Button></TableCell>
      </TableRow>)}</TableBody></Table>
      {query.loading && <p role="status" className="p-10 text-center text-muted-foreground">กำลังโหลดทะเบียน…</p>}
      {!query.loading && !query.error && !visible.length && <EmptyPreview>{page > 1 ? "ไม่มีรายการในหน้านี้ กดหน้าก่อนหรือล้างตัวกรอง" : "ไม่พบอุปกรณ์ ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง"}</EmptyPreview>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3"><p className="numeric text-xs text-muted-foreground">{visible.length ? `${(page - 1) * pageSize + 1} ถึง ${Math.min(page * pageSize, total)}` : "0"} จาก {total} รายการ</p><PreviewSelect id="asset-page-size" label="รายการต่อหน้า" value={String(pageSize)} options={[5, 25, 50, 100].map((value) => ({ value: String(value), label: String(value) }))} onChange={(value) => { setPageSize(Number(value)); setPage(1); setSelected([]); }} /><div className="flex items-center gap-3"><Button variant="outline" className="size-10" disabled={page === 1 || query.loading} onClick={() => { setPage(page - 1); setSelected([]); }} aria-label="หน้าก่อนหน้า"><ChevronLeft aria-hidden="true" /></Button><span className="numeric text-xs">{page} / {pageCount}</span><Button variant="outline" className="size-10" disabled={page >= pageCount || query.loading} onClick={() => { setPage(page + 1); setSelected([]); }} aria-label="หน้าถัดไป"><ChevronRight aria-hidden="true" /></Button></div></div>
    </div>
    <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}><SheetContent className="w-full! overflow-y-auto sm:max-w-3xl!"><SheetHeader className="border-b p-6"><SheetTitle>รายละเอียดครุภัณฑ์</SheetTitle><SheetDescription>ข้อมูลล่าสุด ประวัติ และการดำเนินการ</SheetDescription></SheetHeader>{detailId && <AssetDetail key={detailId} id={detailId} />}</SheetContent></Sheet>
  </div>;
}
