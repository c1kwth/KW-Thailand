"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function DatePicker({ id, label, value, onChange, min }: { id: string; label: string; value: string; onChange: (value: string) => void; min?: string }) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : undefined;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger render={<Button id={id} type="button" variant="outline" aria-label={`${label}: ${value || "ยังไม่ระบุ"}`} className="h-10 w-full justify-start font-normal" />}><CalendarIcon aria-hidden="true" /><span className={value ? "" : "text-muted-foreground"}>{selected ? format(selected, "d MMM yyyy", { locale: th }) : "เลือกวันที่"}</span></PopoverTrigger>
    <PopoverContent align="start" className="it-workspace w-auto p-0">
      <Calendar mode="single" locale={th} selected={selected} defaultMonth={selected ?? (min ? parseISO(min) : undefined)} disabled={min ? { before: parseISO(min) } : undefined} onSelect={(date) => { onChange(date ? format(date, "yyyy-MM-dd") : ""); setOpen(false); }} className="[--cell-size:2.5rem]" />
      <Button type="button" variant="ghost" className="mx-2 mb-2" onClick={() => { onChange(""); setOpen(false); }}>ล้างวันที่</Button>
    </PopoverContent>
  </Popover>;
}
