import assert from "node:assert/strict";
import { test } from "node:test";
import { nextAssetState, parseItCommand, parseAssetQuery, parseGrantQuery, requireItAccess, csvDocument } from "../src/modules/it-access/domain";

test("IT grants deny anonymous, inactive and ungranted users and isolate management", () => {
  const user = { id: "test", role: "USER" as const, status: "ACTIVE" as const };
  for (const [actor, level] of [[null, null], [{ ...user, status: "DISABLED" as const }, "MANAGE"], [user, null]] as const) assert.throws(() => requireItAccess(actor, level));
  requireItAccess(user, "READ");
  assert.throws(() => requireItAccess(user, "READ", "MANAGE"));
  requireItAccess(user, "MANAGE", "MANAGE");
  requireItAccess({ ...user, role: "SUPER_ADMIN" }, null, "MANAGE");
});
test("asset state machine rejects contradictory and terminal transitions", () => {
  assert.equal(nextAssetState("available", "assign"), "assigned");
  assert.equal(nextAssetState("assigned", "return"), "available");
  assert.equal(nextAssetState("available", "repair.open"), "repair");
  assert.equal(nextAssetState("repair", "repair.close"), "available");
  assert.equal(nextAssetState("available", "retire"), "retired");
  for (const status of ["assigned", "repair", "retired"] as const) assert.throws(() => nextAssetState(status, "assign"));
  assert.throws(() => nextAssetState("assigned", "repair.open"));
});
test("command boundary rejects forged lifecycle and actor data and invalid dates", () => {
  const create = { type: "asset.create", brand: " Apple ", model: "M1", categoryId: "cat", locationId: "loc", serial: "abc" };
  assert.equal(parseItCommand(create).type, "asset.create");
  for (const extra of [{ status: "assigned" }, { actorId: "admin" }, { role: "SUPER_ADMIN" }, { purchasedOn: "2026-02-30" }, { purchasedOn: "0000-01-01" }, { serial: "ß".repeat(50) }, { purchasedOn: "2026-10-01", warrantyUntil: "2025-10-01" }]) assert.throws(() => parseItCommand({ ...create, ...extra }));
  assert.throws(() => parseItCommand({ type: "asset.assign", assetId: "x", custodianId: "y" }));
  assert.throws(() => parseItCommand({ type: "grant.set", userId: "x", level: "ADMIN" }));
  assert.throws(() => parseItCommand({ type: "asset.assign", assetId: "x", custodianId: "y", expectedVersion: 1, note: "a".repeat(501) }));
  const assignWithLoc = parseItCommand({ type: "asset.assign", assetId: "x", custodianId: "y", locationId: "loc-1", expectedVersion: 1 });
  assert.equal(assignWithLoc.type, "asset.assign");
  if (assignWithLoc.type === "asset.assign") assert.equal(assignWithLoc.locationId, "loc-1");
  const returnWithLoc = parseItCommand({ type: "asset.return", assetId: "x", locationId: "loc-2", expectedVersion: 2, note: "ok" });
  assert.equal(returnWithLoc.type, "asset.return");
  if (returnWithLoc.type === "asset.return") assert.equal(returnWithLoc.locationId, "loc-2");
});
test("asset query boundary is bounded and supports checkbox arrays", () => {
  assert.deepEqual(parseAssetQuery(new URLSearchParams("status=available&status=repair")).status, ["available", "repair"]);
  for (const raw of ["page=0", "page=10000", "pageSize=1000", "q=a&q=b", "actor=x", "status=UNKNOWN"]) assert.throws(() => parseAssetQuery(new URLSearchParams(raw)));
});
test("CSV preserves Thai and escapes formulas, separators and quotes", () => {
  const csv = csvDocument([["ทะเบียน", "=SUM(1,2)", 'a,"b"', "\n@formula"]]);
  assert.ok(csv.startsWith("\uFEFF")); assert.ok(csv.includes("'=SUM"));
  assert.ok(csv.includes('"a,""b"""')); assert.ok(csv.includes("'\n@formula"));
});

test("grant reads accept one exact account ID and reject ambiguous or irrelevant filters", () => {
  assert.equal(parseGrantQuery(new URLSearchParams("userId=target-account")).userId, "target-account");
  assert.equal(parseGrantQuery(new URLSearchParams()).userId, null);
  for (const raw of ["userId=", "userId=a&userId=b", `userId=${"a".repeat(192)}`, "status=available", "q=a&q=b"]) assert.throws(() => parseGrantQuery(new URLSearchParams(raw)));
});

test("category spec presets and asset specs validation", () => {
  const cat = parseItCommand({ type: "category.create", name: "Laptop", specPresets: ["CPU", "RAM"] });
  assert.equal(cat.type, "category.create");
  if (cat.type === "category.create") {
    assert.deepEqual(cat.specPresets, ["CPU", "RAM"]);
  }
  const assetWithSpecs = parseItCommand({
    type: "asset.create",
    brand: "Apple",
    model: "MacBook",
    categoryId: "cat",
    locationId: "loc",
    specs: [{ label: "CPU", value: "M3 Max" }],
  });
  assert.equal(assetWithSpecs.type, "asset.create");
  if (assetWithSpecs.type === "asset.create") {
    assert.deepEqual(assetWithSpecs.specs, [{ label: "CPU", value: "M3 Max" }]);
  }
  assert.throws(() => parseItCommand({
    type: "asset.create",
    brand: "Apple",
    model: "MacBook",
    categoryId: "cat",
    locationId: "loc",
    specs: [{ label: "", value: "val" }],
  }));
});
