"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CatalogRecord, CustodianRecord, ItCommand } from "../domain";
import { useItCommand, useItQuery } from "./it-api";
import { useItPreview } from "./it-preview-provider";
import { EmptyPreview } from "./preview-primitives";

type Kind = "category" | "location" | "custodian";
const labels: Record<Kind, string> = { category: "หมวดหมู่", location: "สถานที่", custodian: "ผู้รับอุปกรณ์" };

export function CatalogEditor({ kind, record }: { kind: Kind; record?: CatalogRecord | CustodianRecord }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const { canManage } = useItPreview();
  if (!canManage) return null;
  return <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next); }}><DialogTrigger render={<Button variant={record ? "outline" : "default"} className="h-9" />}>{record ? "แก้ไข" : `เพิ่ม${labels[kind]}`}</DialogTrigger><DialogContent><DialogHeader><DialogTitle>{record ? "แก้ไข" : "เพิ่ม"}{labels[kind]}</DialogTitle><DialogDescription>รายการที่ปิดใช้ยังคงอยู่ในประวัติ แต่เลือกใช้กับรายการใหม่ไม่ได้</DialogDescription></DialogHeader><CatalogEditorForm key={`${record?.id ?? "new"}-${record?.version ?? 0}-${open}`} kind={kind} record={record} onBusyChange={setSaving} onSaved={() => setOpen(false)} /></DialogContent></Dialog>;
}

function CatalogEditorForm({ kind, record, onSaved, onBusyChange }: { kind: Kind; record?: CatalogRecord | CustodianRecord; onSaved: () => void; onBusyChange: (value: boolean) => void }) {
  const [name, setName] = useState(record?.name ?? "");
  const [reference, setReference] = useState(record && "reference" in record ? record.reference : "");
  const [active, setActive] = useState(record?.active ?? true);
  const [specPresets, setSpecPresets] = useState<string[]>(() => (record && "specPresets" in record && Array.isArray(record.specPresets) ? record.specPresets : []));
  const [newPreset, setNewPreset] = useState("");
  const command = useItCommand();
  const { refresh, setNotice } = useItPreview();

  function addPreset(customText?: string) {
    const raw = customText !== undefined ? customText : newPreset;
    const items = raw
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 60);

    if (items.length === 0) return;

    setSpecPresets((current) => {
      const next = [...current];
      for (const item of items) {
        if (!next.includes(item) && next.length < 30) {
          next.push(item);
        }
      }
      return next;
    });
    setNewPreset("");
  }

  function removePreset(indexToRemove: number) {
    setSpecPresets(specPresets.filter((_, idx) => idx !== indexToRemove));
  }

  async function submit() {
    onBusyChange(true);
    let payload: ItCommand;
    if (record) {
      payload = kind === "custodian"
        ? { type: "custodian.update", id: record.id, expectedVersion: record.version, name, reference, active }
        : kind === "category"
        ? { type: "catalog.update", kind: "category", id: record.id, expectedVersion: record.version, name, active, specPresets }
        : { type: "catalog.update", kind: "location", id: record.id, expectedVersion: record.version, name, active };
    } else {
      payload = kind === "custodian"
        ? { type: "custodian.create", name, reference }
        : kind === "category"
        ? { type: "category.create", name, specPresets }
        : { type: "location.create", name };
    }
    try { if (await command.run(payload)) { setNotice(`บันทึก${labels[kind]}แล้ว`); await refresh(); onSaved(); } }
    finally { onBusyChange(false); }
  }
  return <form onSubmit={(event) => { event.preventDefault(); void submit(); }} className="space-y-4">
    <fieldset disabled={command.busy || command.uncertain} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="catalog-name">ชื่อ{labels[kind]} *</Label><Input id="catalog-name" required maxLength={kind === "category" ? 80 : kind === "location" ? 120 : 191} value={name} onChange={(event) => setName(event.target.value)} /></div>
      {kind === "custodian" && <div className="space-y-2"><Label htmlFor="catalog-reference">รหัสอ้างอิง</Label><Input id="catalog-reference" maxLength={80} value={reference} onChange={(event) => setReference(event.target.value)} /><p className="text-xs text-muted-foreground">รายชื่อผู้รับอุปกรณ์ไม่ใช่บัญชีเข้าสู่ระบบ Workspace</p></div>}
      {kind === "category" && (
        <div className="space-y-2">
          <Label htmlFor="category-spec-preset">หัวข้อสเปกเริ่มต้น (Spec Presets)</Label>
          <div className="flex gap-2">
            <Input
              id="category-spec-preset"
              maxLength={500}
              placeholder="เช่น CPU, RAM หรือคั่นด้วยจุลภาค เช่น 1, 2, 3"
              value={newPreset}
              onChange={(e) => {
                const val = e.target.value;
                if (val.includes(",") || val.includes("，") || val.includes("\n")) {
                  addPreset(val);
                } else {
                  setNewPreset(val);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addPreset();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={() => addPreset()} disabled={!newPreset.trim() || specPresets.length >= 30} className="shrink-0 gap-1">
              <Plus className="size-4" />
              เพิ่ม
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">หัวข้อสเปกเริ่มต้นสำหรับสร้างครุภัณฑ์ในหมวดหมู่นี้ (สูงสุด 30 หัวข้อ)</p>
          {specPresets.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {specPresets.map((preset, idx) => (
                <span
                  key={`${preset}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                >
                  {preset}
                  <button
                    type="button"
                    onClick={() => removePreset(idx)}
                    className="ml-0.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`ลบ ${preset}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {record && <div className="flex items-center gap-3"><Checkbox id="catalog-active" checked={active} onCheckedChange={(checked) => setActive(checked === true)} /><Label htmlFor="catalog-active">เปิดใช้งาน ยกเลิกเครื่องหมายเพื่อปิดใช้</Label></div>}
    </fieldset>
    {command.error && <p role="alert" className="text-sm text-destructive">{command.error}</p>}
    {command.uncertain && <p role="status" className="text-sm text-warning">ข้อมูลถูกล็อกไว้ กดบันทึกเพื่อยืนยันคำขอเดิมก่อนสร้างรายการใหม่</p>}
    <Button type="submit" disabled={command.busy || !name.trim()}>{command.busy ? "กำลังบันทึก…" : "บันทึก"}</Button>
  </form>;
}

export function CatalogManagement() {
  const [kind, setKind] = useState<Kind>("category");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { revision, canManage } = useItPreview();
  const query = useItQuery<{ items: (CatalogRecord | CustodianRecord)[]; total: number }>(`/api/it/catalogs?kind=${kind}&q=${encodeURIComponent(search)}&page=${page}&pageSize=25`, revision);
  return <section className="space-y-4"><div className="flex flex-wrap gap-2">{(Object.keys(labels) as Kind[]).map((key) => <Button key={key} variant={kind === key ? "default" : "outline"} aria-pressed={kind === key} onClick={() => { setKind(key); setSearch(""); setPage(1); }}>{labels[key]}</Button>)}<div className="ml-auto">{canManage && <CatalogEditor key={kind} kind={kind} />}</div></div><Input aria-label={`ค้นหา${labels[kind]}`} maxLength={100} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={`ค้นหา${labels[kind]}`} />
    {query.error && <p role="alert" className="text-destructive">{query.error}<Button variant="link" onClick={query.retry}>ลองใหม่</Button></p>}<div className="overflow-hidden rounded-xl border bg-card" aria-busy={query.loading}><Table><TableHeader><TableRow><TableHead className="px-5">ชื่อ</TableHead><TableHead>สถานะ</TableHead>{canManage && <TableHead className="text-right">จัดการ</TableHead>}</TableRow></TableHeader><TableBody>{query.data?.items.map((item) => <TableRow key={item.id}><TableCell className="px-5 py-4">{item.name}{"reference" in item && item.reference && <p className="mt-1 text-xs text-muted-foreground">{item.reference}</p>}{"specPresets" in item && Array.isArray(item.specPresets) && item.specPresets.length > 0 && <p className="mt-1 text-xs text-muted-foreground">สเปกเริ่มต้น: {item.specPresets.join(", ")}</p>}</TableCell><TableCell>{item.active ? "เปิดใช้" : "ปิดใช้"}</TableCell>{canManage && <TableCell className="text-right"><CatalogEditor key={`${item.id}-${item.version}`} kind={kind} record={item} /></TableCell>}</TableRow>)}</TableBody></Table>{query.loading && <p role="status" className="p-8 text-center">กำลังโหลด…</p>}{query.data && !query.data.items.length && <EmptyPreview>ไม่พบรายการ</EmptyPreview>}<div className="flex items-center justify-between gap-3 border-t p-4 text-xs"><span>{query.data?.total ?? 0} รายการ · หน้า {page}</span><div className="flex gap-2"><Button variant="outline" disabled={page <= 1 || query.loading} onClick={() => setPage(page - 1)}>ก่อนหน้า</Button><Button variant="outline" disabled={query.loading || page * 25 >= (query.data?.total ?? 0)} onClick={() => setPage(page + 1)}>ถัดไป</Button></div></div></div>
  </section>;
}
