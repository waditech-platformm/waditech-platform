import "server-only";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { mutate } from "./store";
import { assertCan } from "./permissions";
import { buildZip } from "./zip";
import { utmUrl, slug } from "./generator";
import { assetFilePath } from "./files";
import { currentVersion, StudioError, validApproval, externallyUsable } from "./service";
import type { StudioUser } from "./types";

/**
 * Manual publishing pack. Contains ONLY items whose current version carries a valid approval
 * (approval hash === version hash). This check runs on the server at download time.
 */
export async function buildPack(user: StudioUser, campaignId: string): Promise<{ filename: string; zip: Buffer; included: number; excluded: number }> {
  assertCan(user.role, "publish");
  const snapshot = await mutate((db) => {
    const c = db.campaigns.find((x) => x.id === campaignId);
    if (!c) throw new StudioError("not_found");
    const items = db.deliverables.filter((d) => d.campaignId === c.id);
    const approved = items.map((d) => ({ d, a: validApproval(db, d) })).filter((x) => x.a);
    if (approved.length === 0) throw new StudioError("not_approved");
    db.audit.unshift({ id: `aud_${Date.now()}`, at: new Date().toISOString(), by: user.id, action: "pack.download", target: c.id, detail: { included: approved.map((x) => x.d.id) } });
    return { c: structuredClone(c), items: structuredClone(items), approved: approved.map((x) => ({ id: x.d.id, approval: structuredClone(x.a!) })), assets: structuredClone(db.assets), connectors: structuredClone(db.connectors) };
  });
  const { c, items, approved, assets, connectors } = snapshot;
  const files: { name: string; data: Buffer }[] = [];
  const manifest: Record<string, unknown>[] = [];
  const readmeAr: string[] = [`# حزمة النشر اليدوي — ${c.name.ar}`, "", `الفترة: ${c.startDate.slice(0, 10)} → ${c.endDate.slice(0, 10)}`, "", "تحتوي الحزمة على النسخ المعتمدة فقط. لا تعدّل النص أو الملفات قبل النشر؛ أي تعديل يتطلب اعتمادًا جديدًا داخل الاستوديو.", ""];
  const readmeEn: string[] = [`# Manual publishing pack — ${c.name.en}`, "", `Period: ${c.startDate.slice(0, 10)} → ${c.endDate.slice(0, 10)}`, "", "Only approved versions are included. Do not change copy or files before posting; any change needs a new approval in the Studio.", ""];
  const excluded = items.filter((d) => !approved.some((a) => a.id === d.id));
  let n = 0;
  for (const { id, approval } of approved) {
    const d = items.find((x) => x.id === id)!;
    const v = currentVersion(d);
    n++;
    const dir = `${String(n).padStart(2, "0")}-${d.kind}-${slug(d.title.en).slice(0, 40)}`;
    const fileList: { name: string; sha256: string }[] = [];
    for (const aid of v.outputs) {
      const a = assets.find((x) => x.id === aid);
      if (!a || !externallyUsable(a)) continue;
      const p = assetFilePath(a);
      if (!p) continue;
      const data = await readFile(p).catch(() => null);
      if (!data) continue;
      const name = `${dir}/${path.basename(p)}`;
      files.push({ name, data });
      fileList.push({ name, sha256: createHash("sha256").update(data).digest("hex") });
    }
    const track = d.track === "paid" ? "paid_social" : "organic_social";
    const links = d.channels.map((ch) => `${ch}: ${utmUrl(c.brief.landingUrl, { source: ch, medium: track, campaign: c.brief.utmBase.campaign, content: d.id })}`);
    for (const cc of v.content.channels) {
      files.push({ name: `${dir}/caption-${cc.channel}-ar.txt`, data: Buffer.from(`${cc.caption.ar}\n\n${cc.hashtags.join(" ")}\n`, "utf8") });
      files.push({ name: `${dir}/caption-${cc.channel}-en.txt`, data: Buffer.from(`${cc.caption.en}\n\n${cc.hashtags.join(" ")}\n`, "utf8") });
    }
    files.push({ name: `${dir}/links-utm.txt`, data: Buffer.from(links.join("\n") + "\n", "utf8") });
    if (v.content.ad) {
      const ad = v.content.ad;
      const budget = approval.budgetJod != null ? `${approval.budgetJod} JOD (approved by ${approval.approvedBy})` : "NOT APPROVED — do not activate spend";
      files.push({ name: `${dir}/ad-setup.txt`, data: Buffer.from(
        [`Primary text (AR): ${ad.primaryText.ar}`, `Primary text (EN): ${ad.primaryText.en}`, `Headline: ${ad.headline.ar} | ${ad.headline.en}`, `Description: ${ad.description.ar} | ${ad.description.en}`, `CTA: ${ad.cta.ar} | ${ad.cta.en}`, `Suggested audience: ${ad.audience}`, `Budget: ${budget}`, ...links].join("\n") + "\n", "utf8") });
    }
    const when = approval.scheduledFor ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Amman", dateStyle: "medium", timeStyle: "short" }).format(new Date(approval.scheduledFor)) : "-";
    readmeAr.push(`## ${n}. ${d.title.ar}`, `- القنوات: ${d.channels.join("، ")} · الموعد (توقيت عمّان): ${when}`, `- النسخة ${v.number} · البصمة ${v.hash.slice(0, 12)} · اعتمدها ${approval.approvedBy}`, `- الخطوات: ارفع الملفات من المجلد \`${dir}\`، والصق الكابشن المناسب للقناة، واستخدم الرابط من links-utm.txt${d.channels.includes("instagram") ? " (في إنستغرام ضعه في رابط البايو)" : ""}.`, d.track === "paid" ? "- إعلان مدفوع: لا تفعّل أي إنفاق إلا إذا كانت الميزانية معتمدة في ad-setup.txt." : "", "");
    readmeEn.push(`## ${n}. ${d.title.en}`, `- Channels: ${d.channels.join(", ")} · When (Amman time): ${when}`, `- Version ${v.number} · hash ${v.hash.slice(0, 12)} · approved by ${approval.approvedBy}`, `- Steps: upload the files in \`${dir}\`, paste the caption for the channel, use the link from links-utm.txt${d.channels.includes("instagram") ? " (on Instagram, put it in the bio link)" : ""}.`, d.track === "paid" ? "- Paid ad: do not activate spend unless ad-setup.txt shows an approved budget." : "", "");
    manifest.push({ deliverableId: d.id, kind: d.kind, track: d.track, versionId: v.id, version: v.number, hash: v.hash, approvalId: approval.id, approvedBy: approval.approvedBy, approvedAt: approval.approvedAt, channels: d.channels, scheduledFor: approval.scheduledFor, files: fileList });
  }
  if (excluded.length) {
    readmeAr.push("## غير مضمّنة (غير معتمدة)", ...excluded.map((d) => `- ${d.title.ar}`), "");
    readmeEn.push("## Not included (not approved)", ...excluded.map((d) => `- ${d.title.en}`), "");
  }
  readmeEn.push("## Connector status", ...connectors.map((x) => `- ${x.channel}: ${x.mode}${x.account ? ` (${x.account})` : ""}`), "");
  files.unshift(
    { name: "README-AR.md", data: Buffer.from("﻿" + readmeAr.filter((l) => l !== null).join("\n"), "utf8") },
    { name: "README-EN.md", data: Buffer.from(readmeEn.join("\n"), "utf8") },
    { name: "manifest.json", data: Buffer.from(JSON.stringify({ campaignId: c.id, generatedAt: new Date().toISOString(), generatedBy: user.id, items: manifest, excluded: excluded.map((d) => d.id) }, null, 2), "utf8") },
  );
  return { filename: `waditech-${slug(c.name.en)}-pack.zip`, zip: buildZip(files), included: approved.length, excluded: excluded.length };
}
