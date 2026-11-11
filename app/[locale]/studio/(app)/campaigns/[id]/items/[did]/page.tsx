import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, formatDateTime, type Locale } from "@/lib/i18n/config";
import { Alert, Badge } from "@/components/ui/primitives";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Input, Textarea, Label } from "@/components/ui/form";
import { read } from "@/features/studio/store";
import { getStudioUser } from "@/features/studio/auth";
import { can } from "@/features/studio/permissions";
import { editContentAction, renderAction, reviewAction, scheduleAction, submitAction } from "@/features/studio/actions";
import { sd } from "@/features/studio/i18n";
import { currentVersion, validApproval, AI_AUTHOR } from "@/features/studio/service";
import { signedFileUrl } from "@/features/studio/files";
import { AutoRefresh } from "@/features/studio/auto-refresh";
import { Panel, StatusBadge, ModeBadge, ChannelChip, fmtDay, bi } from "@/features/studio/ui";
import { DEMO_USERS } from "@/features/studio/seed";
import { ArrowLeft, Download } from "lucide-react";

export default async function ItemPage({ params }: PageProps<"/[locale]/studio/campaigns/[id]/items/[did]">) {
  const { locale: l, id, did } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const t = sd(locale);
  const [db, user] = await Promise.all([read(), getStudioUser()]);
  const d = db.deliverables.find((x) => x.id === did && x.campaignId === id);
  if (!d || !user) notFound();
  const v = currentVersion(d);
  const approval = validApproval(db, d);
  const job = db.jobs.find((j) => j.deliverableId === d.id);
  const running = !!job && (job.status === "queued" || job.status === "running");
  const outputs = v.outputs.map((aid) => db.assets.find((a) => a.id === aid)).filter((a) => !!a);
  const who = (uid: string) => (uid === AI_AUTHOR ? "Studio AI" : DEMO_USERS.find((u) => u.id === uid)?.name ?? uid);
  const ownVersion = v.createdBy === user.id;
  const c = v.content;
  const canEdit = can(user.role, "edit_content") && d.status !== "published";

  return (
    <div className="space-y-6">
      <AutoRefresh active={running} />
      <Link href={`/${locale}/studio/campaigns/${id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-royal-600 hover:underline"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.item.back}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{t.kind[d.kind]} · {d.track === "paid" ? t.campaign.paid : t.campaign.organic}</p>
          <h1 className="text-2xl font-extrabold text-navy-900">{bi(d.title, locale)}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {d.channels.map((ch) => <ChannelChip key={ch} c={ch} />)}
            {d.scheduledFor && <span className="text-sm text-muted">{t.item.whenReady}: {fmtDay(d.scheduledFor, locale)}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral" data-testid="version-number">{t.item.version} {v.number}</Badge>
          <ModeBadge m={d.outputMode} t={t} />
          <StatusBadge s={d.status} t={t} />
        </div>
      </div>

      {!canEdit && !can(user.role, "approve") && <Alert tone="info">{t.item.readOnly}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <Panel title={t.item.outputs} action={can(user.role, "render") && !running ? (
            <ActionForm action={renderAction}><input type="hidden" name="deliverableId" value={d.id} /><SubmitButton size="sm" variant="secondary">{d.kind === "reel" ? t.item.renderReel : t.item.render}</SubmitButton></ActionForm>
          ) : undefined}>
            {running && <Alert tone="warning">{t.item.rendering}</Alert>}
            {job?.status === "failed" && <Alert tone="danger" title={t.item.renderFailed}>{job.error}</Alert>}
            {outputs.length === 0 && !running && <p className="text-sm text-muted">{t.item.noOutputs}</p>}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="outputs">
              {outputs.map((a) => (
                <figure key={a.id} className="space-y-1.5">
                  {a.mime.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={signedFileUrl(a.id)} alt={a.title} className="w-full rounded-xl bg-surface ring-1 ring-line" />
                  ) : a.mime === "video/mp4" ? (
                    <video src={signedFileUrl(a.id)} controls playsInline preload="metadata" className="w-full rounded-xl bg-black ring-1 ring-line" data-testid="reel-video" />
                  ) : (
                    <div className="grid aspect-square place-items-center rounded-xl bg-surface text-xs font-semibold text-muted ring-1 ring-line">.srt</div>
                  )}
                  <figcaption className="flex items-center justify-between gap-1 text-xs text-muted">
                    <span className="truncate">{a.title}</span>
                    <a href={signedFileUrl(a.id, 600, true)} aria-label={`Download ${a.title}`} className="text-royal-600"><Download className="size-4" aria-hidden /></a>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Panel>

          <Panel title={t.item.copy}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div dir="rtl" lang="ar" className="rounded-xl bg-surface p-4"><p className="font-bold text-navy-900">{c.headline.ar}</p><p className="mt-2 whitespace-pre-line text-sm text-muted">{c.body.ar}</p></div>
              <div dir="ltr" lang="en" className="rounded-xl bg-surface p-4"><p className="font-bold text-navy-900">{c.headline.en}</p><p className="mt-2 whitespace-pre-line text-sm text-muted">{c.body.en}</p></div>
            </div>
            {c.slides && (
              <>
                <h3 className="mb-2 mt-6 text-sm font-bold text-navy-900">{t.item.slides}</h3>
                <ol className="grid gap-2 sm:grid-cols-2">{c.slides.map((s, i) => <li key={i} className="rounded-xl ring-1 ring-line p-3 text-sm"><b>{i + 1}. {bi(s.title, locale)}</b><p className="text-muted">{bi(s.body, locale)}</p></li>)}</ol>
              </>
            )}
            {c.scenes && (
              <>
                <h3 className="mb-2 mt-6 text-sm font-bold text-navy-900">{t.item.scenes}</h3>
                <div className="overflow-x-auto"><table className="w-full text-start text-sm">
                  <thead className="text-xs text-subtle"><tr><th className="p-2 text-start">#</th><th className="p-2 text-start">{t.item.clip}</th><th className="p-2 text-start">{t.item.onScreen}</th><th className="p-2 text-start">{t.item.subtitle}</th></tr></thead>
                  <tbody>{c.scenes.map((s, i) => <tr key={i} className="border-t border-line align-top"><td className="p-2">{i + 1} · {s.seconds}{t.item.seconds}</td><td className="p-2 text-muted">{s.visual}<br /><span className="text-xs">{s.clipAssetId ?? "—"}</span></td><td className="p-2">{bi(s.onScreen, locale)}</td><td className="p-2 text-muted">{bi(s.subtitle, locale)}</td></tr>)}</tbody>
                </table></div>
              </>
            )}
            {c.ad && (
              <>
                <h3 className="mb-2 mt-6 text-sm font-bold text-navy-900">{t.item.ad}</h3>
                <dl className="grid gap-2 text-sm">
                  <div><dt className="font-semibold">{t.item.primaryText}</dt><dd className="text-muted">{bi(c.ad.primaryText, locale)}</dd></div>
                  <div><dt className="font-semibold">{t.item.headline}</dt><dd className="text-muted">{bi(c.ad.headline, locale)}</dd></div>
                  <div><dt className="font-semibold">{t.item.cta}</dt><dd className="text-muted">{bi(c.ad.cta, locale)}</dd></div>
                  <div><dt className="font-semibold">{t.item.audience}</dt><dd className="text-muted" dir="ltr">{c.ad.audience}</dd></div>
                </dl>
              </>
            )}
            <h3 className="mb-2 mt-6 text-sm font-bold text-navy-900">{t.item.captions}</h3>
            <div className="space-y-3">
              {c.channels.map((ch) => (
                <details key={ch.channel} className="rounded-xl ring-1 ring-line p-3">
                  <summary className="cursor-pointer"><ChannelChip c={ch.channel} /></summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
                    <p dir="rtl" className="whitespace-pre-line text-muted">{ch.caption.ar}<br /><span className="text-royal-600">{ch.hashtags.join(" ")}</span></p>
                    <p dir="ltr" className="whitespace-pre-line break-words text-muted">{ch.caption.en}</p>
                  </div>
                </details>
              ))}
            </div>
          </Panel>

          {canEdit && (
            <Panel title={t.item.edit}>
              <ActionForm action={editContentAction} key={v.id}>
                <input type="hidden" name="deliverableId" value={d.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Label htmlFor="headline_ar">{t.item.headline} (AR)</Label><Input id="headline_ar" name="headline_ar" dir="rtl" defaultValue={c.headline.ar} /></div>
                  <div><Label htmlFor="headline_en">{t.item.headline} (EN)</Label><Input id="headline_en" name="headline_en" dir="ltr" defaultValue={c.headline.en} /></div>
                  <div><Label htmlFor="body_ar">{t.item.copy} (AR)</Label><Textarea id="body_ar" name="body_ar" dir="rtl" rows={5} defaultValue={c.body.ar} /></div>
                  <div><Label htmlFor="body_en">{t.item.copy} (EN)</Label><Textarea id="body_en" name="body_en" dir="ltr" rows={5} defaultValue={c.body.en} /></div>
                  {c.channels.map((ch) => (
                    <div key={ch.channel} className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                      <div><Label htmlFor={`cap_${ch.channel}_ar`}>{t.item.captions}: {ch.channel} (AR)</Label><Textarea id={`cap_${ch.channel}_ar`} name={`cap_${ch.channel}_ar`} dir="rtl" rows={4} defaultValue={ch.caption.ar} /></div>
                      <div><Label htmlFor={`cap_${ch.channel}_en`}>{t.item.captions}: {ch.channel} (EN)</Label><Textarea id={`cap_${ch.channel}_en`} name={`cap_${ch.channel}_en`} dir="ltr" rows={4} defaultValue={ch.caption.en} /></div>
                    </div>
                  ))}
                  <div className="sm:col-span-2"><Label htmlFor="note">{t.item.note}</Label><Input id="note" name="note" /></div>
                </div>
                <div className="mt-4"><SubmitButton variant="secondary">{t.item.save}</SubmitButton></div>
              </ActionForm>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Panel title={t.item.reviews}>
            {can(user.role, "submit_review") && (d.status === "draft" || d.status === "changes_requested") && (
              <ActionForm action={submitAction} className="mb-4"><input type="hidden" name="deliverableId" value={d.id} /><SubmitButton>{t.item.submit}</SubmitButton></ActionForm>
            )}
            {can(user.role, "approve") && d.status === "in_review" && (
              <ActionForm action={reviewAction} className="space-y-3">
                <input type="hidden" name="deliverableId" value={d.id} />
                <input type="hidden" name="versionId" value={v.id} />
                <p className="text-xs text-muted">{t.item.approveBinds}</p>
                <p className="text-xs" dir="ltr">{t.item.hash}: <code>{v.hash.slice(0, 16)}</code></p>
                {ownVersion && <Alert tone="warning">{t.item.ownVersion}</Alert>}
                {d.track === "paid" && can(user.role, "manage_spend") && (
                  <div><Label htmlFor="budgetJod">{t.item.budget}</Label><Input id="budgetJod" name="budgetJod" type="number" min={0} max={db.spend.adBudgetCapJod} step="1" placeholder={`≤ ${db.spend.adBudgetCapJod}`} />
                    <p className="mt-1 text-xs text-muted">{t.item.budgetCap}: {db.spend.adBudgetCapJod} JOD</p></div>
                )}
                <div><Label htmlFor="comment">{t.item.commentLabel}</Label><Textarea id="comment" name="comment" rows={3} dir="auto" /></div>
                <div className="flex flex-wrap gap-2">
                  {!ownVersion && <SubmitButton name="decision" value="approved">{t.item.approve}</SubmitButton>}
                  <SubmitButton name="decision" value="changes_requested" variant="secondary">{t.item.requestChanges}</SubmitButton>
                </div>
              </ActionForm>
            )}
            {approval && can(user.role, "publish") && d.status === "approved" && (
              <ActionForm action={scheduleAction} className="mt-4 space-y-2">
                <input type="hidden" name="deliverableId" value={d.id} />
                <p className="text-xs text-muted">{t.item.scheduleLead}</p>
                <SubmitButton>{t.item.schedule}</SubmitButton>
              </ActionForm>
            )}
            <ul className="mt-5 space-y-3 text-sm">
              {db.comments.filter((x) => x.deliverableId === d.id).reverse().map((x) => (
                <li key={x.id} className="rounded-xl bg-surface p-3">
                  <p className="text-xs text-muted">{who(x.by)} · {formatDateTime(x.at, locale)} · {t.item.version} {d.versions.find((vv) => vv.id === x.versionId)?.number}</p>
                  <p className="font-semibold text-navy-900">{x.decision === "approved" ? t.status.approved : x.decision === "changes_requested" ? t.status.changes_requested : t.item.comment}</p>
                  {x.text && <p className="text-muted" dir="auto">{x.text}</p>}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={t.item.approvals}>
            <ul className="space-y-2 text-sm">
              {db.approvals.filter((a) => a.deliverableId === d.id).reverse().map((a) => (
                <li key={a.id} className="rounded-xl ring-1 ring-line p-3" data-testid="approval">
                  <p className="font-semibold text-navy-900">{t.item.version} {d.versions.find((vv) => vv.id === a.versionId)?.number} {a.revokedAt ? <Badge tone="danger">{t.item.revoked}</Badge> : <Badge tone="success">{t.status.approved}</Badge>}</p>
                  <p className="text-xs text-muted" dir="ltr">{a.versionHash.slice(0, 16)} · {a.channels.join(", ")} · {a.account}{a.budgetJod != null ? ` · ${a.budgetJod} JOD` : ""}</p>
                  <p className="text-xs text-muted">{who(a.approvedBy)} · {formatDateTime(a.approvedAt, locale)}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={t.item.versions}>
            <ol className="space-y-1.5 text-sm">
              {[...d.versions].reverse().map((vv) => (
                <li key={vv.id} className="flex justify-between gap-2"><span>{t.item.version} {vv.number}{vv.id === v.id ? ` (${t.item.current})` : ""} · <span className="text-muted">{vv.note}</span></span><span className="text-xs text-muted">{who(vv.createdBy)}</span></li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
