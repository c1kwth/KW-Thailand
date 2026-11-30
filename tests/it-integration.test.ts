import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { lstat, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { PrismaClient, type AccountRole, type UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import type { ItCommand } from "../src/modules/it-access/domain";
import { createImageStore } from "../src/modules/it-access/server/image-store";
import { createPhotoService } from "../src/modules/it-access/server/photos";
import { createItService } from "../src/modules/it-access/server/service";

function isolatedDatabaseUrl() {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL is required for the isolated IT test database.");
  let url: URL;
  try { url = new URL(process.env.DATABASE_URL); }
  catch { throw new Error("Invalid isolated IT test database URL."); }
  assert.equal(url.protocol, "mysql:", "Only MySQL is allowed.");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname), "Only a loopback MySQL host is allowed.");
  assert.equal(url.port, "3308", "Only the isolated MySQL port is allowed.");
  assert.equal(url.pathname, "/office_it_test", "Only the isolated IT test database is allowed.");
  assert.notEqual(process.env.NODE_ENV, "production", "Integration tests must not run in production.");
  assert.ok(process.env.IT_TEST_PASSWORD, "IT_TEST_PASSWORD is required for synthetic accounts.");
  return url.toString();
}

test("IT services persist authorized commands atomically in isolated MySQL", { timeout: 120_000 }, async (t) => {
  const datasourceUrl = isolatedDatabaseUrl();
  const db = new PrismaClient({ datasourceUrl, log: [] });
  t.after(() => db.$disconnect());
  await db.$connect();
  const run = randomUUID();
  const passwordHash = await bcrypt.hash(process.env.IT_TEST_PASSWORD!, 12);
  const service = createItService(db);
  async function actor(label: string, role: AccountRole = "USER", status: UserStatus = "ACTIVE") {
    return db.user.create({ data: { name: `IT test ${label} ${run}`, email: `${label}-${run}@example.invalid`, role, status, passwordHash } });
  }
  const admin = await actor("admin", "SUPER_ADMIN");
  const manager = await actor("manager");
  const otherManager = await actor("other-manager");
  const reader = await actor("reader");
  const ungranted = await actor("ungranted");
  const disabled = await actor("disabled", "USER", "DISABLED");
  const pending = await actor("pending", "USER", "PENDING");
  const send = (userId: string | null, command: ItCommand, key = randomUUID()) => service.command(userId, command, key);
  for (const user of [manager, otherManager, disabled, pending]) {
    await send(admin.id, { type: "grant.set", userId: user.id, level: "MANAGE" });
  }
  await send(admin.id, { type: "grant.set", userId: reader.id, level: "READ" });
  const category = await send(manager.id, { type: "category.create", name: `Category ${run}`, specPresets: [] });
  const location = await send(manager.id, { type: "location.create", name: `Location ${run}` });
  const custodian = await send(manager.id, { type: "custodian.create", name: `Independent custodian ${run}`, reference: `C-${run}` });
  function assetInput(serial = randomUUID()): Extract<ItCommand, { type: "asset.create" }> {
    return { type: "asset.create", brand: `Brand ${run}`, model: "Synthetic model", serial, categoryId: category.id, locationId: location.id, specs: [], purchasedOn: "2026-01-02", warrantyUntil: "2027-01-02", notes: "Synthetic integration fixture" };
  }
  const asset = () => send(manager.id, assetInput());
  const row = (id: string) => db.itAsset.findUniqueOrThrow({ where: { id } });
  const auditCount = (targetId: string) => db.itAuditEvent.count({ where: { targetId } });

  await t.test("anonymous, inactive and ungranted actors cannot use protected entry points", async () => {
    for (const [userId, code, status] of [[null, "UNAUTHENTICATED", 401], [disabled.id, "UNAUTHENTICATED", 401], [pending.id, "UNAUTHENTICATED", 401], [ungranted.id, "FORBIDDEN", 403]] as const) {
      for (const request of [
        () => service.access(userId), () => service.bootstrap(userId),
        () => service.listAssets(userId, new URLSearchParams()),
         () => service.models(userId, `Brand ${run}`),
         () => service.catalogs(userId, new URLSearchParams({ kind: "custodian" })),
         () => service.detail(userId, "untrusted-id"),
        () => service.users(userId, new URLSearchParams()),
        () => send(userId, { type: "location.create", name: `Denied ${randomUUID()}` }),
      ]) await assert.rejects(request, { code, status });
    }
    assert.equal((await service.access(reader.id)).level, "READ");
    await assert.rejects(send(reader.id, { type: "location.create", name: `Read denied ${run}` }), { code: "FORBIDDEN", status: 403 });
    await assert.rejects(service.users(reader.id, new URLSearchParams()), { code: "FORBIDDEN", status: 403 });
    await assert.rejects(service.users(manager.id, new URLSearchParams()), { code: "FORBIDDEN", status: 403 });
    assert.equal(await db.itAuditEvent.count({ where: { actorId: { in: [reader.id, disabled.id, pending.id, ungranted.id] } } }), 0);
  });

  await t.test("only super-admin can grant and revoke live per-user access", async () => {
    await assert.rejects(send(manager.id, { type: "grant.set", userId: ungranted.id, level: "MANAGE" }), { code: "FORBIDDEN", status: 403 });
    assert.equal(await auditCount(ungranted.id), 0);
    await send(admin.id, { type: "grant.set", userId: ungranted.id, level: "READ" });
    assert.equal((await service.access(ungranted.id)).level, "READ");
    await send(admin.id, { type: "grant.set", userId: ungranted.id, level: "MANAGE" });
    assert.equal((await service.access(ungranted.id, "MANAGE")).level, "MANAGE");
     const users = await service.users(admin.id, new URLSearchParams({ q: ungranted.email }));
    assert.equal(users.total, 1);
     assert.equal(users.items[0].level, "MANAGE");
     const exact = await service.users(admin.id, new URLSearchParams({ userId: ungranted.id }));
     assert.equal(exact.total, 1); assert.equal(exact.items[0].id, ungranted.id);
     await assert.rejects(service.users(manager.id, new URLSearchParams({ userId: ungranted.id })), { code: "FORBIDDEN", status: 403 });
     await assert.rejects(service.users(reader.id, new URLSearchParams({ userId: ungranted.id })), { code: "FORBIDDEN", status: 403 });
     await assert.rejects(service.users(null, new URLSearchParams({ userId: ungranted.id })), { code: "UNAUTHENTICATED", status: 401 });
     assert.equal((await service.users(admin.id, new URLSearchParams({ userId: "__missing_test_account__" }))).total, 0);
    await send(admin.id, { type: "grant.set", userId: ungranted.id, level: "NONE" });
    await assert.rejects(service.access(ungranted.id), { code: "FORBIDDEN", status: 403 });
    assert.equal((await service.access(manager.id, "MANAGE")).level, "MANAGE");
    assert.equal(await auditCount(ungranted.id), 3);
  });

  await t.test("metadata and independent custodians persist through a fresh Prisma client", async () => {
    const input = assetInput(`persist-${run}`);
    const created = await send(manager.id, input);
    const fresh = new PrismaClient({ datasourceUrl, log: [] });
    try {
      const freshService = createItService(fresh);
      const result = await freshService.listAssets(reader.id, new URLSearchParams({ q: input.serial, pageSize: "5" }));
      assert.equal(result.total, 1);
      assert.equal(result.items[0].id, created.id);
      assert.equal(result.items[0].serial, input.serial.toUpperCase());
      assert.equal(result.items[0].purchasedOn, "2026-01-02");
      assert.equal(result.items[0].warrantyUntil, "2027-01-02");
      assert.equal(result.items[0].notes, input.notes);
      assert.equal(result.items[0].categoryId, category.id);
      assert.equal(result.items[0].locationId, location.id);
      assert.deepEqual(await freshService.models(reader.id, input.brand), [input.model]);
      const bootstrap = await freshService.bootstrap(reader.id);
      assert.equal(bootstrap.level, "READ");
      assert.equal(bootstrap.isSuperAdmin, false);
      const people = await freshService.catalogs(reader.id, new URLSearchParams({ kind: "custodian", q: `Independent custodian ${run}` }));
      assert.ok(people.items.some((person) => person.id === custodian.id && "reference" in person && person.reference === `C-${run}`));
      assert.equal(await fresh.user.count({ where: { name: `Independent custodian ${run}` } }), 0);
    } finally { await fresh.$disconnect(); }
  });

  await t.test("duplicate serial rolls back mutation, receipt and audit", async () => {
    const input = assetInput(`duplicate-${run}`);
    await send(manager.id, input);
    const before = await db.itAuditEvent.count({ where: { actorId: manager.id } });
    const key = randomUUID();
    await assert.rejects(send(manager.id, { ...input, serial: input.serial.toLowerCase(), notes: "must roll back" }, key));
    assert.equal(await db.itAsset.count({ where: { serial: input.serial.toUpperCase() } }), 1);
    assert.equal(await db.itAuditEvent.count({ where: { actorId: manager.id } }), before);
    assert.equal(await db.itMutationReceipt.count({ where: { actorId: manager.id, key } }), 0);
  });

  await t.test("exact retries have one effect and changed payloads conflict", async () => {
    const input = assetInput();
    const key = randomUUID();
    const first = await send(manager.id, input, key);
    assert.deepEqual(await send(manager.id, input, key), first);
    await assert.rejects(send(manager.id, { ...input, notes: "different payload" }, key), { code: "CONFLICT", status: 409 });
    assert.equal(await db.itAsset.count({ where: { serial: input.serial.toUpperCase() } }), 1);
    assert.equal(await auditCount(first.id), 1);
    assert.equal(await db.itMutationReceipt.count({ where: { actorId: manager.id, key } }), 1);
  });

  await t.test("concurrent managers produce exactly one assignment and stale writes have no effects", async () => {
    const created = await asset();
    const cmd: ItCommand = { type: "asset.assign", assetId: created.id, expectedVersion: 1, custodianId: custodian.id, note: "Concurrent assignment" };
    const results = await Promise.allSettled([send(manager.id, cmd), send(otherManager.id, cmd)]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected").length, 1);
    assert.equal(await db.itAssignment.count({ where: { assetId: created.id, returnedAt: null } }), 1);
    assert.equal(await db.itAssignment.count({ where: { assetId: created.id } }), 1);
    assert.equal((await row(created.id)).status, "assigned");
    assert.equal((await row(created.id)).custodianId, custodian.id);
    assert.equal((await row(created.id)).version, 2);
    await assert.rejects(send(manager.id, { type: "asset.return", assetId: created.id, expectedVersion: 1, note: "stale" }), { code: "CONFLICT", status: 409 });
    assert.equal(await auditCount(created.id), 2);
    assert.equal(await db.itAssignment.count({ where: { assetId: created.id, returnedAt: null } }), 1);
  });

  await t.test("return, repair and retirement obey lifecycle rules and audit atomically", async () => {
    const created = await asset();
    const base = { assetId: created.id };
    await send(manager.id, { type: "asset.assign", ...base, expectedVersion: 1, custodianId: custodian.id, note: "Issued" });
    for (const command of [
      { type: "asset.retire", ...base, expectedVersion: 2, reason: "Not allowed while assigned" },
      { type: "repair.open", ...base, expectedVersion: 2, issue: "Not allowed while assigned", vendor: "Synthetic vendor" },
    ] satisfies ItCommand[]) await assert.rejects(send(manager.id, command), { code: "INVALID_STATE", status: 409 });
    await send(manager.id, { type: "asset.return", ...base, expectedVersion: 2, note: "Returned" });
    assert.equal((await row(created.id)).custodianId, null);
    assert.equal(await db.itAssignment.count({ where: { assetId: created.id, returnedAt: null } }), 0);
    await send(manager.id, { type: "repair.open", ...base, expectedVersion: 3, issue: "Synthetic fault", vendor: "Synthetic vendor" });
    assert.equal((await row(created.id)).status, "repair");
    await assert.rejects(send(manager.id, { type: "asset.retire", ...base, expectedVersion: 4, reason: "Not allowed while repairing" }), { code: "INVALID_STATE", status: 409 });
    await send(manager.id, { type: "repair.close", ...base, expectedVersion: 4, resolution: "Synthetic repair complete" });
    const repair = await db.itRepair.findFirstOrThrow({ where: { assetId: created.id } });
    assert.ok(repair.closedAt);
    assert.equal(repair.resolution, "Synthetic repair complete");
    assert.equal(await db.itRepair.count({ where: { assetId: created.id, closedAt: null } }), 0);
    await send(manager.id, { type: "asset.retire", ...base, expectedVersion: 5, reason: "Synthetic end of life" });
    assert.equal((await row(created.id)).status, "retired");
    assert.equal((await row(created.id)).version, 6);
    for (const command of [
      { type: "asset.assign", ...base, expectedVersion: 6, custodianId: custodian.id, note: "Denied" },
      { ...assetInput(), type: "asset.update", ...base, expectedVersion: 6 },
    ] satisfies ItCommand[]) await assert.rejects(send(manager.id, command), { code: "INVALID_STATE", status: 409 });
    const events = await db.itAuditEvent.findMany({ where: { targetId: created.id } });
    assert.equal(events.length, 6);
    assert.deepEqual(events.map((event) => event.action).sort(), ["asset.create", "asset.assign", "asset.return", "repair.open", "repair.close", "asset.retire"].sort());
    assert.ok(events.every((event) => event.actorId === manager.id));
  });

  await t.test("archived catalogs reject new references but allow existing asset edits", async () => {
    const archivedCategory = await send(manager.id, { type: "category.create", name: `Archived category ${run}`, specPresets: [] });
    const archivedLocation = await send(manager.id, { type: "location.create", name: `Archived location ${run}` });
    const input = { ...assetInput(), categoryId: archivedCategory.id, locationId: archivedLocation.id };
    const created = await send(manager.id, input);
    for (const [kind, item] of [["category", archivedCategory], ["location", archivedLocation]] as const) {
      await send(manager.id, { type: "catalog.update", kind, id: item.id, expectedVersion: 1, name: `Archived ${kind} ${run}`, active: false });
      await assert.rejects(send(manager.id, { type: "catalog.update", kind, id: item.id, expectedVersion: 1, name: "Stale", active: true }), { code: "CONFLICT", status: 409 });
    }
    for (const references of [{ categoryId: archivedCategory.id, locationId: location.id }, { categoryId: category.id, locationId: archivedLocation.id }]) {
      await assert.rejects(send(manager.id, { ...assetInput(), ...references }), { code: "INVALID_REFERENCE", status: 400 });
    }
    await send(manager.id, { ...input, type: "asset.update", assetId: created.id, expectedVersion: 1, notes: "Existing archived references retained" });
    assert.equal((await row(created.id)).notes, "Existing archived references retained");
    const archivedPerson = await send(manager.id, { type: "custodian.create", name: `Archived custodian ${run}`, reference: `A-${run}` });
    await send(manager.id, { type: "custodian.update", id: archivedPerson.id, expectedVersion: 1, name: `Archived custodian ${run}`, reference: `A-${run}`, active: false });
    await assert.rejects(send(manager.id, { type: "asset.assign", assetId: created.id, expectedVersion: 2, custodianId: archivedPerson.id, note: "Denied" }), { code: "INVALID_REFERENCE", status: 400 });
    assert.equal(await db.itAssignment.count({ where: { assetId: created.id } }), 0);
    assert.equal(await auditCount(created.id), 2);
  });

  await t.test("CSV reports enforce management, preserve filters and audit exports", async () => {
    for (const [userId, code] of [[null, "UNAUTHENTICATED"], [disabled.id, "UNAUTHENTICATED"], [ungranted.id, "FORBIDDEN"], [reader.id, "FORBIDDEN"]] as const) {
      await assert.rejects(service.report(userId, new URLSearchParams({ kind: "assets" })), { code });
    }
    const input = { ...assetInput(), notes: "=FORMULA()" };
    await send(manager.id, input);
    const report = await service.report(manager.id, new URLSearchParams({ kind: "assets", q: input.serial }));
    assert.ok(report.filename.endsWith(".csv"));
    assert.ok(report.csv.startsWith("\uFEFF"));
    assert.ok(report.csv.includes(input.serial.toUpperCase()));
    assert.ok(report.csv.includes("'=FORMULA()"));
    assert.equal(report.csv.split("\r\n").length, 3);
    for (const kind of ["assignments", "repairs"]) {
      const csv = await service.report(manager.id, new URLSearchParams({ kind, q: `no-match-${run}` }));
      assert.equal(csv.csv.split("\r\n").length, 2);
    }
    for (const raw of ["kind=arbitrary", "kind=assets&kind=repairs", "unknown=value"]) await assert.rejects(service.report(manager.id, new URLSearchParams(raw)), { code: "INVALID_QUERY" });
    assert.equal(await db.itAuditEvent.count({ where: { actorId: manager.id, action: "report.export" } }), 3);
  });

  await t.test("catalog search is bounded and asset history exposes persisted outcomes", async () => {
    const list = await service.catalogs(reader.id, new URLSearchParams({ kind: "custodian", q: `Independent custodian ${run}`, pageSize: "5" }));
    assert.equal(list.total, 1);
    assert.equal(list.items[0].id, custodian.id);
    for (const raw of ["kind=bad", "kind=category&kind=location", "kind=custodian&status=available", "kind=category&pageSize=999"]) await assert.rejects(service.catalogs(reader.id, new URLSearchParams(raw)), { code: "INVALID_QUERY" });
    const created = await asset();
    await send(manager.id, { type: "asset.assign", assetId: created.id, expectedVersion: 1, custodianId: custodian.id, note: "handover" });
    await send(manager.id, { type: "asset.return", assetId: created.id, expectedVersion: 2, note: "returned intact" });
    await send(manager.id, { type: "asset.retire", assetId: created.id, expectedVersion: 3, reason: "approved synthetic retirement" });
    const history = await service.detail(reader.id, created.id);
    assert.equal(history.asset.status, "retired");
    assert.equal(history.assignments.length, 1);
    assert.ok(history.assignments[0].returnedAt);
    assert.equal(history.assignments[0].note, "handover");
    assert.ok(history.activity.some((a) => a.action === "asset.return" && (a.details as { note: string }).note === "returned intact"));
    assert.ok(history.activity.some((a) => a.action === "asset.retire" && (a.details as { reason: string }).reason === "approved synthetic retirement"));
    assert.equal(history.historyTruncated, false);
  });

  await t.test("photo finalization cannot outlive management revocation and retains failure provenance", async (photoTest) => {
    const directory = await mkdtemp(path.join(process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Temp", "opencode") : process.cwd(), "it-revocation-"));
    photoTest.after(() => rm(directory, { recursive: true, force: true }));
    const store = createImageStore(directory);
    const created = await asset();
    const delayedStore = {
      ...store,
      async save(bytes: Uint8Array, key?: string) {
        const saved = await store.save(bytes, key);
        await send(admin.id, { type: "grant.set", userId: otherManager.id, level: "NONE" });
        return saved;
      },
    };
    const photos = createPhotoService(db, delayedStore);
    const bytes = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#808080" } }).png().toBuffer();
    await assert.rejects(photos.upload(otherManager.id, created.id, bytes), { code: "FORBIDDEN", status: 403 });
    const failed = await db.itPhoto.findFirstOrThrow({ where: { assetId: created.id } });
    assert.equal(failed.state, "FAILED");
    assert.ok(failed.storageKey);
    assert.ok((await store.read(failed.storageKey)).length);
    await assert.rejects(photos.download(manager.id, failed.id), { code: "NOT_FOUND" });
    assert.equal(await auditCount(created.id), 1);
    await send(admin.id, { type: "grant.set", userId: otherManager.id, level: "MANAGE" });
  });

  await t.test("interrupted upload leases release quota and cannot finalize after expiry", async (photoTest) => {
    const directory = await mkdtemp(path.join(process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Temp", "opencode") : process.cwd(), "it-expiry-"));
    photoTest.after(() => rm(directory, { recursive: true, force: true }));
    const store = createImageStore(directory);
    const photos = createPhotoService(db, store);
    const created = await asset();
    const bytes = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#808080" } }).png().toBuffer();
    const old = new Date(Date.now() - 16 * 60 * 1000);
    await db.itPhoto.createMany({ data: Array.from({ length: 5 }, () => ({ assetId: created.id, createdAt: old, storageKey: `${randomUUID()}.webp` })) });
    await photos.upload(manager.id, created.id, bytes);
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "FAILED" } }), 5);
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "READY" } }), 1);
    const delayed = createPhotoService(db, { ...store, async save(input: Uint8Array, key?: string) {
      const saved = await store.save(input, key);
      await db.itPhoto.updateMany({ where: { assetId: created.id, state: "PENDING" }, data: { createdAt: old } });
      await photos.upload(manager.id, created.id, bytes);
      return saved;
    } });
    await assert.rejects(delayed.upload(manager.id, created.id, bytes), { code: "UPLOAD_EXPIRED", status: 409 });
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "READY" } }), 2);
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "FAILED" } }), 6);
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "PENDING" } }), 0);
    assert.equal(await db.itAuditEvent.count({ where: { targetId: created.id, action: "photo.expire" } }), 2);
  });

  await t.test("lookup pagination reaches records beyond the bootstrap cap", async () => {
    const prefix = `Overflow ${run}`;
    await db.itCustodian.createMany({ data: Array.from({ length: 201 }, (_, index) => ({ name: `${prefix} ${String(index).padStart(3, "0")}`, reference: `OVER-${run}-${index}` })) });
    const page = await service.catalogs(reader.id, new URLSearchParams({ kind: "custodian", q: prefix, page: "9", pageSize: "25" }));
    assert.equal(page.total, 201);
    assert.equal(page.items.length, 1);
    assert.equal(page.items[0].name, `${prefix} 200`);
    const snapshot = await service.bootstrap(reader.id);
    assert.equal(snapshot.custodians.length, 200);
    assert.ok(snapshot.catalogTotals.custodians > snapshot.custodians.length);
  });

  await t.test("photos decode synthetic input, enforce live grants and cap ready images at five", async (photoTest) => {
    const tempRoot = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Temp", "opencode") : path.join(process.cwd(), ".workspace-data");
    const directory = await mkdtemp(path.join(tempRoot, "it-integration-"));
    photoTest.after(() => rm(directory, { recursive: true, force: true }));
    const photos = createPhotoService(db, createImageStore(directory));
    const created = await asset();
    const bytes = await sharp({ create: { width: 32, height: 16, channels: 3, background: "#808080" } }).png().toBuffer();
    for (const [userId, code, status] of [[null, "UNAUTHENTICATED", 401], [disabled.id, "UNAUTHENTICATED", 401], [ungranted.id, "FORBIDDEN", 403], [reader.id, "FORBIDDEN", 403]] as const) {
      await assert.rejects(photos.upload(userId, created.id, bytes), { code, status });
    }
    await assert.rejects(photos.upload(manager.id, created.id, Buffer.from("synthetic invalid image")), { code: "INVALID_IMAGE" });
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "FAILED" } }), 1);
    assert.equal(await auditCount(created.id), 1);
    const uploaded = [];
    for (let index = 0; index < 5; index++) uploaded.push(await photos.upload(manager.id, created.id, bytes));
    const photoRow = await db.itPhoto.findUniqueOrThrow({ where: { id: uploaded[0].id } });
    const photographedAsset = await row(created.id);
    assert.equal(photoRow.storageKey, `${category.id}/${photographedAsset.tag}/${uploaded[0].id}.webp`);
    assert.ok(photoRow.storageKey);
    assert.ok(photoRow.storageKey.length <= 80);
    assert.ok((await lstat(path.join(directory, ...photoRow.storageKey.split("/")))).isFile());
    const decoded = await photos.download(reader.id, uploaded[0].id);
    const metadata = await sharp(decoded).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 32);
    assert.equal(metadata.height, 16);
    await sharp(decoded).raw().toBuffer();
    for (const [userId, code, status] of [[null, "UNAUTHENTICATED", 401], [disabled.id, "UNAUTHENTICATED", 401], [ungranted.id, "FORBIDDEN", 403]] as const) {
      await assert.rejects(photos.download(userId, uploaded[0].id), { code, status });
    }
    await send(admin.id, { type: "grant.set", userId: reader.id, level: "NONE" });
    await assert.rejects(photos.download(reader.id, uploaded[0].id), { code: "FORBIDDEN", status: 403 });
    await assert.rejects(photos.upload(manager.id, created.id, bytes), { code: "PHOTO_LIMIT", status: 409 });
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "READY" } }), 5);
    assert.equal(await db.itPhoto.count({ where: { assetId: created.id, state: "PENDING" } }), 0);
    assert.equal(await auditCount(created.id), 6);
    const nextCategory = await send(manager.id, { type: "category.create", name: `Changed photo category ${run}`, specPresets: [] });
    const current = await row(created.id);
    await send(manager.id, { type: "asset.update", assetId: created.id, expectedVersion: current.version, brand: current.brand, model: current.model, serial: current.serial ?? "", categoryId: nextCategory.id, locationId: current.locationId, specs: [], purchasedOn: "2026-01-02", warrantyUntil: "2027-01-02", notes: current.notes });
    assert.deepEqual(await photos.download(manager.id, uploaded[0].id), decoded);
    assert.equal((await db.itPhoto.findUniqueOrThrow({ where: { id: uploaded[0].id } })).storageKey, photoRow.storageKey);
    const version = (await row(created.id)).version;
    await send(manager.id, { type: "asset.retire", assetId: created.id, expectedVersion: version, reason: "Synthetic photo fixture retired" });
    await assert.rejects(photos.upload(manager.id, created.id, bytes), { code: "INVALID_STATE", status: 409 });
  });
});
