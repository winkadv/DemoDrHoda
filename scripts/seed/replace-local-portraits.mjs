/** Replace seeded portrait references in a local database while keeping the old media records. */
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { AwsClient } from "aws4fetch";
import pg from "pg";
import sharp from "sharp";

const databaseUrl = process.env.DATABASE_URL;
const endpoint = (process.env.S3_ENDPOINT ?? "http://localhost:9090").replace(/\/$/, "");
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
if (!databaseUrl || !localHosts.has(new URL(databaseUrl).hostname) || !localHosts.has(new URL(endpoint).hostname)) {
  throw new Error("This script requires local DATABASE_URL and S3_ENDPOINT values.");
}

const portraits = [1, 2, 3];
const restore = process.argv.includes("--restore");
const extension = restore ? "png" : "jpg";
const mime = restore ? "image/png" : "image/jpeg";
const files = await Promise.all(portraits.map(async (number) => {
  const oldBytes = await readFile(`reference/pics/website${number}.${restore ? "jpg" : "png"}`);
  const bytes = await readFile(restore ? `pics/website${number}.png` : `reference/pics/website${number}.jpg`);
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const metadata = await sharp(bytes).metadata();
  return {
    number,
    oldChecksum: createHash("sha256").update(oldBytes).digest("hex"),
    bytes,
    checksum,
    key: `media/${checksum.slice(0, 16)}.${extension}`,
    width: metadata.width,
    height: metadata.height,
  };
}));

const s3 = new AwsClient({
  accessKeyId: process.env.S3_ACCESS_KEY_ID || "anonymous",
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "anonymous",
  service: "s3",
  region: process.env.S3_REGION ?? "auto",
});
for (const photo of files) {
  const url = `${endpoint}/media-public/${photo.key}`;
  if ((await s3.fetch(url, { method: "HEAD" })).ok) continue;
  const response = await s3.fetch(url, { method: "PUT", body: photo.bytes, headers: { "content-type": mime } });
  if (!response.ok) throw new Error(`Could not upload portrait ${photo.number}: HTTP ${response.status}`);
}

const quote = (identifier) => `"${identifier.replaceAll('"', '""')}"`;
const replaceIds = (value, ids) => {
  if (typeof value === "string") return ids.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => replaceIds(item, ids));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceIds(item, ids)]));
  return value;
};

const pool = new pg.Pool({ connectionString: databaseUrl });
const db = await pool.connect();
try {
  await db.query("BEGIN");
  const ids = new Map();
  for (const photo of files) {
    const old = await db.query("SELECT id FROM media WHERE checksum = $1", [photo.oldChecksum]);
    if (old.rowCount !== 1) throw new Error(`Original portrait ${photo.number} is missing from the database.`);

    let replacement = await db.query("SELECT id FROM media WHERE checksum = $1", [photo.checksum]);
    if (!replacement.rowCount) {
      replacement = await db.query(
        "INSERT INTO media (id, r2_key, bucket, mime, bytes, width, height, checksum) VALUES ($1, $2, 'public', $7, $3, $4, $5, $6) RETURNING id",
        [randomUUID(), photo.key, photo.bytes.length, photo.width, photo.height, photo.checksum, mime],
      );
    }
    const oldId = old.rows[0].id;
    const newId = replacement.rows[0].id;
    ids.set(oldId, newId);
    const translations = await db.query("SELECT locale, alt, caption, credit FROM media_translation WHERE media_id = $1", [oldId]);
    for (const tr of translations.rows) {
      await db.query(
        "INSERT INTO media_translation (id, media_id, locale, alt, caption, credit) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (media_id, locale) DO NOTHING",
        [randomUUID(), newId, tr.locale, tr.alt, tr.caption, tr.credit],
      );
    }
  }

  const sections = await db.query("SELECT id, content FROM page_section");
  let changedSections = 0;
  for (const section of sections.rows) {
    const updated = replaceIds(section.content, ids);
    if (JSON.stringify(updated) === JSON.stringify(section.content)) continue;
    await db.query("UPDATE page_section SET content = $1, updated_at = now() WHERE id = $2", [updated, section.id]);
    changedSections++;
  }

  const columns = await db.query(`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type = 'uuid'
      AND (column_name IN ('image_id', 'hero_media_id', 'cover_media_id', 'og_image_id')
        OR (table_name = 'process_step' AND column_name = 'media_id'))
  `);
  let changedReferences = 0;
  for (const { table_name: table, column_name: column } of columns.rows) {
    for (const [oldId, newId] of ids) {
      const result = await db.query(`UPDATE ${quote(table)} SET ${quote(column)} = $1 WHERE ${quote(column)} = $2`, [newId, oldId]);
      changedReferences += result.rowCount;
    }
  }
  await db.query("COMMIT");
  console.log(`Replaced ${changedSections} section images and ${changedReferences} other image references.`);
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  db.release();
  await pool.end();
}
