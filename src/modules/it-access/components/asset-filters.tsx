"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { assetStatuses, type AssetFilters as Filters } from "../asset-preview";
import { useItPreview } from "./it-preview-provider";

export function AssetFilters({ filters, selectedCount, onChange, onClear }: {
  filters: Filters; selectedCount: number;
  onChange: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  onClear: () => void;
}) {
  const { bootstrap: { categories, locations } } = useItPreview();
  const groups = [
    { key: "category", label: "หมวดหมู่", options: categories.map((item) => ({ value: item.id, label: item.name })) },
    { key: "status", label: "สถานะ", options: Object.entries(assetStatuses).map(([value, label]) => ({ value, label })) },
    { key: "location", label: "สถานที่", options: locations.map((item) => ({ value: item.id, label: item.name })) },
  ] as const;
  const active = groups.flatMap((group) => filters[group.key].map((value) => ({ key: group.key, groupLabel: group.label, value, label: group.options.find((item) => item.value === value)?.label ?? value })));

  return <div className="space-y-3 rounded-xl border bg-card p-3">
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="h-10 min-w-48 flex-1 sm:max-w-md"><InputGroupAddon><Search aria-hidden="true" /></InputGroupAddon><InputGroupInput maxLength={100} aria-label="ค้นหาครุภัณฑ์" placeholder="ค้นหารหัส, อุปกรณ์, Serial หรือผู้ถือครอง…" value={filters.search} onChange={(event) => onChange("search", event.target.value)} /></InputGroup>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" className="h-10" />}><SlidersHorizontal aria-hidden="true" />Filter{active.length > 0 && <Badge variant="secondary">{active.length}</Badge>}<ChevronDown aria-hidden="true" /></DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuGroup>{groups.map((group) => <DropdownMenuSub key={group.key}>
            <DropdownMenuSubTrigger className="min-h-10"><span>{group.label}</span>{filters[group.key].length > 0 && <span className="ml-auto text-xs text-muted-foreground">{filters[group.key].length} ค่า</span>}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-w-[calc(100vw-2rem)] min-w-56">
              <DropdownMenuCheckboxItem checked={filters[group.key].length === 0} closeOnClick={false} className="min-h-10" onCheckedChange={() => onChange(group.key, [])}>ทั้งหมด</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              {group.options.map((option) => <DropdownMenuCheckboxItem key={option.value} disabled={!filters[group.key].includes(option.value) && filters[group.key].length >= 20} checked={filters[group.key].includes(option.value)} closeOnClick={false} className="min-h-10" onCheckedChange={(checked) => onChange(group.key, checked ? [...filters[group.key], option.value] : filters[group.key].filter((value) => value !== option.value))}>{option.label}</DropdownMenuCheckboxItem>)}
              {filters[group.key].length >= 20 && <p role="status" className="p-2 text-xs text-muted-foreground">เลือกได้สูงสุด 20 ค่า</p>}
            </DropdownMenuSubContent>
          </DropdownMenuSub>)}</DropdownMenuGroup>
          <DropdownMenuSeparator /><DropdownMenuItem className="min-h-10" onClick={onClear}><X aria-hidden="true" />ล้างตัวกรองทั้งหมด</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {(active.length > 0 || filters.search) && <Button variant="ghost" className="h-10" aria-label="ล้างตัวกรองทั้งหมด" onClick={onClear}><X aria-hidden="true" /></Button>}
      <span className="ml-auto text-xs text-muted-foreground">เลือก {selectedCount} รายการ</span>
    </div>
    {active.length > 0 && <div className="flex flex-wrap gap-2">{active.map((item) => <Button key={`${item.key}-${item.value}`} variant="secondary" className="h-8 max-w-full text-xs" onClick={() => onChange(item.key, filters[item.key].filter((value) => value !== item.value))} aria-label={`ล้างตัวกรอง${item.groupLabel} ${item.label}`}><span className="truncate">{item.groupLabel}: {item.label}</span><X aria-hidden="true" className="size-3" /></Button>)}</div>}
  </div>;
}
