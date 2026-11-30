"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { errorMessage, usePendingItCreates } from "./it-api";
import { useItPreview } from "./it-preview-provider";

export function PendingCreates() {
  const { pending, resolve } = usePendingItCreates();
  const { refresh, setNotice } = useItPreview();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!pending.length) return null;
  async function confirm(type: string) {
    setBusy(true); setError("");
    try {
      const result = await resolve(type);
      if (result) { setNotice(`ยืนยันคำขอเดิมแล้ว รหัส ${result.id} สามารถตรวจสอบทะเบียนก่อนสร้างรายการถัดไป`); await refresh(); }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  return <section aria-label="คำขอสร้างรายการที่ยังไม่ยืนยัน" className="space-y-3 rounded-xl border border-warning/40 p-4">
    <p className="text-sm">มีคำขอสร้างรายการที่กำลังทำงานหรือยังยืนยันผลไม่ได้ ใช้ข้อมูลและรหัสคำขอเดิมเพื่อป้องกันรายการซ้ำ ข้อมูลนี้อยู่เฉพาะแท็บปัจจุบัน</p>
    {pending.map(({ command, key }) => <div key={key} className="flex flex-wrap items-center justify-between gap-3 text-sm"><span>{command.type}</span><Button disabled={busy} variant="outline" onClick={() => void confirm(command.type)}>ยืนยันคำขอค้าง {command.type}</Button></div>)}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}
