import { responseDir } from "./server.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
const lines = await readFile(join(responseDir, "rsvp.jsonl"), "utf8").catch((e) => {
  if (e.code === "ENOENT") return "";
  throw e;
});
const entries = lines
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((s) => JSON.parse(s));
function quote(value) {
  const s = String(Array.isArray(value) ? value.join(", ") : value);
  return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
}
const columns = ["at", "name", "attendance", "guests", "events", "phone", "message"];
const csv = [columns, ...entries.map((row) => columns.map((k) => row[k]))]
  .map((row) => row.map(quote).join(","))
  .join("\r\n");
await writeFile(join(responseDir, "rsvp.csv"), "\uFEFF" + csv, { mode: 0o600 }).catch(async (e) => {
  if (!entries.length && e.code === "ENOENT") return;
  throw e;
});
console.log(
  entries.length ? `Exported ${entries.length} replies to ${responseDir}/rsvp.csv` : "No replies yet.",
);
