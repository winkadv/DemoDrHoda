// LOCAL ONLY: a stand-in for Cloudflare Image Transformations in front of the local S3 mock, so
// Phase 8 measurements see the image bytes production will serve. It answers the same URL shape as
// the app's loader (src/lib/image-loader.ts): /cdn-cgi/image/width=W,quality=Q,format=webp/<key>
// → resized (never enlarged) and encoded as asked (format=webp; format=auto picks by Accept). Plain /<key>
// passes the original through. Not a production component.
// Usage: node scripts/perf/image-mock.mjs [--port 9091] [--origin http://localhost:9090/media-public] [--lossless]
// --lossless answers every transformation as PNG at the same width: the reference for measuring what
// the WebP encoding alone changes (scripts/perf/image-quality.mjs).
// Then run the app with MEDIA_URL=http://localhost:9091 IMAGE_TRANSFORMS=cloudflare.
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import sharp from "sharp";

const { values } = parseArgs({ options: { port: { type: "string", default: "9091" }, origin: { type: "string", default: "http://localhost:9090/media-public" }, lossless: { type: "boolean", default: false } } });
const cache = new Map();

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const m = url.pathname.match(/^\/cdn-cgi\/image\/([^/]+)\/(.+)$/);
    const key = m ? m[2] : url.pathname.slice(1);
    const upstream = await fetch(`${values.origin}/${key}`);
    if (!upstream.ok) { res.writeHead(upstream.status).end(); return; }
    const original = Buffer.from(await upstream.arrayBuffer());
    if (!m) { res.writeHead(200, { "content-type": upstream.headers.get("content-type") ?? "application/octet-stream", "cache-control": "public, max-age=31536000, immutable" }).end(original); return; }
    const opts = Object.fromEntries(m[1].split(",").map((kv) => kv.split("=")));
    const accept = req.headers.accept ?? "";
    const format = values.lossless ? "png" : opts.format === "auto" ? (accept.includes("image/avif") ? "avif" : accept.includes("image/webp") ? "webp" : "jpeg") : (opts.format ?? "jpeg");
    const id = `${key}|${opts.width}|${opts.quality}|${format}`;
    let body = cache.get(id);
    if (!body) {
      const img = sharp(original).resize({ width: Number(opts.width) || undefined, withoutEnlargement: true });
      const q = Number(opts.quality) || 90;
      body = await (format === "png" ? img.png() : format === "avif" ? img.avif({ quality: Math.round(q * 0.6) }) : format === "webp" ? img.webp({ quality: q }) : img.jpeg({ quality: q, mozjpeg: true })).toBuffer();
      cache.set(id, body);
    }
    res.writeHead(200, { "content-type": `image/${format}`, "cache-control": "public, max-age=31536000, immutable", vary: "Accept" }).end(body);
  } catch (e) {
    res.writeHead(500).end(String(e));
  }
}).listen(Number(values.port), () => console.log(`image mock on :${values.port} → ${values.origin}`));
