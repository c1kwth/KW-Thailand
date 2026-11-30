import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { openItBrowser } from "./it-browser-cdp.mjs";

const env = parseEnv(await readFile(".env.it-test", "utf8"));
const target = new URL(env.DATABASE_URL);
assert.equal(target.hostname, "127.0.0.1"); assert.equal(target.port, "3308"); assert.equal(target.pathname, "/office_it_test");
const fixture = JSON.parse(await readFile(".workspace-data/it-browser-fixtures.json", "utf8"));
const browser = await openItBrowser();
const { navigate, wait, fill, click, text, evaluate, send } = browser;
async function grant(level, label, loseResponse = false) {
  await navigate(`/dashboard/users?q=${encodeURIComponent(fixture.accounts.reader.email)}`);
  await click(`[aria-label="ดูรายละเอียด ${fixture.accounts.reader.email}"]`);
  await wait(`document.querySelector('[role="dialog"] [data-slot="select-trigger"]')`);
  await click('[role="dialog"] [data-slot="select-trigger"]');
  await text(label, '[role="option"]');
  if (loseResponse) await evaluate(`(()=>{window.itOriginalGrantFetch=window.fetch.bind(window);window.itGrantLost=false;window.fetch=async(...args)=>{const r=await window.itOriginalGrantFetch(...args);if(String(args[0])==='/api/it/commands'&&!window.itGrantLost){window.itGrantLost=true;await r.clone().text();throw Error('Synthetic lost grant response')}return r}})()`);
  await text("ยืนยันและบันทึกสิทธิ์");
  if (loseResponse) {
    await wait(`document.querySelector('[role="dialog"] [role="status"]')?.textContent.includes('ข้อมูลถูกล็อก')`);
    assert.equal(await evaluate(`document.querySelector('[role="dialog"] [data-slot="select-trigger"]').matches(':disabled')`), true);
    await text("ยืนยันและบันทึกสิทธิ์");
  }
  await wait(`[...document.querySelectorAll('[role="dialog"] [role="status"]')].some(e=>e.textContent==='บันทึกสิทธิ์ IT แล้ว')`);
  const result = await evaluate(`fetch('/api/it/grants?userId='+encodeURIComponent(${JSON.stringify(fixture.accounts.reader.id)})).then(r=>r.json())`);
  assert.equal(result.data.items[0].level, level);
  if (loseResponse) await evaluate(`window.fetch=window.itOriginalGrantFetch`);
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`), true);
  await browser.screenshot(`user-module-access-${level}-mobile`);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
}
try {
  await send("Network.clearBrowserCookies"); await navigate("/login");
  await fill("#email", fixture.accounts.admin.email); await fill("#password", env.IT_TEST_PASSWORD);
  await click('form:has(#email) button[type="submit"]');
  await wait(`document.querySelector('[aria-label="ออกจากระบบ"]') && location.pathname==='/dashboard'`);
  await grant("MANAGE", "จัดการและส่งออก", true);
  await grant("READ", "อ่านอย่างเดียว");
  await grant("NONE", "ไม่มีสิทธิ์");
  await grant("READ", "อ่านอย่างเดียว");
  await navigate(`/dashboard/users?q=${encodeURIComponent(fixture.accounts.admin.email)}`);
  await click(`[aria-label="ดูรายละเอียด ${fixture.accounts.admin.email}"]`);
  await wait(`document.querySelector('[role="dialog"]')?.textContent.includes('SUPER_ADMIN มีสิทธิ์จัดการ IT ตามบทบาท')`);
  assert.equal(await evaluate(`document.querySelectorAll('[role="dialog"] [data-slot="select-trigger"]').length`), 0);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await navigate("/dashboard/it-access/categories");
  await wait(`document.querySelector('main [aria-busy="false"]')`);
  assert.equal(await evaluate(`document.body.textContent.includes('สิทธิ์ IT Workspace') || !!document.querySelector('[aria-label="ค้นหาบัญชีเพื่อกำหนดสิทธิ์ IT"]')`), false);
  const name = `Archive QA ${crypto.randomUUID().slice(0, 8)}`;
  await text("เพิ่มหมวดหมู่", "header button"); await wait(`document.querySelector('#catalog-name')`);
  await fill("#catalog-name", name); await click('[role="dialog"] button[type="submit"]');
  await wait(`!document.querySelector('#catalog-name')`);
  await fill('[aria-label="ค้นหาหมวดหมู่"]', name);
  await wait(`document.querySelector('section:has([aria-label="ค้นหาหมวดหมู่"]) tbody')?.textContent.includes(${JSON.stringify(name)})`);
  await text("แก้ไข", 'section:has([aria-label="ค้นหาหมวดหมู่"]) tbody button');
  await wait(`document.querySelector('#catalog-active')`); await click('label[for="catalog-active"]');
  await wait(`document.querySelector('[role="dialog"] [role="checkbox"]')?.getAttribute('aria-checked')==='false'`);
  await click('[role="dialog"] button[type="submit"]'); await wait(`!document.querySelector('#catalog-active')`);
  const result = await evaluate(`fetch('/api/it/catalogs?kind=category&q='+encodeURIComponent(${JSON.stringify(name)})).then(r=>r.json())`);
  assert.equal(result.data.items[0].active, false);
  await navigate("/dashboard/it-access/reports"); await wait(`document.querySelector('main').textContent.includes('ทะเบียน')`);
  const download = await evaluate(`(()=>{window.itReportDownloads=0;const original=URL.createObjectURL.bind(URL);URL.createObjectURL=(blob)=>{if(blob instanceof Blob)window.itReportDownloads++;return original(blob)};return true})()`);
  assert.equal(download, true);
  const exportButtons = await evaluate(`[...document.querySelectorAll('main button')].filter(e=>e.textContent.includes('CSV')).map(e=>e.textContent.trim())`);
  assert.ok(exportButtons.length > 0);
  await text(exportButtons[0], "main button"); await wait(`window.itReportDownloads===1`);
  await send("Network.clearBrowserCookies"); await navigate("/login");
  await fill("#email", fixture.accounts.manager.email); await fill("#password", env.IT_TEST_PASSWORD);
  await click('form:has(#email) button[type="submit"]');
  await wait(`location.pathname==='/dashboard' && document.querySelector('[aria-label="ออกจากระบบ"]')`);
  const denied = await evaluate(`fetch('/api/it/grants?userId='+encodeURIComponent(${JSON.stringify(fixture.accounts.reader.id)})).then(r=>r.status)`);
  assert.equal(denied, 403);
  await navigate("/dashboard/users"); await wait(`[...document.querySelectorAll('h1')].some(e=>e.textContent.includes('ไม่มีสิทธิ์'))`);
  assert.equal(await evaluate(`document.querySelectorAll('[aria-label^="ดูรายละเอียด "]').length`), 0);
  assert.equal(browser.errors.length, 0);
  console.log(JSON.stringify({ passed: true, checks: ["user directory -> account details -> module access", "grant MANAGE/READ/NONE for the selected account", "lost grant response locks selection and retries original request", "390px module access dialog", "SUPER_ADMIN target has no editable grant", "IT manager denied user page and exact grant API", "no grant administration in IT catalogs", "catalog archive through shared Checkbox", "CSV download button produces Blob"], artifact: await browser.screenshot("admin-ui-passed") }));
} catch (error) {
  console.error(JSON.stringify({ passed: false, route: await evaluate("location.pathname"), artifact: await browser.screenshot("admin-ui-failure") }));
  throw error;
} finally { browser.close(); }
