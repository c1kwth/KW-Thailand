import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";

export async function openItBrowser() {
  const directory = await mkdtemp(path.join(process.env.LOCALAPPDATA, "Temp", "opencode", "it-live-browser-"));
  const processHandle = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=9238", `--user-data-dir=${directory}`, "about:blank"], { stdio: "ignore" });
  let targets;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { targets = await (await fetch("http://127.0.0.1:9238/json/list")).json(); if (targets.some((target) => target.type === "page")) break; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const target = targets?.find((item) => item.type === "page");
  if (!target) { processHandle.kill(); throw new Error("QA browser did not start."); }
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  const diagnostics = [];
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.consoleAPICalled") diagnostics.push(message.params.args.map((arg) => arg.value).join(" "));
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.id) {
      const waiter = pending.get(message.id); pending.delete(message.id);
      if (waiter) {
        clearTimeout(waiter.timeout);
        if (message.error) waiter.reject(new Error(message.error.message));
        else waiter.resolve(message.result);
      }
    }
  });
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout for ${method}`)); }, 60000);
      pending.set(id, { resolve, reject, timeout });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  async function wait(expression) {
    return evaluate(`new Promise((resolve,reject)=>{const start=performance.now();function check(){if(${expression})resolve(true);else if(performance.now()-start>45000)reject(Error('Browser condition timed out'));else requestAnimationFrame(check)}check()})`);
  }
  async function navigate(route) {
    await send("Page.navigate", { url: `http://localhost:3138${route}` });
    await wait(`document.readyState==='complete' && location.pathname===${JSON.stringify(route.split("?")[0])}`);
  }
  async function click(selector, exactText) {
    await wait(`[...document.querySelectorAll(${JSON.stringify(selector)})].some(e=>e.getBoundingClientRect().height>0)`);
    const point = await evaluate(`(async()=>{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.getBoundingClientRect().height>0 ${exactText === undefined ? "" : `&& e.textContent.trim()===${JSON.stringify(exactText)}`});if(!el)throw Error('Missing browser control');el.scrollIntoView({block:'center',behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const bounds=el.getBoundingClientRect();return{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}})()`);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 });
  }
  async function fill(selector, value) {
    const element = `[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.getBoundingClientRect().height>0)`;
    await wait(`(${element}) && Object.keys(${element}).some(k=>k.startsWith('__reactProps'))`);
    await click(selector);
    await evaluate(`(${element}).focus()`);
    await wait(`document.activeElement===(${element})`);
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.insertText", { text: value });
    await wait(`(${element})?.value===${JSON.stringify(value)}`);
  }
  async function text(value, selector = "button") {
    await wait(`[...document.querySelectorAll(${JSON.stringify(selector)})].some(e=>e.textContent.trim()===${JSON.stringify(value)} && Object.keys(e).some(k=>k.startsWith('__reactProps')) && e.getBoundingClientRect().height>0)`);
    await click(selector, value);
  }
  async function screenshot(name) {
    const capture = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const filename = path.join(directory, `${name}.png`);
    await writeFile(filename, Buffer.from(capture.data, "base64"));
    return filename;
  }
  await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  return { send, evaluate, wait, navigate, click, fill, text, screenshot, errors, diagnostics, directory, close() { socket.close(); processHandle.kill(); } };
}
