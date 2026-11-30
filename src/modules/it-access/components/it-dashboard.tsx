import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { assetStatuses, type AssetStatus } from "../asset-preview";
import { StatusBadge } from "./preview-primitives";
import { useItPreview } from "./it-preview-provider";

const statusColors: Record<AssetStatus, string> = { available: "text-primary", assigned: "text-info", repair: "text-warning", retired: "text-chart-4" };

function StatusChart() {
  const { bootstrap: { summary } } = useItPreview();
  const segments = (Object.keys(assetStatuses) as AssetStatus[]).map((status) => ({ status, count: summary[status] }));
  return <Card className="border shadow-none ring-0"><CardHeader><CardTitle>สถานะอุปกรณ์</CardTitle><CardDescription>สัดส่วนจากทะเบียนปัจจุบัน</CardDescription></CardHeader><CardContent className="flex flex-col items-center gap-6 sm:flex-row">
    <figure className="relative size-48 shrink-0" aria-label={`อุปกรณ์ทั้งหมด ${summary.total} รายการ ดูจำนวนแต่ละสถานะในรายการกำกับ`}>
      <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="20" className="text-muted" />
        {segments.map(({ status, count }, index) => {
          const percent = summary.total ? count / summary.total * 100 : 0;
          const offset = summary.total ? segments.slice(0, index).reduce((sum, item) => sum + item.count, 0) / summary.total * 100 : 0;
          return <circle key={status} cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="20" pathLength="100" strokeDasharray={`${percent} ${100 - percent}`} strokeDashoffset={-offset} className={statusColors[status]} />;
        })}
      </svg><div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="numeric text-3xl font-semibold">{summary.total}</span><span className="text-xs text-muted-foreground">อุปกรณ์ทั้งหมด</span></div>
    </figure>
    <ul className="w-full space-y-4">{segments.map(({ status, count }) => <li key={status} className="flex items-center justify-between gap-4 text-sm"><span className="flex items-center gap-2"><span aria-hidden="true" className={`size-2 rounded-full bg-current ${statusColors[status]}`} />{assetStatuses[status]}</span><span className="numeric font-medium">{count}<span className="ml-2 text-xs font-normal text-muted-foreground">{summary.total ? (count / summary.total * 100).toFixed(1) : "0"}%</span></span></li>)}</ul>
  </CardContent></Card>;
}

function CategoryChart() {
  const { bootstrap } = useItPreview();
  const categories = bootstrap.categories.map((category) => ({ category: category.name, id: category.id, count: bootstrap.categoryCounts.find((item) => item.categoryId === category.id)?.count ?? 0 }));
  const max = Math.max(1, ...categories.map((item) => item.count));
  return <Card className="border shadow-none ring-0"><CardHeader><CardTitle>อุปกรณ์ตามหมวดหมู่</CardTitle><CardDescription>จำนวนอุปกรณ์ในแต่ละกลุ่ม</CardDescription></CardHeader><CardContent><ul className="space-y-4">{categories.map(({ category, count, id }) => <li key={id} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3"><span className="text-xs text-muted-foreground">{category}</span><svg viewBox="0 0 300 16" preserveAspectRatio="none" className="h-3 w-full" aria-hidden="true"><rect width="300" height="16" rx="4" className="fill-muted" /><rect width={count / max * 300} height="16" rx="4" className="fill-primary" /></svg><span className="numeric text-right text-sm">{count}</span></li>)}</ul>{!categories.length && <p className="text-sm text-muted-foreground">ยังไม่มีหมวดหมู่</p>}<p className="mt-5 border-t pt-3 text-xs text-muted-foreground">แสดง {categories.length} จาก {bootstrap.catalogTotals.categories} หมวดหมู่{bootstrap.catalogTotals.categories > categories.length ? " เฉพาะชุดแรก ไม่ใช่รายการทั้งหมด" : ""}</p></CardContent></Card>;
}

export function ItDashboard() {
  const { bootstrap: { activities, repairs: allRepairs, repairTotal } } = useItPreview();
  const repairs = allRepairs.filter((repair) => !repair.closedAt);
  return <div className="space-y-5">
    <div className="grid gap-5 xl:grid-cols-2"><StatusChart /><CategoryChart /></div>
    <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card className="border shadow-none ring-0"><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>อุปกรณ์ที่ต้องติดตาม</CardTitle><Button nativeButton={false} render={<Link href="/dashboard/it-access/maintenance" />} variant="ghost" className="h-9 text-xs">งานซ่อม<ArrowRight aria-hidden="true" /></Button></div></CardHeader><CardContent className="space-y-3">{repairs.length ? repairs.map((repair) => <div key={repair.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3"><div className="flex items-center gap-3"><Wrench aria-hidden="true" className="size-4 text-warning" /><div><p className="text-sm font-medium">{repair.issue}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{repair.tag}</p></div></div><StatusBadge status="repair" /></div>) : <p className="text-sm text-muted-foreground">ไม่มีงานเปิดในรายการซ่อมที่โหลดมา</p>}{repairTotal > allRepairs.length && <p className="text-xs text-warning">แสดงจากงานซ่อมล่าสุด {allRepairs.length} จาก {repairTotal} รายการเท่านั้น อาจมีงานเปิดรายการอื่น</p>}</CardContent></Card>
      <Card className="border shadow-none ring-0"><CardHeader><CardTitle>กิจกรรมล่าสุด</CardTitle><CardDescription>บันทึกกิจกรรม IT ล่าสุด สูงสุด 30 รายการ</CardDescription></CardHeader><CardContent><ul className="space-y-4">{activities.map((activity) => <li key={activity.id} className="border-l-2 border-primary/30 pl-3"><p className="text-sm">{activity.action}</p><p className="mt-1 text-xs text-muted-foreground">{activity.actor} · {new Date(activity.createdAt).toLocaleString("th-TH")} · {activity.targetId}</p></li>)}</ul>{!activities.length && <p className="text-sm text-muted-foreground">ยังไม่มีกิจกรรม</p>}</CardContent></Card>
    </div>
  </div>;
}
