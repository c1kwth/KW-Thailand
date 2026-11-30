export const itPages = [
  { href: "/dashboard/it-access", label: "Dashboard", icon: "dashboard" },
  { href: "/dashboard/it-access/assets", label: "ทะเบียนครุภัณฑ์", icon: "assets" },
  { href: "/dashboard/it-access/assets/new", label: "เพิ่มครุภัณฑ์", icon: "create" },
  { href: "/dashboard/it-access/categories", label: "หมวดหมู่และคลัง", icon: "categories" },
  { href: "/dashboard/it-access/maintenance", label: "ซ่อมบำรุง", icon: "maintenance" },
  { href: "/dashboard/it-access/reports", label: "รายงานและส่งออก", icon: "reports" },
] as const;

export const itNavigationItems = itPages.filter((item) => item.icon !== "create");
export type ItView = typeof itPages[number]["icon"];

export function isItNavigationActive(pathname: string, href: string) {
  const path = pathname.replace(/\/$/, "");
  return path === href || (path === "/dashboard/it-access/assets/new" && href === "/dashboard/it-access/assets");
}
