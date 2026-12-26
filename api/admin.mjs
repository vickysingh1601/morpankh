// Vercel function behind /admin. Every action except login needs a signed session cookie.
// Needs ADMIN_PASSWORD (10+ characters) and the Supabase variables.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { validate } from "../lib/rsvp.mjs";
import { supabase } from "../lib/supabase.mjs";

const DAY = 86400;
const PAGE = 1000;
const reply = (status, data, headers = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
const cookie = (value, age) => ({
  "Set-Cookie": `admin=${value}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`,
});
const digest = (value) => createHash("sha256").update(value).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

function password() {
  const value = process.env.ADMIN_PASSWORD?.trim() || "";
  return value.length >= 10 ? value : null;
}
// Signing with both secrets means changing the password ends every session.
function sign(expires) {
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return createHmac("sha256", password() + "\n" + secret).update("admin:" + expires).digest("hex");
}
function signedIn(request) {
  const match = /(?:^|;\s*)admin=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(request.headers.get("cookie") || "");
  return Boolean(match && Number(match[1]) > Date.now() / 1000 && same(match[2], sign(match[1])));
}
const unset = () =>
  reply(503, { error: "Set ADMIN_PASSWORD (at least 10 characters) in Vercel, then redeploy." });
function failed(e) {
  console.error("Admin request failed:", e.message);
  return reply(502, { error: "The database could not be reached or refused the request. See the Vercel logs." });
}

export async function GET(request) {
  if (!password()) return unset();
  if (!signedIn(request)) return reply(401, { error: "Please sign in." });
  try {
    const rows = [];
    for (let page; !page || page.length === PAGE; ) {
      page = await (await supabase(`?select=*&order=id.desc&limit=${PAGE}&offset=${rows.length}`)).json();
      rows.push(...page);
    }
    return reply(200, { rows });
  } catch (e) {
    return failed(e);
  }
}

export async function POST(request) {
  if (!password()) return unset();
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || ""))
    return reply(415, { error: "Expected JSON." });
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply(403, { error: "Forbidden." });
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 16384) return reply(413, { error: "Too long." });
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: "Bad request." });
  }
  const { action, id } = body ?? {};

  if (action === "login") {
    if (typeof body.password !== "string" || !same(body.password.trim(), password())) {
      await new Promise((done) => setTimeout(done, 1000)); // Slows down guessing.
      return reply(401, { error: "Wrong password." });
    }
    const expires = Math.floor(Date.now() / 1000) + DAY;
    return reply(200, { ok: true }, cookie(`${expires}.${sign(expires)}`, DAY));
  }
  if (!signedIn(request)) return reply(401, { error: "Please sign in." });
  if (action === "logout") return reply(200, { ok: true }, cookie("", 0));

  if (!["add", "update", "delete"].includes(action)) return reply(400, { error: "Unknown action." });
  if (action !== "add" && !(Number.isSafeInteger(id) && id > 0))
    return reply(400, { error: "Unknown reply." });
  let row;
  if (action !== "delete") {
    row = validate(body.row);
    if (!row) return reply(422, { error: "Check the name, number of guests and functions." });
    if (action === "update") delete row.at; // Keep the time the guest replied.
  }
  try {
    const res = await supabase(action === "add" ? "" : "?id=eq." + id, {
      method: { add: "POST", update: "PATCH", delete: "DELETE" }[action],
      headers: { Prefer: "return=representation" },
      body: row && JSON.stringify(row),
    });
    if (!(await res.json()).length) return reply(404, { error: "That reply no longer exists." });
    return reply(200, { ok: true });
  } catch (e) {
    return failed(e);
  }
}
