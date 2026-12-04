#!/usr/bin/env node
/**
 * WadiTech Studio render worker (background process; one job per run).
 *   node scripts/studio/render-worker.mjs <job-spec.json>
 * - Designs: HTML templates rendered by headless Chromium (correct Arabic shaping + RTL), exported as PNG
 *   at platform sizes (1080×1350 feed, 1080×1920 story/reel).
 * - Reels: per-scene overlays (logo, on-screen text, burned-in subtitles) composited over consented lab
 *   clips with ffmpeg → H.264 MP4 1080×1920 30fps + silent AAC track, plus AR/EN .srt files.
 * Writes <job>.result.json next to the spec; the app folds it into the store on the next read.
 * No network access and no paid services are used.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const specFile = process.argv[2];
if (!specFile) {
  console.error("usage: render-worker.mjs <spec.json>");
  process.exit(2);
}
const spec = JSON.parse(readFileSync(specFile, "utf8"));
const resultFile = specFile.replace(/\.json$/, ".result.json");
const FFMPEG = process.env.STUDIO_FFMPEG || "ffmpeg";

const dataUri = (file, mime) => `data:${mime};base64,${readFileSync(file).toString("base64")}`;
const mimeOf = (f) => ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" })[path.extname(f).toLowerCase()] ?? "application/octet-stream";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Numbers, percentages, ranges and @handles stay left-to-right inside Arabic text. */
const ltr = (h) => h.replace(/(@[\w.]+|\d+(?:[.,]\d+)?(?:\s?[–-]\s?\d+)?\s?%?)/g, '<span dir="ltr" style="unicode-bidi:isolate">$1</span>');
const nl = (s) => ltr(esc(s)).replace(/\n/g, "<br>");
const firstPara = (s, max = 230) => {
  const p = String(s ?? "").split("\n")[0];
  return p.length > max ? `${p.slice(0, max - 1).trimEnd()}…` : p;
};

const C = {
  navy: spec.colors?.["Navy"] ?? "#0A1A36",
  royal: spec.colors?.["Royal blue"] ?? "#0089EB",
  royalText: spec.colors?.["Royal (AA text)"] ?? "#006BBD",
  cyan: spec.colors?.["Turquoise"] ?? "#00C6E0",
};

function fontFaces() {
  const f = (pkg, file) => path.join(spec.fontsDir, pkg, "files", file);
  const faces = [
    ["Cairo", f("cairo", "cairo-arabic-wght-normal.woff2"), "U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF"],
    ["Cairo", f("cairo", "cairo-latin-wght-normal.woff2"), "U+0000-00FF, U+2000-206F"],
    ["Inter", f("inter", "inter-latin-wght-normal.woff2"), "U+0000-00FF, U+2000-206F, U+2190-21FF"],
  ];
  return faces
    .filter(([, file]) => existsSync(file))
    .map(([fam, file, range]) => `@font-face{font-family:'${fam}';src:url(${dataUri(file, "font/woff2")}) format('woff2');font-weight:200 1000;unicode-range:${range};}`)
    .join("\n");
}
const FONTS = fontFaces();
const LOGO = dataUri(spec.logo, "image/png");

function page(lang, w, h, body, { transparent = false } = {}) {
  const dir = lang === "ar" ? "rtl" : "ltr";
  const family = lang === "ar" ? "'Cairo', 'Inter', sans-serif" : "'Inter', 'Cairo', sans-serif";
  return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><style>
${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${w}px;height:${h}px;overflow:hidden;background:${transparent ? "transparent" : "#fff"};font-family:${family};color:${C.navy};-webkit-font-smoothing:antialiased}
.logo{display:block;object-fit:contain}
.cta{display:inline-flex;align-items:center;gap:14px;background:linear-gradient(90deg,${C.cyan},${C.royal});color:#fff;font-weight:800;border-radius:999px;padding:22px 52px;font-size:40px}
.trace{position:absolute;inset:0;background:
 radial-gradient(60% 50% at 100% 0%, rgba(0,198,224,.14), transparent 70%),
 radial-gradient(50% 40% at 0% 100%, rgba(0,137,235,.12), transparent 70%);}
.handle{font-family:'Inter',sans-serif;font-weight:700;color:${C.royalText};letter-spacing:.5px}
</style></head><body>${body}</body></html>`;
}

function feedDesign(lang, { headline, body, image, cta, w = 1080, h = 1350, label }) {
  const tall = h > 1500;
  const photoH = tall ? 1000 : 600;
  const photo = image ? `<div style="position:absolute;top:210px;inset-inline:56px;height:${photoH}px;border-radius:40px;overflow:hidden;background:#e9f3fd"><img src="${dataUri(image, mimeOf(image))}" style="width:100%;height:100%;object-fit:cover"></div>` : `<div style="position:absolute;top:210px;inset-inline:56px;height:${photoH}px;border-radius:40px;background:linear-gradient(135deg,${C.navy},${C.royal})"></div>`;
  const top = 210 + photoH + 52;
  return page(lang, w, h, `
<div class="trace"></div>
<img class="logo" src="${LOGO}" style="position:absolute;top:36px;inset-inline-start:48px;width:250px;height:167px">
${label ? `<div style="position:absolute;top:84px;inset-inline-end:56px;background:${C.navy};color:#fff;font-weight:800;font-size:28px;padding:12px 26px;border-radius:999px">${esc(label)}</div>` : ""}
${photo}
<div style="position:absolute;top:${top}px;inset-inline:64px">
  <div style="width:120px;height:10px;border-radius:9px;background:linear-gradient(90deg,${C.cyan},${C.royal});margin-bottom:26px"></div>
  <h1 style="font-size:${(lang === "ar" ? 66 : 62) + (tall ? 18 : 0)}px;line-height:1.18;font-weight:900;color:${C.navy}">${nl(headline)}</h1>
  <p style="margin-top:22px;font-size:${(lang === "ar" ? 34 : 32) + (tall ? 8 : 0)}px;line-height:1.55;color:#33405e;font-weight:500">${nl(firstPara(body))}</p>
</div>
<div style="position:absolute;bottom:56px;inset-inline:64px;display:flex;align-items:center;justify-content:space-between">
  <span class="cta">${nl(cta)}</span>
  <span class="handle" dir="ltr" style="font-size:30px">${esc(spec.handle)}</span>
</div>`);
}

function carouselSlide(lang, slide, i, n) {
  const dots = Array.from({ length: n }, (_, k) => `<span style="width:${k === i ? 54 : 18}px;height:18px;border-radius:9px;background:${k === i ? C.royal : "#cfe3f6"}"></span>`).join("");
  const big = i === 0;
  return page(lang, 1080, 1350, `
<div class="trace"></div>
<div style="position:absolute;inset-inline-end:0;top:0;width:340px;height:340px;background:linear-gradient(135deg,${C.cyan},${C.royal});border-end-start-radius:340px;opacity:.95"></div>
<div dir="ltr" style="position:absolute;top:70px;inset-inline-start:72px;font-family:'Inter';font-weight:800;font-size:34px;color:${C.royalText}">${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</div>
<div style="position:absolute;top:${big ? 380 : 420}px;inset-inline:72px">
  <h1 style="font-size:${big ? 104 : 84}px;line-height:1.12;font-weight:900;color:${C.navy}">${nl(slide.title[lang])}</h1>
  <div style="width:140px;height:12px;border-radius:9px;background:linear-gradient(90deg,${C.cyan},${C.royal});margin:40px 0"></div>
  <p style="font-size:${big ? 48 : 46}px;line-height:1.5;font-weight:600;color:#33405e">${nl(slide.body[lang])}</p>
</div>
<div style="position:absolute;bottom:64px;inset-inline:72px;display:flex;align-items:flex-end;justify-content:space-between">
  <img class="logo" src="${LOGO}" style="width:240px;height:160px">
  <div style="display:flex;gap:12px;padding-bottom:20px">${dots}</div>
</div>`);
}

function reelOverlay(lang, scene) {
  return page(lang, 1080, 1920, `
<div style="position:absolute;top:70px;inset-inline-start:60px;background:rgba(255,255,255,.94);border-radius:36px;padding:14px 22px"><img class="logo" src="${LOGO}" style="width:220px;height:147px"></div>
<div style="position:absolute;top:760px;inset-inline:60px;text-align:center">
  <h1 style="font-size:${lang === "ar" ? 88 : 82}px;line-height:1.2;font-weight:900;color:#fff;text-shadow:0 6px 28px rgba(4,18,40,.85),0 2px 6px rgba(4,18,40,.9)">${nl(scene.onScreen[lang])}</h1>
</div>
<div style="position:absolute;bottom:230px;inset-inline:70px;text-align:center">
  <span style="display:inline-block;background:rgba(10,26,54,.82);color:#fff;font-size:46px;line-height:1.45;font-weight:700;padding:18px 34px;border-radius:24px">${nl(scene.subtitle[lang])}</span>
</div>`, { transparent: true });
}

function reelEndCard(lang, scene) {
  return page(lang, 1080, 1920, `
<div class="trace"></div>
<img class="logo" src="${LOGO}" style="position:absolute;top:470px;left:150px;width:780px;height:520px">
<div style="position:absolute;top:1090px;inset-inline:60px;text-align:center">
  <h1 style="font-size:96px;font-weight:900;color:${C.navy}">${nl(scene.onScreen[lang])}</h1>
  <p class="handle" dir="ltr" style="margin-top:40px;font-size:48px">${esc(spec.handle)}</p>
</div>
<div style="position:absolute;bottom:230px;inset-inline:70px;text-align:center">
  <span style="display:inline-block;background:rgba(10,26,54,.86);color:#fff;font-size:46px;line-height:1.45;font-weight:700;padding:18px 34px;border-radius:24px">${nl(scene.subtitle[lang])}</span>
</div>`);
}

const srtTime = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

async function main() {
  const { chromium } = await import("@playwright/test");
  mkdirSync(spec.outDir, { recursive: true });
  const outputs = [];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const shot = async (html, w, h, file, transparent = false) => {
    await pg.setViewportSize({ width: w, height: h });
    await pg.setContent(html, { waitUntil: "load" });
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: file, omitBackground: transparent, type: "png" });
  };
  const c = spec.content;
  const out = (name) => path.join(spec.outDir, name);
  try {
    if (spec.kind === "design") {
      for (const lang of ["ar", "en"]) {
        if (spec.deliverableKind === "carousel" && c.slides?.length) {
          for (let i = 0; i < c.slides.length; i++) {
            const f = out(`carousel-${lang}-slide-${i + 1}-1080x1350.png`);
            await shot(carouselSlide(lang, c.slides[i], i, c.slides.length), 1080, 1350, f);
            outputs.push({ kind: "export", file: f, mime: "image/png", width: 1080, height: 1350, title: `Carousel slide ${i + 1} (${lang.toUpperCase()}) 1080×1350` });
          }
          continue;
        }
        const cta = c.ad?.cta?.[lang] ?? (lang === "ar" ? "قدّم الآن" : "Apply now");
        const label = c.ad ? (lang === "ar" ? "إعلان مموّل" : "Sponsored") : null;
        const sizes = spec.deliverableKind === "story" ? [[1080, 1920]] : spec.deliverableKind === "ad" ? [[1080, 1350], [1080, 1920]] : [[1080, 1350]];
        for (const [w, h] of sizes) {
          const f = out(`${spec.deliverableKind}-${lang}-${w}x${h}.png`);
          await shot(feedDesign(lang, { headline: c.headline[lang], body: c.body[lang], image: spec.image, cta, w, h, label }), w, h, f);
          outputs.push({ kind: "export", file: f, mime: "image/png", width: w, height: h, title: `${spec.deliverableKind} (${lang.toUpperCase()}) ${w}×${h}` });
        }
      }
    } else {
      const scenes = c.scenes ?? [];
      const lang = "ar";
      const inputs = [];
      const filters = [];
      let t = 0;
      const srt = { ar: [], en: [] };
      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        const last = i === scenes.length - 1;
        const fade = `fade=t=in:st=0:d=0.25,fade=t=out:st=${(s.seconds - 0.25).toFixed(2)}:d=0.25`;
        if (last) {
          const card = out(`scene-${i}-endcard.png`);
          await shot(reelEndCard(lang, s), 1080, 1920, card);
          inputs.push("-loop", "1", "-t", String(s.seconds), "-i", card);
          filters.push(`[${inputs.filter((x) => x === "-i").length - 1}:v]scale=1080:1920,setsar=1,fps=30,format=yuv420p,${fade}[s${i}]`);
        } else {
          const ov = out(`scene-${i}-overlay.png`);
          await shot(reelOverlay(lang, s), 1080, 1920, ov, true);
          const clip = spec.clips?.[i];
          if (clip && existsSync(clip)) inputs.push("-stream_loop", "-1", "-t", String(s.seconds), "-i", clip);
          else inputs.push("-f", "lavfi", "-t", String(s.seconds), "-i", `color=c=0x0A1A36:s=1080x1920:r=30`);
          const vi = inputs.filter((x) => x === "-i").length - 1;
          inputs.push("-loop", "1", "-t", String(s.seconds), "-i", ov);
          const oi = vi + 1;
          filters.push(`[${vi}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,trim=duration=${s.seconds},setpts=PTS-STARTPTS[b${i}]`);
          filters.push(`[b${i}][${oi}:v]overlay=0:0:shortest=1,format=yuv420p,${fade}[s${i}]`);
        }
        for (const l of ["ar", "en"]) srt[l].push(`${i + 1}\n${srtTime(t)} --> ${srtTime(t + s.seconds)}\n${s.subtitle[l]}\n`);
        t += s.seconds;
      }
      const n = scenes.length;
      filters.push(`${scenes.map((_, i) => `[s${i}]`).join("")}concat=n=${n}:v=1:a=0[v]`);
      const audioIdx = inputs.filter((x) => x === "-i").length;
      inputs.push("-f", "lavfi", "-t", String(t), "-i", "anullsrc=r=48000:cl=stereo");
      const mp4 = out("reel-ar-1080x1920.mp4");
      const args = ["-y", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[v]", "-map", `${audioIdx}:a`,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", mp4];
      const r = spawnSync(FFMPEG, args, { encoding: "utf8", windowsHide: true });
      if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr || r.error?.message || "").slice(0, 400)}`);
      outputs.push({ kind: "export", file: mp4, mime: "video/mp4", width: 1080, height: 1920, title: `Reel (AR subtitles) 1080×1920 · ${t}s` });
      for (const l of ["ar", "en"]) {
        const f = out(`reel-${l}.srt`);
        writeFileSync(f, "﻿" + srt[l].join("\n"));
        outputs.push({ kind: "subtitle", file: f, mime: "application/x-subrip", title: `Subtitles (${l.toUpperCase()})` });
      }
      const cover = out(`scene-${n - 1}-endcard.png`);
      outputs.push({ kind: "export", file: cover, mime: "image/png", width: 1080, height: 1920, title: "Reel cover / end card 1080×1920" });
    }
    writeFileSync(resultFile, JSON.stringify({ status: "done", error: null, outputs, finishedAt: new Date().toISOString() }));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  writeFileSync(resultFile, JSON.stringify({ status: "failed", error: String(err?.message ?? err).slice(0, 500), outputs: [], finishedAt: new Date().toISOString() }));
  process.exit(1);
});
