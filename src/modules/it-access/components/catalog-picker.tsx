"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Combobox, ComboboxTrigger, ComboboxContent, ComboboxInput, ComboboxList, ComboboxItem } from "@/components/ui/combobox";
import type { CatalogRecord } from "../domain";
import { useItQuery } from "./it-api";
import { useItPreview } from "./it-preview-provider";
import { CatalogEditor } from "./catalog-management";

export function CatalogPicker({ kind, id, label, value, currentLabel, onChange, disabled = false, required = false }: { kind: "category" | "location" | "custodian"; id: string; label: string; value: string; currentLabel?: string; onChange: (value: string) => void; disabled?: boolean; required?: boolean }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CatalogRecord>({ id: value, name: currentLabel || "ค่าที่เลือกไว้", active: true, version: 0, specPresets: [] });
  const { revision, canManage } = useItPreview();
  const query = useItQuery<{ items: CatalogRecord[]; total: number }>(`/api/it/catalogs?kind=${kind}&q=${encodeURIComponent(search)}&page=${page}&pageSize=25`, revision);
  const options = (query.data?.items ?? []).filter((item) => item.active);
  const chosen = value ? options.find((item) => item.id === value) ?? (selected.id === value ? selected : { id: value, name: currentLabel || "ค่าที่เลือกไว้", active: true, version: 0, specPresets: [] }) : null;
  const empty = query.data?.total === 0 && !search;
  return <div className="grid content-start gap-2">
    <Label htmlFor={id}>{label}{required ? " *" : ""}</Label>
    <Combobox items={options} filter={null} value={chosen} disabled={disabled} autoHighlight itemToStringLabel={(item) => item.name} itemToStringValue={(item) => item.id} isItemEqualToValue={(a, b) => a.id === b.id}
      inputValue={search} onInputValueChange={(next, details) => { if (["input-change", "input-clear", "clear-press"].includes(details.reason)) { setSearch(next); setPage(1); } }}
      onOpenChange={(open) => { if (open) { setSearch(""); setPage(1); } }}
      onValueChange={(next, details) => { if (!next || details.reason === "none") { details.cancel(); return; } setSelected(next); onChange(next.id); }}>
      <ComboboxTrigger id={id} disabled={disabled} render={<Button type="button" variant="outline" className="h-10 w-full justify-between gap-2 font-normal" />}>
        <span className={`truncate ${chosen ? "" : "text-muted-foreground"}`}>{chosen?.name ?? `เลือก${label}`}</span>
      </ComboboxTrigger>
      <ComboboxContent className="it-workspace min-w-0 w-(--anchor-width)">
        <ComboboxInput showTrigger={false} aria-label={`ค้นหา${label}`} placeholder={`ค้นหา${label}…`} maxLength={100} autoComplete="off" />
        {query.loading ? <p role="status" className="p-4 text-sm text-muted-foreground">กำลังค้นหา…</p>
          : query.error ? <div role="alert" className="p-3 text-sm text-destructive">{query.error}<Button type="button" variant="link" onClick={query.retry}>ลองใหม่</Button></div>
            : <><ComboboxList>{(item: CatalogRecord) => <ComboboxItem key={item.id} value={item} className="min-h-10 px-3"><span className="min-w-0 truncate">{item.name}</span></ComboboxItem>}</ComboboxList>
              {!options.length && <p role="status" className="p-4 text-sm text-muted-foreground">{empty ? `ยังไม่มี${label}` : "ไม่พบตัวเลือกที่เปิดใช้งาน ลองเปลี่ยนคำค้นหาหรือหน้ารายการ"}</p>}
            </>}
        {query.data && query.data.total > 25 && <div className="flex items-center justify-between gap-2 border-t p-2 text-xs text-muted-foreground"><span>หน้า {page} / {Math.ceil(query.data.total / 25)}</span><div className="flex gap-1"><Button type="button" size="sm" variant="ghost" disabled={page === 1 || query.loading} onClick={() => setPage(page - 1)} aria-label={`ตัวเลือก${label}หน้าก่อน`}>ก่อน</Button><Button type="button" size="sm" variant="ghost" disabled={page * 25 >= query.data.total || query.loading} onClick={() => setPage(page + 1)} aria-label={`ตัวเลือก${label}หน้าถัดไป`}>ถัดไป</Button></div></div>}
      </ComboboxContent>
    </Combobox>
    {empty && <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>ยังไม่มี{label} กรุณาเพิ่มก่อนเลือก</span>{canManage && !disabled && <CatalogEditor kind={kind} />}</div>}
    {query.error && <p role="alert" className="text-xs text-destructive">โหลด{label}ไม่สำเร็จ เปิดตัวเลือกเพื่อลองใหม่</p>}
  </div>;
}
