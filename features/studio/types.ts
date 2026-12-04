/**
 * WadiTech AI Operations Studio — domain model (v1).
 * Persistence in v1 is a private file store (see store.ts); the same shapes map 1:1 to the
 * proposed Supabase schema in docs/studio/0011_studio.proposed.sql.
 */

export const STUDIO_ROLES = ["owner", "admin", "editor", "reviewer", "viewer"] as const;
export type StudioRole = (typeof STUDIO_ROLES)[number];

export type StudioUser = { id: string; email: string; name: string; role: StudioRole; source: "platform" | "demo" };

export type Channel = "instagram" | "facebook" | "linkedin";
export const CHANNELS: Channel[] = ["instagram", "facebook", "linkedin"];

export type DeliverableKind = "post" | "carousel" | "reel" | "ad" | "story";
export type Track = "organic" | "paid";

/** Workflow: brief → draft → in_review → approved (a specific version) → scheduled/exported → measured */
export type DeliverableStatus = "draft" | "in_review" | "changes_requested" | "approved" | "scheduled" | "published";

/** What actually exists for a deliverable, shown honestly in the UI. */
export type OutputMode = "text_draft" | "design_exported" | "video_complete";

export type Bilingual = { ar: string; en: string };

export type Brand = {
  id: string;
  name: string;
  nameAr: string;
  parentId: string | null;
  colors: { name: string; hex: string; role: string }[];
  fonts: { family: string; usage: string }[];
  logoAssetId: string | null;
  voice: Bilingual;
  approvedDescriptions: Bilingual[];
  handles: Partial<Record<Channel, string>>;
};

export type Program = {
  id: string;
  brandId: string;
  name: string;
  nameAr: string;
  facts: { label: Bilingual; value: Bilingual; source: string; verify: boolean }[];
  landingUrl: string;
};

export type ConsentStatus = "granted" | "pending" | "denied" | "not_required";
export type Asset = {
  id: string;
  brandId: string;
  kind: "image" | "video" | "logo" | "font" | "export" | "subtitle" | "package";
  title: string;
  /** Path relative to the private store, or "public:/media/..." for repo media. */
  path: string;
  mime: string;
  bytes: number;
  width?: number;
  height?: number;
  source: string;
  rights: string;
  showsStudents: boolean;
  consent: ConsentStatus;
  campaignId?: string;
  deliverableId?: string;
  versionId?: string;
  createdAt: string;
  createdBy: string;
};

export type ChannelCopy = { channel: Channel; caption: Bilingual; hashtags: string[] };
export type CarouselSlide = { title: Bilingual; body: Bilingual };
export type ReelScene = { seconds: number; visual: string; clipAssetId: string | null; onScreen: Bilingual; subtitle: Bilingual };
export type AdCopy = { primaryText: Bilingual; headline: Bilingual; description: Bilingual; cta: Bilingual; audience: string };

export type VersionContent = {
  headline: Bilingual;
  body: Bilingual;
  channels: ChannelCopy[];
  slides?: CarouselSlide[];
  scenes?: ReelScene[];
  ad?: AdCopy;
  imageAssetId?: string | null;
};

export type Version = {
  id: string;
  number: number;
  content: VersionContent;
  /** sha256 of the canonical content + attached render outputs; approvals bind to it. */
  hash: string;
  createdAt: string;
  createdBy: string;
  note: string;
  outputs: string[]; // asset ids (exports, mp4, srt)
};

export type Approval = {
  id: string;
  deliverableId: string;
  versionId: string;
  versionHash: string;
  channels: Channel[];
  account: string;
  scheduledFor: string | null;
  budgetJod: number | null;
  approvedBy: string;
  approvedAt: string;
  revokedAt: string | null;
};

export type ReviewComment = { id: string; deliverableId: string; versionId: string; by: string; at: string; text: string; decision: "comment" | "changes_requested" | "approved" };

export type Deliverable = {
  id: string;
  campaignId: string;
  kind: DeliverableKind;
  track: Track;
  title: Bilingual;
  channels: Channel[];
  scheduledFor: string | null;
  status: DeliverableStatus;
  outputMode: OutputMode;
  versions: Version[];
  currentVersionId: string;
  assignee: string | null;
};

export type Task = { id: string; campaignId: string; title: Bilingual; owner: StudioRole; due: string; done: boolean; deliverableId?: string };

export type CalendarEntry = { date: string; deliverableId: string; channel: Channel; note: Bilingual };

export type CampaignBrief = {
  objective: Bilingual;
  audience: Bilingual;
  offer: Bilingual;
  keyMessages: Bilingual[];
  proposedBudgetJod: number | null;
  budgetNote: Bilingual;
  landingUrl: string;
  utmBase: { source: string; medium: string; campaign: string };
  openQuestions: Bilingual[];
};

export type Campaign = {
  id: string;
  brandId: string;
  programId: string | null;
  name: Bilingual;
  request: string;
  requestLocale: "ar" | "en";
  startDate: string;
  endDate: string;
  channels: Channel[];
  brief: CampaignBrief;
  status: "planning" | "in_review" | "ready" | "live" | "done";
  createdAt: string;
  createdBy: string;
  generation: { provider: string; model: string; inputTokens: number; outputTokens: number; costUsd: number };
};

export type RenderJob = {
  id: string;
  deliverableId: string;
  versionId: string;
  kind: "design" | "reel";
  status: "queued" | "running" | "done" | "failed";
  createdAt: string;
  finishedAt: string | null;
  error: string | null;
  outputs: { kind: Asset["kind"]; file: string; mime: string; width?: number; height?: number; title: string }[];
};

export type AuditEntry = { id: string; at: string; by: string; action: string; target: string; detail: Record<string, unknown> };

export type ConnectorStatus = {
  channel: Channel | "meta_ads" | "linkedin_ads";
  mode: "not_connected" | "manual_package" | "connected" | "error";
  account: string | null;
  allowed: string[];
  needs: string[];
  checkedAt: string | null;
};

export type Membership = { email: string; role: StudioRole };

export type StudioDB = {
  version: 1;
  brands: Brand[];
  programs: Program[];
  assets: Asset[];
  campaigns: Campaign[];
  deliverables: Deliverable[];
  tasks: Task[];
  calendar: CalendarEntry[];
  approvals: Approval[];
  comments: ReviewComment[];
  jobs: RenderJob[];
  audit: AuditEntry[];
  connectors: ConnectorStatus[];
  memberships: Membership[];
  spend: { generationCapUsd: number; adBudgetCapJod: number };
};
