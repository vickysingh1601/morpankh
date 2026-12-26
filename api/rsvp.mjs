// Vercel function. Saves replies to Supabase; it never returns them.
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY (or the legacy SUPABASE_SERVICE_ROLE_KEY).
import { config, validate } from "../lib/rsvp.mjs";
import { supabase } from "../lib/supabase.mjs";

const reply = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

const enabled = () => config.sections.rsvp && ["server", "auto"].includes(config.rsvp.mode);

// The invitation asks this before choosing between saving and the WhatsApp fallback,
// so it reports the database as available only when the table can be reached.
export async function GET() {
  if (!enabled()) return reply(404, { available: false });
  try {
    await supabase("?select=id&limit=0");
    return reply(200, { available: true });
  } catch (e) {
    console.error("RSVP storage unavailable:", e.message);
    return reply(503, { available: false });
  }
}

export async function POST(request) {
  if (!enabled()) return reply(404, { saved: false });
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || ""))
    return reply(415, { saved: false });
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply(403, { saved: false });
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 16384) return reply(413, { saved: false });
    body = validate(JSON.parse(raw));
  } catch {
    return reply(400, { saved: false });
  }
  if (!body) return reply(422, { saved: false });
  try {
    await supabase("", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(body),
    });
    return reply(201, { saved: true });
  } catch (e) {
    console.error("RSVP not saved:", e.message);
    return reply(500, { saved: false });
  }
}
