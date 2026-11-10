import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { Alert, Badge } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { read } from "@/features/studio/store";
import { getStudioUser } from "@/features/studio/auth";
import { can } from "@/features/studio/permissions";
import { renderAction, taskAction } from "@/features/studio/actions";
import { sd } from "@/features/studio/i18n";
import { validApproval } from "@/features/studio/service";
import { AutoRefresh } from "@/features/studio/auto-refresh";
import { Panel, StatusBadge, ModeBadge, ChannelChip, fmtDay, usd, bi } from "@/features/studio/ui";
import { Download, Check } from "lucide-react";

export default async function CampaignPage({ params }: PageProps<"/[locale]/studio/campaigns/[id]">) {
  const { locale: l, id } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const t = sd(locale);
  const [db, user] = await Promise.all([read(), getStudioUser()]);
  const c = db.campaigns.find((x) => x.id === id);
  if (!c) notFound();
  const items = db.deliverables.filter((d) => d.campaignId === c.id);
  const approvedCount = items.filter((d) => validApproval(db, d)).length;
  const running = db.jobs.some((j) => items.some((d) => d.id === j.deliverableId) && (j.status === "queued" || j.status === "running"));
  const created = db.audit.find((a) => a.action === "campaign.create" && a.target === c.id);
  const parsed = created?.detail.parsed as { durationDays: number; counts: Record<string, number>; channels: string[] } | undefined;
  const tasks = db.tasks.filter((x) => x.campaignId === c.id);
  const cal = db.calendar.filter((e) => e.deliverableId && items.some((d) => d.id === e.deliverableId)).sort((a, b) => a.date.localeCompare(b.date));
  const program = db.programs.find((p) => p.id === c.programId);
  const adBudget = db.approvals.filter((a) => !a.revokedAt && a.budgetJod && items.some((d) => d.id === a.deliverableId)).reduce((s, a) => s + (a.budgetJod ?? 0), 0);
  const b = c.brief;

  return (
    <div className="space-y-6">
      <AutoRefresh active={running} />
      <div>
        <p className="text-sm text-muted">{program ? (locale === "ar" ? program.nameAr : program.name) : "WadiTech Academy"}</p>
        <h1 className="text-2xl font-extrabold text-navy-900" data-testid="campaign-title">{bi(c.name, locale)}</h1>
        <p className="mt-1 text-sm text-muted">{t.campaign.period}: {fmtDay(c.startDate, locale)} → {fmtDay(c.endDate, locale)}</p>
      </div>

      {parsed && (
        <Alert tone="info" title={t.campaign.parsed}>
          <span data-testid="parsed-summary">
            {parsed.durationDays} {locale === "ar" ? "يومًا" : "days"} · {Object.entries(parsed.counts).filter(([, n]) => n > 0).map(([k, n]) => `${n} × ${t.kind[k as keyof typeof t.kind]}`).join(" · ")} · {parsed.channels.join(", ")}
          </span>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title={t.campaign.deliverables} className="lg:col-span-2">
          <ul className="divide-y divide-line">
            {items.map((d) => {
              const job = db.jobs.find((j) => j.deliverableId === d.id);
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid="deliverable-row">
                  <div className="min-w-0">
                    <Link href={`/${locale}/studio/campaigns/${c.id}/items/${d.id}`} className="font-semibold text-navy-900 hover:text-royal-600">{bi(d.title, locale)}</Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone={d.track === "paid" ? "warning" : "cyan"}>{d.track === "paid" ? t.campaign.paid : t.campaign.organic}</Badge>
                      {d.channels.map((ch) => <ChannelChip key={ch} c={ch} />)}
                      {d.scheduledFor && <span className="text-xs text-muted">{fmtDay(d.scheduledFor, locale)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <ModeBadge m={d.outputMode} t={t} />
                    <StatusBadge s={d.status} t={t} />
                    {job && (job.status === "queued" || job.status === "running") && <Badge tone="warning">{t.item.rendering}</Badge>}
                    {can(user?.role, "render") && d.outputMode === "text_draft" && !(job && (job.status === "queued" || job.status === "running")) && (
                      <ActionForm action={renderAction}>
                        <input type="hidden" name="deliverableId" value={d.id} />
                        <SubmitButton size="sm" variant="secondary">{d.kind === "reel" ? t.item.renderReel : t.item.render}</SubmitButton>
                      </ActionForm>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="min-w-0 space-y-6">
          <Panel title={t.campaign.pack}>
            <p className="text-sm text-muted">{t.campaign.packLead}</p>
            <p className="mt-3 text-sm font-semibold text-navy-900">{approvedCount}/{items.length} {t.dash.approved}</p>
            {!can(user?.role, "publish") ? <Alert tone="info" className="mt-3">{t.campaign.packNoPermission}</Alert>
              : approvedCount === 0 ? <Alert tone="warning" className="mt-3">{t.campaign.packNone}</Alert>
              : <a href={`/api/studio/campaigns/${c.id}/pack`} className={buttonClass("primary", "md", "mt-4 w-full")} data-testid="download-pack"><Download className="size-4" aria-hidden />{t.campaign.download}</a>}
          </Panel>
          <Panel title={t.campaign.cost}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-muted">{t.campaign.provider}</dt><dd className="font-medium">{c.generation.provider} · {c.generation.model}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">{t.campaign.tokens}</dt><dd>{c.generation.inputTokens + c.generation.outputTokens}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">{t.campaign.generation}</dt><dd className="font-semibold">{usd(c.generation.costUsd)}</dd></div>
              <div className="flex justify-between gap-2 border-t border-line pt-2"><dt className="text-muted">{t.campaign.adSpend}</dt><dd className="font-semibold">{adBudget ? `${adBudget} JOD` : t.campaign.notApproved}</dd></div>
            </dl>
          </Panel>
        </div>

        <Panel title={t.campaign.brief} className="lg:col-span-2">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-navy-900">{t.campaign.objective}</dt><dd className="mt-1 text-muted">{bi(b.objective, locale)}</dd></div>
            <div><dt className="font-semibold text-navy-900">{t.campaign.audience}</dt><dd className="mt-1 text-muted">{bi(b.audience, locale)}</dd></div>
            <div><dt className="font-semibold text-navy-900">{t.campaign.offer}</dt><dd className="mt-1 text-muted">{bi(b.offer, locale)}</dd></div>
            <div><dt className="font-semibold text-navy-900">{t.campaign.budget}</dt><dd className="mt-1 text-muted">{b.proposedBudgetJod ? `${b.proposedBudgetJod} JOD — ` : ""}{bi(b.budgetNote, locale)}</dd></div>
            <div><dt className="font-semibold text-navy-900">{t.campaign.messages}</dt><dd className="mt-1"><ul className="list-disc ps-5 text-muted">{b.keyMessages.map((m, i) => <li key={i}>{bi(m, locale)}</li>)}</ul></dd></div>
            <div><dt className="font-semibold text-navy-900">{t.campaign.landing}</dt><dd className="mt-1 break-all text-muted" dir="ltr">{b.landingUrl}<br />utm_campaign={b.utmBase.campaign}</dd></div>
            <div className="sm:col-span-2"><dt className="font-semibold text-navy-900">{t.campaign.openQuestions}</dt><dd className="mt-1"><ul className="list-disc ps-5 text-warning">{b.openQuestions.map((m, i) => <li key={i}>{bi(m, locale)}</li>)}</ul></dd></div>
            <div className="sm:col-span-2"><dt className="font-semibold text-navy-900">{t.campaign.request}</dt><dd className="mt-1 rounded-xl bg-surface p-3 text-muted" dir="auto">{c.request}</dd></div>
          </dl>
        </Panel>

        <Panel title={t.campaign.calendar}>
          <ol className="space-y-1.5 text-sm">
            {cal.map((e, i) => (
              <li key={i} className="flex items-center gap-2"><span className="w-24 shrink-0 font-semibold text-royal-700">{fmtDay(e.date, locale)}</span><ChannelChip c={e.channel} /><span className="truncate text-muted">{bi(e.note, locale)}</span></li>
            ))}
          </ol>
        </Panel>

        <Panel title={t.campaign.tasks} className="lg:col-span-3">
          <ul className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
            {tasks.map((x) => (
              <li key={x.id} className="flex items-center gap-2 py-1">
                <form action={taskAction}>
                  <input type="hidden" name="taskId" value={x.id} /><input type="hidden" name="done" value={x.done ? "0" : "1"} />
                  <button type="submit" disabled={!can(user?.role, "edit_content")} aria-label={bi(x.title, locale)} className={`grid size-5 place-items-center rounded-md ring-1 ${x.done ? "bg-success text-white ring-success" : "ring-line"}`}>{x.done && <Check className="size-3.5" aria-hidden />}</button>
                </form>
                <span className={x.done ? "text-subtle line-through" : "text-navy-900"}>{bi(x.title, locale)}</span>
                <Badge className="ms-auto">{t.roles[x.owner]}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
