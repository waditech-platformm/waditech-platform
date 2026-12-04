import Link from "next/link";
import type { Metadata } from "next";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { EmptyState, Badge } from "@/components/ui/primitives";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { read } from "@/features/studio/store";
import { sd } from "@/features/studio/i18n";
import { Panel, Stat, StatusBadge, ChannelChip, fmtDay, usd, bi } from "@/features/studio/ui";
import { signedFileUrl } from "@/features/studio/files";
import { validApproval } from "@/features/studio/service";
import { CHANNELS, type DeliverableStatus } from "@/features/studio/types";
import { Plus } from "lucide-react";

/** Calendar entries from yesterday to 15 days ahead. */
function upcoming<T extends { date: string }>(entries: T[]) {
  const now = Date.now();
  return entries.filter((e) => +new Date(e.date) >= now - 86400000 && +new Date(e.date) <= now + 15 * 86400000).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 14);
}

export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: false } };

export default async function StudioDashboard({ params, searchParams }: PageProps<"/[locale]/studio">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const t = sd(locale);
  const db = await read();
  const q = one("q").toLowerCase();
  const channel = one("channel");
  const status = one("status");
  const program = one("program");

  const campaigns = db.campaigns.filter((c) => {
    const items = db.deliverables.filter((d) => d.campaignId === c.id);
    if (q && !`${c.name.ar} ${c.name.en} ${c.request}`.toLowerCase().includes(q)) return false;
    if (channel && !c.channels.includes(channel as never)) return false;
    if (program && c.programId !== program) return false;
    if (status && !items.some((d) => d.status === status)) return false;
    return true;
  });
  const pending = db.deliverables.filter((d) => d.status === "in_review");
  const cal = upcoming(db.calendar);
  const tasks = db.tasks.filter((x) => !x.done).slice(0, 8);
  const recent = db.assets.filter((a) => a.kind === "export" && a.mime.startsWith("image/")).slice(-6).reverse();
  const genCost = db.campaigns.reduce((s, c) => s + c.generation.costUsd, 0);
  const adApproved = db.approvals.filter((a) => !a.revokedAt && a.budgetJod).reduce((s, a) => s + (a.budgetJod ?? 0), 0);
  const statuses: DeliverableStatus[] = ["draft", "in_review", "changes_requested", "approved", "scheduled"];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-navy-900">{t.nav.dashboard}</h1>
        <ButtonLink href={`/${locale}/studio/new`}><Plus className="size-4" aria-hidden />{t.dash.newRequest}</ButtonLink>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t.dash.campaigns} value={db.campaigns.length} />
        <Stat label={t.dash.pending} value={pending.length} />
        <Stat label={t.dash.genCost} value={usd(genCost)} hint={`cap ${usd(db.spend.generationCapUsd)}`} />
        <Stat label={t.dash.adBudget} value={`${adApproved} JOD`} hint={`cap ${db.spend.adBudgetCapJod} JOD`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title={t.dash.campaigns} className="lg:col-span-2">
          <form className="mb-4 grid gap-2 sm:grid-cols-5" role="search">
            <Input name="q" defaultValue={one("q")} placeholder={t.dash.search} aria-label={t.dash.search} className="sm:col-span-2" />
            <Select name="channel" defaultValue={channel} aria-label={t.campaign.channels}>
              <option value="">{t.dash.allChannels}</option>
              {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select name="status" defaultValue={status} aria-label={t.campaign.status}>
              <option value="">{t.dash.allStatuses}</option>
              {statuses.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
            </Select>
            <div className="flex gap-2">
              <Select name="program" defaultValue={program} aria-label={t.campaign.program}>
                <option value="">{t.dash.allPrograms}</option>
                {db.programs.map((p) => <option key={p.id} value={p.id}>{locale === "ar" ? p.nameAr : p.name}</option>)}
              </Select>
              <button className={buttonClass("secondary", "md")} type="submit">{t.dash.filter}</button>
            </div>
          </form>
          {campaigns.length === 0 ? (
            <EmptyState title={t.dash.emptyCampaigns} body={t.dash.emptyCampaignsBody} action={<ButtonLink href={`/${locale}/studio/new`}>{t.nav.new}</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {campaigns.map((c) => {
                const items = db.deliverables.filter((d) => d.campaignId === c.id);
                const ok = items.filter((d) => validApproval(db, d)).length;
                return (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link href={`/${locale}/studio/campaigns/${c.id}`} className="font-semibold text-navy-900 hover:text-royal-600">{bi(c.name, locale)}</Link>
                      <p className="text-xs text-muted">{fmtDay(c.startDate, locale)} → {fmtDay(c.endDate, locale)} · WadiTech Academy</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {c.channels.map((ch) => <ChannelChip key={ch} c={ch} />)}
                      <Badge tone={ok === items.length && ok > 0 ? "success" : "neutral"}>{ok}/{items.length} {t.dash.approved}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title={t.dash.pending}>
          {pending.length === 0 ? <p className="text-sm text-muted">{t.dash.nothingPending}</p> : (
            <ul className="space-y-2">
              {pending.map((d) => (
                <li key={d.id}><Link href={`/${locale}/studio/campaigns/${d.campaignId}/items/${d.id}`} className="flex items-center justify-between gap-2 rounded-xl p-2 text-sm hover:bg-surface">
                  <span className="font-medium text-navy-900">{bi(d.title, locale)}</span><StatusBadge s={d.status} t={t} /></Link></li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t.dash.calendar} className="lg:col-span-2">
          {cal.length === 0 ? <p className="text-sm text-muted">—</p> : (
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {cal.map((e, i) => {
                const d = db.deliverables.find((x) => x.id === e.deliverableId);
                return (
                  <li key={i} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-2.5 text-sm">
                    <span className="w-24 shrink-0 font-semibold text-royal-700">{fmtDay(e.date, locale)}</span>
                    <span className="min-w-0 flex-1 basis-40 truncate text-navy-900">{bi(e.note, locale)}</span>
                    <ChannelChip c={e.channel} />
                    {d && <StatusBadge s={d.status} t={t} />}
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel title={t.dash.integrations}>
          <ul className="space-y-2 text-sm">
            {db.connectors.map((c) => (
              <li key={c.channel} className="flex items-center justify-between gap-2">
                <span className="font-medium text-navy-900">{c.channel}</span>
                <Badge tone={c.mode === "connected" ? "success" : c.mode === "manual_package" ? "cyan" : "neutral"}>{t.connector[c.mode]}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">{t.dash.kpiNone}</p>
        </Panel>

        <Panel title={t.dash.tasks} className="lg:col-span-2">
          <ul className="divide-y divide-line text-sm">
            {tasks.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                <span className="text-navy-900">{bi(x.title, locale)}</span>
                <span className="flex items-center gap-2"><Badge>{t.roles[x.owner]}</Badge><span className="text-xs text-muted">{fmtDay(x.due, locale)}</span></span>
              </li>
            ))}
            {tasks.length === 0 && <li className="py-2 text-muted">—</li>}
          </ul>
        </Panel>

        <Panel title={t.dash.recentAssets}>
          {recent.length === 0 ? <p className="text-sm text-muted">—</p> : (
            <div className="grid grid-cols-3 gap-2">
              {recent.map((a) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={a.id} src={signedFileUrl(a.id)} alt={a.title} className="aspect-[4/5] w-full rounded-lg object-cover ring-1 ring-line" />
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
