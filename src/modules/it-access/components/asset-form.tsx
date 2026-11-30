"use client";

import { useState, type FormEvent } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AssetSpecItem, ItAssetRecord } from "../domain";
import { AssetImages } from "./asset-images";
import { AssetTagCard } from "./asset-tag-card";
import { useItPreview } from "./it-preview-provider";
import { StatusBadge } from "./preview-primitives";
import { CatalogPicker } from "./catalog-picker";
import { errorMessage, itRequest, useItCommand, useItQuery } from "./it-api";

type AssetDraft = Pick<ItAssetRecord, "brand" | "model" | "categoryId" | "serial" | "locationId" | "purchasedOn" | "warrantyUntil" | "notes"> & { images: File[] };
type SpecRow = { id: string; label: string; value: string };

export function AssetForm({ onSaved, onCancel, asset }: { onSaved: () => void; onCancel: () => void; asset?: ItAssetRecord }) {
  const { bootstrap: { categories, locations }, refresh, setNotice } = useItPreview();
  const initialCategory = asset?.categoryId ?? categories.find((item) => item.active)?.id ?? "";
  const [draft, setDraft] = useState<AssetDraft>({
    brand: asset?.brand ?? "",
    model: asset?.model ?? "",
    categoryId: initialCategory,
    serial: asset?.serial ?? "",
    locationId: asset?.locationId ?? locations.find((item) => item.active)?.id ?? "",
    purchasedOn: asset?.purchasedOn ?? "",
    warrantyUntil: asset?.warrantyUntil ?? "",
    notes: asset?.notes ?? "",
    images: [],
  });

  const [specs, setSpecs] = useState<SpecRow[]>(() => {
    if (asset?.specs && asset.specs.length > 0) {
      return asset.specs.map((s) => ({
        id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
        label: s.label,
        value: s.value,
      }));
    }
    return [];
  });

  const [error, setError] = useState("");
  const command = useItCommand();
  const models = useItQuery<string[]>(`/api/it/models?brand=${encodeURIComponent(draft.brand)}`);
  const [uploading, setUploading] = useState(false);
  const [savedId, setSavedId] = useState("");
  const busy = command.busy || uploading;

  function update(key: Exclude<keyof AssetDraft, "images">, value: string) {
    setDraft((current) => ({ ...current, [key]: value, ...(key === "brand" ? { model: "" } : {}) }));
    setError("");
  }

  function handleCategoryChange(newCategoryId: string) {
    update("categoryId", newCategoryId);
  }

  function addSpecRow() {
    if (specs.length >= 30) return;
    const usedLabels = new Set(specs.map((s) => s.label.trim()));
    const nextPreset = categoryPresets.find((p) => !usedLabels.has(p)) ?? "";
    setSpecs((current) => [
      ...current,
      {
        id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
        label: nextPreset,
        value: "",
      },
    ]);
  }

  function removeSpecRow(idToRemove: string) {
    setSpecs((current) => current.filter((s) => s.id !== idToRemove));
  }

  function updateSpecRow(idToUpdate: string, field: "label" | "value", textValue: string) {
    setSpecs((current) =>
      current.map((s) => (s.id === idToUpdate ? { ...s, [field]: textValue } : s))
    );
  }

  const currentCategory = categories.find((c) => c.id === draft.categoryId);
  const categoryPresets = currentCategory?.specPresets ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || savedId) return;
    if (!draft.brand.trim() || !draft.model.trim()) { setError("กรุณาระบุแบรนด์และรุ่น"); return; }
    if (draft.purchasedOn && draft.warrantyUntil && draft.warrantyUntil < draft.purchasedOn) { setError("วันหมดประกันต้องไม่ก่อนวันที่จัดซื้อ"); return; }
    if (!draft.categoryId || !draft.locationId) { setError("สร้างหมวดหมู่และสถานที่ก่อนเพิ่มครุภัณฑ์"); return; }
    const { images, ...fields } = draft;
    const validSpecs: AssetSpecItem[] = specs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label.length > 0 && s.value.length > 0);
    const result = await command.run(
      asset
        ? { type: "asset.update", assetId: asset.id, expectedVersion: asset.version, ...fields, specs: validSpecs }
        : { type: "asset.create", ...fields, specs: validSpecs }
    );
    if (!result) return;
    setSavedId(result.id); setUploading(true);
    let failed = "";
    let uploaded = 0;
    for (const file of images) {
      try { await itRequest(`/api/it/assets/${encodeURIComponent(result.id)}/photos`, { method: "POST", headers: { "content-type": file.type }, body: file }); }
      catch (cause) { failed = `บันทึกอุปกรณ์แล้ว ยืนยันการอัปโหลดสำเร็จ ${uploaded} จาก ${images.length} รูป แต่รูป ${file.name} อัปโหลดไม่สำเร็จหรือยืนยันผลไม่ได้ ${errorMessage(cause)} หยุดอัปโหลดรูปที่เหลือแล้ว ตรวจสอบรูปในทะเบียนก่อนอัปโหลดอีกครั้ง`; break; }
      uploaded++;
    }
    setUploading(false);
    setNotice(asset ? "บันทึกการแก้ไขแล้ว" : "เพิ่มครุภัณฑ์แล้ว");
    await refresh();
    if (failed) { setError(failed); return; }
    onSaved();
  }

  return <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
    <Card className="border shadow-none ring-0">
      <div className="border-b p-6"><h2 className="text-base font-semibold">{asset ? "แก้ไขข้อมูลครุภัณฑ์" : "ข้อมูลครุภัณฑ์พื้นฐาน"}</h2><p className="text-xs text-muted-foreground">บันทึกข้อมูลและรูปภาพเข้าทะเบียน IT</p></div>
      <CardContent><form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy || !!savedId || command.uncertain} className="space-y-5">
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <div className="grid content-start gap-2"><Label htmlFor="new-asset-brand">แบรนด์ *</Label><Input id="new-asset-brand" required maxLength={80} value={draft.brand} onChange={(event) => update("brand", event.target.value)} placeholder="เช่น Apple, Dell, Lenovo" className="h-10" /></div>
            <div className="grid gap-2"><Label htmlFor="new-asset-model">รุ่น *</Label>
              <Combobox items={models.data ?? []} value={draft.model || null} inputValue={draft.model} onInputValueChange={(value) => update("model", value)} onValueChange={(value) => { if (typeof value === "string") update("model", value); }}>
                <ComboboxInput id="new-asset-model" required maxLength={120} autoComplete="off" placeholder="พิมพ์รุ่นหรือเลือกจากอุปกรณ์เดิม" className="h-10 w-full" />
                <ComboboxContent><ComboboxEmpty>ไม่มีรุ่นที่ตรงกัน สามารถพิมพ์รุ่นใหม่ได้</ComboboxEmpty><ComboboxList>{(model: string) => <ComboboxItem key={model} value={model} className="min-h-10">{model}</ComboboxItem>}</ComboboxList></ComboboxContent>
              </Combobox>
            </div>
            <CatalogPicker kind="category" id="new-asset-category" label="หมวดหมู่" required value={draft.categoryId} disabled={busy || !!savedId || command.uncertain} currentLabel={asset?.category ?? categories.find((item) => item.id === draft.categoryId)?.name} onChange={handleCategoryChange} />
            <div className="grid gap-2"><Label htmlFor="new-asset-serial">Serial Number</Label><Input id="new-asset-serial" maxLength={80} value={draft.serial} onChange={(event) => update("serial", event.target.value)} className="h-10 font-mono" /></div>
            <div className="grid gap-2"><Label htmlFor="new-asset-purchase">วันที่จัดซื้อ</Label><DatePicker id="new-asset-purchase" label="วันที่จัดซื้อ" value={draft.purchasedOn} onChange={(value) => update("purchasedOn", value)} /></div>
            <div className="grid gap-2"><Label htmlFor="new-asset-warranty">วันหมดประกัน</Label><DatePicker id="new-asset-warranty" label="วันหมดประกัน" value={draft.warrantyUntil} min={draft.purchasedOn || undefined} onChange={(value) => update("warrantyUntil", value)} /></div>
            <CatalogPicker kind="location" id="new-asset-location" label="สถานที่จัดเก็บ" required value={draft.locationId} disabled={busy || !!savedId || command.uncertain} currentLabel={asset?.location ?? locations.find((item) => item.id === draft.locationId)?.name} onChange={(value) => update("locationId", value)} />
            <div className="grid content-start gap-2"><p className="text-xs font-medium">สถานะ</p><div className="flex h-10 items-center"><StatusBadge status={asset?.status ?? "available"} /></div></div>
          </div>

          {/* Dynamic Spec Section */}
          <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
            <div>
              <Label className="text-sm font-semibold">สเปกอุปกรณ์ (Specification)</Label>
              <p className="text-xs text-muted-foreground">ระบุคุณสมบัติทางเทคนิคของอุปกรณ์ เช่น ซีพียู แรม ความจุ</p>
            </div>
            {specs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/10 p-6 text-center">
                <p className="text-xs text-muted-foreground">ยังไม่มีรายการสเปก</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addSpecRow}
                  disabled={busy || !!savedId}
                  className="mt-3 gap-1.5"
                >
                  <Plus className="size-4" />
                  เพิ่มสเปก
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {specs.map((row) => (
                  <div key={row.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="w-full sm:w-[180px] shrink-0">
                      <Combobox
                        items={categoryPresets}
                        value={row.label || null}
                        inputValue={row.label}
                        onInputValueChange={(val) => updateSpecRow(row.id, "label", val)}
                        onValueChange={(val) => {
                          if (typeof val === "string") updateSpecRow(row.id, "label", val);
                        }}
                      >
                        <ComboboxInput
                          maxLength={60}
                          placeholder="หัวข้อ เช่น CPU"
                          className="h-9 w-full"
                          disabled={busy || !!savedId}
                        />
                        <ComboboxContent>
                          <ComboboxEmpty>พิมพ์หัวข้อใหม่ได้</ComboboxEmpty>
                          <ComboboxList>
                            {(preset: string) => (
                              <ComboboxItem key={preset} value={preset} className="min-h-9">
                                {preset}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                        </ComboboxContent>
                      </Combobox>
                    </div>
                    <div className="flex flex-1 items-center gap-2">
                      <Input
                        value={row.value}
                        onChange={(e) => updateSpecRow(row.id, "value", e.target.value)}
                        placeholder="รายละเอียด เช่น Apple M3 Pro, 16GB"
                        maxLength={200}
                        className="h-9 flex-1"
                        disabled={busy || !!savedId}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeSpecRow(row.id)}
                        disabled={busy || !!savedId}
                        className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="ลบสเปกนี้"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addSpecRow}
                    disabled={busy || !!savedId || specs.length >= 30}
                    className="gap-1.5"
                  >
                    <Plus className="size-4" />
                    เพิ่มสเปก
                  </Button>
                </div>
              </div>
            )}
          </div>

          {!asset && <AssetImages files={draft.images} disabled={busy || !!savedId} onChange={(images) => setDraft((current) => ({ ...current, images }))} />}
          <div className="grid gap-2"><Label htmlFor="new-asset-notes">หมายเหตุ / อุปกรณ์เสริม</Label><Textarea id="new-asset-notes" maxLength={1000} value={draft.notes} onChange={(event) => update("notes", event.target.value)} rows={4} /></div>
        </fieldset>
        {models.error && <p role="status" className="text-sm text-muted-foreground">โหลดคำแนะนำรุ่นไม่ได้ สามารถพิมพ์เองได้ <Button type="button" variant="link" onClick={models.retry}>ลองใหม่</Button></p>}
        {(error || command.error) && <p role="alert" className="text-sm text-destructive">{error || command.error}</p>}
        {command.uncertain && <p role="status" className="text-sm text-warning">ยังยืนยันผลไม่ได้ ข้อมูลถูกล็อกไว้ กดบันทึกอีกครั้งเพื่อยืนยันคำขอเดิม อย่าสร้างรายการใหม่ก่อนตรวจสอบทะเบียน</p>}
        <div className="flex flex-wrap justify-end gap-3 border-t pt-5"><Button type="button" variant="outline" disabled={busy} className="h-10" onClick={savedId ? onSaved : onCancel}>{savedId ? "กลับไปตรวจสอบทะเบียน" : "ยกเลิก"}</Button>{!savedId && <Button type="submit" disabled={busy} className="h-10"><Save aria-hidden="true" />{busy ? "กำลังบันทึก…" : "บันทึกครุภัณฑ์"}</Button>}</div>
      </form></CardContent>
    </Card>

    {/* Live Device Info Card */}
    <div className="space-y-4 xl:sticky xl:top-6">
      <AssetTagCard
        tag={asset?.tag ?? ""}
        brand={draft.brand}
        model={draft.model}
        serial={draft.serial}
        categoryName={categories.find((c) => c.id === draft.categoryId)?.name || "—"}
        locationName={locations.find((l) => l.id === draft.locationId)?.name || "—"}
        statusLabel="พร้อมใช้งาน"
        specs={specs}
        showActions={false}
      />
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">รูปภาพอัปโหลดหลังสร้างทะเบียนสำเร็จ หากอัปโหลดผิดพลาด ระบบจะไม่สร้างอุปกรณ์ซ้ำ</p>
    </div>
  </div>;
}
