import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import sharp from "sharp";
import { openItBrowser } from "./it-browser-cdp.mjs";

const environment = parseEnv(await readFile(".env.it-test", "utf8"));
const database = new URL(environment.DATABASE_URL);
assert.equal(database.hostname, "127.0.0.1"); assert.equal(database.port, "3308"); assert.equal(database.pathname, "/office_it_test");
const fixture = JSON.parse(await readFile(".workspace-data/it-browser-fixtures.json", "utf8"));
const browser = await openItBrowser();
const { evaluate, wait, navigate, click, fill, text, send } = browser;
const suffix = crypto.randomUUID().slice(0, 8);
const category = `UI category ${suffix}`;
const location = `UI location ${suffix}`;
const custodian = `UI recipient ${suffix}`;
const serial = `UI-${suffix}`.toUpperCase();
const artifacts = [];
let assetId;
async function login(label) {
  await send("Network.clearBrowserCookies"); await navigate("/login");
  await wait(`document.querySelector('#email') && Object.keys(document.querySelector('#email')).some(k=>k.startsWith('__reactProps'))`);
  await fill("#email", fixture.accounts[label].email); await fill("#password", environment.IT_TEST_PASSWORD);
  await click('form:has(#email) button[type="submit"]');
  await wait(`location.pathname==='/dashboard' && document.querySelector('[aria-label="ออกจากระบบ"]')`);
}
async function escape() {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
}
async function select(selector, label) {
  await click(selector);
  if (!(await evaluate(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-expanded')==='true'`))) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
  }
  await wait(`document.querySelector('[role="option"]')`);
  await text(label, '[role="option"]'); await wait(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-expanded')!=='true'`);
  await wait(`document.querySelector(${JSON.stringify(selector)})?.textContent.includes(${JSON.stringify(label)})`);
}
async function catalog(selector, searchLabel, label) {
  await click(selector);
  await fill(`[aria-label="${searchLabel}"]`, label);
  await wait(`[...document.querySelectorAll('[role="option"]')].some(e=>e.textContent.trim()===${JSON.stringify(label)} && e.getBoundingClientRect().height>0)`);
  await text(label, '[role="option"]');
  await wait(`document.querySelector(${JSON.stringify(selector)})?.textContent.includes(${JSON.stringify(label)}) && ![...document.querySelectorAll('[data-slot="combobox-content"]')].some(e=>e.getBoundingClientRect().height>0)`);
}
async function createCatalog(kind, name) {
  if (kind !== "หมวดหมู่") await text(kind);
  await wait(`document.querySelector('main [aria-busy="false"]')`);
  await text(`เพิ่ม${kind}`, kind === "หมวดหมู่" ? "header button" : "main button");
  await wait(`document.querySelector('#catalog-name')`); await fill("#catalog-name", name);
  if (kind === "ผู้รับอุปกรณ์") await fill("#catalog-reference", `REF-${suffix}`);
  await click('[role="dialog"] button[type="submit"]');
  await wait(`!document.querySelector('#catalog-name')`);
}
async function persistedStatus(status) {
  const result = await evaluate(`fetch('/api/it/assets/${assetId}').then(r=>r.json())`);
  assert.equal(result.data.asset.status, status);
  return result.data;
}
async function submitAction(nextControlText) {
  await click('[role="dialog"] form:has(#asset-action) button[type="submit"]');
  await wait(nextControlText ? `document.querySelector('#asset-action')?.textContent.includes(${JSON.stringify(nextControlText)})` : `!document.querySelector('#asset-action') && document.querySelector('[role="dialog"]')?.textContent.includes('ยุติการใช้งาน')`);
}
try {
  await login("manager");
  await navigate("/dashboard/it-access/categories");
  await wait(`document.querySelector('header h1') && [...document.querySelectorAll('header button')].some(e=>e.textContent==='เพิ่มหมวดหมู่')`);
  await createCatalog("หมวดหมู่", category);
  await createCatalog("สถานที่", location);
  await createCatalog("ผู้รับอุปกรณ์", custodian);
  artifacts.push(await browser.screenshot("catalogs-desktop"));
  await navigate("/dashboard/it-access/assets/new");
  await wait(`document.querySelector('#new-asset-brand')`);
  await fill("#new-asset-brand", "UI QA Brand"); await fill("#new-asset-model", `Model ${suffix}`); await escape();
  await catalog("#new-asset-category", "ค้นหาหมวดหมู่", category);
  await catalog("#new-asset-location", "ค้นหาสถานที่จัดเก็บ", location);
  await fill("#new-asset-serial", serial);
  await click("#new-asset-purchase"); await wait(`document.querySelector('[data-slot="calendar"]')`);
  await evaluate(`document.querySelector('[data-slot="calendar"] button[data-day]:not([disabled])').click()`);
  await wait(`!document.querySelector('[data-slot="calendar"]')`);
  assert.equal(await evaluate(`document.querySelectorAll('input[type="date"],input[type="time"]').length`), 0);
  const png = (await sharp({ create: { width: 48, height: 32, channels: 3, background: "#808080" } }).png().toBuffer()).toString("base64");
  await evaluate(`(()=>{const bytes=Uint8Array.from(atob(${JSON.stringify(png)}),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bytes],'ui-qa.png',{type:'image/png'}));const input=document.querySelector('#asset-images');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await wait(`document.querySelector('img[alt="ตัวอย่างรูป ui-qa.png"]')?.naturalWidth>0`);
  artifacts.push(await browser.screenshot("create-desktop"));
  await click('form:has(#new-asset-brand) button[type="submit"]');
  await wait(`location.pathname.endsWith('/assets') && document.querySelector('[aria-label="ค้นหาครุภัณฑ์"]')`);
  await fill('[aria-label="ค้นหาครุภัณฑ์"]', serial);
  await wait(`document.querySelector('tbody')?.textContent.includes(${JSON.stringify(serial)})`);
  const items = await evaluate(`fetch('/api/it/assets?q=${serial}').then(r=>r.json())`);
  assert.equal(items.data.total, 1); assetId = items.data.items[0].id;
  await send("Page.reload"); await wait(`document.querySelector('[aria-label="ค้นหาครุภัณฑ์"]')`);
  await fill('[aria-label="ค้นหาครุภัณฑ์"]', serial); await wait(`document.querySelector('tbody')?.textContent.includes(${JSON.stringify(serial)})`);
  await click('[aria-label^="ดูรายละเอียด"]'); await wait(`document.querySelector('[role="dialog"] img')?.naturalWidth>0 && document.querySelector('#asset-action')`);
  await text("แก้ไขข้อมูลอุปกรณ์"); await wait(`document.querySelector('#new-asset-notes')`);
  await fill("#new-asset-notes", "Edited through actual UI"); await click('form:has(#new-asset-brand) button[type="submit"]');
  await wait(`!document.querySelector('#new-asset-notes') && document.querySelector('#asset-action')`);
  assert.equal((await persistedStatus("available")).asset.notes, "Edited through actual UI");
  await catalog("#asset-custodian", "ค้นหาผู้รับอุปกรณ์", custodian); await fill("#asset-action-note", "UI issued");
  await submitAction("รับคืนอุปกรณ์"); await persistedStatus("assigned");
  await fill("#asset-action-note", "UI returned"); await submitAction("มอบหมายอุปกรณ์"); await persistedStatus("available");
  await select("#asset-action", "ส่งซ่อม"); await fill("#repair-vendor", "UI repair center"); await fill("#asset-action-note", "UI repair issue");
  await submitAction("ปิดงานซ่อม"); await persistedStatus("repair");
  await fill("#asset-action-note", "UI repair resolved"); await submitAction("มอบหมายอุปกรณ์"); await persistedStatus("available");
  await select("#asset-action", "ยุติการใช้งาน"); await fill("#asset-action-note", "UI synthetic retirement");
  await text("ยืนยันความเข้าใจว่าจะยุติการใช้งานถาวร"); await submitAction();
  const history = await persistedStatus("retired"); assert.equal(history.assignments.length, 1); assert.equal(history.repairs.length, 1); assert.equal(history.asset.photos.length, 1);
  artifacts.push(await browser.screenshot("asset-history-desktop")); await escape();
  await navigate("/dashboard/it-access"); await wait(`document.querySelector('main').textContent.includes('กิจกรรมล่าสุด')`);
  for (const scheme of ["light", "dark"]) {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }, { name: "prefers-reduced-motion", value: "reduce" }] });
    assert.equal(await evaluate(`document.documentElement.classList.contains('dark')`), true);
    artifacts.push(await browser.screenshot(`dashboard-os-${scheme}`));
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
  artifacts.push(await browser.screenshot("dashboard-mobile"));
  await navigate("/dashboard/it-access/assets/new"); await wait(`document.querySelector('#new-asset-brand')`);
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
  artifacts.push(await browser.screenshot("create-mobile"));
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await login("reader"); await navigate("/dashboard/it-access/assets"); await wait(`document.querySelector('table')`);
  assert.equal(await evaluate(`document.querySelectorAll('header a[href$="/assets/new"]').length`), 0);
  await navigate("/dashboard/it-access/assets/new"); await wait(`[...document.querySelectorAll('h1')].some(e=>e.textContent.includes('ไม่มีสิทธิ์'))`);
  await login("ungranted");
  for (const route of ["/dashboard/it-access", "/dashboard/it-access/assets", "/dashboard/it-access/categories", "/dashboard/it-access/reports", "/dashboard/it-access/maintenance"]) {
    await navigate(route); await wait(`[...document.querySelectorAll('h1')].some(e=>e.textContent.includes('ไม่มีสิทธิ์'))`);
  }
  assert.equal(browser.errors.length, 0);
  console.log(JSON.stringify({ passed: true, checks: ["catalog/location/custodian creation", "real asset form and photo", "reload persistence", "metadata editing", "assignment and return", "repair lifecycle", "retirement confirmation", "persisted history", "fixed dark under both OS preferences", "390px and 1440px", "READ create denial", "ungranted direct page denial"], artifacts }));
} catch (error) {
  artifacts.push(await browser.screenshot("failure"));
  console.error(JSON.stringify({ passed: false, page: await evaluate("location.pathname"), errors: browser.errors, triggers: await evaluate(`[...document.querySelectorAll('[data-slot="dialog-trigger"]')].map(e=>({text:e.textContent,expanded:e.getAttribute('aria-expanded'),disabled:e.disabled,focused:e===document.activeElement}))`), dialogs: await evaluate(`[...document.querySelectorAll('[role="dialog"]')].map(e=>({text:e.textContent.slice(0,100),rect:e.getBoundingClientRect().toJSON()}))`), artifacts }));
  throw error;
} finally { browser.close(); }
