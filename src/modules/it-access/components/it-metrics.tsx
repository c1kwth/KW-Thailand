import { Boxes, CheckCircle2, ClipboardList, Wrench } from "lucide-react";
import { useItPreview } from "./it-preview-provider";
import { MetricCard } from "./preview-primitives";

export function ItMetrics() {
  const { bootstrap: { summary } } = useItPreview();
  const metrics = [
    { label: "อุปกรณ์ทั้งหมด", value: summary.total, icon: Boxes },
    { label: "พร้อมจัดสรร", value: summary.available, icon: CheckCircle2 },
    { label: "กำลังใช้งาน", value: summary.assigned, icon: ClipboardList },
    { label: "อยู่ระหว่างซ่อม", value: summary.repair, icon: Wrench },
  ];
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(({ label, value, icon: Icon }) => <MetricCard key={label} label={label} value={value} icon={<Icon aria-hidden="true" className="size-4" />} />)}</div>;
}
