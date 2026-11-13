// LEARN: users-server.ts ฉีด userDirectoryRepository ให้ listUsers ใน users.ts บน server เพื่อแปลง Query เป็น Prisma/MySQL query แล้วคืนผลอ่าน {items,total,summary} ไม่ส่ง HTTP และไม่ใช่จุดตรวจ session.
import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { UserListQuery } from "./users";

// LEARN: export นี้เป็น object ที่มี method list ให้ dependency.repository เรียก ไม่ใช่ผล query ที่โหลดตอน import.
export const userDirectoryRepository = {
  // LEARN: listUsers ส่ง q ที่ trim, role/status และ page/pageSize ที่ validate แล้วเข้า list ผล Promise คืน selected rows จำนวนตามตัวกรอง และ summary ทุกบัญชี กลับ listUsers ซึ่งจะเลือก DTO ซ้ำก่อนส่งออก.
  async list({ q, role, status, page, pageSize }: UserListQuery) {
    // LEARN: repository เป็นชั้นที่รู้จัก Prisma ใช้ where เดียวกันกับ count และ findMany เพื่อให้นับตรงกับตัวกรองของแถวที่แสดง.
    const where: Prisma.UserWhereInput = {
      ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}),
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
    };
    const statusCounts = prisma.user.groupBy({ by: ["status"], _count: { _all: true } });
    // LEARN: RepeatableRead ให้ count และรายการเห็นข้อมูลชุดเดียวกันภายใน request นี้ ไม่ได้รับประกันว่าข้อมูลจะเหมือนเดิมเมื่อเปลี่ยนหน้าใน request ถัดไป.
    const [total, items, statuses] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        // LEARN: select อ่านเฉพาะฟิลด์ที่อนุญาต ส่วน orderBy มี id ตัดสินลำดับเมื่อค่าซ้ำก่อน skip/take แบ่งหน้าที่ฐานข้อมูล.
        select: { id: true, name: true, email: true, role: true, status: true },
        orderBy: [{ name: "asc" }, { email: "asc" }, { id: "asc" }],
        // LEARN: page เริ่มนับ 1 ส่วน skip นับจำนวนแถวที่ข้ามจาก 0 และ take นับแถวสูงสุดต่อหน้า ค่ามาจาก Query ไม่ใช่ SQL string ที่ client กำหนด.
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      statusCounts,
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const counts = new Map(statuses.map((group) => [group.status, group._count._all]));
    return {
      total, items,
      summary: {
        scope: "all_accounts" as const,
        total: statuses.reduce((sum, group) => sum + group._count._all, 0),
        active: counts.get("ACTIVE") ?? 0,
        pending: counts.get("PENDING") ?? 0,
        disabled: counts.get("DISABLED") ?? 0,
      },
    };
  },
};
