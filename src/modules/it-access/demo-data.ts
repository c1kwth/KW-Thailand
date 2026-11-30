import type { AssetPreview } from "./asset-preview";

// Deliberately synthetic: never replace these with production records in a client bundle.
export const demoCategories = ["โน้ตบุ๊ก", "จอภาพ", "แท็บเล็ต", "เครือข่าย", "อุปกรณ์เสริม"];
export const demoLocations = ["คลัง IT ตัวอย่าง", "สำนักงาน A (จำลอง)", "สำนักงาน B (จำลอง)"];

const deviceIdentity: Record<string, Pick<AssetPreview, "brand" | "model">> = {
  "DEMO-001": { brand: "Apple", model: "MacBook Pro 14″" },
  "DEMO-002": { brand: "Dell", model: "UltraSharp 27″" },
  "DEMO-003": { brand: "Apple", model: "iPad Air 11″" },
  "DEMO-004": { brand: "Lenovo", model: "ThinkPad X1 Carbon" },
  "DEMO-005": { brand: "Generic (ตัวอย่าง)", model: "Wi-Fi 6 Access Point" },
  "DEMO-006": { brand: "Generic (ตัวอย่าง)", model: "USB-C Docking Station" },
  "DEMO-007": { brand: "Dell", model: "Latitude 5440" },
  "DEMO-008": { brand: "Generic (ตัวอย่าง)", model: "Monitor 24″" },
};

export const demoAssets: AssetPreview[] = [
  { id: "DEMO-001", name: 'MacBook Pro 14″', category: "โน้ตบุ๊ก", serial: "SAMPLE-NB-001", assignee: "ผู้ใช้ตัวอย่าง 01", location: demoLocations[1], status: "assigned", purchasedOn: "2026-02-10", warrantyUntil: "2029-02-10", notes: "ชุดตัวอย่าง: ตัวเครื่องและอะแดปเตอร์" },
  { id: "DEMO-002", name: 'Dell UltraSharp 27″', category: "จอภาพ", serial: "SAMPLE-MN-002", assignee: "", location: demoLocations[0], status: "available", purchasedOn: "2026-03-12", warrantyUntil: "2029-03-12", notes: "ชุดตัวอย่าง: จอภาพและสาย USB-C" },
  { id: "DEMO-003", name: 'iPad Air 11″', category: "แท็บเล็ต", serial: "SAMPLE-TB-003", assignee: "ผู้ใช้ตัวอย่าง 02", location: demoLocations[2], status: "assigned", purchasedOn: "2026-04-05", warrantyUntil: "2027-04-05", notes: "ชุดตัวอย่าง: แท็บเล็ตพร้อมเคส" },
  { id: "DEMO-004", name: "ThinkPad X1 Carbon", category: "โน้ตบุ๊ก", serial: "SAMPLE-NB-004", assignee: "", location: demoLocations[0], status: "repair", purchasedOn: "2025-08-15", warrantyUntil: "2028-08-15", notes: "ข้อมูลจำลอง: กำลังตรวจสอบแบตเตอรี่" },
  { id: "DEMO-005", name: "Wi-Fi 6 Access Point", category: "เครือข่าย", serial: "SAMPLE-NW-005", assignee: "จุดติดตั้งตัวอย่าง A", location: demoLocations[1], status: "assigned", purchasedOn: "2026-01-20", warrantyUntil: "2029-01-20", notes: "ข้อมูลจำลอง: ติดตั้งบริเวณห้องประชุม" },
  { id: "DEMO-006", name: "USB-C Docking Station", category: "อุปกรณ์เสริม", serial: "SAMPLE-AC-006", assignee: "", location: demoLocations[0], status: "available", purchasedOn: "2026-05-08", warrantyUntil: "2027-05-08", notes: "ข้อมูลจำลอง: สำรองสำหรับยืมใช้งาน" },
  { id: "DEMO-007", name: "Dell Latitude 5440", category: "โน้ตบุ๊ก", serial: "SAMPLE-NB-007", assignee: "", location: demoLocations[0], status: "available", purchasedOn: "2026-06-01", warrantyUntil: "2029-06-01", notes: "ข้อมูลจำลอง: อุปกรณ์พร้อมจัดสรร" },
  { id: "DEMO-008", name: 'Monitor 24″', category: "จอภาพ", serial: "SAMPLE-MN-008", assignee: "", location: demoLocations[2], status: "retired", purchasedOn: "2021-01-12", warrantyUntil: "2024-01-12", notes: "ข้อมูลจำลอง: ยุติการใช้งาน ไม่ใช่การอนุมัติจำหน่ายจริง" },
].map((asset) => ({ ...asset, ...deviceIdentity[asset.id], status: asset.status as AssetPreview["status"] }));

export const demoRepairs = [
  { id: "TICKET-DEMO-01", assetId: "DEMO-004", issue: "ตรวจสอบแบตเตอรี่และระบบชาร์จ", vendor: "ศูนย์บริการตัวอย่าง", status: "รอตรวจวิเคราะห์", date: "17 พ.ย. 2026" },
  { id: "TICKET-DEMO-02", assetId: "DEMO-002", issue: "ตรวจสอบสัญญาณภาพ USB-C", vendor: "IT ภายใน (จำลอง)", status: "ปิดงานแล้ว · พร้อมใช้", date: "12 พ.ย. 2026" },
];
