const DEMO_HOUR = 60 * 60 * 1000;
const DEMO_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function hourlyDemoCode(secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  // Check the clock after signing as well, in case verification straddles the hour.
  for (;;) {
    const hour = Math.floor(Date.now() / DEMO_HOUR);
    const mac = await crypto.subtle.sign("HMAC", key, encoder.encode("echo-heist/demo/v1/" + hour));
    const serverNow = Date.now();
    const expiresAt = (hour + 1) * DEMO_HOUR;
    if (serverNow < hour * DEMO_HOUR || serverNow >= expiresAt) continue;
    const letters = Array.from(new Uint8Array(mac, 0, 10), byte => DEMO_ALPHABET[byte & 31]).join("");
    return {password: letters.slice(0, 5) + "-" + letters.slice(5), expiresAt, serverNow};
  }
}

async function isDemoOwner(request, env, player) {
  const db = env.DB.withSession?.("first-primary") || env.DB;
  const lookup = () => db.prepare("SELECT player FROM demo_owner WHERE slot=?").bind(1).all();
  let owner = (await lookup()).results[0];
  if (!owner) {
    // Sites uses a site-scoped player ID. Bootstrap it from the verified Site owner's email once.
    const trustedEmail = request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
    if (!trustedEmail || trustedEmail !== env.ECHO_DEMO_OWNER_EMAIL?.trim().toLowerCase()) return false;
    await db.prepare("INSERT INTO demo_owner (slot,player) VALUES (1,?) ON CONFLICT(slot) DO NOTHING").bind(player).run();
    owner = (await lookup()).results[0];
  }
  return owner?.player === player;
}

async function revealDemoCode(request, env, url) {
  if (request.method !== "GET") return json({error: "method"}, 405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json({error: "origin"}, 403);
  const player = request.headers.get("oai-authenticated-user-id");
  if (!player) return json({error: "sign-in"}, 401);
  if (!env.ECHO_DEMO_KEY) return json({error: "unavailable"}, 503);
  if (!await isDemoOwner(request, env, player)) return json({error: "owner-only"}, 403);
  return json(await hourlyDemoCode(env.ECHO_DEMO_KEY));
}

async function checkDemoPassword(request, env) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return json({error: "expected-json"}, 415);
  if (!env.ECHO_DEMO_KEY) return json({error: "unavailable"}, 503);
  let input;
  try { input = await readJSON(request, 1024); }
  catch (error) { return json({error: "invalid-input"}, error.message === "too-large" ? 413 : 400); }
  if (typeof input?.password !== "string") return json({error: "password"}, 401);
  const typed = input.password.trim().toUpperCase();
  if (!/^[A-Z2-9]{5}-?[A-Z2-9]{5}$/.test(typed)) return json({error: "password"}, 401);
  const {password} = await hourlyDemoCode(env.ECHO_DEMO_KEY);
  const expected = password.replace("-", ""), candidate = typed.replace("-", "");
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ candidate.charCodeAt(i);
  return difference ? json({error: "password"}, 401) : json(demoModel);
}

async function unlockDemo(request, env, url) {
  const origin = request.headers.get("origin");
  const fromFile = origin === "null";
  if (origin && origin !== url.origin && !fromFile) return json({error: "origin"}, 403);
  // Downloaded games submit only a viewing code. Account cookies and the owner API stay on the Site.
  if (fromFile && request.method === "OPTIONS") {
    return new Response(null, {status: 204, headers: {
      "Access-Control-Allow-Origin": "null", "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type, Cache-Control, Pragma", "Vary": "Origin"
    }});
  }
  if (request.method !== "POST") return json({error: "method"}, 405);
  const response = await checkDemoPassword(request, env);
  response.headers.append("Vary", "Origin");
  if (fromFile) response.headers.set("Access-Control-Allow-Origin", "null");
  return response;
}
