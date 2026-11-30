"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { assetImageLimits, validateAssetImages } from "../asset-preview";

function AssetThumbnail({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    // Blob URLs belong to this mounted preview, not the stored asset or a remote server.
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
    {/* Blob previews are local, temporary URLs; Next image optimization is not applicable. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={image} alt={`ตัวอย่างรูป ${file.name}`} className={failed ? "hidden" : "size-full object-contain"} onError={() => setFailed(true)} />
    {failed && <p className="p-2 text-center text-xs text-destructive">เปิดรูปไม่ได้ กรุณาเลือกไฟล์ภาพที่ถูกต้อง</p>}
  </div>;
}

export function AssetImageGallery({ files, onRemove }: { files: readonly File[]; onRemove?: (index: number) => void }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{files.map((file, index) => <div key={`${file.name}-${file.lastModified}-${index}`} className="relative min-w-0">
    <AssetThumbnail file={file} />
    <p className="mt-1 truncate text-xs text-muted-foreground" title={file.name}>{file.name}</p>
    {onRemove && <Button type="button" variant="secondary" className="absolute right-1 top-1 size-9" aria-label={`ลบรูป ${file.name}`} onClick={() => onRemove(index)}><X aria-hidden="true" /></Button>}
  </div>)}</div>;
}

export function AssetImages({ files, onChange, disabled = false, maxCount = assetImageLimits.count }: { files: File[]; onChange: (files: File[]) => void; disabled?: boolean; maxCount?: number }) {
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const full = disabled || files.length >= maxCount;
  function selectFiles(incoming: File[]) {
    if (disabled) return;
    const next = [...files, ...incoming];
    const message = next.length > maxCount ? `เลือกได้อีกสูงสุด ${maxCount} รูป` : validateAssetImages(next);
    setError(message);
    if (!message) onChange(next);
  }
  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-3"><Label htmlFor="asset-images">รูปภาพครุภัณฑ์</Label><span className="text-xs text-muted-foreground">{files.length} / {maxCount} รูป</span></div>
    <div className={`rounded-xl border border-dashed transition-colors ${dragging ? "border-primary bg-primary/10" : "border-border bg-muted/10 hover:border-primary/40"}`} onDragOver={(event) => { event.preventDefault(); if (!full) setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); selectFiles(Array.from(event.dataTransfer.files)); }}>
      <Button type="button" variant="ghost" className="h-auto min-h-40 w-full flex-col gap-2 whitespace-normal rounded-xl p-6 hover:bg-primary/5" disabled={full} onClick={() => input.current?.click()} aria-describedby={error ? "asset-images-help asset-images-error" : "asset-images-help"}>
        <span className="mb-1 rounded-xl border border-primary/20 bg-primary/10 p-3 text-primary"><UploadCloud aria-hidden="true" className="size-6" /></span>
        <span className="text-sm font-medium">{disabled ? "ไม่สามารถแก้ไขรูปขณะนี้" : full ? `เลือกรูปครบ ${maxCount} รูปแล้ว` : "ลากรูปมาวาง หรือ เลือกรูปภาพ"}</span>
        <span id="asset-images-help" className="text-xs font-normal text-muted-foreground">JPEG, PNG, WebP · สูงสุด {maxCount} รูป · ไม่เกิน 8 MB ต่อรูป</span>
      </Button>
      <Input ref={input} id="asset-images" type="file" multiple accept={assetImageLimits.types.join(",")} className="hidden" disabled={full} onChange={(event) => { selectFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
    </div>
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ImagePlus aria-hidden="true" className="size-3.5" />รูปตัวอย่างอยู่บนเครื่องเท่านั้น ยังไม่อัปโหลด</p>
    {error && <p id="asset-images-error" role="alert" className="text-xs text-destructive">{error}</p>}
    <AssetImageGallery files={files} onRemove={disabled ? undefined : (index) => { onChange(files.filter((_, current) => current !== index)); setError(""); }} />
  </section>;
}
