import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import vm from "node:vm";

test("the owner page clears an expired or hidden code and rechecks the account before displaying another", async () => {
  const document = new EventTarget(), window = new EventTarget(), nodes = new Map();
  document.getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, {textContent: "", hidden: true});
    return nodes.get(id);
  };
  const requests = [];
  let now = 0, timer;
  const globals = {
    document, window, AbortController, performance: {now: () => now},
    fetch: () => new Promise(resolve => requests.push(resolve)),
    setTimeout: (callback, delay) => (timer = {callback, delay}), clearTimeout: () => { timer = null; }
  };
  const script = readFileSync(new URL("../dist/demo-password.js", import.meta.url), "utf8");
  vm.runInNewContext(script, globals);
  async function reply(status, data) {
    requests.shift()(Response.json(data, {status}));
    await new Promise(resolve => setImmediate(resolve));
  }
  await reply(200, {password: "FIRST-HOUR2", serverNow: 3599000, expiresAt: 3600000});
  const code = nodes.get("owner-code");
  assert.equal(code.textContent, "FIRST-HOUR2");
  assert.equal(timer.delay, 1000);
  now += timer.delay;
  timer.callback();
  assert.equal(code.textContent, "");
  await reply(200, {password: "NEXT2-HOUR3", serverNow: 3600000, expiresAt: 7200000});
  assert.equal(code.textContent, "NEXT2-HOUR3");
  window.dispatchEvent(new Event("focus"));
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  await reply(200, {password: "NEXT2-HOUR3", serverNow: 3600000, expiresAt: 7200000});
  assert.equal(code.textContent, "");
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await reply(401, {error: "sign-in"});
  assert.equal(nodes.get("owner-login").hidden, false);
  assert.equal(nodes.get("owner-result").hidden, true);
  window.dispatchEvent(new Event("focus"));
  await reply(403, {error: "owner-only"});
  assert.equal(nodes.get("owner-switch").hidden, false);
  assert.equal(code.textContent, "");
});
