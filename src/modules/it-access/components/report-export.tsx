"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage, ItRequestError } from "./it-api";

export function ReportExport({ kind, query = "", label = "ดาวน์โหลด CSV" }: { kind: "assets" | "assignments" | "repairs"; query?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/it/reports?kind=${kind}${query ? `&${query}` : ""}`, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok || !response.headers.get("content-type")?.includes("text/csv")) {
        const data = await response.json();
        throw new ItRequestError(data.error?.code ?? "EXPORT_FAILED", data.error?.message ?? "ส่งออกไม่สำเร็จ ลองลดช่วงข้อมูลหรือตัวกรอง", response.status);
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `it-${kind}.csv`; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2"><Button variant="outline" className="h-10" disabled={busy} onClick={() => void download()}><Download aria-hidden="true" />{busy ? "กำลังส่งออก…" : label}</Button>{error && <p role="alert" className="text-sm text-destructive">{error} ปรับตัวกรองให้แคบลงแล้วลองใหม่ จำกัดไม่เกิน 10,000 รายการ</p>}</div>;
}
