"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, FileChartColumn, Home, Laptop, LayoutDashboard, Plus, Wrench } from "lucide-react";
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { isItNavigationActive, itNavigationItems } from "../navigation";

const icons = { dashboard: LayoutDashboard, assets: Laptop, create: Plus, categories: Boxes, maintenance: Wrench, reports: FileChartColumn };
const rowClassName = "h-10 gap-3 rounded-lg px-3 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center data-active:bg-sidebar-primary! data-active:text-sidebar-primary-foreground!";

export function ItNavigation() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  function closeMobile() { if (isMobile) setOpenMobile(false); }

  return <nav aria-label="เมนู IT Workspace" className="it-workspace space-y-5 py-4">
    <SidebarGroup className="px-4 py-0"><SidebarMenu><SidebarMenuItem><SidebarMenuButton render={<Link href="/dashboard" />} tooltip="Home" aria-label="Home — กลับ Workspace" onClick={closeMobile} className={rowClassName}><Home aria-hidden="true" /><span>Home</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarGroup>
    <SidebarGroup className="px-4 py-0"><SidebarGroupLabel className="mb-2 px-3 font-latin text-xs">IT Workspace</SidebarGroupLabel><SidebarMenu>{itNavigationItems.map((item) => {
      const Icon = icons[item.icon];
      const active = isItNavigationActive(pathname, item.href);
      return <SidebarMenuItem key={item.href}><SidebarMenuButton render={<Link href={item.href} />} isActive={active} aria-current={active ? "page" : undefined} tooltip={item.label} aria-label={item.label} className={rowClassName} onClick={closeMobile}><Icon aria-hidden="true" /><span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>;
    })}</SidebarMenu></SidebarGroup>
  </nav>;
}
