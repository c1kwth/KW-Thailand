"use client";

import { useState } from "react";
import Image from "next/image";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ItAssetRecord, ItCommand, ItRepairRecord } from "../domain";
import { AssetForm } from "./asset-form";
import { AssetImages } from "./asset-images";
import { AssetQrCode } from "./asset-qr-code";
import { AssetTagCard } from "./asset-tag-card";
import { CatalogPicker } from "./catalog-picker";
import { errorMessage, itRequest, useItCommand, useItQuery } from "./it-api";
import { useItPreview } from "./it-preview-provider";
import { PreviewSelect, StatusBadge } from "./preview-primitives";

type AssetDetails = { asset: ItAssetRecord; assignments: { id: string; custodian: string; assignedAt: string; returnedAt: string | null; note: string }[]; repairs: ItRepairRecord[]; activity: { id: string; action: string; createdAt: string; details: unknown }[]; historyTruncated: boolean };
type Action = "asset.assign" | "asset.return" | "repair.open" | "repair.close" | "asset.retire";
const actionLabels: Record<Action, string> = { "asset.assign": "มอบหมายอุปกรณ์", "asset.return": "รับคืนอุปกรณ์", "repair.open": "ส่งซ่อม", "repair.close": "ปิดงานซ่อม", "asset.retire": "ยุติการใช้งาน" };
const actions: Record<ItAssetRecord["status"], Action[]> = { available: ["asset.assign", "repair.open", "asset.retire"], assigned: ["asset.return"], repair: ["repair.close"], retired: [] };

export function AssetDetail({ id }: { id: string }) {
  const { revision, canManage, refresh, setNotice } = useItPreview();
  const query = useItQuery<AssetDetails>(`/api/it/assets/${encodeURIComponent(id)}`, revision);
  const [editing, setEditing] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  if (query.loading) return <p role="status" className="p-6">กำลังโหลดรายละเอียด…</p>;
  if (query.error || !query.data) return <div role="alert" className="space-y-3 p-6"><p>{query.error || "ไม่พบข้อมูล"}</p><Button onClick={query.retry}>ลองใหม่</Button></div>;
  const { asset, assignments, repairs, activity, historyTruncated } = query.data;
  if (editing) return <div className="p-6"><AssetForm key={`${id}-${asset.version}`} asset={asset} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); query.retry(); }} /></div>;

  const statusLabel = asset.status === "available" ? "พร้อมใช้งาน" : asset.status === "assigned" ? "กำลังใช้งาน" : asset.status === "repair" ? "อยู่ระหว่างซ่อม" : "ยุติการใช้งาน";
  const qrUrl = typeof window !== "undefined"
    ? `${window.location.origin}/dashboard/it-access/assets?q=${encodeURIComponent(asset.tag)}`
    : `C1RE-${asset.tag}`;

  return <div className="space-y-6 px-6 pb-6">
    {/* Header with normal full info & Eye button on far right */}
    <div className="flex items-start justify-between gap-4 border-b border-border/40 pb-5">
      <div className="space-y-1.5">
        <p className="font-mono text-xs font-semibold tracking-wider text-sky-400">{asset.tag}</p>
        <h3 className="text-xl font-bold tracking-tight text-foreground">{asset.brand} {asset.model}</h3>
        <div className="pt-0.5">
          <StatusBadge status={asset.status} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* ปุ่มตาขวาสุด สำหรับเปิด popup ป้ายสติกเกอร์ */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowTagModal(true)}
          className="h-9 gap-1.5 text-xs font-medium border-border/70 hover:bg-muted"
          title="เปิดป้ายสติกเกอร์สำหรับติดเครื่อง"
        >
          <Eye className="size-4" />
          <span className="hidden sm:inline">ป้ายทรัพย์สิน</span>
        </Button>

        {/* QR Code thumbnail (คลิกเปิด popup ได้เช่นกัน) */}
        <button
          type="button"
          onClick={() => setShowTagModal(true)}
          className="cursor-pointer overflow-hidden rounded-xl border border-border/50 p-1 transition hover:opacity-90 hover:ring-2 hover:ring-primary/40 focus:outline-hidden"
          title="คลิกเพื่อดูและพิมพ์ป้ายทรัพย์สิน"
        >
          <AssetQrCode value={qrUrl} size={56} />
        </button>
      </div>
    </div>

    {/* Popup Dialog สำหรับแสดงป้ายทรัพย์สิน */}
    <Dialog open={showTagModal} onOpenChange={setShowTagModal}>
      <DialogContent className="z-[60] sm:max-w-[620px]! p-6">
        <DialogHeader className="mb-3">
          <DialogTitle className="text-lg font-semibold">ป้ายสติกเกอร์ติดอุปกรณ์</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            สำหรับพิมพ์หรือดาวน์โหลดเพื่อนำไปติดเครื่องคอมพิวเตอร์ / อุปกรณ์
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-center pt-1">
          <AssetTagCard
            tag={asset.tag}
            brand={asset.brand}
            model={asset.model}
            serial={asset.serial}
            categoryName={asset.category}
            locationName={asset.location}
            statusLabel={statusLabel}
            specs={asset.specs}
            qrUrl={qrUrl}
            showActions={true}
          />
        </div>
      </DialogContent>
    </Dialog>

    <dl className="grid grid-cols-2 gap-4 text-sm">{[["Serial Number", asset.serial], ["หมวดหมู่", asset.category], ["ผู้ถือครอง", asset.assignee || "ยังไม่มอบหมาย"], ["สถานที่", asset.location], ["วันที่จัดซื้อ", asset.purchasedOn], ["หมดประกัน", asset.warrantyUntil]].map(([label, value]) => <div key={label}><dt className="mb-1 text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value || "ไม่มีข้อมูล"}</dd></div>)}</dl>
    {asset.specs && asset.specs.length > 0 && (
      <section className="rounded-lg border bg-muted/20 p-4">
        <h4 className="text-sm font-semibold mb-3">สเปกอุปกรณ์ (Specification)</h4>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {asset.specs.map((item, idx) => (
            <div key={`${item.label}-${idx}`} className="rounded-md bg-background/80 p-2.5 border">
              <dt className="text-xs text-muted-foreground font-medium">{item.label}</dt>
              <dd className="mt-0.5 font-medium break-words text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    )}
    <section className="rounded-lg border bg-muted/20 p-4"><h4 className="text-sm">หมายเหตุ</h4><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{asset.notes || "ไม่มีหมายเหตุ"}</p></section>
    <section className="space-y-3"><h4 className="text-sm">รูปภาพ {asset.photos.length} / 5</h4><div className="grid grid-cols-2 gap-3">{asset.photos.map((photo, index) => <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border focus-visible:ring-2 focus-visible:ring-ring">{/* The optimizer does not forward the session cookie required by private photo endpoints. */}<Image unoptimized width={512} height={512} src={photo.url} alt={`รูป ${asset.tag} ภาพที่ ${index + 1}`} className="aspect-square w-full object-contain" /></a>)}</div>{canManage && asset.status !== "retired" && asset.photos.length < 5 && <PhotoUpload key={`${asset.id}-${asset.version}`} asset={asset} onSaved={async () => { setNotice("อัปโหลดรูปแล้ว"); await refresh(); query.retry(); }} />}</section>
    {canManage && asset.status !== "retired" && <div className="space-y-4 border-t pt-5"><Button variant="outline" onClick={() => setEditing(true)}>แก้ไขข้อมูลอุปกรณ์</Button><AssetActions key={`${asset.id}-${asset.version}`} asset={asset} onSaved={async () => { setNotice("บันทึกการดำเนินการแล้ว"); await refresh(); query.retry(); }} /></div>}
    <section className="space-y-3 border-t pt-5"><h4>ประวัติการถือครอง</h4>{!assignments.length && <p className="text-sm text-muted-foreground">ไม่มีประวัติ</p>}{assignments.map((item) => <div className="rounded-lg border p-3 text-sm" key={item.id}><p>{item.custodian}</p><p className="text-xs text-muted-foreground">{new Date(item.assignedAt).toLocaleString("th-TH")} ถึง {item.returnedAt ? new Date(item.returnedAt).toLocaleString("th-TH") : "ปัจจุบัน"}</p><p>{item.note}</p></div>)}</section>
    <section className="space-y-3"><h4>ประวัติซ่อม</h4>{!repairs.length && <p className="text-sm text-muted-foreground">ไม่มีประวัติ</p>}{repairs.map((item) => <div className="rounded-lg border p-3 text-sm" key={item.id}><p>{item.issue} · {item.vendor}</p><p className="text-xs text-muted-foreground">{new Date(item.openedAt).toLocaleString("th-TH")} · {item.closedAt ? "ปิดงานแล้ว" : "อยู่ระหว่างซ่อม"}</p><p>{item.resolution}</p></div>)}</section>
    <section className="space-y-3"><h4>กิจกรรม</h4>{!activity.length && <p className="text-sm text-muted-foreground">ไม่มีประวัติ</p>}{activity.map((item) => <p key={item.id} className="text-xs text-muted-foreground">{item.action} · {new Date(item.createdAt).toLocaleString("th-TH")}</p>)}{historyTruncated && <p role="status" className="text-xs text-warning">แสดงประวัติล่าสุดบางส่วนเท่านั้น ไม่ใช่ประวัติทั้งหมด</p>}</section>
  </div>;
}

function AssetActions({ asset, onSaved }: { asset: ItAssetRecord; onSaved: () => Promise<void> }) {
  const choices = actions[asset.status];
  const [action, setAction] = useState<Action>(choices[0]);
  const [custodianId, setCustodianId] = useState("");
  const [locationId, setLocationId] = useState(asset.locationId ?? "");
  const [note, setNote] = useState("");
  const [vendor, setVendor] = useState("");
  const [confirm, setConfirm] = useState(false);
  const command = useItCommand();
  const base = { assetId: asset.id, expectedVersion: asset.version };
  async function submit() {
    let payload: ItCommand;
    switch (action) {
      case "asset.assign": payload = { type: action, ...base, custodianId, locationId: locationId || undefined, note }; break;
      case "asset.return": payload = { type: action, ...base, locationId: locationId || undefined, note }; break;
      case "repair.open": payload = { type: action, ...base, issue: note, vendor }; break;
      case "repair.close": payload = { type: action, ...base, resolution: note }; break;
      case "asset.retire": payload = { type: action, ...base, reason: note }; break;
    }
    if (await command.run(payload)) await onSaved();
  }
  return <form className="space-y-4 rounded-xl border p-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}><fieldset disabled={command.busy || command.uncertain} className="space-y-4"><PreviewSelect id="asset-action" label="ดำเนินการ" value={action} options={choices.map((value) => ({ value, label: actionLabels[value] }))} onChange={(value) => { setAction(value as Action); setConfirm(false); setNote(""); setLocationId(asset.locationId ?? ""); }} />
    {action === "asset.assign" && (
      <>
        <CatalogPicker kind="custodian" id="asset-custodian" label="ผู้รับอุปกรณ์" required value={custodianId} disabled={command.busy || command.uncertain} onChange={setCustodianId} />
        <CatalogPicker kind="location" id="asset-assign-location" label="สถานที่จัดเก็บ / ประจำการ" value={locationId} currentLabel={asset.location} disabled={command.busy || command.uncertain} onChange={setLocationId} />
      </>
    )}
    {action === "asset.return" && (
      <CatalogPicker kind="location" id="asset-return-location" label="สถานที่ส่งคืน / คลังจัดเก็บ" value={locationId} currentLabel={asset.location} disabled={command.busy || command.uncertain} onChange={setLocationId} />
    )}
    {action === "repair.open" && <div className="space-y-2"><Label htmlFor="repair-vendor">ศูนย์บริการ *</Label><Input id="repair-vendor" required maxLength={120} value={vendor} onChange={(event) => setVendor(event.target.value)} /></div>}
    <div className="space-y-2"><Label htmlFor="asset-action-note">{action === "repair.open" ? "อาการเสีย *" : action === "repair.close" ? "ผลการซ่อม *" : action === "asset.retire" ? "เหตุผลยุติการใช้งาน *" : "หมายเหตุ"}</Label><Textarea id="asset-action-note" required={["repair.open", "repair.close", "asset.retire"].includes(action)} maxLength={action === "asset.retire" || action === "asset.assign" ? 500 : 1000} value={note} onChange={(event) => setNote(event.target.value)} /></div>
    {action === "asset.retire" && <Button type="button" variant="outline" onClick={() => setConfirm(!confirm)} aria-pressed={confirm}>{confirm ? "ยืนยันแล้ว อุปกรณ์จะไม่สามารถใช้งานต่อ" : "ยืนยันความเข้าใจว่าจะยุติการใช้งานถาวร"}</Button>}
    </fieldset>
    {command.error && <p role="alert" className="text-sm text-destructive">{command.error}</p>}
    {command.uncertain && <p role="status" className="text-sm text-warning">ข้อมูลถูกล็อกไว้ กดปุ่มเพื่อยืนยันคำขอเดิมก่อนเปลี่ยนรายการ</p>}
    <Button type="submit" disabled={command.busy || (action === "asset.assign" && !custodianId) || (action === "asset.retire" && !confirm)} variant={action === "asset.retire" ? "destructive" : "default"}>{command.busy ? "กำลังบันทึก…" : actionLabels[action]}</Button>
  </form>;
}

function PhotoUpload({ asset, onSaved }: { asset: ItAssetRecord; onSaved: () => Promise<void> }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [uncertain, setUncertain] = useState(false);
  async function upload() {
    if (busy || uncertain) return;
    setBusy(true); setMessage("");
    let uploaded = 0;
    try {
      for (const file of files) { await itRequest(`/api/it/assets/${encodeURIComponent(asset.id)}/photos`, { method: "POST", headers: { "content-type": file.type }, body: file }); uploaded++; }
      setFiles([]); await onSaved();
    } catch (error) { setUncertain(true); setMessage(`อัปโหลดสำเร็จที่ยืนยันแล้ว ${uploaded} รูป ${errorMessage(error)} กดโหลดข้อมูลใหม่เพื่อตรวจสอบรูปก่อนลองอีกครั้ง`); }
    finally { setBusy(false); }
  }
  return <fieldset disabled={busy || uncertain} className="space-y-3"><AssetImages files={files} onChange={setFiles} disabled={busy || uncertain} maxCount={5 - asset.photos.length} />{message && <p role="alert" className="text-sm text-destructive">{message}</p>}<Button disabled={!files.length || files.length > 5 - asset.photos.length || busy || uncertain} onClick={() => void upload()}>{busy ? "กำลังอัปโหลด…" : "อัปโหลดรูป"}</Button>{files.length > 5 - asset.photos.length && <p className="text-sm text-destructive">เพิ่มได้อีก {5 - asset.photos.length} รูปเท่านั้น</p>}</fieldset>;
}
