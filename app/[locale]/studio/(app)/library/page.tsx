import { isLocale, formatDateTime, type Locale } from "@/lib/i18n/config";
import { Badge } from "@/components/ui/primitives";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Input, Select, Label } from "@/components/ui/form";
import { read } from "@/features/studio/store";
import { getStudioUser } from "@/features/studio/auth";
import { can } from "@/features/studio/permissions";
import { capsAction, consentAction } from "@/features/studio/actions";
import { sd } from "@/features/studio/i18n";
import { signedFileUrl } from "@/features/studio/files";
import { Panel, ConsentBadge, bi } from "@/features/studio/ui";

export default async function Library({ params }: PageProps<"/[locale]/studio/library">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const t = sd(locale);
  const [db, user] = await Promise.all([read(), getStudioUser()]);
  const brand = db.brands[0]!;
  const library = db.assets.filter((a) => a.kind !== "export" && a.kind !== "subtitle");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-navy-900">{t.nav.library}</h1>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title={`${t.library.brand} — ${locale === "ar" ? brand.nameAr : brand.name}`} className="lg:col-span-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/brand/logo-original-480.png" alt="WadiTech Academy logo" width={240} height={160} className="mb-4 rounded-xl bg-white" />
          <h3 className="text-sm font-bold text-navy-900">{t.library.colors}</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {brand.colors.map((c) => (
              <li key={c.hex + c.name} className="flex items-center gap-2 text-xs"><span className="size-8 shrink-0 rounded-lg ring-1 ring-line" style={{ background: c.hex }} /><span><b>{c.name}</b> <span dir="ltr">{c.hex}</span><br /><span className="text-muted">{c.role}</span></span></li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-bold text-navy-900">{t.library.fonts}</h3>
          <p className="text-sm text-muted">{brand.fonts.map((f) => `${f.family} — ${f.usage}`).join(" · ")}</p>
          <h3 className="mt-5 text-sm font-bold text-navy-900">{t.library.voice}</h3>
          <p className="text-sm text-muted">{bi(brand.voice, locale)}</p>
          <h3 className="mt-5 text-sm font-bold text-navy-900">{t.library.descriptions}</h3>
          <ul className="text-sm text-muted">{brand.approvedDescriptions.map((d, i) => <li key={i}>{bi(d, locale)}</li>)}</ul>
        </Panel>

        <Panel title={t.library.spend}>
          {can(user?.role, "manage_spend") ? (
            <ActionForm action={capsAction} className="space-y-3">
              <div><Label htmlFor="generationCapUsd">{t.library.genCap}</Label><Input id="generationCapUsd" name="generationCapUsd" type="number" min={0} step="0.5" defaultValue={db.spend.generationCapUsd} /></div>
              <div><Label htmlFor="adBudgetCapJod">{t.library.adCap}</Label><Input id="adBudgetCapJod" name="adBudgetCapJod" type="number" min={0} step="1" defaultValue={db.spend.adBudgetCapJod} /></div>
              <SubmitButton>{t.library.saveCaps}</SubmitButton>
            </ActionForm>
          ) : (
            <p className="text-sm text-muted">{t.library.genCap}: ${db.spend.generationCapUsd} · {t.library.adCap}: {db.spend.adBudgetCapJod} JOD</p>
          )}
        </Panel>

        <Panel title={t.library.programs} className="lg:col-span-3">
          {db.programs.map((p) => (
            <div key={p.id}>
              <p className="font-semibold text-navy-900">{locale === "ar" ? p.nameAr : p.name}</p>
              <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {p.facts.map((f, i) => (
                  <li key={i} className="rounded-xl bg-surface p-3"><b>{bi(f.label, locale)}:</b> {bi(f.value, locale)} {f.verify && <Badge tone="warning">{t.library.verify}</Badge>}<br /><span className="text-xs text-muted">{t.library.source}: {f.source}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </Panel>

        <Panel title={t.library.assets} className="lg:col-span-3">
          <p className="mb-4 text-sm text-muted">{t.library.consentNote}</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {library.map((a) => (
              <li key={a.id} className="flex gap-3 rounded-xl p-3 ring-1 ring-line">
                {a.mime.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={signedFileUrl(a.id)} alt="" loading="lazy" decoding="async" className="size-16 shrink-0 rounded-lg bg-surface object-contain" />
                ) : <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-surface text-xs font-bold text-muted">{a.kind}</div>}
                <div className="min-w-0 text-xs">
                  <p className="truncate text-sm font-semibold text-navy-900">{a.title}</p>
                  <p className="text-muted">{t.library.rights}: {a.rights}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {a.showsStudents && <Badge tone="blue">{t.library.students}</Badge>}
                    <ConsentBadge c={a.consent} t={t} />
                  </div>
                  {a.showsStudents && can(user?.role, "approve_consent") && (
                    <ActionForm action={consentAction} className="mt-2 flex gap-1.5">
                      <input type="hidden" name="assetId" value={a.id} />
                      <Select name="consent" defaultValue={a.consent} className="h-8 py-0 text-xs" aria-label={t.library.consent}>
                        {(["granted", "pending", "denied"] as const).map((c) => <option key={c} value={c}>{t.consent[c]}</option>)}
                      </Select>
                      <SubmitButton size="sm" variant="secondary">{t.library.setConsent}</SubmitButton>
                    </ActionForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t.library.connectors} className="lg:col-span-2">
          <ul className="space-y-3 text-sm">
            {db.connectors.map((c) => (
              <li key={c.channel} className="rounded-xl p-3 ring-1 ring-line">
                <p className="flex items-center justify-between gap-2"><b>{c.channel}</b><Badge tone={c.mode === "connected" ? "success" : c.mode === "manual_package" ? "cyan" : "neutral"}>{t.connector[c.mode]}</Badge></p>
                {c.account && <p className="text-xs text-muted" dir="ltr">{c.account}</p>}
                <p className="mt-1 text-xs"><b>{t.library.allowed}:</b> {c.allowed.join(" · ")}</p>
                <p className="text-xs text-muted"><b>{t.library.needs}:</b> {c.needs.join(" · ")}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t.library.members}>
          <ul className="space-y-1 text-sm">
            {db.memberships.map((m) => <li key={m.email} className="flex justify-between gap-2"><span className="truncate" dir="ltr">{m.email}</span><Badge>{t.roles[m.role]}</Badge></li>)}
          </ul>
        </Panel>

        <Panel title={t.library.audit} className="lg:col-span-3">
          <ul className="space-y-1 text-xs">
            {db.audit.slice(0, 40).map((a) => <li key={a.id} className="flex gap-3"><span className="w-40 shrink-0 text-muted">{formatDateTime(a.at, locale)}</span><b className="w-44 shrink-0">{a.action}</b><span className="truncate text-muted" dir="ltr">{a.by} → {a.target}</span></li>)}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
