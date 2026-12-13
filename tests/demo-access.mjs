import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {openLocalDatabase} from "../tools/local-d1.mjs";
import worker from "../dist/server/index.js";

const origin = "https://echo.example";
const ownerEmail = "owner@example.test";
const {policies, answers} = JSON.parse(readFileSync(new URL("../models/pilot.json", import.meta.url)));
const credentials = (player, email) => ({"oai-authenticated-user-id": player, "oai-authenticated-user-email": email});
const owner = credentials("site-scoped-owner", ownerEmail);
const getCode = (env, headers = {}) => worker.fetch(new Request(origin + "/api/demo/password", {headers}), env);
const unlock = (env, password, options = {}) => worker.fetch(new Request(origin + "/api/demo/unlock", {
  method: "POST", headers: {"Content-Type": "application/json", Origin: origin}, body: JSON.stringify({password}), ...options
}), env);

function environment(t) {
  const db = openLocalDatabase();
  t.after(() => db.close());
  return {DB: db, ECHO_DEMO_OWNER_EMAIL: ownerEmail, ECHO_DEMO_KEY: "rotation-test-fixture"};
}

test("the game and owner page are public entry points that do not contain the password or the model", async () => {
  for (const path of ["/", "/?watch=bot", "/?watch=bot&mode=polyu"]) {
    const response = await worker.fetch(new Request(origin + path), {});
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /type="password"/);
    assert.match(html, /href="\/demo\/password"/);
    assert.doesNotMatch(html, /pilot-model\.js|offline-demo|"policies"\s*:/);
  }
  const page = await worker.fetch(new Request(origin + "/demo/password"), {});
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /id="owner-code"[^>]*><\/code>/);
  assert.match(html, /\/signin-with-chatgpt\?return_to=%2Fdemo%2Fpassword/);
  for (const path of ["/pilot-model.js", "/models/pilot.json", "/models/pilot-offline.json", "/server/index.js"]) {
    assert.equal((await worker.fetch(new Request(origin + path), {})).status, 404);
  }
});

test("the verified owner binds a stable Sites identity; guests and other signed-in accounts cannot read the code", async t => {
  const env = environment(t);
  const guest = await getCode(env, {"oai-authenticated-user-email": ownerEmail});
  assert.equal(guest.status, 401);
  assert.deepEqual(await guest.json(), {error: "sign-in"});
  const other = await getCode(env, credentials("guest", "another@example.test"));
  assert.equal(other.status, 403);
  assert.deepEqual(await other.json(), {error: "owner-only"});
  assert.equal((await getCode(env, {...owner, Origin: "null"})).status, 403);
  const response = await getCode(env, credentials("site-scoped-owner", ownerEmail.toUpperCase()));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.match((await response.json()).password, /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
  assert.equal((await getCode(env, credentials("another-id", ownerEmail))).status, 403);
  assert.equal((await getCode(env, credentials("site-scoped-owner", "new-email@example.test"))).status, 200);
});

test("concurrent first visits cannot bind two account IDs", async t => {
  const env = environment(t);
  const ids = ["one", "two"];
  const bind = id => getCode(env, credentials(id, ownerEmail)).then(r => r.status);
  const results = await Promise.all(ids.map(bind));
  assert.deepEqual([...results].sort(), [200, 403]);
  assert.deepEqual(await Promise.all(ids.map(bind)), results);
});

test("the same code works across devices for exactly one server-clock hour", async t => {
  const env = environment(t), boundary = Date.UTC(2032, 0, 1);
  t.mock.timers.enable({apis: ["Date"], now: boundary - 3570000});
  const first = await (await getCode(env, owner)).json();
  assert.equal(first.expiresAt, boundary);
  assert.equal(first.serverNow, boundary - 3570000);
  t.mock.timers.setTime(boundary - 1);
  assert.equal((await (await getCode(env, owner)).json()).password, first.password);
  const accepted = await unlock({...env}, first.password.toLowerCase().replace("-", ""));
  assert.equal(accepted.status, 200);
  assert.match(accepted.headers.get("cache-control"), /no-store/);
  assert.equal(accepted.headers.get("set-cookie"), null);
  assert.deepEqual(await accepted.json(), {policies, answers});
  t.mock.timers.setTime(boundary);
  assert.equal((await unlock(env, first.password)).status, 401);
  const next = await (await getCode(env, owner)).json();
  assert.notEqual(next.password, first.password);
  assert.equal(next.expiresAt, boundary + 3600000);
  assert.equal((await unlock(env, next.password)).status, 200);
  const later = await worker.fetch(new Request(origin + "/api/demo/password?hour=0", {headers: owner}), env);
  assert.equal((await later.json()).password, next.password);
  t.mock.timers.setTime(boundary - 1);
  assert.equal((await unlock(env, next.password)).status, 401);
});

test("downloaded copies verify online without credentials; CORS permission is limited to submitting a code", async t => {
  const env = environment(t);
  const fileHeaders = {Origin: "null", "Content-Type": "application/json"};
  const preflight = await worker.fetch(new Request(origin + "/api/demo/unlock", {method: "OPTIONS", headers: fileHeaders}), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "null");
  const {password} = await (await getCode(env, owner)).json();
  const result = await unlock(env, password, {headers: fileHeaders});
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("access-control-allow-origin"), "null");
  assert.equal(result.headers.get("access-control-allow-credentials"), null);
  const denied = await unlock(env, "", {headers: fileHeaders});
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get("access-control-allow-origin"), "null");
  assert.equal((await getCode(env, {...owner, ...fileHeaders})).headers.get("access-control-allow-origin"), null);
});

test("missing configuration and invalid submissions never release the model", async t => {
  const env = environment(t);
  assert.equal((await worker.fetch(new Request(origin + "/api/demo/unlock"), env)).status, 405);
  assert.equal((await unlock({}, "AAAAA-AAAAA")).status, 503);
  assert.equal((await getCode({...env, ECHO_DEMO_OWNER_EMAIL: ""}, owner)).status, 403);
  for (const invalid of [null, "", "old-fixed-password", "wrong"]) {
    const denied = await unlock(env, invalid);
    assert.equal(denied.status, 401);
    assert.deepEqual(await denied.json(), {error: "password"});
  }
  assert.equal((await unlock(env, "", {headers: {Origin: "https://other.example", "Content-Type": "application/json"}})).status, 403);
  assert.equal((await unlock(env, "", {headers: {"Content-Type": "text/plain"}})).status, 415);
  assert.equal((await unlock(env, "x".repeat(1100))).status, 413);
});
