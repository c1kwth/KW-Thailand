import assert from "node:assert/strict";
import { test } from "node:test";
import { filterAssets, summarizeAssets, getModelSuggestions, validateAssetImages, assetImageLimits, type AssetFilters } from "../src/modules/it-access/asset-preview";
import { demoAssets, demoCategories } from "../src/modules/it-access/demo-data";
import { isItNavigationActive, itNavigationItems } from "../src/modules/it-access/navigation";

const noFilters: AssetFilters = { search: "", category: [], status: [], location: [] };

test("IT routes have exactly one selected navigation entry, including creation", () => {
  assert.equal(new Set(itNavigationItems.map((item) => item.href)).size, 5);
  assert.ok(!itNavigationItems.some((item) => item.href.endsWith("/new")));
  assert.equal(isItNavigationActive("/dashboard/it-access/assets/new", "/dashboard/it-access/assets"), true);
  for (const current of itNavigationItems) {
    assert.deepEqual(itNavigationItems.filter((item) => isItNavigationActive(current.href, item.href)).map((item) => item.href), [current.href]);
    assert.equal(isItNavigationActive(`${current.href}/`, current.href), true);
  }
  assert.equal(isItNavigationActive("/dashboard", "/dashboard/it-access"), false);
});

test("IT preview totals derive from the same synthetic register", () => {
  assert.deepEqual(summarizeAssets(demoAssets), { total: 8, available: 3, assigned: 3, repair: 1 });
  assert.deepEqual(summarizeAssets([]), { total: 0, available: 0, assigned: 0, repair: 0 });
  assert.equal(new Set(demoAssets.map((asset) => asset.id)).size, demoAssets.length);
  assert.ok(demoAssets.every((asset) => asset.id.startsWith("DEMO-") && demoCategories.includes(asset.category)));
});

test("IT preview searches names, IDs, serials and Thai assignees", () => {
  for (const search of [" macbook ", "demo-001", "sample-nb-001", "ผู้ใช้ตัวอย่าง 01"]) {
    assert.deepEqual(filterAssets(demoAssets, { ...noFilters, search }).map((asset) => asset.id), ["DEMO-001"]);
  }
  assert.equal(filterAssets(demoAssets, { ...noFilters, search: "not-present" }).length, 0);
});

test("IT preview combines all filters without mutating fixtures", () => {
  const original = JSON.stringify(demoAssets);
  assert.deepEqual(filterAssets(demoAssets, { search: "Dell", category: ["โน้ตบุ๊ก"], status: ["available"], location: ["คลัง IT ตัวอย่าง"] }).map((asset) => asset.id), ["DEMO-007"]);
  assert.equal(filterAssets(demoAssets, { ...noFilters, category: ["จอภาพ"], status: ["assigned"] }).length, 0);
  assert.equal(filterAssets(demoAssets, noFilters).length, demoAssets.length);
  assert.equal(JSON.stringify(demoAssets), original);
});

test("checkbox filters OR within groups and AND across groups", () => {
  const result = filterAssets(demoAssets, { ...noFilters, category: ["โน้ตบุ๊ก", "จอภาพ"], status: ["available", "repair"] });
  assert.deepEqual(result.map((asset) => asset.id), ["DEMO-002", "DEMO-004", "DEMO-007"]);
});

test("model suggestions match normalized brand, deduplicate and include local additions", () => {
  assert.deepEqual(getModelSuggestions(demoAssets, " dell "), ["Latitude 5440", "UltraSharp 27″"]);
  assert.deepEqual(getModelSuggestions(demoAssets, ""), []);
  assert.deepEqual(getModelSuggestions(demoAssets, "new brand"), []);
  const assets = [...demoAssets, { ...demoAssets[0], model: " MACBOOK PRO 14″ " }, { ...demoAssets[0], model: "New model" }];
  assert.deepEqual(getModelSuggestions(assets, "APPLE"), ["iPad Air 11″", "MacBook Pro 14″", "New model"]);
});

test("local image policy rejects unsupported, empty, oversize and overcount batches", () => {
  const valid = { type: "image/png", size: 100 };
  assert.equal(validateAssetImages([]), "");
  assert.equal(validateAssetImages(Array.from({ length: 5 }, () => valid)), "");
  assert.ok(validateAssetImages(Array.from({ length: 6 }, () => valid)));
  assert.ok(validateAssetImages([{ type: "image/svg+xml", size: 100 }]));
  assert.ok(validateAssetImages([{ ...valid, size: 0 }]));
  assert.ok(validateAssetImages([{ ...valid, size: assetImageLimits.bytes + 1 }]));
  assert.equal(validateAssetImages([{ ...valid, size: assetImageLimits.bytes }]), "");
});
