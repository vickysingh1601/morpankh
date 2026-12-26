// Runs when Vercel deploys. WhatsApp does not run JavaScript and needs a full image address,
// so the link preview is written into dist/index.html here, from dist/config.js.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "./dist/config.js";

const escape = (s) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function addPreview(html, config, site) {
  const date = new Date(config.date + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
  const fill = (s) =>
    s
      .replaceAll("{couple}", () => `${config.groom} ${config.join} ${config.bride}`)
      .replaceAll("{date}", () => date)
      .replaceAll("{city}", () => config.city);
  const { title, description, image } = config.sharePreview;
  const tags = {
    "og:type": "website",
    "og:url": new URL("/", site).href,
    "og:title": fill(title),
    "og:description": fill(description),
    "og:image": new URL(image, new URL("/", site)).href,
  };
  const block = Object.entries(tags)
    .map(([k, v]) => `<meta property="${k}" content="${escape(v)}" />`)
    .concat('<meta name="twitter:card" content="summary_large_image" />')
    .join("\n    ");
  if (!/<!-- share-preview.*?-->/.test(html)) throw Error("dist/index.html has no share-preview comment.");
  return html.replace(/<!-- share-preview.*?-->/, () => block);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = globalThis.WEDDING;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const site = config.publicURL || (host && "https://" + host);
  if (!site) console.warn("No site address, so no link preview was added. Set publicURL in dist/config.js.");
  else {
    const file = new URL("dist/index.html", import.meta.url);
    await writeFile(file, addPreview(await readFile(file, "utf8"), config, site));
    console.log("Link preview added for " + site);
  }
}
