"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formLocale, type ActionResult } from "@/lib/actions";
import { getStudioUser, demoLoginEnabled, demoSessionValue, STUDIO_COOKIE } from "./auth";
import { DEMO_USERS } from "./seed";
import { StudioForbidden } from "./permissions";
import * as svc from "./service";
import { sd, type StudioDict } from "./i18n";
import type { Channel } from "./types";

type Done = keyof StudioDict["done"];

async function run(fd: FormData, fn: (user: NonNullable<Awaited<ReturnType<typeof getStudioUser>>>) => Promise<unknown>, done: Done, data?: (r: unknown) => Record<string, unknown>): Promise<ActionResult> {
  const t = sd(formLocale(fd));
  const user = await getStudioUser();
  if (!user) return { ok: false, error: t.errors.forbidden };
  try {
    const r = await fn(user);
    return { ok: true, message: t.done[done], data: data?.(r) };
  } catch (e) {
    if (e instanceof StudioForbidden) return { ok: false, error: t.errors.forbidden };
    if (e instanceof svc.StudioError) return { ok: false, error: (t.errors as Record<string, string>)[e.code] ?? t.errors.generic };
    console.error("[studio]", e);
    return { ok: false, error: t.errors.generic };
  }
}

// textareas submit CRLF; normalise so unchanged text compares equal
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").replace(/\r\n?/g, "\n").trim();

export async function createCampaignAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const locale = formLocale(fd);
  return run(fd, (u) => svc.createCampaignFromRequest(u, str(fd, "request")), "created", (r) => ({ redirect: `/${locale}/studio/campaigns/${(r as { id: string }).id}` }));
}

export async function editContentAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const captions: Partial<Record<Channel, { ar: string; en: string }>> = {};
  for (const c of ["instagram", "facebook", "linkedin"] as Channel[]) {
    if (fd.has(`cap_${c}_ar`)) captions[c] = { ar: str(fd, `cap_${c}_ar`).slice(0, 2200), en: str(fd, `cap_${c}_en`).slice(0, 2200) };
  }
  return run(fd, (u) => svc.editContent(u, str(fd, "deliverableId"), {
    headline: { ar: str(fd, "headline_ar").slice(0, 200), en: str(fd, "headline_en").slice(0, 200) },
    body: { ar: str(fd, "body_ar").slice(0, 2000), en: str(fd, "body_en").slice(0, 2000) },
    captions,
  }, str(fd, "note").slice(0, 200)), "saved");
}

export async function submitAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(fd, (u) => svc.submitForReview(u, str(fd, "deliverableId")), "submitted");
}

const Decision = z.enum(["approved", "changes_requested", "comment"]);
export async function reviewAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const decision = Decision.catch("comment").parse(str(fd, "decision"));
  const budgetRaw = str(fd, "budgetJod");
  const budget = budgetRaw === "" ? null : Number(budgetRaw);
  return run(fd, (u) => svc.reviewDecision(u, str(fd, "deliverableId"), {
    decision, versionId: str(fd, "versionId"), comment: str(fd, "comment"), budgetJod: Number.isFinite(budget) ? budget : null,
  }), decision === "approved" ? "approved" : decision === "changes_requested" ? "changes" : "commented");
}

export async function scheduleAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(fd, (u) => svc.schedulePublish(u, str(fd, "deliverableId")), "scheduled");
}

export async function renderAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(fd, (u) => svc.startRender(u, str(fd, "deliverableId")), "render");
}

export async function capsAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(fd, (u) => svc.setSpendCaps(u, { generationCapUsd: Number(str(fd, "generationCapUsd")), adBudgetCapJod: Number(str(fd, "adBudgetCapJod")) }), "caps");
}

const Consent = z.enum(["granted", "pending", "denied", "not_required"]);
export async function consentAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(fd, (u) => svc.setConsent(u, str(fd, "assetId"), Consent.parse(str(fd, "consent"))), "consent");
}

export async function taskAction(fd: FormData) {
  const u = await getStudioUser();
  if (!u) return;
  await svc.completeTask(u, str(fd, "taskId"), str(fd, "done") === "1").catch(() => undefined);
}

/** Development-only demo sign-in (refused in production). */
export async function demoSignIn(fd: FormData) {
  const locale = formLocale(fd);
  if (!demoLoginEnabled()) redirect(`/${locale}/studio/login`);
  const u = DEMO_USERS.find((d) => d.id === str(fd, "userId"));
  if (!u) redirect(`/${locale}/studio/login`);
  (await cookies()).set(STUDIO_COOKIE, demoSessionValue(u.id), { httpOnly: true, sameSite: "lax", secure: process.env.APP_ENV === "production", path: "/", maxAge: 60 * 60 * 8 });
  redirect(`/${locale}/studio`);
}

export async function studioSignOut(fd: FormData) {
  (await cookies()).delete(STUDIO_COOKIE);
  redirect(`/${formLocale(fd)}/studio/login`);
}
