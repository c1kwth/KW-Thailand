import assert from "node:assert/strict";
import { test } from "node:test";
import { usersToCsv } from "../src/modules/identity/users-csv";
import type { UserListItem } from "../src/modules/identity/users";

const item: UserListItem = { id: "example", name: "ตัวอย่าง", email: "user@example.test", role: "USER", status: "ACTIVE" };

test("CSV uses BOM, CRLF and only allowlisted account columns", () => {
  const csv = usersToCsv([{ ...item, passwordHash: "secret" } as UserListItem]);
  assert.equal(csv, '\uFEFF"id","name","email","role","status"\r\n"example","ตัวอย่าง","user@example.test","USER","ACTIVE"\r\n');
  assert.doesNotMatch(csv, /secret|passwordHash/);
  assert.equal(usersToCsv([]), '\uFEFF"id","name","email","role","status"\r\n');
});

test("CSV preserves Thai, null, quotes, commas and embedded newlines", () => {
  assert.ok(usersToCsv([{ ...item, name: 'ชื่อ, "ทดสอบ"\nบรรทัดใหม่' }]).includes('"ชื่อ, ""ทดสอบ""\nบรรทัดใหม่"'));
  assert.ok(usersToCsv([{ ...item, name: null }]).includes('"example","","user@example.test"'));
});

for (const prefix of ["=", "+", "-", "@"]) {
  for (const leading of ["", " ", "\t", "\r\n", "\u0000\u001f", "\u007f\u0085", "\u00a0"]) {
    test(`CSV neutralizes formula ${JSON.stringify(leading + prefix)} in all text fields`, () => {
      const value = `${leading}${prefix}formula`;
      const csv = usersToCsv([{ ...item, id: value, name: value, email: value }]);
      assert.ok(csv.includes(`"'${value}","'${value}","'${value}"`));
    });
  }
}

test("CSV exports exactly the delivered rows in their order", () => {
  const csv = usersToCsv([{ ...item, id: "second" }, item]);
  assert.ok(csv.indexOf('"second"') < csv.indexOf('"example"'));
  assert.equal(csv.split("\r\n").length, 4);
});
