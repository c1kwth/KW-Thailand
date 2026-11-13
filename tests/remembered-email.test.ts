// LEARN: tests/run-tests.mjs ให้ Node test runner โหลดไฟล์นี้ เรียก helpers จาก src/app/login/remembered-email.ts กับ Map storage จำลอง แล้วตรวจค่าคืน/ข้อมูลใน Map ไม่เปิด browser ไม่ทดสอบ login และไม่เขียนข้อมูลผู้ใช้จริง.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readRememberedEmail,
  REMEMBERED_EMAIL_KEY,
  saveRememberedEmail,
} from "../src/app/login/remembered-email";

// LEARN: Map จำลอง Storage แยกข้อมูลใหม่ในแต่ละ test ไม่แตะ localStorage ของ browser หรือข้อมูลผู้ใช้จริง.
// LEARN: test callbacks ส่ง optional initial string ปลอมเข้า storageFixture เพื่อเตรียม key REMEMBERED_EMAIL_KEY คืน values Map ให้ assertions และ methods รูป Storage ให้ readRememberedEmail/saveRememberedEmail เรียกใน Node.
function storageFixture(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(REMEMBERED_EMAIL_KEY, initial);
  return {
    values,
    // LEARN: readRememberedEmail เรียก getItem ด้วย key ฟังก์ชันอ่าน Map ของ fixture แล้วคืน string/null ไม่เรียก localStorage จริง.
    getItem: (key: string) => values.get(key) ?? null,
    // LEARN: saveRememberedEmail ส่ง key/value ที่ normalize แล้วเข้า setItem เพื่อเก็บใน Map ผลคืน void ผู้ทดสอบอ่าน values เพื่อตรวจสิ่งที่ถูกบันทึก.
    setItem: (key: string, value: string) => { values.set(key, value); },
    // LEARN: saveRememberedEmail เมื่อไม่ยินยอมส่ง key เข้า removeItem ลบเฉพาะ key ใน Map จำลอง ผลคืน void ไม่ลบ session หรือบัญชีจริง.
    removeItem: (key: string) => { values.delete(key); },
  };
}

// LEARN: ชุดนี้ตรวจการยินยอมจำอีเมล การยกเลิก และความผิดพลาดของ storage ด้วยข้อมูลปลอม ไม่ใช่การทดสอบ login หรือ credential จริง.
test("a new browser has no remembered email or implied consent", () => {
  const storage = storageFixture();
  assert.equal(readRememberedEmail(storage), "");
  assert.equal(storage.values.size, 0);
});

test("opt-in remembers exactly one normalized email and replaces the previous account", () => {
  const storage = storageFixture("old@example.test");
  assert.equal(saveRememberedEmail(storage, "  Staff@Example.test  ", true), "saved");
  assert.equal(readRememberedEmail(storage), "staff@example.test");
  assert.deepEqual([...storage.values.values()], ["staff@example.test"]);
});

test("opting out removes a remembered email even when the submitted email is invalid", () => {
  const storage = storageFixture("staff@example.test");
  assert.equal(saveRememberedEmail(storage, "invalid", false), "removed");
  assert.equal(readRememberedEmail(storage), "");
  assert.equal(storage.values.size, 0);
});

test("submitting without opt-in never saves the supplied email", () => {
  const storage = storageFixture();
  assert.equal(saveRememberedEmail(storage, "staff@example.test", false), "removed");
  assert.equal(storage.values.size, 0);
});

// LEARN: loop ใช้ email แต่ละค่าลงทะเบียน test callback ให้ Node runner ไม่ใช่ส่งฟอร์มจริง callback สร้าง storage ใหม่แล้วส่งค่าที่ไม่ถูกต้องเข้า saveRememberedEmail เพื่อตรวจผล invalid และไม่มีการเก็บค่า.
for (const email of ["", "  ", "not-an-email", "@example.test", "a".repeat(321) + "@example.test", null]) {
  test(`invalid email ${JSON.stringify(email)} cannot become a remembered account`, () => {
    const storage = storageFixture();
    assert.equal(saveRememberedEmail(storage, email, true), "invalid");
    assert.equal(readRememberedEmail(storage), "");
    assert.equal(storage.values.size, 0);
  });
}

test("invalid stored data is not used as an email or opt-in", () => {
  for (const saved of ["not-an-email", '{"email":"staff@example.test","password":"secret"}']) {
    assert.equal(readRememberedEmail(storageFixture(saved)), "");
  }
});

test("stored email normalization matches the credentials email policy", () => {
  assert.equal(readRememberedEmail(storageFixture(" Staff@Example.test ")), "staff@example.test");
});

test("unavailable storage reports failure without throwing", () => {
  assert.equal(readRememberedEmail(null), null);
  assert.equal(saveRememberedEmail(null, "staff@example.test", true), "unavailable");
  assert.equal(saveRememberedEmail(null, "", false), "unavailable");
});

// LEARN: loop นี้ลงทะเบียน callback ตามชื่อ exception ของ storage เพื่อจำลอง browser ปฏิเสธการอ่าน/เขียน แต่รันใน Node และตรวจว่า helpers คืน null/unavailable แทนการปล่อย exception ออกมา.
for (const errorName of ["SecurityError", "QuotaExceededError"]) {
  test(`${errorName} cannot escape a browser preference operation`, () => {
    // LEARN: read/save helpers เรียก reference fail ผ่าน getItem/setItem/removeItem โดย fail ไม่ต้องใช้ arguments และ throw DOMException ปลอมให้ catch ของ helpers จัดการ ไม่แตะ storage จริง.
    const fail = () => { throw new DOMException("Storage unavailable", errorName); };
    const storage = { getItem: fail, setItem: fail, removeItem: fail };
    assert.equal(readRememberedEmail(storage), null);
    assert.equal(saveRememberedEmail(storage, "staff@example.test", true), "unavailable");
    assert.equal(saveRememberedEmail(storage, "", false), "unavailable");
  });
}

test("credential objects and password data cannot be persisted as browser preferences", () => {
  const storage = storageFixture();
  assert.equal(saveRememberedEmail(storage, {
    email: "staff@example.test", password: "private-password", session: "private-session", token: "private-token",
  }, true), "invalid");
  assert.equal(storage.values.size, 0);
  assert.equal(saveRememberedEmail(storage, "staff@example.test", true), "saved");
  assert.deepEqual([...storage.values.values()], ["staff@example.test"]);
});
