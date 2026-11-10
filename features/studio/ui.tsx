import { Badge, Card, type Tone } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatDate, type Locale } from "@/lib/i18n/config";
import type { StudioDict } from "./i18n";
import type { Channel, ConsentStatus, DeliverableStatus, OutputMode } from "./types";
import { Camera, Globe, Briefcase } from "lucide-react";

export const statusTone: Record<DeliverableStatus, Tone> = {
  draft: "neutral", in_review: "warning", changes_requested: "danger", approved: "success", scheduled: "blue", published: "dark",
};
export function StatusBadge({ s, t }: { s: DeliverableStatus; t: StudioDict }) {
  return <Badge tone={statusTone[s]} data-status={s}>{t.status[s]}</Badge>;
}
export function ModeBadge({ m, t }: { m: OutputMode; t: StudioDict }) {
  return <Badge tone={m === "text_draft" ? "neutral" : m === "design_exported" ? "cyan" : "blue"} data-mode={m}>{t.mode[m]}</Badge>;
}
export function ConsentBadge({ c, t }: { c: ConsentStatus; t: StudioDict }) {
  return <Badge tone={c === "granted" ? "success" : c === "pending" ? "warning" : c === "denied" ? "danger" : "neutral"}>{t.consent[c]}</Badge>;
}
const chIcon = { instagram: Camera, facebook: Globe, linkedin: Briefcase } as const;
const chName = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn" } as const;
export function ChannelChip({ c }: { c: Channel }) {
  const I = chIcon[c];
  return <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-line"><I className="size-3" aria-hidden />{chName[c]}</span>;
}
export function Panel({ title, action, children, className, id }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <Card className={cn("min-w-0 p-5 sm:p-6", className)} id={id}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-navy-900">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}
export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-subtle">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}
export const fmtDay = (iso: string, locale: Locale) => formatDate(iso, locale, { weekday: "short", day: "numeric", month: "short" });
export const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;
/** Bilingual pick: the UI language first. */
export const bi = (v: { ar: string; en: string }, l: Locale) => v[l];
