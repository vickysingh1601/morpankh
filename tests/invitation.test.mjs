import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { Readable } from "node:stream";
import { makeServer, validate } from "../server.mjs";
const config = globalThis.WEDDING;
const yes = {
  name: "Test Guest",
  attendance: "yes",
  guests: 3,
  events: [config.events[0].name],
  message: 'Hello, "world"',
};
const no = { name: "Another guest", attendance: "no", guests: 0, events: [] };

test("Configured artwork, photos, music and font files exist", async () => {
  const css = await readFile("dist/style.css", "utf8");
  const files = [
    ...Object.values(config.artwork),
    config.music.file,
    ...config.gallery.map((p) => p.src),
    ...config.events.map((e) => e.art),
    ...Array.from(css.matchAll(/url\((assets\/[^)]+)\)/g), (m) => m[1]),
  ];
  for (const file of files.filter(Boolean)) {
    if (!/^https?:/.test(file)) assert.ok((await stat(join("dist", file))).size > 100, file);
  }
});
test("Wedding and event dates, venue keys and guest choices agree", () => {
  assert.ok(Date.parse(config.date + "T" + (config.time || "00:00") + ":00" + config.timezoneOffset));
  assert.ok(config.venues[config.mainVenue]);
  assert.equal(new Set(config.events.map((e) => e.name)).size, config.events.length);
  for (const e of config.events) {
    if (e.venue) assert.ok(config.venues[e.venue]);
    if (e.date !== "wedding") assert.ok(Date.parse(e.date));
    if (e.time && e.time !== "wedding") assert.match(e.time, /^([01]\d|2[0-3]):[0-5]\d$/);
  }
});
test("RSVP payload validation", () => {
  assert.equal(validate(yes).guests, 3);
  assert.equal(validate(no).guests, 0);
  for (const change of [
    { name: "  " },
    { guests: 0 },
    { guests: 1.5 },
    { guests: 500 },
    { attendance: "no" },
    { phone: "1".repeat(35) },
    { events: ["Unknown"] },
    { events: [] },
    { message: 42 },
  ]) {
    assert.equal(validate({ ...yes, ...change }), null);
  }
});
test("HTTP handler stores replies outside the site and exports quoted CSV", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "invite-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const server = makeServer(dir);
  // Invoke the HTTP request listener directly, without opening a port.
  function request(url, body, headers = {}) {
    return new Promise((resolve) => {
      const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
      Object.assign(req, {
        url,
        method: body ? "POST" : "GET",
        headers: { "content-type": "application/json", ...headers },
        socket: { remoteAddress: "localhost" },
      });
      const res = {
        setHeader() {},
        writeHead(status) {
          this.status = status;
        },
        end(data) {
          resolve({ status: this.status, data });
        },
      };
      server.emit("request", req, res);
    });
  }
  assert.equal((await request("/")).status, 200);
  assert.equal((await request("/assets/moonlight.mp3", null, { range: "bytes=0-200" })).status, 206);
  assert.equal((await request("/server.mjs")).status, 404);
  assert.equal((await request("/api/rsvp", yes, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await request("/api/rsvp", { ...yes, name: "" })).status, 422);
  for (const guest of [yes, no]) assert.equal((await request("/api/rsvp", guest)).status, 201);
  assert.deepEqual(JSON.parse((await request("/api/rsvp")).data), { available: true });
  const replies = (await readFile(join(dir, "rsvp.jsonl"), "utf8"))
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  assert.equal(replies.length, 2);
  assert.equal(replies[0].guests, 3);
  execFileSync(process.execPath, ["export.mjs"], { env: { ...process.env, RESPONSE_DIR: dir } });
  assert.match(await readFile(join(dir, "rsvp.csv"), "utf8"), /"Hello, ""world"""/);
});

test("Family and venue cards use the invitation configuration", async () => {
  const { runInNewContext } = await import("node:vm");
  const nodes = {};
  const document = {
    documentElement: { style: { setProperty() {} }, classList: { toggle() {} } },
    querySelector: (key) => (nodes[key] ??= {}),
  };
  runInNewContext(await readFile("dist/invitation.js", "utf8"), {
    WEDDING: config, document, URLSearchParams, location: { search: "" },
    matchMedia: () => ({ matches: false }),
  });
  const html = nodes.main.innerHTML;
  if (config.sections.families) {
    const family = html.split('class="glass family appear">')[1].split("</section>")[0];
    for (const relative of config.families) {
      for (const part of (relative.names || relative.relation).split(" & ")) {
        assert.ok(family.includes(part));
      }
    }
  }
  if (config.sections.venue) {
    const cards = html.split('class="glass venue appear">').slice(1).map(s => s.split("</article>")[0]);
    assert.equal(cards.length, config.venueCards.length);
    for (const [i, { label, key, city }] of config.venueCards.entries()) {
      const place = config.venues[key];
      assert.ok(cards[i].includes(label));
      assert.ok(cards[i].includes(city));
      if (place.directions !== false && !place.map) {
        assert.ok(cards[i].includes(encodeURIComponent(place.name + ", " + place.address)));
      }
    }
  }
});
