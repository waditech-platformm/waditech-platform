import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { versionHash } from "./hash";
import type { Deliverable, RenderJob, StudioDB, Version, VersionContent } from "./types";

/** The AI writer is the author of generated v1 drafts, so any human may approve them (but not their own edits). */
export const AI_AUTHOR = "studio-ai";

export const currentVersion = (d: Deliverable): Version => d.versions.find((v) => v.id === d.currentVersionId)!;

/** New version → status back to draft, and every approval of an older version is revoked. */
export function pushVersion(db: StudioDB, d: Deliverable, content: VersionContent, outputs: string[], by: string, note: string, newId: (p: string) => string) {
  const v: Version = { id: newId("ver"), number: d.versions.length + 1, content, hash: versionHash(content, outputs), createdAt: new Date().toISOString(), createdBy: by, note, outputs };
  d.versions.push(v);
  d.currentVersionId = v.id;
  for (const a of db.approvals) if (a.deliverableId === d.id && !a.revokedAt && a.versionId !== v.id) a.revokedAt = new Date().toISOString();
  d.status = "draft";
  return v;
}

/** Called when the background worker finishes: register outputs as assets and attach them to a new version. */
export function attachJobOutputs(db: StudioDB, job: RenderJob, filesDir: string, newId: (p: string) => string) {
  const d = db.deliverables.find((x) => x.id === job.deliverableId);
  if (!d) return;
  const v = d.versions.find((x) => x.id === job.versionId);
  if (!v || d.currentVersionId !== v.id) return; // content changed meanwhile: outputs are stale, keep them unattached
  const ids: string[] = [];
  for (const o of job.outputs) {
    const id = newId("ast");
    const rel = path.relative(filesDir, o.file).split(path.sep).join("/");
    db.assets.push({
      id, brandId: "brand-waditech", kind: o.kind, title: o.title, path: rel, mime: o.mime, bytes: existsSync(o.file) ? statSync(o.file).size : 0,
      width: o.width, height: o.height, source: `Studio render ${job.id}`, rights: "Generated from WadiTech brand assets and consented lab media",
      showsStudents: job.kind === "reel", consent: job.kind === "reel" ? "granted" : "not_required",
      campaignId: d.campaignId, deliverableId: d.id, createdAt: new Date().toISOString(), createdBy: AI_AUTHOR,
    });
    ids.push(id);
  }
  // keep the source version's author so a person can never approve their own edit by re-rendering it
  pushVersion(db, d, structuredClone(v.content), ids, v.createdBy, `render ${job.id}`, newId);
  d.outputMode = job.kind === "reel" ? "video_complete" : "design_exported";
}
