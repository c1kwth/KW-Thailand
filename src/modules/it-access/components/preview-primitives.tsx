import type { ReactNode } from "react";
import { PackageOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assetStatuses, type AssetStatus } from "../asset-preview";

export function StatusBadge({ status }: { status: AssetStatus }) {
  const tones: Record<AssetStatus, string> = {
    available: "border-success/25 bg-success/10 text-success",
    assigned: "border-info/25 bg-info/10 text-info",
    repair: "border-warning/25 bg-warning/10 text-warning",
    retired: "border-border bg-muted text-muted-foreground",
  };
  return <Badge variant="outline" className={tones[status]}><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{assetStatuses[status]}</Badge>;
}

export function PreviewSelect({ id, label, value, options, onChange }: {
  id: string; label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void;
}) {
  return <div className="grid min-w-0 gap-2">
    <Label htmlFor={id} id={`${id}-label`}>{label}</Label>
    <Select value={value || null} items={options} onValueChange={(next, details) => {
      // Paged option registration is not a user selection; it can emit a fallback to the initial item.
      if (next === null || details.reason === "none") { details.cancel(); return; }
      onChange(next);
    }}>
      <SelectTrigger id={id} className="w-full data-[size=default]:h-10"><SelectValue>{options.find((option) => option.value === value)?.label ?? "เลือกรายการ"}</SelectValue></SelectTrigger>
      <SelectContent aria-labelledby={`${id}-label`}>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}

export function EmptyPreview({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-muted-foreground"><PackageOpen aria-hidden="true" className="size-8" /><p>{children}</p></div>;
}

export function MetricCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return <Card size="sm" className="border border-border/60 shadow-none ring-0">
    <CardContent className="flex items-center justify-between gap-3">
      <div><p className="mb-1 text-xs text-muted-foreground">{label}</p><p className="numeric text-2xl font-semibold tracking-tight">{value}<span className="ml-2 text-xs font-normal text-muted-foreground">รายการ</span></p></div>
      <span className="rounded-lg border border-primary/15 bg-primary/10 p-2 text-primary">{icon}</span>
    </CardContent>
  </Card>;
}
