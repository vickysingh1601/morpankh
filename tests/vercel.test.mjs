import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../api/rsvp.mjs";
import { config } from "../lib/rsvp.mjs";

const guest = { name: " Guest ", attendance: "yes", guests: 2, events: [config.events[0].name] };
const post = (body, headers = {}) =>
  POST(
    new Request("https://invite.test/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
function setup(t, env, status = 201) {
  const calls = [];
  for (const k of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];
  Object.assign(process.env, env);
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: String(url), ...options });
    return new Response(null, { status });
  });
  return calls;
}
const env = { SUPABASE_URL: "https://ref.supabase.co/", SUPABASE_SECRET_KEY: "sb_secret_x" };

test("Vercel function saves a valid reply to Supabase", async (t) => {
  const calls = setup(t, env);
  assert.equal((await GET()).status, 200);
  const res = await post(guest);
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { saved: true });
  assert.equal(calls[1].url, "https://ref.supabase.co/rest/v1/rsvps");
  assert.equal(calls[1].headers.apikey, "sb_secret_x");
  assert.equal(calls[1].headers.Authorization, undefined);
  assert.equal(JSON.parse(calls[1].body).name, "Guest");
});
test("Vercel function sends legacy keys as a bearer token", async (t) => {
  const calls = setup(t, { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "eyJ.x.y" });
  await post(guest);
  assert.equal(calls[0].headers.Authorization, "Bearer eyJ.x.y");
});
test("Vercel function rejects bad requests before reaching Supabase", async (t) => {
  const calls = setup(t, env);
  assert.equal((await post({ ...guest, name: "" })).status, 422);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("x".repeat(17000))).status, 413);
  assert.equal((await post(guest, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post(guest, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal(calls.length, 0);
});
test("Vercel function never reports success when storage fails or is not set up", async (t) => {
  setup(t, env, 500);
  assert.equal((await GET()).status, 503);
  assert.equal((await post(guest)).status, 500);
  delete process.env.SUPABASE_URL;
  assert.equal((await GET()).status, 503);
  assert.equal((await post(guest)).status, 500);
});
