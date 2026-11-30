import { z } from "zod";

export type { ModuleActor as ItActor, ItLevel } from "../identity/module-access";
import type { ItLevel } from "../identity/module-access";
export { requireItAccess } from "../identity/module-access";
export class ItError extends Error {
  constructor(public code: string, public status: number, message: string, public fields?: Record<string, string[]>) { super(message); }
}

const id = z.string().min(1).max(191);
const text = (max: number) => z.string().trim().min(1).max(max);
const note = z.string().trim().max(1000).default("");
const version = z.number().int().positive().max(2147483647);
const date = z.string().regex(/^[1-9]\d{3}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "วันที่ไม่ถูกต้อง").or(z.literal("")).default("");

export const specItemSchema = z.strictObject({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(200),
});
export type AssetSpecItem = z.infer<typeof specItemSchema>;

const assetFields = {
  brand: text(80),
  model: text(120),
  serial: z.string().trim().max(80).transform((value) => value.toUpperCase()).pipe(z.string().max(80)).default(""),
  categoryId: id,
  locationId: id,
  specs: z.array(specItemSchema).max(30).default([]),
  purchasedOn: date,
  warrantyUntil: date,
  notes: note,
};
const checkDates = (data: { purchasedOn: string; warrantyUntil: string }) => !data.purchasedOn || !data.warrantyUntil || data.warrantyUntil >= data.purchasedOn;

export const itCommandSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("asset.create"), ...assetFields }).refine(checkDates, { path: ["warrantyUntil"], message: "วันหมดประกันต้องไม่ก่อนวันที่จัดซื้อ" }),
  z.strictObject({ type: z.literal("asset.update"), assetId: id, expectedVersion: version, ...assetFields }).refine(checkDates, { path: ["warrantyUntil"], message: "วันหมดประกันต้องไม่ก่อนวันที่จัดซื้อ" }),
  z.strictObject({ type: z.literal("asset.assign"), assetId: id, expectedVersion: version, custodianId: id, locationId: id.optional(), note: z.string().trim().max(500).default("") }),
  z.strictObject({ type: z.literal("asset.return"), assetId: id, expectedVersion: version, locationId: id.optional(), note }),
  z.strictObject({ type: z.literal("asset.retire"), assetId: id, expectedVersion: version, reason: text(500) }),
  z.strictObject({ type: z.literal("repair.open"), assetId: id, expectedVersion: version, issue: text(1000), vendor: text(120) }),
  z.strictObject({ type: z.literal("repair.close"), assetId: id, expectedVersion: version, resolution: text(1000) }),
  z.strictObject({ type: z.literal("category.create"), name: text(80), specPresets: z.array(z.string().trim().min(1).max(60)).max(30).default([]) }),
  z.strictObject({ type: z.literal("location.create"), name: text(120) }),
  z.strictObject({ type: z.literal("custodian.create"), name: text(191), reference: z.string().trim().max(80).default("") }),
  z.strictObject({ type: z.literal("catalog.update"), kind: z.enum(["category", "location"]), id, expectedVersion: version, name: text(120), active: z.boolean(), specPresets: z.array(z.string().trim().min(1).max(60)).max(30).optional() }),
  z.strictObject({ type: z.literal("custodian.update"), id, expectedVersion: version, name: text(191), reference: z.string().trim().max(80).default(""), active: z.boolean() }),
  z.strictObject({ type: z.literal("grant.set"), userId: id, level: z.enum(["READ", "MANAGE", "NONE"]) }),
]);
export type ItCommand = z.infer<typeof itCommandSchema>;

export function parseItCommand(input: unknown): ItCommand {
  const result = itCommandSchema.safeParse(input);
  if (result.success) return result.data;
  throw new ItError("INVALID_INPUT", 400, "ข้อมูลไม่ถูกต้อง", z.flattenError(result.error).fieldErrors);
}

export type AssetState = "available" | "assigned" | "repair" | "retired";
export function nextAssetState(current: AssetState, action: "assign" | "return" | "repair.open" | "repair.close" | "retire"): AssetState {
  const transitions = {
    assign: { from: "available", to: "assigned" }, return: { from: "assigned", to: "available" },
    "repair.open": { from: "available", to: "repair" }, "repair.close": { from: "repair", to: "available" },
    retire: { from: "available", to: "retired" },
  } as const;
  const transition = transitions[action];
  if (current !== transition.from) throw new ItError("INVALID_STATE", 409, "สถานะอุปกรณ์ไม่รองรับรายการนี้ กรุณาโหลดข้อมูลล่าสุด");
  return transition.to;
}

export type CatalogRecord = { id: string; name: string; version: number; active: boolean; specPresets: string[] };
export type CustodianRecord = CatalogRecord & { reference: string };
export type ItAssetRecord = {
  id: string; tag: string; brand: string; model: string; serial: string; categoryId: string; category: string;
  locationId: string; location: string; custodianId: string | null; assignee: string; status: AssetState; version: number;
  specs: AssetSpecItem[];
  purchasedOn: string; warrantyUntil: string; notes: string; updatedAt: string;
  photos: { id: string; url: string }[];
};
export type ItRepairRecord = { id: string; assetId: string; tag: string; issue: string; vendor: string; resolution: string; openedAt: string; closedAt: string | null };
export type ItActivity = { id: string; action: string; targetId: string; createdAt: string; actor: string };
export type ItBootstrap = {
  level: ItLevel; isSuperAdmin: boolean; categories: CatalogRecord[]; locations: CatalogRecord[]; custodians: CustodianRecord[];
  catalogTotals: { categories: number; locations: number; custodians: number }; repairTotal: number;
  activities: ItActivity[]; repairs: ItRepairRecord[];
  summary: { total: number; available: number; assigned: number; repair: number; retired: number };
  categoryCounts: { categoryId: string; count: number; available: number; assigned: number; repair: number; retired: number }[];
};

export type ItAssetQuery = { q: string; category: string[]; status: AssetState[]; location: string[]; page: number; pageSize: number; direction: "asc" | "desc" };
export function parseAssetQuery(params: URLSearchParams): ItAssetQuery {
  const allowed = new Set(["q", "category", "status", "location", "page", "pageSize", "direction"]);
  for (const key of params.keys()) {
    if (!allowed.has(key) || (!["category", "status", "location"].includes(key) && params.getAll(key).length > 1)) throw new ItError("INVALID_QUERY", 400, "ตัวกรองไม่ถูกต้อง");
  }
  const result = z.strictObject({
    q: z.string().trim().max(100), category: z.array(id).max(20), location: z.array(id).max(20),
    status: z.array(z.enum(["available", "assigned", "repair", "retired"])).max(4),
    page: z.string().regex(/^[1-9]\d{0,3}$/).transform(Number),
    pageSize: z.enum(["5", "25", "50", "100"]).transform(Number), direction: z.enum(["asc", "desc"]),
  }).safeParse({ q: params.get("q") ?? "", category: params.getAll("category"), status: params.getAll("status"), location: params.getAll("location"), page: params.get("page") ?? "1", pageSize: params.get("pageSize") ?? "25", direction: params.get("direction") ?? "asc" });
  if (!result.success) throw new ItError("INVALID_QUERY", 400, "ตัวกรองไม่ถูกต้อง");
  return result.data;
}

export function parseGrantQuery(params: URLSearchParams) {
  for (const key of params.keys()) if (!["q", "page", "pageSize", "userId"].includes(key)) throw new ItError("INVALID_QUERY", 400, "ตัวกรองสิทธิ์ไม่ถูกต้อง");
  const target = params.get("userId");
  if (params.getAll("userId").length > 1 || (target !== null && !id.safeParse(target).success)) throw new ItError("INVALID_QUERY", 400, "รหัสบัญชีไม่ถูกต้อง");
  const filters = new URLSearchParams(params); filters.delete("userId");
  return { ...parseAssetQuery(filters), userId: target };
}

export function csvDocument(rows: readonly (readonly unknown[])[]) {
  return "\uFEFF" + rows.map((row) => row.map((cell) => {
    const value = String(cell ?? "");
    const safe = /^[\s\u0000-\u001f\u007f-\u009f]*[=+\-@]/u.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n") + "\r\n";
}
