"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { itPages } from "../navigation";
import { CategoryCreateDialog } from "./category-create-dialog";
import { useItPreview } from "./it-preview-provider";

export function ItHeader() {
  const { canManage } = useItPreview();
  const pathname = usePathname().replace(/\/$/, "");
  const page = itPages.find((item) => item.href === pathname) ?? itPages[0];
  return <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="truncate text-[10px] leading-4 text-muted-foreground"><Link href="/dashboard">Office Workspace</Link><span aria-hidden="true"> / </span><Link href="/dashboard/it-access">IT Access</Link></p>
      <div className="flex min-w-0 items-center gap-2"><h1 className="truncate text-base! font-semibold">{page.label}</h1><Badge variant="outline" className="hidden shrink-0 border-primary/20 text-[10px] text-primary sm:inline-flex">{canManage ? "จัดการ" : "อ่านอย่างเดียว"}</Badge></div>
    </div>
    {canManage && (page.icon === "categories" ? <CategoryCreateDialog /> : page.icon !== "create" && <Button nativeButton={false} render={<Link href="/dashboard/it-access/assets/new" />} className="h-9 shrink-0"><Plus aria-hidden="true" />เพิ่มครุภัณฑ์</Button>)}
  </div>;
}
