import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseRequest } from "@/features/studio/parse-request";
import { can, defaultStudioRole, CAPABILITIES } from "@/features/studio/permissions";
import { studioDicts } from "@/features/studio/i18n";
import { buildZip } from "@/features/studio/zip";
import { versionHash } from "@/features/studio/hash";
import type { StudioUser } from "@/features/studio/types";

const EXAMPLE = "جهّز حملة لمدة أسبوعين لبرنامج WadiTech Future Makers. اعمل خطة، وثلاثة منشورات، وكاروسيل، وريل، ونسختين إعلانيتين. جهّز كل شيء للمراجعة.";

describe("studio: request parser", () => {
  it("understands the owner's Arabic example exactly", () => {
    const p = parseRequest(EXAMPLE);
    expect(p.locale).toBe("ar");
    expect(p.durationDays).toBe(14);
    expect(p.counts).toEqual({ post: 3, carousel: 1, reel: 1, ad: 2, story: 0 });
    expect(p.programHint).toBe("future makers");
    expect(p.wantsPlan).toBe(true);
  });
  it("handles English and other phrasings", () => {
    const p = parseRequest("Prepare a 3 week campaign for Future Makers on Instagram: five posts, two reels and 2 ad copies");
    expect(p.durationDays).toBe(21);
    expect(p.counts.post).toBe(5);
    expect(p.counts.reel).toBe(2);
    expect(p.counts.ad).toBe(2);
    expect(p.channels).toEqual(["instagram"]);
  });
  it("handles Arabic duals, digits and 'اليوم' without treating it as a duration", () => {
    const p = parseRequest("حملة شهر على لينكدإن: منشورين و٤ ستوري. اصنع اليوم مستقبلك");
    expect(p.durationDays).toBe(30);
    expect(p.counts.post).toBe(2);
    expect(p.counts.story).toBe(4);
    expect(p.channels).toEqual(["linkedin"]);
  });
});

describe("studio: roles", () => {
  it("separates editing, approving, publishing and spend", () => {
    expect(can("editor", "edit_content")).toBe(true);
    expect(can("editor", "approve")).toBe(false);
    expect(can("editor", "publish")).toBe(false);
    expect(can("reviewer", "approve")).toBe(true);
    expect(can("reviewer", "edit_content")).toBe(false);
    expect(can("reviewer", "publish")).toBe(false);
    expect(can("viewer", "view")).toBe(true);
    expect(CAPABILITIES.filter((c) => c !== "view").some((c) => can("viewer", c))).toBe(false);
    expect(can("admin", "manage_spend")).toBe(true);
    expect(can("editor", "manage_spend")).toBe(false);
    expect(can(null, "view")).toBe(false);
  });
  it("never maps students or parents to studio access", () => {
    expect(defaultStudioRole(["student"])).toBeNull();
    expect(defaultStudioRole(["parent"])).toBeNull();
    expect(defaultStudioRole(["super_admin"])).toBe("owner");
  });
});

describe("studio: i18n parity", () => {
  const keys = (o: unknown, p = ""): string[] =>
    o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}${k}.`)) : [p];
  it("ar and en have identical keys", () => {
    expect(keys(studioDicts.ar).sort()).toEqual(keys(studioDicts.en).sort());
  });
});

describe("studio: hashing + zip", () => {
  it("hash changes when content or outputs change", () => {
    const c = { headline: { ar: "أ", en: "a" }, body: { ar: "ب", en: "b" }, channels: [] };
    const h = versionHash(c, ["x"]);
    expect(versionHash({ ...c }, ["x"])).toBe(h);
    expect(versionHash({ ...c, body: { ar: "ب!", en: "b" } }, ["x"])).not.toBe(h);
    expect(versionHash(c, ["x", "y"])).not.toBe(h);
  });
  it("writes a valid zip", () => {
    const zip = buildZip([{ name: "README-AR.md", data: Buffer.from("مرحبا") }, { name: "a/b.txt", data: Buffer.from("hello") }]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    const eocd = zip.length - 22;
    expect(zip.readUInt32LE(eocd)).toBe(0x06054b50);
    expect(zip.readUInt16LE(eocd + 10)).toBe(2); // entries
    const cdOffset = zip.readUInt32LE(eocd + 16);
    expect(zip.readUInt32LE(cdOffset)).toBe(0x02014b50);
  });
});

describe("studio: workflow (service, file store in a temp dir)", () => {
  beforeAll(() => {
    process.env.STUDIO_DATA_DIR = mkdtempSync(path.join(tmpdir(), "studio-"));
    process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "test-anon-key-test-anon-key";
    process.env.AI_PAID_ENABLED = "false";
  });
  const owner: StudioUser = { id: "u-owner", email: "o@x", name: "Owner", role: "owner", source: "demo" };
  const editor: StudioUser = { id: "u-editor", email: "e@x", name: "Editor", role: "editor", source: "demo" };
  const reviewer: StudioUser = { id: "u-rev", email: "r@x", name: "Reviewer", role: "reviewer", source: "demo" };
  const viewer: StudioUser = { id: "u-view", email: "v@x", name: "Viewer", role: "viewer", source: "demo" };

  it("request → campaign → review → approve exact version → edit revokes → pack only has approved", async () => {
    const svc = await import("@/features/studio/service");
    const { read } = await import("@/features/studio/store");
    const { buildPack } = await import("@/features/studio/pack");

    await expect(svc.createCampaignFromRequest(viewer, EXAMPLE)).rejects.toThrow(/forbidden/);
    const { id } = await svc.createCampaignFromRequest(owner, EXAMPLE);
    let db = await read();
    const items = db.deliverables.filter((d) => d.campaignId === id);
    expect(items.filter((d) => d.kind === "post")).toHaveLength(3);
    expect(items.filter((d) => d.kind === "ad" && d.track === "paid")).toHaveLength(2);
    expect(items.filter((d) => d.kind === "reel")).toHaveLength(1);
    // no unverified claims in generated copy
    const allCopy = JSON.stringify(items.map((d) => d.versions[0]!.content));
    expect(allCopy).not.toMatch(/20 طالب|20 students|120/);
    const c = db.campaigns.find((x) => x.id === id)!;
    expect(c.brief.openQuestions.length).toBeGreaterThan(0);
    expect(c.generation.costUsd).toBe(0);

    const post = items.find((d) => d.kind === "post")!;
    // pack refused before anything is approved, and for non-publishers
    await expect(buildPack(owner, id)).rejects.toThrow(/not_approved/);
    await expect(buildPack(editor, id)).rejects.toThrow(/forbidden/);

    await svc.submitForReview(editor, post.id);
    // editor cannot approve; reviewer can
    await expect(svc.reviewDecision(editor, post.id, { decision: "approved", versionId: post.currentVersionId, comment: "" })).rejects.toThrow(/forbidden/);
    // stale page: approving an old version id fails
    await expect(svc.reviewDecision(reviewer, post.id, { decision: "approved", versionId: "ver_old", comment: "" })).rejects.toThrow(/version_changed/);
    await svc.reviewDecision(reviewer, post.id, { decision: "approved", versionId: post.currentVersionId, comment: "ok" });
    db = await read();
    expect(svc.validApproval(db, db.deliverables.find((d) => d.id === post.id)!)).not.toBeNull();

    // reviewer cannot publish; owner schedules once, retry is idempotent
    await expect(svc.schedulePublish(reviewer, post.id)).rejects.toThrow(/forbidden/);
    const first = await svc.schedulePublish(owner, post.id);
    const again = await svc.schedulePublish(owner, post.id);
    expect(first.idempotent).toBe(false);
    expect(again.idempotent).toBe(true);

    const pack = await buildPack(owner, id);
    expect(pack.included).toBe(1);
    expect(pack.excluded).toBe(items.length - 1);

    // editing after approval → new version, approval revoked, back to draft, excluded from pack
    await svc.editContent(editor, post.id, { headline: { ar: "عنوان جديد", en: "New headline" } }, "tweak");
    db = await read();
    const p2 = db.deliverables.find((d) => d.id === post.id)!;
    expect(p2.status).toBe("draft");
    expect(p2.versions).toHaveLength(2);
    expect(svc.validApproval(db, p2)).toBeNull();
    await expect(buildPack(owner, id)).rejects.toThrow(/not_approved/);
    // ...and that editor can't get their own edit approved by themselves even with approve rights
    await svc.submitForReview(editor, post.id);
    const adminEditor: StudioUser = { ...editor, role: "admin" };
    await expect(svc.reviewDecision(adminEditor, post.id, { decision: "approved", versionId: p2.currentVersionId, comment: "" })).rejects.toThrow(/cannot_approve_own_version/);

    // ad spend: reviewer may approve copy but not budget; owner limited by cap
    const ad = items.find((d) => d.kind === "ad")!;
    await svc.submitForReview(editor, ad.id);
    await expect(svc.reviewDecision(reviewer, ad.id, { decision: "approved", versionId: ad.currentVersionId, comment: "", budgetJod: 50 })).rejects.toThrow(/spend_not_allowed/);
    await expect(svc.reviewDecision(owner, ad.id, { decision: "approved", versionId: ad.currentVersionId, comment: "", budgetJod: 50 })).rejects.toThrow(/over_spend_cap/);
    await svc.setSpendCaps(owner, { adBudgetCapJod: 100 });
    await svc.reviewDecision(owner, ad.id, { decision: "approved", versionId: ad.currentVersionId, comment: "", budgetJod: 50 });
    db = await read();
    expect(db.approvals.find((a) => a.deliverableId === ad.id && !a.revokedAt)?.budgetJod).toBe(50);
    expect(db.audit.some((a) => a.action === "review.approved")).toBe(true);
  });

  it("caption edits: untouched captions follow the body, edited ones stay, no-op edits are refused", async () => {
    const svc = await import("@/features/studio/service");
    const { read } = await import("@/features/studio/store");
    const { id } = await svc.createCampaignFromRequest(owner, "حملة أسبوع لبرنامج Future Makers: منشور واحد على انستغرام وفيسبوك");
    let db = await read();
    const d = db.deliverables.find((x) => x.campaignId === id && x.kind === "post")!;
    const v = d.versions[0]!.content;
    const caps = Object.fromEntries(v.channels.map((c) => [c.channel, c.caption]));
    await expect(svc.editContent(editor, d.id, { headline: v.headline, body: v.body, captions: caps }, "")).rejects.toThrow(/no_changes/);
    const fb = { ar: "كابشن فيسبوك مخصص", en: "Custom Facebook caption" };
    await svc.editContent(editor, d.id, { headline: v.headline, body: { ar: "نص جديد", en: "New body" }, captions: { ...caps, facebook: fb } }, "");
    db = await read();
    const c2 = svc.currentVersion(db.deliverables.find((x) => x.id === d.id)!).content;
    expect(c2.channels.find((c) => c.channel === "facebook")!.caption).toEqual(fb);
    expect(c2.channels.find((c) => c.channel === "instagram")!.caption.ar).toContain("نص جديد");
  });

  it("a render job whose worker died is marked failed after the timeout", async () => {
    const { mutate, read, JOB_TIMEOUT_MS } = await import("@/features/studio/store");
    await mutate((db) => {
      db.jobs.unshift({ id: "job_dead", deliverableId: db.deliverables[0]!.id, versionId: "x", kind: "design", status: "queued", createdAt: new Date(Date.now() - JOB_TIMEOUT_MS - 1000).toISOString(), finishedAt: null, error: null, outputs: [] });
    });
    const db = await read();
    expect(db.jobs.find((j) => j.id === "job_dead")!.status).toBe("failed");
  });

  it("student media without consent is never used for rendering", async () => {
    const { externallyUsable } = await import("@/features/studio/service");
    const base = { id: "a", brandId: "b", kind: "video" as const, title: "", path: "x", mime: "video/mp4", bytes: 0, source: "", rights: "", createdAt: "", createdBy: "" };
    expect(externallyUsable({ ...base, showsStudents: true, consent: "pending" })).toBe(false);
    expect(externallyUsable({ ...base, showsStudents: true, consent: "granted" })).toBe(true);
    expect(externallyUsable({ ...base, showsStudents: false, consent: "not_required" })).toBe(true);
  });
});
