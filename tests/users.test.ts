// LEARN: tests/run-tests.mjs compile ไฟล์นี้แล้วให้ Node test runner โหลด test callbacks ใช้ users.ts/users-http.ts จริงกับ actor/repository จำลอง ผล Response/JSON ถูกส่งเข้า assertions ไม่เชื่อม MySQL หรือเขียนบัญชีจริง.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createUserDirectory, type UserListItem, type UserListQuery } from "../src/modules/identity/users";
import { createUsersGetController, type UserDirectoryDiagnostic } from "../src/modules/identity/users-http";

const admin: UserListItem = {
  id: "admin", name: "Administrator", email: "admin@example.test", role: "SUPER_ADMIN", status: "ACTIVE",
};
const summary = { scope: "all_accounts" as const, total: 42, active: 30, pending: 10, disabled: 2 };

// LEARN: fixture ใช้ controller และ service จริง แต่จำลองบัญชีกับ repository จึงทดสอบกติกาและ HTTP ได้โดยไม่เชื่อมฐานข้อมูลจริง.
// LEARN: test callbacks ด้านล่างเรียก fixture ด้วย actor ปลอมหรือ null และใช้ admin เป็น default ผลคืนคือ request helper, ตัวควบคุม actor/error, ตัวนับและ arrays queries/logs/items ที่อยู่ใน closure แยกต่อ fixture.
function fixture(initialActor: UserListItem | null = admin) {
  let actor = initialActor;
  let actorCalls = 0;
  const queries: UserListQuery[] = [];
  const logs: UserDirectoryDiagnostic[] = [];
  // LEARN: จงใจเติมฟิลด์ลับปลอมลงผล repository เพื่อให้ test ตรวจว่าการเลือกฟิลด์ส่งออกตัดส่วนเกินจริง ไม่ใช่อาศัย type อย่างเดียว.
  // LEARN: map รับ status แต่ละค่ากับ index จาก array จำลอง คืนแถว object ปลอมให้ repository fake รวม extra fields ไว้พิสูจน์ว่า listUsers ตัดออกจาก Response จริง ไม่ใช่ข้อมูลบุคลากร.
  const items = (["PENDING", "ACTIVE", "DISABLED"] as const).map((status, index) => ({
    id: `user-${index}`, name: index === 0 ? null : "Example", email: `user${index}@example.test`,
    role: index === 0 ? "SUPER_ADMIN" as const : "USER" as const, status,
    passwordHash: "secret-hash", accounts: [{ access_token: "secret-token" }], sessions: ["secret-session"],
  }));
  let repositoryError: Error | undefined;
  const service = createUserDirectory({
    // LEARN: listUsers เรียก callback ไม่มี input นี้ทุกครั้งเพื่ออ่าน actor ปัจจุบันใน closure และเพิ่ม actorCalls ให้ test ตรวจการอ่านใหม่ โดยไม่เรียก auth/session ของจริง.
    getCurrentActiveUser: async () => { actorCalls++; return actor; },
    // LEARN: listUsers ส่ง validated query ให้ callback list บันทึกเข้า queries แล้วคืน items/total ปลอม หรือ throw repositoryError ที่ fail ตั้งไว้เพื่อให้ controller จัดการเส้นทาง 500.
    repository: { list: async (query) => {
      queries.push(query);
      if (repositoryError) throw repositoryError;
      return { items, total: 42, summary: { ...summary, passwordHash: "secret-summary" }, passwordHash: "secret-metadata" };
    } },
  });
  // LEARN: service คือ reference listUsers ที่ factory คืนมา controller ใช้ callback logger ส่ง diagnostic event เข้า logs ของ fixture เท่านั้น ไม่เขียน audit/console จริง.
  const controller = createUsersGetController(service, (event) => logs.push(event));
  return {
    queries, logs, items,
    // LEARN: test เรียก actorCalls() เพื่ออ่าน number ปัจจุบันจาก closure ไม่มี side effect หรือ request เพิ่ม.
    actorCalls: () => actorCalls,
    // LEARN: test ส่ง UserListItem/null เข้า setActor เปลี่ยนเฉพาะ actor ใน fixture เพื่อจำลองการเปลี่ยนบัญชีสำหรับ request ถัดไป ไม่แก้บัญชี MySQL.
    setActor: (value: UserListItem | null) => { actor = value; },
    // LEARN: test ส่ง Error ปลอมเข้า fail เก็บไว้ให้ fake repository throw เมื่อถูกเรียกครั้งถัดไป ไม่มีการ throw ทันทีจาก setter.
    fail: (error: Error) => { repositoryError = error; },
    // LEARN: app.request รับ query string ไม่มีเครื่องหมาย ? และ optional headers จาก test สร้าง native Request ส่งเข้า controller จริงใน process เดิม ไม่ยิง network คืน {response,body} ที่ parse JSON แล้วให้ assertions.
    request: async (query = "", headers?: HeadersInit) => {
      const response = await controller(new Request(`https://workspace.example.test/api/users${query ? `?${query}` : ""}`, { headers }));
      assert.equal(response.headers.get("Cache-Control"), "private, no-store");
      assert.match(response.headers.get("X-Request-Id")!, /^[a-f0-9-]{36}$/);
      return { response, body: await response.json() };
    },
  };
}

// LEARN: ส่ง request ที่ปลอมสิทธิ์ใน query/header แล้วตรวจว่า repository ไม่ถูกเรียก คู่กับกรณี admin สำเร็จด้านล่างเพื่อแยกการปฏิเสธถูกต้องจากระบบที่ปิดกั้นทุกคน.
// LEARN: loops เรียก test(name, callback) เพื่อลงทะเบียนกรณีตาม actor/query จากนั้น Node runner เรียก async callback ซึ่งส่งข้อมูลผ่าน fixture.request และตรวจ Response/arrays ไม่มี endpoint จริงหรือ global fixture ร่วม.
for (const [label, actor, status] of [
  ["anonymous", null, 401],
  ["pending super admin", { ...admin, status: "PENDING" }, 401],
  ["disabled super admin", { ...admin, status: "DISABLED" }, 401],
  ["active user", { ...admin, role: "USER" }, 403],
] as const) {
  test(`${label} is denied before validation and any directory access`, async () => {
    const app = fixture(actor);
    for (const query of ["", "page=invalid", "role=USER&status=ACTIVE", "role=SUPER_ADMIN&actor=admin&page=0", "q=one&q=two"]) {
      const { response, body } = await app.request(query, { "x-role": "SUPER_ADMIN", "x-user-id": "admin", "x-user-status": "ACTIVE" });
      assert.equal(response.status, status);
      assert.equal(body.success, false);
      assert.equal(body.error.code, status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN");
      assert.equal(body.requestId, response.headers.get("X-Request-Id"));
    }
    assert.deepEqual(app.queries, []);
    assert.deepEqual(app.logs, []);
  });
}

for (const query of [
  "page=", "page=0", "page=-1", "page=1.5", "page=1e2", "page=%201", "page=%2B1", "page=01",
  "page=1001", "page=99999999999999999999999999999999", "page=1&page=2",
  "pageSize=", "pageSize=0", "pageSize=-2", "pageSize=1.1", "pageSize=1e1", "pageSize=101",
  "pageSize=20&pageSize=20", "q=one&q=two", `q=${"a".repeat(101)}`,
  "sort=name", "role=ADMIN", "role=user", "role=SUPER_ADMIN&role=USER", "role=&role=",
  "status=UNKNOWN", "status=active", "status=ACTIVE&status=PENDING", "status=&status=",
  "role=USER&status=ACTIVE&extra=1", "actor=admin", "__proto__=admin", "PAGE=1",
]) {
  test(`admin invalid query returns 400 without directory access (${query.slice(0, 55)})`, async () => {
    const app = fixture();
    const { response, body } = await app.request(query);
    assert.equal(response.status, 400);
    assert.equal(body.error.code, "INVALID_QUERY");
    assert.equal(body.success, false);
    assert.ok(Object.keys(body.error.fields).length > 0);
    assert.deepEqual(app.queries, []);
    assert.deepEqual(app.logs, []);
  });
}

test("admin receives defaults, safe output keys and all account statuses", async () => {
  const app = fixture();
  const { response, body } = await app.request();
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.deepEqual(app.queries, [{ q: "", role: null, status: null, page: 1, pageSize: 20 }]);
  assert.deepEqual(Object.keys(body).sort(), ["data", "success"]);
  assert.deepEqual(Object.keys(body.data).sort(), ["items", "page", "pageSize", "query", "summary", "total"]);
  assert.deepEqual(body.data.query, { q: "", role: null, status: null });
  assert.deepEqual(body.data.summary, summary);
  assert.equal(body.data.page, 1);
  assert.equal(body.data.pageSize, 20);
  assert.equal(body.data.total, 42);
  assert.deepEqual(body.data.items, app.items.map(({ id, name, email, role, status }) => ({ id, name, email, role, status })));
  for (const item of body.data.items) {
    assert.deepEqual(Object.keys(item).sort(), ["email", "id", "name", "role", "status"]);
  }
  assert.ok(!JSON.stringify(body).includes("secret"));
  assert.deepEqual(app.logs, []);
});

test("search is trimmed and valid pagination is passed to the repository", async () => {
  const app = fixture();
  const { response, body } = await app.request("q=%20%20Alice%20Smith%20%20&page=3&pageSize=50");
  assert.equal(response.status, 200);
  assert.deepEqual(app.queries, [{ q: "Alice Smith", role: null, status: null, page: 3, pageSize: 50 }]);
  assert.equal(body.data.page, 3);
  assert.equal(body.data.pageSize, 50);
});

test("upper bounds and a hundred-character trimmed search are accepted", async () => {
  const app = fixture();
  const { response } = await app.request(`q=%20${"a".repeat(100)}%20&page=1000&pageSize=100`);
  assert.equal(response.status, 200);
  assert.deepEqual(app.queries, [{ q: "a".repeat(100), role: null, status: null, page: 1000, pageSize: 100 }]);
});

test("empty and whitespace search retain the default pagination", async () => {
  for (const query of ["q=", "q=%20%20"]) {
    const app = fixture();
    assert.equal((await app.request(query)).response.status, 200);
    assert.deepEqual(app.queries, [{ q: "", role: null, status: null, page: 1, pageSize: 20 }]);
  }
});

test("actor is resolved again on each request rather than captured at construction", async () => {
  const app = fixture();
  assert.equal((await app.request()).response.status, 200);
  app.setActor({ ...admin, status: "DISABLED" });
  assert.equal((await app.request()).response.status, 401);
  app.setActor({ ...admin, role: "USER" });
  assert.equal((await app.request()).response.status, 403);
  app.setActor(null);
  assert.equal((await app.request()).response.status, 401);
  assert.equal(app.queries.length, 1);
  assert.equal(app.actorCalls(), 4);
});

test("database failures return a safe 500 and log only diagnostic metadata", async () => {
  const app = fixture();
  app.fail(new Error("mysql://private:password@host SELECT secret-email@example.test access_token"));
  const { response, body } = await app.request("q=private-search", { "x-request-id": "forged-private-id" });
  assert.equal(response.status, 500);
  assert.equal(body.success, false);
  assert.equal(body.error.code, "INTERNAL_ERROR");
  assert.equal(app.logs.length, 1);
  const event = app.logs[0];
  assert.deepEqual(Object.keys(event).sort(), ["code", "operation", "requestId", "severity", "timestamp"]);
  assert.equal(event.operation, "identity.users.list");
  assert.equal(event.severity, "error");
  assert.equal(event.code, "INTERNAL_ERROR");
  assert.equal(event.requestId, body.requestId);
  assert.equal(event.requestId, response.headers.get("X-Request-Id"));
  assert.ok(Number.isFinite(Date.parse(event.timestamp)));
  assert.doesNotMatch(JSON.stringify({ body, event }), /mysql|password|SELECT|secret-email|access_token|private-search|forged-private-id/);
});

// LEARN: callback กรณีท้ายประกอบ service/controller เองโดย fake getCurrentActiveUser คืน admin และ fake list คืน items ว่าง/total=2 จากนั้นตรวจ response metadata ส่วน logger callback จะ assert.fail ถ้าถูกเรียกผิดคาด ไม่ใช้ fixture/DB จริง.
test("empty and out-of-range results keep requested pagination metadata", async () => {
  const service = createUserDirectory({
    getCurrentActiveUser: async () => admin,
    repository: { list: async () => ({ items: [], total: 2, summary }) },
  });
  const controller = createUsersGetController(service, () => assert.fail("unexpected diagnostic"));
  const response = await controller(new Request("https://workspace.example.test/api/users?page=1000"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { success: true, data: { items: [], page: 1000, pageSize: 20, total: 2, query: { q: "", role: null, status: null }, summary } });
});

test("empty role and status normalize to null", async () => {
  const app = fixture();
  const { response, body } = await app.request("role=&status=");
  assert.equal(response.status, 200);
  assert.deepEqual(body.data.query, { q: "", role: null, status: null });
});

test("individual role and status filters keep the other filter unset", async () => {
  for (const [query, expected] of [
    ["role=USER", { q: "", role: "USER", status: null }],
    ["status=DISABLED", { q: "", role: null, status: "DISABLED" }],
  ] as const) {
    const app = fixture();
    const { response, body } = await app.request(query);
    assert.equal(response.status, 200);
    assert.deepEqual(body.data.query, expected);
    assert.deepEqual(app.queries, [{ ...expected, page: 1, pageSize: 20 }]);
  }
});

for (const role of ["SUPER_ADMIN", "USER"] as const) {
  for (const status of ["PENDING", "ACTIVE", "DISABLED"] as const) {
    test(`combined filters are passed together and summary remains global (${role}, ${status})`, async () => {
      const app = fixture();
      const { response, body } = await app.request(`q=%20example%20&role=${role}&status=${status}&page=2&pageSize=10`);
      assert.equal(response.status, 200);
      assert.deepEqual(app.queries, [{ q: "example", role, status, page: 2, pageSize: 10 }]);
      assert.deepEqual(body.data.query, { q: "example", role, status });
      assert.deepEqual(body.data.summary, summary);
    });
  }
}
