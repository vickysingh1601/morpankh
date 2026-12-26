// Local preview: `npm run preview`. Runs the real site, RSVP and admin code with sample
// replies kept in memory. Needs no Supabase, saves nothing, and is not used by Vercel.
import { createServer } from "node:http";
import { makeServer } from "./server.mjs";
import { config } from "./lib/rsvp.mjs";
import * as rsvp from "./api/rsvp.mjs";
import * as admin from "./api/admin.mjs";

const port = Number(process.env.PORT || 3000);
const password = "preview-password";
Object.assign(process.env, {
  SUPABASE_URL: "http://supabase.preview",
  SUPABASE_SECRET_KEY: "sb_preview",
  ADMIN_PASSWORD: password,
});
const names = config.events.map((e) => e.name);
const at = new Date().toISOString();
let rows = [
  { id: 1, at, name: "Sample Guest One", attendance: "yes", guests: 4, events: names.slice(0, 3), phone: "", message: "Looking forward to it!" },
  { id: 2, at, name: "Sample Guest Two", attendance: "no", guests: 0, events: [], phone: "", message: "Sending our blessings." },
];
let next = 3;

// Stands in for Supabase. No request leaves this computer.
globalThis.fetch = async (input, { method = "GET", body } = {}) => {
  const id = Number(new URL(input).searchParams.get("id")?.slice(3));
  let result = rows.filter((r) => r.id === id);
  if (method === "GET") result = [...rows].reverse();
  if (method === "POST") rows.push(...(result = [{ id: next++, ...JSON.parse(body) }]));
  if (method === "PATCH") result.forEach((r) => Object.assign(r, JSON.parse(body)));
  if (method === "DELETE") rows = rows.filter((r) => r.id !== id);
  return Response.json(result);
};

const site = makeServer();
createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const api = { "/api/rsvp": rsvp, "/api/admin": admin }[pathname];
  if (!api) {
    if (/^\/admin\/?$/.test(pathname)) req.url = "/admin/index.html";
    return site.emit("request", req, res);
  }
  if (!api[req.method]) return res.writeHead(405).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const answer = await api[req.method](
    new Request("http://localhost" + req.url, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
  );
  const headers = Object.fromEntries(answer.headers);
  // Safari ignores Secure cookies on http://localhost.
  if (headers["set-cookie"]) headers["set-cookie"] = headers["set-cookie"].replace(" Secure;", "");
  res.writeHead(answer.status, headers).end(await answer.text());
}).listen(port, "127.0.0.1", () =>
  console.log(`Invitation  http://localhost:${port}\nAdmin       http://localhost:${port}/admin\nPassword    ${password}`),
);
