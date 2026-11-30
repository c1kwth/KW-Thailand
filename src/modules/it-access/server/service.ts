import { createHash, randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { readItAccess, setItGrant } from "../../identity/module-access";
import { csvDocument, ItError, nextAssetState, parseAssetQuery, parseGrantQuery, parseItCommand, specItemSchema, type AssetSpecItem, type ItAssetRecord, type ItBootstrap } from "../domain";

function parseSpecPresets(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length >= 1 && item.trim().length <= 60).map((s) => s.trim()).slice(0, 30);
}

function parseSpecs(raw: unknown): AssetSpecItem[] {
  if (!Array.isArray(raw)) return [];
  const results: AssetSpecItem[] = [];
  for (const item of raw) {
    const parsed = specItemSchema.safeParse(item);
    if (parsed.success) results.push(parsed.data);
  }
  return results.slice(0, 30);
}

const includeAsset = {
  category: { select: { id: true, name: true } }, location: { select: { id: true, name: true } },
  custodian: { select: { id: true, name: true } }, photos: { where: { state: "READY" }, take: 5, select: { id: true } },
} satisfies Prisma.ItAssetInclude;
type AssetRow = Prisma.ItAssetGetPayload<{ include: typeof includeAsset }>;
function assetDto(row: AssetRow): ItAssetRecord {
  return {
    id: row.id, tag: row.tag, brand: row.brand, model: row.model, serial: row.serial ?? "", categoryId: row.categoryId, category: row.category.name,
    locationId: row.locationId, location: row.location.name, custodianId: row.custodianId, assignee: row.custodian?.name ?? "", status: row.status,
    version: row.version, specs: parseSpecs(row.specs), purchasedOn: row.purchasedOn?.toISOString().slice(0, 10) ?? "", warrantyUntil: row.warrantyUntil?.toISOString().slice(0, 10) ?? "", notes: row.notes,
    updatedAt: row.updatedAt.toISOString(), photos: row.photos.map(({ id }) => ({ id, url: `/api/it/photos/${id}` })),
  };
}
function assetWhere(query: ReturnType<typeof parseAssetQuery>): Prisma.ItAssetWhereInput {
  return {
    ...(query.q ? { OR: [{ tag: { contains: query.q } }, { brand: { contains: query.q } }, { model: { contains: query.q } }, { serial: { contains: query.q } }, { custodian: { name: { contains: query.q } } }] } : {}),
    ...(query.category.length ? { categoryId: { in: query.category } } : {}), ...(query.location.length ? { locationId: { in: query.location } } : {}), ...(query.status.length ? { status: { in: query.status } } : {}),
  };
}
const dateValue = (value: string) => value ? new Date(`${value}T00:00:00Z`) : null;
async function audit(tx: Prisma.TransactionClient, actorId: string, action: string, targetId: string, details: Prisma.InputJsonObject = {}) {
  await tx.itAuditEvent.create({ data: { actorId, action, targetId, details: { result: "SUCCESS", ...details } } });
}
async function activeReferences(tx: Prisma.TransactionClient, categoryId: string, locationId: string, previous?: { categoryId: string; locationId: string }) {
  const [category, location] = await Promise.all([tx.itCategory.findUnique({ where: { id: categoryId } }), tx.itLocation.findUnique({ where: { id: locationId } })]);
  if (!category || !location || (category.archivedAt && categoryId !== previous?.categoryId) || (location.archivedAt && locationId !== previous?.locationId)) throw new ItError("INVALID_REFERENCE", 400, "เลือกหมวดหมู่และสถานที่ที่เปิดใช้งาน");
}

export function createItService(db: PrismaClient) {
  async function access(userId: string | null, required: "READ" | "MANAGE" = "READ") { return readItAccess(db, userId, required); }

  async function listAssets(userId: string | null, params: URLSearchParams) {
    await access(userId);
    const query = parseAssetQuery(params);
    const where = assetWhere(query);
    const [total, rows] = await db.$transaction([
      db.itAsset.count({ where }), db.itAsset.findMany({ where, include: includeAsset, orderBy: [{ brand: query.direction }, { model: query.direction }, { id: "asc" }], skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    ]);
    return { items: rows.map(assetDto), total, page: query.page, pageSize: query.pageSize };
  }

  async function bootstrap(userId: string | null): Promise<ItBootstrap> {
    const permission = await access(userId);
    const [categoryTotal, locationTotal, custodianTotal, repairTotal] = await db.$transaction([db.itCategory.count(), db.itLocation.count(), db.itCustodian.count(), db.itRepair.count()]);
    const stateQuery = db.itAsset.groupBy({ by: ["status"], _count: { _all: true } });
    const categoryStateQuery = db.itAsset.groupBy({ by: ["categoryId", "status"], _count: { _all: true } });
    const [categories, locations, custodians, events, repairs, states, categoryStates] = await db.$transaction([
      db.itCategory.findMany({ orderBy: { name: "asc" }, take: 200 }), db.itLocation.findMany({ orderBy: { name: "asc" }, take: 200 }),
      db.itCustodian.findMany({ orderBy: { name: "asc" }, take: 200 }),
      db.itAuditEvent.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30, include: { actor: { select: { name: true } } } }),
      db.itRepair.findMany({ orderBy: [{ openedAt: "desc" }, { id: "desc" }], take: 50, include: { asset: { select: { tag: true } } } }),
      stateQuery, categoryStateQuery,
    ]);
    const counts = { total: 0, available: 0, assigned: 0, repair: 0, retired: 0 };
    for (const row of states) { counts[row.status] = row._count._all; counts.total += row._count._all; }
    return {
      level: permission.level, isSuperAdmin: permission.actor.role === "SUPER_ADMIN",
      catalogTotals: { categories: categoryTotal, locations: locationTotal, custodians: custodianTotal }, repairTotal,
      categories: categories.map(({ id, name, version, archivedAt, specPresets }) => ({ id, name, version, active: !archivedAt, specPresets: parseSpecPresets(specPresets) })),
      locations: locations.map(({ id, name, version, archivedAt }) => ({ id, name, version, active: !archivedAt, specPresets: [] })),
      custodians: custodians.map(({ id, name, reference, version, archivedAt }) => ({ id, name, reference: reference ?? "", version, active: !archivedAt, specPresets: [] })),
      activities: events.map(({ id, action, targetId, createdAt, actor }) => ({ id, action, targetId, createdAt: createdAt.toISOString(), actor: actor.name ?? "ผู้ใช้" })),
      repairs: repairs.map(({ id, assetId, asset, issue, vendor, resolution, openedAt, closedAt }) => ({ id, assetId, tag: asset.tag, issue, vendor, resolution, openedAt: openedAt.toISOString(), closedAt: closedAt?.toISOString() ?? null })),
      summary: counts,
      categoryCounts: categories.map((category) => {
        const result = { categoryId: category.id, count: 0, available: 0, assigned: 0, repair: 0, retired: 0 };
        for (const row of categoryStates.filter((item) => item.categoryId === category.id)) { result[row.status] = row._count._all; result.count += row._count._all; }
        return result;
      }),
    };
  }

  async function command(userId: string | null, input: unknown, key: string): Promise<{ id: string }> {
    await access(userId, "MANAGE");
    const cmd = parseItCommand(input);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) throw new ItError("INVALID_INPUT", 400, "ต้องมีรหัสคำขอที่ถูกต้อง");
    const digest = createHash("sha256").update(JSON.stringify(cmd)).digest("hex");
    return db.$transaction(async (tx) => {
      // Grant changes and commands use the same account lock to order revocation safely.
      const lockIds = cmd.type === "grant.set" ? [...new Set([userId!, cmd.userId])].sort() : [userId!];
      for (const id of lockIds) await tx.$queryRaw`SELECT id FROM identity_users WHERE id = ${id} FOR UPDATE`;
      const { actor } = await readItAccess(tx, userId, "MANAGE");
      const receipt = await tx.itMutationReceipt.findUnique({ where: { actorId_key: { actorId: actor.id, key } } });
      if (receipt) {
        if (receipt.digest !== digest) throw new ItError("CONFLICT", 409, "รหัสคำขอนี้ถูกใช้กับข้อมูลอื่นแล้ว");
        return receipt.result as { id: string };
      }
      let targetId: string;
      let grantChange: Prisma.InputJsonObject = {};
      if (cmd.type === "grant.set") {
        grantChange = await setItGrant(tx, actor.id, cmd.userId, cmd.level); targetId = cmd.userId;
      } else if (cmd.type === "category.create") {
        targetId = (await tx.itCategory.create({ data: { name: cmd.name, specPresets: cmd.specPresets } })).id;
      } else if (cmd.type === "location.create") {
        targetId = (await tx.itLocation.create({ data: { name: cmd.name } })).id;
      } else if (cmd.type === "custodian.create") {
        targetId = (await tx.itCustodian.create({ data: { name: cmd.name, reference: cmd.reference || null } })).id;
      } else if (cmd.type === "catalog.update") {
        if (cmd.kind === "category" && cmd.name.length > 80) throw new ItError("INVALID_INPUT", 400, "ชื่อหมวดหมู่ยาวเกินกำหนด");
        const where = { id: cmd.id, version: cmd.expectedVersion };
        let updatedCount: number;
        if (cmd.kind === "category") {
          const data: Prisma.ItCategoryUpdateManyMutationInput = {
            name: cmd.name,
            archivedAt: cmd.active ? null : new Date(),
            version: { increment: 1 },
            ...(cmd.specPresets !== undefined ? { specPresets: cmd.specPresets } : {}),
          };
          const updated = await tx.itCategory.updateMany({ where, data });
          updatedCount = updated.count;
        } else {
          const data = { name: cmd.name, archivedAt: cmd.active ? null : new Date(), version: { increment: 1 } };
          const updated = await tx.itLocation.updateMany({ where, data });
          updatedCount = updated.count;
        }
        if (!updatedCount) throw new ItError("CONFLICT", 409, "ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดใหม่");
        targetId = cmd.id;
      } else if (cmd.type === "custodian.update") {
        const updated = await tx.itCustodian.updateMany({ where: { id: cmd.id, version: cmd.expectedVersion }, data: { name: cmd.name, reference: cmd.reference || null, archivedAt: cmd.active ? null : new Date(), version: { increment: 1 } } });
        if (!updated.count) throw new ItError("CONFLICT", 409, "ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดใหม่");
        targetId = cmd.id;
      } else if (cmd.type === "asset.create") {
        await activeReferences(tx, cmd.categoryId, cmd.locationId);
        const tag = `IT-${new Date().getUTCFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
        targetId = (await tx.itAsset.create({ data: { tag, brand: cmd.brand, model: cmd.model, serial: cmd.serial || null, categoryId: cmd.categoryId, locationId: cmd.locationId, specs: cmd.specs, purchasedOn: dateValue(cmd.purchasedOn), warrantyUntil: dateValue(cmd.warrantyUntil), notes: cmd.notes } })).id;
      } else {
        const asset = await tx.itAsset.findUnique({ where: { id: cmd.assetId } });
        if (!asset) throw new ItError("NOT_FOUND", 404, "ไม่พบอุปกรณ์");
        if (asset.version !== cmd.expectedVersion) throw new ItError("CONFLICT", 409, "ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดใหม่");
        let data: Prisma.ItAssetUncheckedUpdateManyInput = { version: { increment: 1 } };
        if (cmd.type === "asset.update") {
          if (asset.status === "retired") throw new ItError("INVALID_STATE", 409, "ไม่สามารถแก้ไขอุปกรณ์ที่ยุติการใช้งาน");
          await activeReferences(tx, cmd.categoryId, cmd.locationId, asset);
          data = { ...data, brand: cmd.brand, model: cmd.model, serial: cmd.serial || null, categoryId: cmd.categoryId, locationId: cmd.locationId, specs: cmd.specs, purchasedOn: dateValue(cmd.purchasedOn), warrantyUntil: dateValue(cmd.warrantyUntil), notes: cmd.notes };
        } else {
          const action = cmd.type === "asset.assign" ? "assign" : cmd.type === "asset.return" ? "return" : cmd.type === "asset.retire" ? "retire" : cmd.type;
          data.status = nextAssetState(asset.status, action);
          if (cmd.type === "asset.assign") {
            const person = await tx.itCustodian.findUnique({ where: { id: cmd.custodianId } });
            if (!person || person.archivedAt) throw new ItError("INVALID_REFERENCE", 400, "ผู้รับอุปกรณ์ไม่พร้อมใช้งาน");
            if (cmd.locationId) {
              const loc = await tx.itLocation.findUnique({ where: { id: cmd.locationId } });
              if (!loc || loc.archivedAt) throw new ItError("INVALID_REFERENCE", 400, "สถานที่จัดเก็บไม่พร้อมใช้งาน");
              data.locationId = loc.id;
            }
            await tx.itAssignment.create({ data: { assetId: asset.id, custodianId: person.id, note: cmd.note } });
            data.custodianId = person.id;
          } else if (cmd.type === "asset.return") {
            const closed = await tx.itAssignment.updateMany({ where: { assetId: asset.id, returnedAt: null }, data: { returnedAt: new Date() } });
            if (closed.count !== 1) throw new ItError("CONFLICT", 409, "ประวัติการถือครองไม่สอดคล้อง");
            if (cmd.locationId) {
              const loc = await tx.itLocation.findUnique({ where: { id: cmd.locationId } });
              if (!loc || loc.archivedAt) throw new ItError("INVALID_REFERENCE", 400, "สถานที่จัดเก็บไม่พร้อมใช้งาน");
              data.locationId = loc.id;
            }
            data.custodianId = null;
          } else if (cmd.type === "repair.open") await tx.itRepair.create({ data: { assetId: asset.id, issue: cmd.issue, vendor: cmd.vendor } });
          else if (cmd.type === "repair.close") {
            const closed = await tx.itRepair.updateMany({ where: { assetId: asset.id, closedAt: null }, data: { closedAt: new Date(), resolution: cmd.resolution } });
            if (closed.count !== 1) throw new ItError("CONFLICT", 409, "ประวัติซ่อมไม่สอดคล้อง");
          }
        }
        const updated = await tx.itAsset.updateMany({ where: { id: asset.id, version: cmd.expectedVersion }, data });
        if (!updated.count) throw new ItError("CONFLICT", 409, "มีผู้ใช้เปลี่ยนข้อมูลพร้อมกัน กรุณาโหลดใหม่");
        targetId = asset.id;
      }
      const details: Prisma.InputJsonObject = cmd.type === "grant.set" ? grantChange
        : cmd.type === "asset.retire" ? { reason: cmd.reason }
        : cmd.type === "asset.return" ? { note: cmd.note } : {};
      await audit(tx, actor.id, cmd.type, targetId, details);
      const result = { id: targetId };
      await tx.itMutationReceipt.create({ data: { actorId: actor.id, key, digest, result } });
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
  }

  async function users(userId: string | null, params: URLSearchParams) {
    const { actor } = await access(userId, "MANAGE");
    if (actor.role !== "SUPER_ADMIN") throw new ItError("FORBIDDEN", 403, "เฉพาะ SUPER_ADMIN เท่านั้น");
    const query = parseGrantQuery(params);
    const where: Prisma.UserWhereInput = { role: "USER", ...(query.userId ? { id: query.userId } : {}), ...(query.q ? { OR: [{ name: { contains: query.q } }, { email: { contains: query.q } }] } : {}) };
    const [total, rows] = await db.$transaction([db.user.count({ where }), db.user.findMany({ where, select: { id: true, name: true, email: true, status: true, moduleGrants: { where: { module: "IT_ACCESS" }, select: { level: true } } }, orderBy: { id: "asc" }, take: query.pageSize, skip: (query.page - 1) * query.pageSize })]);
    return { total, items: rows.map(({ moduleGrants, ...user }) => ({ ...user, level: moduleGrants[0]?.level ?? "NONE" })) };
  }

  async function models(userId: string | null, brand: string) {
    await access(userId);
    if (!brand.trim() || brand.length > 80) return [];
    const rows = await db.itAsset.findMany({ where: { brand: brand.trim() }, select: { model: true }, distinct: ["model"], orderBy: { model: "asc" }, take: 20 });
    return rows.map((row) => row.model);
  }

  async function report(userId: string | null, params: URLSearchParams) {
    await access(userId, "MANAGE");
    const kind = params.get("kind") ?? "assets";
    if (params.getAll("kind").length > 1 || !["assets", "assignments", "repairs"].includes(kind)) throw new ItError("INVALID_QUERY", 400, "ชนิดรายงานไม่ถูกต้อง");
    const filters = new URLSearchParams(params);
    filters.delete("kind");
    const query = parseAssetQuery(filters);
    const where = assetWhere(query);
    // One bounded snapshot avoids skipped/duplicated rows when assets change during export.
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM identity_users WHERE id = ${userId!} FOR UPDATE`;
      await readItAccess(tx, userId, "MANAGE");
      let rows: unknown[][];
      let count: number;
      if (kind === "assets") {
        const items = await tx.itAsset.findMany({ where, include: includeAsset, take: 10001, orderBy: { id: "asc" } });
        count = items.length;
        rows = [["รหัสอุปกรณ์", "แบรนด์", "รุ่น", "Serial", "หมวดหมู่", "สถานที่", "สถานะ", "ผู้ถือครอง", "สเปก", "วันที่จัดซื้อ", "หมดประกัน", "หมายเหตุ"], ...items.map(assetDto).map((a) => [a.tag, a.brand, a.model, a.serial, a.category, a.location, a.status, a.assignee, a.specs.map((s) => `${s.label}: ${s.value}`).join(" | "), a.purchasedOn, a.warrantyUntil, a.notes])];
      } else if (kind === "assignments") {
        const items = await tx.itAssignment.findMany({ where: { asset: where }, include: { asset: { select: { tag: true } }, custodian: { select: { name: true, reference: true } } }, take: 10001, orderBy: { id: "asc" } });
        count = items.length;
        rows = [["รหัสอุปกรณ์", "ผู้รับ", "รหัสอ้างอิง", "วันที่มอบหมาย UTC", "วันที่รับคืน UTC", "หมายเหตุ"], ...items.map((a) => [a.asset.tag, a.custodian.name, a.custodian.reference, a.assignedAt.toISOString(), a.returnedAt?.toISOString(), a.note])];
      } else {
        const items = await tx.itRepair.findMany({ where: { asset: where }, include: { asset: { select: { tag: true } } }, take: 10001, orderBy: { id: "asc" } });
        count = items.length;
        rows = [["รหัสอุปกรณ์", "อาการ", "ผู้ให้บริการ", "เปิดงาน UTC", "ปิดงาน UTC", "ผลการซ่อม"], ...items.map((a) => [a.asset.tag, a.issue, a.vendor, a.openedAt.toISOString(), a.closedAt?.toISOString(), a.resolution])];
      }
      if (count > 10000) throw new ItError("EXPORT_LIMIT", 400, "รายงานเกิน 10,000 รายการ กรุณาใช้ตัวกรองให้แคบลง");
      await audit(tx, userId!, "report.export", kind, { count });
      return { filename: `it-${kind}-${new Date().toISOString().slice(0, 10)}.csv`, csv: csvDocument(rows) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 15000 });
  }

  async function catalogs(userId: string | null, params: URLSearchParams) {
    await access(userId);
    const kind = params.get("kind");
    if (params.getAll("kind").length !== 1 || !["category", "location", "custodian"].includes(kind ?? "")) throw new ItError("INVALID_QUERY", 400, "ชนิดทะเบียนไม่ถูกต้อง");
    const filters = new URLSearchParams(params); filters.delete("kind");
    for (const key of filters.keys()) if (!["q", "page", "pageSize"].includes(key)) throw new ItError("INVALID_QUERY", 400, "ตัวกรองไม่ถูกต้อง");
    const query = parseAssetQuery(filters);
    const where = query.q ? { name: { contains: query.q } } : {};
    const args = { where, orderBy: [{ name: "asc" as const }, { id: "asc" as const }], skip: (query.page - 1) * query.pageSize, take: query.pageSize };
    if (kind === "category") {
      const [total, rows] = await db.$transaction([db.itCategory.count({ where }), db.itCategory.findMany(args)]);
      return { total, page: query.page, pageSize: query.pageSize, items: rows.map(({ id, name, version, archivedAt, specPresets }) => ({ id, name, version, active: !archivedAt, specPresets: parseSpecPresets(specPresets) })) };
    }
    if (kind === "location") {
      const [total, rows] = await db.$transaction([db.itLocation.count({ where }), db.itLocation.findMany(args)]);
      return { total, page: query.page, pageSize: query.pageSize, items: rows.map(({ id, name, version, archivedAt }) => ({ id, name, version, active: !archivedAt, specPresets: [] })) };
    }
    const [total, rows] = await db.$transaction([db.itCustodian.count({ where }), db.itCustodian.findMany(args)]);
    return { total, page: query.page, pageSize: query.pageSize, items: rows.map(({ id, name, version, archivedAt, reference }) => ({ id, name, version, active: !archivedAt, reference: reference ?? "", specPresets: [] })) };
  }

  async function detail(userId: string | null, id: string) {
    await access(userId);
    if (!id || id.length > 191) throw new ItError("NOT_FOUND", 404, "ไม่พบอุปกรณ์");
    const row = await db.itAsset.findUnique({ where: { id }, include: includeAsset });
    if (!row) throw new ItError("NOT_FOUND", 404, "ไม่พบอุปกรณ์");
    const [assignments, repairs, activity] = await db.$transaction([
      db.itAssignment.findMany({ where: { assetId: id }, include: { custodian: { select: { name: true } } }, take: 101, orderBy: [{ assignedAt: "desc" }, { id: "desc" }] }),
      db.itRepair.findMany({ where: { assetId: id }, take: 101, orderBy: [{ openedAt: "desc" }, { id: "desc" }] }),
      db.itAuditEvent.findMany({ where: { targetId: id }, select: { id: true, action: true, createdAt: true, details: true }, take: 101, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
    ]);
    return {
      asset: assetDto(row), historyTruncated: assignments.length > 100 || repairs.length > 100 || activity.length > 100,
      assignments: assignments.slice(0, 100).map((a) => ({ id: a.id, custodian: a.custodian.name, assignedAt: a.assignedAt.toISOString(), returnedAt: a.returnedAt?.toISOString() ?? null, note: a.note })),
      repairs: repairs.slice(0, 100).map((a) => ({ id: a.id, assetId: id, tag: row.tag, issue: a.issue, vendor: a.vendor, resolution: a.resolution, openedAt: a.openedAt.toISOString(), closedAt: a.closedAt?.toISOString() ?? null })),
      activity: activity.slice(0, 100).map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
    };
  }

  return { access, bootstrap, listAssets, command, users, models, report, catalogs, detail };
}
