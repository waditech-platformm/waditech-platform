#!/usr/bin/env node
/**
 * Register a folder of photos/videos (e.g. an extracted WhatsApp export) in the Studio asset library.
 *   node scripts/studio/import-media.mjs <folder> "<source description>"
 * - Copies files into the private store (.studio-data/files/imports/<batch>/), never into /public.
 * - Marks every item showsStudents=true + consent=pending: it cannot be used in any external
 *   design, reel or pack until an owner/admin grants consent in Studio → Brand & assets.
 * Run it while the app is stopped (it edits .studio-data/db.json directly).
 */
import { readdirSync, statSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

const [src, sourceNote = "Imported media"] = process.argv.slice(2);
if (!src || !existsSync(src)) {
  console.error('usage: node scripts/studio/import-media.mjs <folder> "<source description>"');
  process.exit(2);
}
const dataDir = path.resolve(process.env.STUDIO_DATA_DIR ?? path.join(process.cwd(), ".studio-data"));
const dbFile = path.join(dataDir, "db.json");
if (!existsSync(dbFile)) {
  console.error("No Studio data yet: open the Studio once so it creates .studio-data/db.json, stop the app, then re-run.");
  process.exit(1);
}
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".mov": "video/quicktime" };
const batch = `${new Date().toISOString().slice(0, 10)}-${randomBytes(3).toString("hex")}`;
const outDir = path.join(dataDir, "files", "imports", batch);
mkdirSync(outDir, { recursive: true });
const db = JSON.parse(readFileSync(dbFile, "utf8"));
let n = 0;
for (const name of readdirSync(src)) {
  const f = path.join(src, name);
  const ext = path.extname(name).toLowerCase();
  if (!statSync(f).isFile() || !MIME[ext]) continue;
  const safe = `${String(++n).padStart(3, "0")}${ext}`;
  copyFileSync(f, path.join(outDir, safe));
  db.assets.push({
    id: `ast_${randomBytes(6).toString("hex")}`, brandId: "brand-waditech", kind: MIME[ext].startsWith("video") ? "video" : "image",
    title: `${sourceNote} · ${name}`.slice(0, 160), path: `imports/${batch}/${safe}`, mime: MIME[ext], bytes: statSync(f).size,
    source: sourceNote, rights: "Owned by WadiTech Academy · per-item parental consent record required",
    showsStudents: true, consent: "pending", createdAt: new Date().toISOString(), createdBy: "import-script",
  });
}
db.audit.unshift({ id: `aud_${randomBytes(6).toString("hex")}`, at: new Date().toISOString(), by: "import-script", action: "asset.import", target: batch, detail: { count: n, sourceNote } });
writeFileSync(dbFile, JSON.stringify(db, null, 1));
console.log(`Imported ${n} files into ${path.relative(process.cwd(), outDir)} (consent: pending).`);
