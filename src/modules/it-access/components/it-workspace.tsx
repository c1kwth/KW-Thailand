"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ItView } from "../navigation";
import { AssetDirectory } from "./asset-directory";
import { AssetForm } from "./asset-form";
import { ItDashboard } from "./it-dashboard";
import { ItMetrics } from "./it-metrics";
import { useItPreview } from "./it-preview-provider";
import { CategoryOverview, MaintenanceOverview, ReportCatalog } from "./secondary-views";
import { PendingCreates } from "./pending-creates";

export function ItWorkspace({ view }: { view: ItView }) {
  const { notice, refresh, refreshing, refreshError, canManage } = useItPreview();
  const router = useRouter();

  return <main className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">
    <PendingCreates />
    <div className="flex flex-wrap items-center justify-between gap-3">{notice && <p role="status" className="text-sm text-success">{notice}</p>}<Button className="ml-auto" variant="outline" disabled={refreshing} onClick={() => void refresh()}>{refreshing ? "กำลังโหลด…" : "โหลดข้อมูลใหม่"}</Button></div>
    {refreshError && <p role="alert" className="text-sm text-destructive">{refreshError} ข้อมูลสรุปอาจไม่เป็นปัจจุบัน</p>}
    {(view === "assets" || view === "dashboard") && <ItMetrics />}
    {view === "dashboard" && <ItDashboard />}
    {view === "assets" && <AssetDirectory />}
    {view === "create" && (canManage ? <AssetForm onCancel={() => router.push("/dashboard/it-access/assets")} onSaved={() => router.push("/dashboard/it-access/assets")} /> : <p role="alert">ไม่มีสิทธิ์เพิ่มครุภัณฑ์</p>)}
    {view === "categories" && <CategoryOverview />}
    {view === "maintenance" && <MaintenanceOverview />}
    {view === "reports" && <ReportCatalog />}
  </main>;
}
