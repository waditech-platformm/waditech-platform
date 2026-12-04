import type { Asset, ConnectorStatus, StudioDB, StudioRole } from "./types";

/** Demo identities for the local-only demo sign-in (refused when APP_ENV=production). Fictional except the owner's name. */
export const DEMO_USERS: { id: string; email: string; name: string; role: StudioRole }[] = [
  { id: "demo-owner", email: "owner@studio.demo.local", name: "أشرف أبو خيط (تجريبي)", role: "owner" },
  { id: "demo-admin", email: "admin@studio.demo.local", name: "Admin (demo)", role: "admin" },
  { id: "demo-editor", email: "editor@studio.demo.local", name: "Editor / Designer (demo)", role: "editor" },
  { id: "demo-reviewer", email: "reviewer@studio.demo.local", name: "Reviewer (demo)", role: "reviewer" },
  { id: "demo-viewer", email: "viewer@studio.demo.local", name: "Viewer (demo)", role: "viewer" },
];

const NOW = "2026-11-10T08:00:00.000Z";
const pub = (
  id: string, kind: Asset["kind"], title: string, path: string, mime: string, opts: Partial<Asset> = {},
): Asset => ({
  id, brandId: "brand-waditech", kind, title, path: `public:${path}`, mime, bytes: 0, source: "WadiTech platform repo (public/media)",
  rights: "Owned by WadiTech Academy", showsStudents: false, consent: "not_required", createdAt: NOW, createdBy: "system", ...opts,
});

/** Lab media: the owner confirmed parental consent exists (handoff §4, 6 Nov 2026); per-item consent records still to be attached. */
const labConsent = { showsStudents: true, consent: "granted" as const, rights: "Owned by WadiTech Academy · consent confirmed by owner (6 Nov 2026), per-item record pending" };

export function seedDB(): StudioDB {
  const clips = ["robot-arm", "breadboard", "gesture-ai", "line-track", "sumo-arena", "robot-dog", "lcd-build", "robotic-hand", "robot"];
  const photos = ["projects-12", "projects-14", "projects-16", "projects-20", "classroom-58", "competition-46"];
  const connectors: ConnectorStatus[] = [
    { channel: "instagram", mode: "manual_package", account: "@waditech_academy", allowed: ["Manual publishing pack (image/video + caption + link)"], needs: ["Instagram professional account linked to a Facebook Page", "Meta app with instagram_content_publish + instagram_basic (App Review)", "Long-lived Page access token stored server-side"], checkedAt: null },
    { channel: "facebook", mode: "manual_package", account: null, allowed: ["Manual publishing pack"], needs: ["Facebook Page admin access", "Meta app with pages_manage_posts + pages_read_engagement", "Page access token stored server-side"], checkedAt: null },
    { channel: "linkedin", mode: "manual_package", account: null, allowed: ["Manual publishing pack"], needs: ["LinkedIn company page admin", "LinkedIn app with Community Management API (w_organization_social, r_organization_social)"], checkedAt: null },
    { channel: "meta_ads", mode: "not_connected", account: null, allowed: ["Ad copy + audience + budget proposal (sandbox only)"], needs: ["Meta Business Manager ad account", "ads_management permission", "Spend cap approved by owner"], checkedAt: null },
    { channel: "linkedin_ads", mode: "not_connected", account: null, allowed: ["Ad copy proposal"], needs: ["LinkedIn Campaign Manager account", "Advertising API access (rw_ads)"], checkedAt: null },
  ];
  return {
    version: 1,
    brands: [
      {
        id: "brand-waditech",
        name: "WadiTech Academy",
        nameAr: "أكاديمية وادي تك للذكاء الاصطناعي والروبوتات",
        parentId: null,
        colors: [
          { name: "White", hex: "#FFFFFF", role: "Background" },
          { name: "Royal blue", hex: "#0089EB", role: "Logo azure (the T)" },
          { name: "Royal (AA text)", hex: "#006BBD", role: "Buttons and links on white" },
          { name: "Navy", hex: "#0A1A36", role: "Headlines, deep panels" },
          { name: "Navy (robot face)", hex: "#041228", role: "Dark accents" },
          { name: "Turquoise", hex: "#00C6E0", role: "Logo cyan (the W), highlights" },
        ],
        fonts: [{ family: "Cairo", usage: "Arabic headings and body" }, { family: "Inter", usage: "English headings and body" }],
        logoAssetId: "ast-logo",
        voice: {
          ar: "مؤسسية ودودة وواثقة؛ عربية فصحى مبسطة؛ نركز على التعلم بالتطبيق والمشاريع؛ لا مبالغة ولا أرقام غير موثقة.",
          en: "Institutional, warm and confident; plain language; focus on hands-on, project-based learning; no hype and no unverified numbers.",
        },
        approvedDescriptions: [
          { ar: "أكاديمية وادي تك للذكاء الاصطناعي والروبوتات — عمّان، الأردن. تعلّم • ابنِ • ابتكر.", en: "WadiTech Academy of AI & Robotics — Amman, Jordan. Learn • Build • Innovate." },
        ],
        handles: { instagram: "@waditech_academy" },
      },
    ],
    programs: [
      {
        id: "prg-future-makers",
        brandId: "brand-waditech",
        name: "WadiTech Future Makers",
        nameAr: "وادي تك لصنّاع المستقبل",
        landingUrl: "https://app.waditech.co/ar/scholarships",
        facts: [
          { label: { en: "Format", ar: "النوع" }, value: { en: "Annual program", ar: "برنامج سنوي" }, source: "Official campaign flyer", verify: false },
          { label: { en: "Ages", ar: "الأعمار" }, value: { en: "10–17", ar: "10–17" }, source: "Official campaign flyer", verify: false },
          { label: { en: "Scholarship", ar: "المنحة" }, value: { en: "30%", ar: "30%" }, source: "Official campaign flyer", verify: false },
          { label: { en: "Start date", ar: "تاريخ البدء" }, value: { en: "Sat 26-09-2026 (already passed — confirm the next intake)", ar: "السبت 26-09-2026 (مضى — أكّد موعد الدفعة القادمة)" }, source: "Official campaign flyer", verify: true },
          { label: { en: "Early registrations", ar: "التسجيل المبكر" }, value: { en: "20 students before the official announcement", ar: "20 طالبًا قبل الإعلان الرسمي" }, source: "Official campaign flyer (time-sensitive)", verify: true },
          { label: { en: "Hours", ar: "الساعات" }, value: { en: "120 hours", ar: "120 ساعة" }, source: "Owner's page (handoff §6)", verify: true },
        ],
      },
    ],
    assets: [
      pub("ast-logo", "logo", "Official logo (as supplied, 1536×1024)", "/media/brand/logo-original.png", "image/png", { width: 1536, height: 1024 }),
      pub("ast-logo-960", "logo", "Official logo 960px", "/media/brand/logo-original-960.png", "image/png", { width: 960, height: 640 }),
      ...clips.map((c) => pub(`ast-clip-${c}`, "video", `Lab clip: ${c}`, `/media/reel/${c}.mp4`, "video/mp4", labConsent)),
      ...photos.map((p) => pub(`ast-photo-${p}`, "image", `Lab photo: ${p}`, `/media/photos/${p}.webp`, "image/webp", labConsent)),
    ],
    campaigns: [],
    deliverables: [],
    tasks: [],
    calendar: [],
    approvals: [],
    comments: [],
    jobs: [],
    audit: [],
    connectors,
    memberships: [
      // platform staging demo accounts → studio roles (students and parents never get access)
      { email: "superadmin@demo.waditech.local", role: "owner" },
      { email: "admin@demo.waditech.local", role: "admin" },
      { email: "trainer@demo.waditech.local", role: "editor" },
      { email: "trainer2@demo.waditech.local", role: "reviewer" },
      { email: "coordinator@demo.waditech.local", role: "viewer" },
    ],
    spend: { generationCapUsd: 5, adBudgetCapJod: 0 },
  };
}
