export const assetStatuses = {
  available: "พร้อมใช้งาน",
  assigned: "กำลังใช้งาน",
  repair: "ส่งซ่อม",
  retired: "ยุติการใช้งาน",
} as const;

export type AssetStatus = keyof typeof assetStatuses;
export type AssetPreview = {
  id: string;
  name: string;
  brand: string;
  model: string;
  images?: File[];
  category: string;
  serial: string;
  assignee: string;
  location: string;
  status: AssetStatus;
  purchasedOn: string;
  warrantyUntil: string;
  notes: string;
};

export type AssetFilters = { search: string; category: string[]; status: string[]; location: string[] };

export function filterAssets(assets: readonly AssetPreview[], filters: AssetFilters) {
  const search = filters.search.trim().toLocaleLowerCase("th");
  return assets.filter((asset) =>
    (!filters.category.length || filters.category.includes(asset.category)) &&
    (!filters.status.length || filters.status.includes(asset.status)) &&
    (!filters.location.length || filters.location.includes(asset.location)) &&
    [asset.id, asset.name, asset.brand, asset.model, asset.serial, asset.assignee].join(" ").toLocaleLowerCase("th").includes(search),
  );
}

export function summarizeAssets(assets: readonly AssetPreview[]) {
  return {
    total: assets.length,
    available: assets.filter((asset) => asset.status === "available").length,
    assigned: assets.filter((asset) => asset.status === "assigned").length,
    repair: assets.filter((asset) => asset.status === "repair").length,
  };
}

export function getModelSuggestions(assets: readonly AssetPreview[], brand: string) {
  const normalizedBrand = brand.trim().toLocaleLowerCase("en");
  if (!normalizedBrand) return [];
  const unique = new Map<string, string>();
  for (const asset of assets) {
    const model = asset.model.trim();
    if (asset.brand.trim().toLocaleLowerCase("en") === normalizedBrand && model) {
      const key = model.toLocaleLowerCase("en");
      if (!unique.has(key)) unique.set(key, model);
    }
  }
  return [...unique.values()].sort((a, b) => a.localeCompare(b, "th"));
}

export const assetImageLimits = { count: 5, bytes: 8 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"] } as const;

export function validateAssetImages(files: readonly Pick<File, "type" | "size">[]) {
  if (files.length > assetImageLimits.count) return "เลือกได้สูงสุด 5 รูป";
  if (files.some((file) => !assetImageLimits.types.some((type) => type === file.type))) return "รองรับเฉพาะรูป JPEG, PNG และ WebP";
  if (files.some((file) => file.size <= 0 || file.size > assetImageLimits.bytes)) return "แต่ละรูปต้องมีขนาดมากกว่า 0 และไม่เกิน 8 MB";
  return "";
}
