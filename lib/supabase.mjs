// Calls the rsvps table with the server-side key. Throws unless Supabase accepts the request.
export async function supabase(query, options = {}) {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) throw Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel, then redeploy.");
  const headers = { apikey: key, "Content-Type": "application/json", ...options.headers };
  // Legacy keys are JWTs and also go in Authorization. New sb_secret_ keys do not.
  if (!key.startsWith("sb_")) headers.Authorization = "Bearer " + key;
  const res = await fetch(new URL("/rest/v1/rsvps" + query, url), {
    ...options,
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error(`Supabase returned ${res.status}: ${await res.text()}`);
  return res;
}
