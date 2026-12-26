// No dependencies. This server exposes only dist/ and the write-only RSVP endpoint.
import { createServer } from "node:http";
import { readFile, mkdir, appendFile, realpath } from "node:fs/promises";
import { dirname, resolve, join, sep, extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { config, validate } from "./lib/rsvp.mjs";

export { validate };
const root = dirname(fileURLToPath(import.meta.url));
const publicDir = join(root, "dist");
export const responseDir = resolve(process.env.RESPONSE_DIR || join(root, "responses"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".avif": "image/avif",
  ".txt": "text/plain",
};

export function makeServer(dir = responseDir) {
  if (dir === publicDir || dir.startsWith(publicDir + sep))
    throw Error("Keep RESPONSE_DIR outside dist.");
  const limits = new Map();
  return createServer(async (req, res) => {
    const reply = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    };
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      return reply(400, { error: "Bad path" });
    }
    if (path === "/api/rsvp") {
      if (!config.sections.rsvp || !["server", "auto"].includes(config.rsvp.mode))
        return reply(404, { available: false });
      if (req.method === "GET") return reply(200, { available: true });
      if (req.method !== "POST") return reply(405, { saved: false });
      if (!/^application\/json\b/i.test(req.headers["content-type"] || ""))
        return reply(415, { saved: false });
      if (req.headers["sec-fetch-site"] === "cross-site") return reply(403, { saved: false });
      const key = req.socket.remoteAddress,
        now = Date.now();
      for (const [ip, record] of limits) if (record.until < now) limits.delete(ip);
      const bucket = limits.get(key) || { count: 0, until: now + 60000 };
      limits.set(key, bucket);
      if (++bucket.count > 60) return reply(429, { saved: false });
      let body;
      try {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16384) return reply(413, { saved: false });
          chunks.push(chunk);
        }
        body = validate(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        return reply(400, { saved: false });
      }
      if (!body) return reply(422, { saved: false });
      try {
        await mkdir(dir, { recursive: true, mode: 0o700 });
        await appendFile(join(dir, "rsvp.jsonl"), JSON.stringify(body) + "\n", {
          mode: 0o600,
          flush: true,
        });
        return reply(201, { saved: true });
      } catch {
        return reply(500, { saved: false });
      }
    }
    if (!["GET", "HEAD"].includes(req.method)) return reply(405, {});
    try {
      const file = await realpath(join(publicDir, path === "/" ? "index.html" : path));
      const type = types[extname(file).toLowerCase()];
      if (!file.startsWith(publicDir + sep) || !type) return reply(404, {});
      const bytes = await readFile(file);
      const headers = { "Content-Type": type, "Cache-Control": "no-cache", "Accept-Ranges": "bytes" };
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      if (range) {
        const start = Number(range[1]),
          end = Math.min(range[2] ? Number(range[2]) : bytes.length - 1, bytes.length - 1);
        if (start > end) {
          res.writeHead(416, { "Content-Range": "bytes */" + bytes.length });
          return res.end();
        }
        res.writeHead(206, {
          ...headers,
          "Content-Range": `bytes ${start}-${end}/${bytes.length}`,
          "Content-Length": end - start + 1,
        });
        return res.end(bytes.subarray(start, end + 1));
      }
      res.writeHead(200, { ...headers, "Content-Length": bytes.length });
      return res.end(bytes);
    } catch {
      return reply(404, {});
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000),
    host = process.env.HOST || "127.0.0.1";
  makeServer().listen(port, host, () => console.log(`Invitation ready at http://${host}:${port}`));
}
