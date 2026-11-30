import assert from "node:assert/strict";
import { test } from "node:test";
import { checkWriteOrigin, itResponse, readLimitedBody } from "../src/modules/it-access/server/http-common";
import { ItError } from "../src/modules/it-access/domain";
import { ModuleAccessError } from "../src/modules/identity/module-access";

test("IT cookie-authenticated writes require exact same Origin", () => {
  const url = "https://workspace.example.test/api/it/commands";
  for (const origin of [null, "null", "https://untrusted.example.test", "http://workspace.example.test", "https://workspace.example.test.attacker.test"]) {
    assert.throws(() => checkWriteOrigin(new Request(url, { headers: origin ? { origin } : {} })), (error) => error instanceof ItError && error.status === 403);
  }
  checkWriteOrigin(new Request(url, { headers: { origin: "https://workspace.example.test" } }));
});

test("IT request body limit measures actual bytes without trusting content-length", async () => {
  const request = (body: string) => new Request("https://workspace.example.test", { method: "POST", body });
  assert.equal(new TextDecoder().decode(await readLimitedBody(request("abcd"), 4)), "abcd");
  await assert.rejects(readLimitedBody(request("abcde"), 4), (error) => error instanceof ItError && error.status === 413);
  await assert.rejects(readLimitedBody(request("กข"), 4), (error) => error instanceof ItError && error.status === 413);
});

test("IT responses distinguish permission errors and never cache protected content", async () => {
  for (const status of [401, 403]) {
    const response = await itResponse("test.authorization", async () => { throw new ModuleAccessError("DENIED", status, "Denied"); });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.ok(response.headers.get("x-request-id"));
    assert.equal((await response.json()).error.code, "DENIED");
  }
  const success = await itResponse("test.read", async () => ({ items: [] }));
  assert.deepEqual(await success.json(), { success: true, data: { items: [] } });
});

test("IT internal errors redact raw messages from response and diagnostics", async () => {
  const original = console.error;
  const logs: string[] = [];
  console.error = (entry: string) => logs.push(entry);
  try {
    const response = await itResponse("test.failure", async () => { throw new Error("PRIVATE_CREDENTIAL_VALUE"); });
    assert.equal(response.status, 500);
    assert.ok(!(await response.text()).includes("PRIVATE_CREDENTIAL_VALUE"));
    assert.equal(logs.length, 1);
    assert.ok(!logs[0].includes("PRIVATE_CREDENTIAL_VALUE"));
  } finally { console.error = original; }
});
