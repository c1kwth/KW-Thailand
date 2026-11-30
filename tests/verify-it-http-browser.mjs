import assert from "node:assert/strict";
import { lstat, readFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";
import sharp from "sharp";
import { openItBrowser } from "./it-browser-cdp.mjs";

const environment = parseEnv(await readFile(".env.it-test", "utf8"));
const target = new URL(environment.DATABASE_URL);
assert.equal(target.hostname, "127.0.0.1"); assert.equal(target.port, "3308"); assert.equal(target.pathname, "/office_it_test");
const fixture = JSON.parse(await readFile(".workspace-data/it-browser-fixtures.json", "utf8"));
const browser = await openItBrowser();
const { evaluate, navigate, wait, fill, click } = browser;
async function request(route, body, extraHeaders = {}) {
  return evaluate(`(async()=>{const r=await fetch(${JSON.stringify(route)},${JSON.stringify(body ? { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), ...extraHeaders }, body: JSON.stringify(body) } : {})});return{status:r.status,cache:r.headers.get('cache-control'),type:r.headers.get('content-type'),body:await r.text()}})()`);
}
async function login(label, allowed = true) {
  await browser.send("Network.clearBrowserCookies");
  await navigate("/login");
  await wait(`document.querySelector('#email') && Object.keys(document.querySelector('#email')).some(k=>k.startsWith('__reactProps'))`);
  await fill("#email", fixture.accounts[label].email); await fill("#password", environment.IT_TEST_PASSWORD);
  await click('form:has(#email) button[type="submit"]');
  await wait(allowed ? `location.pathname==='/dashboard' && document.querySelector('[aria-label="ออกจากระบบ"]')` : `location.pathname==='/login' && new URLSearchParams(location.search).get('error')==='credentials'`);
}
try {
  await navigate("/login");
  assert.equal((await request("/api/it/bootstrap")).status, 401);
  await login("reader");
  const read = await request("/api/it/bootstrap");
  assert.equal(read.status, 200); assert.equal(read.cache, "private, no-store");
  assert.equal(JSON.parse(read.body).data.level, "READ");
  assert.equal((await request("/api/it/commands", { type: "category.create", name: "denied browser mutation" })).status, 403);
  assert.equal((await request("/api/it/grants")).status, 403);
  assert.equal((await request("/api/it/reports?kind=assets")).status, 403);
  await login("ungranted");
  for (const route of ["/api/it/bootstrap", "/api/it/assets", "/api/it/models?brand=QA", "/api/it/catalogs?kind=custodian", "/api/it/photos/forged"]) assert.equal((await request(route)).status, 403);
  await login("manager");
  const cookieData = await browser.send("Network.getCookies", { urls: ["http://localhost:3138"] });
  const cookie = cookieData.cookies.map((entry) => `${entry.name}=${entry.value}`).join("; ");
  for (const origin of [undefined, "https://untrusted.example.test"]) {
    const denied = await fetch("http://localhost:3138/api/it/commands", { method: "POST", headers: { cookie, "content-type": "application/json", "idempotency-key": crypto.randomUUID(), ...(origin ? { origin } : {}) }, body: JSON.stringify({ type: "category.create", name: "CSRF must not persist" }) });
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).error.code, "INVALID_ORIGIN");
  }
  const body = { type: "asset.create", brand: "Browser API QA", model: fixture.run, serial: `HTTP-${crypto.randomUUID()}`, categoryId: fixture.categoryId, locationId: fixture.locationId, purchasedOn: "2026-11-01", warrantyUntil: "2027-11-01", notes: "Synthetic authenticated API proof" };
  const created = await request("/api/it/commands", body);
  assert.equal(created.status, 200);
  const assetId = JSON.parse(created.body).data.id;
  const detail = await request(`/api/it/assets/${assetId}`);
  assert.equal(detail.status, 200);
  const image = (await sharp({ create: { width: 24, height: 12, channels: 3, background: "#808080" } }).png().toBuffer()).toString("base64");
  const photo = await evaluate(`(async()=>{const bytes=Uint8Array.from(atob(${JSON.stringify(image)}),c=>c.charCodeAt(0));const r=await fetch('/api/it/assets/${assetId}/photos',{method:'POST',headers:{'Content-Type':'image/png'},body:bytes});return{status:r.status,body:await r.json()}})()`);
  assert.equal(photo.status, 200);
  const photoId = photo.body.data.id;
  const relativePhoto = `${fixture.categoryId}/${JSON.parse(detail.body).data.asset.tag}/${photoId}.webp`;
  assert.ok((await lstat(path.resolve("Storage", "it", ...relativePhoto.split("/")))).isFile());
  await assert.rejects(lstat(path.resolve(".next", "standalone", "Storage", "it", ...relativePhoto.split("/"))), { code: "ENOENT" });
  assert.equal((await request(`/Storage/it/${relativePhoto}`)).status, 404);
  const download = await evaluate(`(async()=>{const r=await fetch('/api/it/photos/${photoId}');return{status:r.status,mime:r.headers.get('content-type'),cache:r.headers.get('cache-control'),length:(await r.arrayBuffer()).byteLength}})()`);
  assert.equal(download.status, 200); assert.equal(download.mime, "image/webp"); assert.equal(download.cache, "private, no-store"); assert.ok(download.length > 0);
  const csv = await request(`/api/it/reports?kind=assets&q=${encodeURIComponent(body.serial)}`);
  assert.equal(csv.status, 200); assert.ok(csv.type.startsWith("text/csv")); assert.ok(csv.body.includes(body.serial.toUpperCase()));
  assert.equal((await request("/api/it/commands", { type: "grant.set", userId: fixture.accounts.ungranted.id, level: "MANAGE" })).status, 403);
  await login("admin");
  assert.equal((await request(`/api/it/grants?q=${encodeURIComponent(fixture.accounts.reader.email)}`)).status, 200);
  const revoke = await request("/api/it/commands", { type: "grant.set", userId: fixture.accounts.reader.id, level: "NONE" });
  assert.equal(revoke.status, 200);
  await login("reader");
  assert.equal((await request("/api/it/bootstrap")).status, 403);
  assert.equal((await request(`/api/it/photos/${photoId}`)).status, 403);
  await login("admin");
  assert.equal((await request("/api/it/commands", { type: "grant.set", userId: fixture.accounts.reader.id, level: "READ" })).status, 200);
  await click('[aria-label="ออกจากระบบ"]');
  await wait(`location.pathname==='/login'`);
  assert.equal((await request("/api/it/bootstrap")).status, 401);
  assert.equal((await request(`/api/it/photos/${photoId}`)).status, 401);
  await login("disabled", false);
  assert.equal((await request("/api/it/bootstrap")).status, 401);
  assert.equal(browser.errors.length, 0);
  console.log(JSON.stringify({ passed: true, surface: "real Chrome, actual application, credentials form and isolated MySQL", checks: ["authenticated READ", "MANAGE persistence", "Storage/it/category/item/photo outside .next", "private file has no public URL", "private photo upload/read/revocation", "ungranted API denial", "privilege escalation denial", "CSRF Origin rejection", "CSV", "SUPER_ADMIN grants", "live revocation", "actual sign-out", "disabled login denial", "anonymous denial"], artifacts: browser.directory }));
} catch (error) {
  await browser.screenshot("failure");
  console.error(JSON.stringify({ passed: false, page: await evaluate("location.pathname"), artifacts: browser.directory }));
  throw error;
} finally { browser.close(); }
