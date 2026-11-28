import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Circle, Clock, ShieldCheck } from "lucide-react";
import { isLocale, pick, formatMoney, formatDateTime, type Locale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n/dictionary";
import { requireViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { Alert, Badge, Card, Container } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { CheckoutPanel } from "@/features/payments/checkout-panel";
import { applyDiscountAction } from "@/features/payments/actions";
import { availableMethods, getPaymentSettings, type PaymentMethod, type PaymentSettings } from "@/features/payments/queries";
import { CopyValue, TicketForm } from "@/features/payments/ticket-form";

type Order = {
  id: string; order_number: string; subtotal: number; discount_amount: number; total: number; currency: string; status: string;
  discount_code: string | null; enrollment_id: string; provider: string; payment_method: PaymentMethod | null; payer_reference: string | null;
  submitted_at: string | null; review_note: string | null; courses: { slug: string; title_en: string; title_ar: string };
};

export default async function Checkout({ params, searchParams }: PageProps<"/[locale]/checkout/[orderId]">) {
  const { locale: l, orderId } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const d = getDict(locale);
  const c = d.checkout;
  await requireViewer(locale, undefined, `/${locale}/checkout/${orderId}`);
  const result = (await searchParams).result;
  const { data } = await (await createClient()).from("orders").select("id, order_number, subtotal, discount_amount, total, currency, status, discount_code, enrollment_id, provider, payment_method, payer_reference, submitted_at, review_note, courses(slug, title_en, title_ar)").eq("id", orderId).maybeSingle();
  if (!data) notFound();
  const o = data as unknown as Order;
  const m = (n: number) => formatMoney(Number(n), o.currency, locale);
  // Payment tickets are the default; card checkout only when a card provider is configured (or for tests).
  const ticketMode = env().PAYMENTS_PROVIDER === "manual" || o.provider === "manual";
  const settings = ticketMode ? await getPaymentSettings() : null;
  const methods = availableMethods(settings);
  const rejected = o.status === "pending" && !o.submitted_at && !!o.review_note;
  const step = o.status === "paid" ? 3 : o.submitted_at ? 2 : 1;

  return (
    <Container className="max-w-5xl py-10">
      <h1 className="text-3xl font-extrabold text-navy-900">{ticketMode ? c.ticketTitle : c.title}</h1>
      <p className="mt-1 font-latin text-sm text-subtle" dir="ltr">{ticketMode ? c.ticketNumber : c.order} {o.order_number}</p>
      {!ticketMode && result === "success" && o.status === "paid" && <Alert tone="success" className="mt-6">{c.success}</Alert>}
      {!ticketMode && result === "failed" && o.status !== "paid" && <Alert tone="danger" className="mt-6">{c.failed}</Alert>}
      {!ticketMode && result === "pending" && <Alert tone="info" className="mt-6">{c.pendingVerify}</Alert>}

      {ticketMode && (
        <ol className="mt-6 grid gap-2 sm:grid-cols-3" aria-label={c.ticketTitle}>
          {[c.stepAwaiting, c.stepReview, c.stepConfirmed].map((label, i) => {
            const n = i + 1; const done = step > n || (n === 3 && step === 3); const current = step === n && n !== 3;
            return (
              <li key={label} aria-current={current ? "step" : undefined}
                className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1", done ? "bg-success-bg text-success ring-success/20" : current ? "bg-royal-50 text-navy-900 ring-royal-500" : "text-subtle ring-line")}>
                {done ? <CheckCircle2 className="size-4 shrink-0" aria-hidden /> : current ? <Clock className="size-4 shrink-0" aria-hidden /> : <Circle className="size-4 shrink-0" aria-hidden />}
                {label}
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-bold text-navy-900">{c.summary}</h2>
            <p className="mt-3 text-lg font-semibold">{pick(o.courses, "title", locale)}</p>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between"><dt>{c.subtotal}</dt><dd>{m(o.subtotal)}</dd></div>
              {Number(o.discount_amount) > 0 && <div className="flex justify-between text-success"><dt>{c.discount} ({o.discount_code})</dt><dd>−{m(o.discount_amount)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><dt>{c.total}</dt><dd>{m(o.total)}</dd></div>
            </dl>
            {o.status === "pending" && !o.submitted_at && (
              <ActionForm action={applyDiscountAction} className="mt-5 flex gap-2">
                <input type="hidden" name="enrollment_id" value={o.enrollment_id} />
                <label htmlFor="code" className="sr-only">{c.discountCode}</label>
                <Input id="code" name="code" placeholder={c.discountCode} dir="ltr" className="font-latin uppercase" />
                <SubmitButton variant="secondary">{c.apply}</SubmitButton>
              </ActionForm>
            )}
          </Card>

          {ticketMode && o.status === "pending" && !o.submitted_at && (
            <Card className="p-6">
              <h2 className="font-bold text-navy-900">{c.howToPay}</h2>
              <p className="mt-1 text-sm text-muted">{c.howToPayBody}</p>
              {methods.length === 0 ? (
                <Alert tone="info" className="mt-4">{c.notConfigured} <Link href={`/${locale}/contact?topic=enrollment`} className="font-semibold underline">{d.nav.contact}</Link></Alert>
              ) : (
                <PayOptions settings={settings!} methods={methods} locale={locale} ticket={o.order_number} />
              )}
            </Card>
          )}
        </div>

        <Card className="h-fit p-6">
          {o.status === "paid" ? (
            <div className="space-y-3">
              <Alert tone="success">{ticketMode ? c.confirmed : c.success}</Alert>
              <ButtonLink href={`/${locale}/learn/${o.courses.slug}`} className="w-full">{d.programs.continue}</ButtonLink>
            </div>
          ) : o.status !== "pending" ? (
            <Badge tone="neutral" className="text-sm">{d.enums.order[o.status as keyof typeof d.enums.order]}</Badge>
          ) : !ticketMode ? (
            <>
              <p className="mb-4 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-5 text-success" aria-hidden />{c.hyperpayNote}</p>
              <CheckoutPanel orderId={o.id} />
            </>
          ) : o.submitted_at ? (
            <div className="space-y-3">
              <Alert tone="info">{c.underReview}</Alert>
              {o.payment_method && (
                <p className="text-sm text-muted">{c.sentAs.replace("{method}", c.methods[o.payment_method]).replace("{ref}", o.payer_reference ?? "-")}</p>
              )}
              <p className="text-xs text-subtle">{formatDateTime(o.submitted_at, locale)}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {rejected && <Alert tone="danger" title={c.rejectedTitle}>{c.rejectedBody}<br /><span className="font-semibold">{o.review_note}</span></Alert>}
              <h2 className="font-bold text-navy-900">{c.tellUs}</h2>
              {methods.length > 0 ? <TicketForm orderId={o.id} methods={methods} /> : <p className="text-sm text-muted">{c.notConfigured}</p>}
            </div>
          )}
        </Card>
      </div>
    </Container>
  );
}

/** Where to send the money, per enabled method, with copy buttons for the long values. */
function PayOptions({ settings: s, methods, locale, ticket }: { settings: PaymentSettings; methods: PaymentMethod[]; locale: Locale; ticket: string }) {
  const c = getDict(locale).checkout;
  const row = (label: string, value: string | null, copy = false) => value ? (
    <div className="flex flex-wrap items-center justify-between gap-2 py-1.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex items-center gap-2 font-latin text-sm font-semibold text-navy-900" dir="ltr">{value}{copy && <CopyValue value={value} />}</dd>
    </div>
  ) : null;
  const local = (en: string | null, ar: string | null) => (locale === "ar" ? ar || en : en || ar);
  return (
    <div className="mt-4 space-y-3">
      {methods.map((m) => (
        <section key={m} className="rounded-xl bg-surface p-4 ring-1 ring-line">
          <h3 className="text-sm font-bold text-navy-900">{c.methods[m]}</h3>
          <dl className="mt-1 divide-y divide-line">
            {m === "cliq" && <>{row(c.cliqAlias, s.cliq_alias, true)}{row(c.cliqName, s.cliq_name)}</>}
            {m === "bank_transfer" && <>{row(c.bankName, s.bank_name)}{row(c.accountName, s.account_name)}{row(c.iban, s.iban, true)}</>}
          </dl>
          {m === "wallet" && <p className="mt-1 whitespace-pre-line text-sm text-navy-900">{local(s.wallet_details_en, s.wallet_details_ar)}</p>}
          {m === "cash" && <p className="mt-1 text-sm text-navy-900">{local(s.cash_note_en, s.cash_note_ar) || c.cashDefault}</p>}
          {m !== "cash" && <p className="mt-2 text-xs text-subtle">{c.useTicketNumber} <span className="font-latin font-semibold" dir="ltr">{ticket}</span></p>}
        </section>
      ))}
      {local(s.instructions_en, s.instructions_ar) && <p className="whitespace-pre-line text-sm text-muted">{local(s.instructions_en, s.instructions_ar)}</p>}
    </div>
  );
}
