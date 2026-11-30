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
const artifacts = [];
async function key(name, code, windowsVirtualKeyCode) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code, windowsVirtualKeyCode });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code, windowsVirtualKeyCode });
}
try {
  await send("Network.clearBrowserCookies"); await navigate("/login");
  await fill("#email", fixture.accounts.manager.email); await fill("#password", env.IT_TEST_PASSWORD);
  await click('form:has(#email) button[type="submit"]'); await wait(`location.pathname==='/dashboard' && document.querySelector('[aria-label="ออกจากระบบ"]')`);
  await navigate("/dashboard/it-access/assets/new"); await wait(`document.querySelector('#new-asset-category')`);
  assert.equal(await evaluate(`[...document.querySelectorAll('main [aria-label="ค้นหาหมวดหมู่"],main [aria-label="ค้นหาสถานที่จัดเก็บ"]')].filter(e=>e.getBoundingClientRect().height>0).length`), 0, "Closed pickers must not show a second search field");
  assert.ok(await evaluate(`Math.abs(document.querySelector('#new-asset-category').getBoundingClientRect().top-document.querySelector('#new-asset-serial').getBoundingClientRect().top)<3`), "Category and serial inputs align");
  artifacts.push(await browser.screenshot("picker-form-desktop"));
  const category = await evaluate(`fetch('/api/it/catalogs?kind=category&pageSize=100').then(r=>r.json()).then(r=>r.data.items.find(e=>e.active))`);
  assert.ok(category);
  await click("#new-asset-category"); await fill('[aria-label="ค้นหาหมวดหมู่"]', category.name);
  assert.equal(await evaluate(`!!document.querySelector('[aria-label="ค้นหาหมวดหมู่"]').closest('[data-slot="combobox-content"]')`), true);
  await wait(`[...document.querySelectorAll('[role="option"]')].some(e=>e.textContent.trim()===${JSON.stringify(category.name)})`);
  await key("ArrowDown", "ArrowDown", 40); await key("Enter", "Enter", 13);
  await wait(`document.querySelector('#new-asset-category')?.textContent.includes(${JSON.stringify(category.name)}) && ![...document.querySelectorAll('[data-slot="combobox-content"]')].some(e=>e.getBoundingClientRect().height>0)`);
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await click("#new-asset-category"); await wait(`document.querySelector('[data-slot="combobox-content"]')?.getBoundingClientRect().height>0`);
  await wait(`getComputedStyle(document.querySelector('[data-slot="combobox-content"]')).opacity==='1'`);
  assert.equal(await evaluate(`(()=>{const r=document.querySelector('[data-slot="combobox-content"]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()`), true);
  artifacts.push(await browser.screenshot("picker-mobile-search")); await key("Escape", "Escape", 27);
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate("/dashboard/it-access"); await wait(`document.querySelector('main')?.textContent.includes('กิจกรรมล่าสุด')`);
  // Simulate an empty catalog response without deleting any records or replacing authentication.
  await evaluate(`(()=>{window.pickerOriginalFetch=window.fetch.bind(window);window.pickerCreated=false;window.fetch=async(...args)=>{const url=String(args[0]);const r=await window.pickerOriginalFetch(...args);if(url==='/api/it/commands'&&JSON.parse(args[1].body).type==='category.create'&&r.ok)window.pickerCreated=true;if(window.pickerCreated)return r;if(url==='/api/it/bootstrap'){const d=await r.json();d.data.categories=[];d.data.locations=[];d.data.custodians=[];d.data.catalogTotals={categories:0,locations:0,custodians:0};return Response.json(d)}if(url.startsWith('/api/it/catalogs?'))return Response.json({success:true,data:{items:[],total:0,page:1,pageSize:25}});return r}})()`);
  await text("โหลดข้อมูลใหม่"); await wait(`[...document.querySelectorAll('main button')].some(e=>e.textContent==='โหลดข้อมูลใหม่'&&!e.disabled)`);
  await click('header a[href="/dashboard/it-access/assets/new"]');
  await wait(`document.querySelector('main')?.textContent.includes('ยังไม่มีหมวดหมู่') && document.querySelector('main')?.textContent.includes('ยังไม่มีสถานที่จัดเก็บ')`);
  assert.equal(await evaluate(`[...document.querySelectorAll('main button[aria-label^="ตัวเลือก"]')].filter(e=>e.getBoundingClientRect().height>0).length`), 0);
  artifacts.push(await browser.screenshot("picker-empty-guidance"));
  await text("เพิ่มหมวดหมู่", "main button"); await wait(`document.querySelector('#catalog-name')`);
  const createdName = `Inline picker ${crypto.randomUUID().slice(0, 8)}`;
  await fill("#catalog-name", createdName); await click('[role="dialog"] button[type="submit"]');
  await wait(`!document.querySelector('#catalog-name')`);
  await click("#new-asset-category"); await fill('[aria-label="ค้นหาหมวดหมู่"]', createdName);
  await wait(`[...document.querySelectorAll('[role="option"]')].some(e=>e.textContent.trim()===${JSON.stringify(createdName)})`);
  await text(createdName, '[role="option"]');
  await wait(`document.querySelector('#new-asset-category')?.textContent.includes(${JSON.stringify(createdName)})`);
  await evaluate(`window.fetch=window.pickerOriginalFetch`);
  assert.equal(browser.errors.length, 0);
  console.log(JSON.stringify({ passed: true, checks: ["one visible control per catalog", "aligned form controls", "remote search inside picker", "keyboard selection", "390px popup containment", "empty-catalog guidance without useless pagination", "inline category create and select"], artifacts }));
} catch (error) {
  artifacts.push(await browser.screenshot("picker-failure"));
  console.error(JSON.stringify({ passed: false, route: await evaluate("location.pathname"), artifacts }));
  throw error;
} finally { browser.close(); }
