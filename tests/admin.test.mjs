import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../api/admin.mjs";
import { config } from "../lib/rsvp.mjs";

const url = "https://invite.test/api/admin";
const row = { name: "Guest", attendance: "yes", guests: 2, events: [config.events[0].name] };
const get = (cookie = "") => GET(new Request(url, { headers: { cookie } }));
const post = (body, cookie = "", headers = {}) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie, ...headers },
      body: JSON.stringify(body),
    }),
  );
function setup(t, result = [{ id: 1 }]) {
  Object.assign(process.env, {
    SUPABASE_URL: "https://ref.supabase.co",
    SUPABASE_SECRET_KEY: "sb_secret_x",
    ADMIN_PASSWORD: "a long password",
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (u, options) => {
    calls.push({ url: String(u), ...options });
    return Response.json(result);
  });
  return calls;
}
const login = async () =>
  (await post({ action: "login", password: "a long password" })).headers.get("set-cookie").split(";")[0];

test("Admin refuses everything without a valid session", async (t) => {
  const calls = setup(t);
  assert.equal((await post({ action: "login", password: "wrong" })).status, 401);
  const good = await login();
  const future = Math.floor(Date.now() / 1000) + 9e6;
  for (const cookie of ["", "admin=x", `admin=${future}.${"0".repeat(64)}`, `admin=${future}.${good.split(".")[1]}`]) {
    assert.equal((await get(cookie)).status, 401);
    for (const action of ["add", "update", "delete"])
      assert.equal((await post({ action, id: 1, row }, cookie)).status, 401);
  }
  assert.equal((await post({ action: "delete", id: 1 }, good, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal(calls.length, 0);
});
test("Admin sessions end on expiry and when the password changes", async (t) => {
  setup(t);
  const cookie = await login();
  assert.equal((await get(cookie)).status, 200);
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now + 25 * 3600 * 1000);
  assert.equal((await get(cookie)).status, 401);
  clock.mock.restore();
  process.env.ADMIN_PASSWORD = "another password";
  assert.equal((await get(cookie)).status, 401);
});
test("Admin stays closed when the password is missing or short", async (t) => {
  setup(t);
  for (const value of ["", "short"]) {
    process.env.ADMIN_PASSWORD = value;
    assert.equal((await post({ action: "login", password: value })).status, 503);
    assert.equal((await get()).status, 503);
  }
});
test("Admin changes only the chosen reply and keeps its time", async (t) => {
  const calls = setup(t);
  const cookie = await login();
  assert.equal((await post({ action: "update", id: 7, row }, cookie)).status, 200);
  assert.equal(calls[0].method, "PATCH");
  assert.match(calls[0].url, /\?id=eq\.7$/);
  assert.equal("at" in JSON.parse(calls[0].body), false);
  assert.equal((await post({ action: "delete", id: 7 }, cookie)).status, 200);
  assert.equal(calls[1].method, "DELETE");
  for (const id of [undefined, "7", "gt.0", 0, null, 1.5])
    assert.equal((await post({ action: "delete", id }, cookie)).status, 400);
  assert.equal((await post({ action: "update", id: 7, row: { ...row, name: "" } }, cookie)).status, 422);
  assert.equal(calls.length, 2);
});
test("Admin reports a reply that is already gone", async (t) => {
  setup(t, []);
  assert.equal((await post({ action: "delete", id: 7 }, await login())).status, 404);
});
