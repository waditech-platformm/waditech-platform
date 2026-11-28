import { formatDateTime, formatMoney, pick } from "@/lib/i18n/config";
import { Alert, Badge, Table, Td } from "@/components/ui/primitives";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Input, Select } from "@/components/ui/form";
import { AdminTitle, adminPage, toneFor } from "@/features/admin/page-kit";
import * as A from "@/features/admin/actions";
import * as T from "@/features/payments/tickets";
import { getPaymentSettings } from "@/features/payments/queries";
import { AreaField, CheckField, TextField } from "@/features/admin/fields";

const ST = ["pending", "paid", "failed", "cancelled", "refunded", "partially_refunded"] as const;
type Order = { id: string; order_number: string; total: number; currency: string; status: string; provider: string; is_sandbox: boolean; payment_method: string | null; payer_reference: string | null; payer_note: string | null; submitted_at: string | null; paid_at: string | null; created_at: string; courses: { title_en: string; title_ar: string } | null; profiles: { full_name: string } | null };
type Tx = { id: string; order_id: string; provider: string; type: string; provider_reference: string | null; amount: number; currency: string; status: string; result_code: string | null; is_sandbox: boolean; created_at: string };

export default async function AdminPayments({ params, searchParams }: PageProps<"/[locale]/admin/payments">) {
  const { locale, d, supabase } = await adminPage(params);
  const a = d.admin;
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (ST as readonly string[]).includes(sp.status) ? sp.status : null;
  let q = supabase.from("orders").select("id, order_number, total, currency, status, provider, is_sandbox, payment_method, payer_reference, payer_note, submitted_at, paid_at, created_at, courses(title_en, title_ar), profiles:student_id(full_name)").order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  const [{ data: orders }, { data: txs }, { data: queue }, settings] = await Promise.all([
    q,
    supabase.from("payment_transactions").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("orders").select("id, order_number, total, currency, status, provider, is_sandbox, payment_method, payer_reference, payer_note, submitted_at, paid_at, created_at, courses(title_en, title_ar), profiles:student_id(full_name)").eq("status", "pending").not("submitted_at", "is", null).order("submitted_at"),
    getPaymentSettings(),
  ]);
  const tickets = (queue ?? []) as unknown as Order[];
  const c = d.checkout;
  const method = (m: string | null) => (m && m in c.methods ? c.methods[m as keyof typeof c.methods] : m ?? "-");
  const money = (o: Order) => formatMoney(Number(o.total), o.currency, locale);
  const rows = (orders ?? []) as unknown as Order[];
  return (
    <div className="space-y-6">
      <AdminTitle title={a.payments} />
      <Alert tone="info">{a.paymentsNote}</Alert>

      {/* Payment tickets waiting for staff: confirm only after the money has arrived */}
      <section aria-labelledby="tickets" className="space-y-3">
        <h2 id="tickets" className="flex items-center gap-2 text-lg font-bold">{a.ticketsTitle}<Badge tone={tickets.length ? "warning" : "neutral"}>{tickets.length}</Badge></h2>
        {tickets.length === 0 ? <p className="text-sm text-muted">{a.ticketsEmpty}</p> : (
          <ul className="space-y-3">
            {tickets.map((t) => (
              <li key={t.id} className="rounded-2xl bg-paper p-4 ring-1 ring-line">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{t.profiles?.full_name ?? "-"} <span className="font-normal text-muted">({t.courses ? pick(t.courses, "title", locale) : "-"})</span></p>
                    <p className="font-latin text-xs text-subtle" dir="ltr">{t.order_number}, {t.submitted_at ? formatDateTime(t.submitted_at, locale) : ""}</p>
                  </div>
                  <p className="font-latin text-lg font-extrabold" dir="ltr">{money(t)}</p>
                </div>
                <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div><dt className="inline text-muted">{c.method} </dt><dd className="inline font-semibold">{method(t.payment_method)}</dd></div>
                  <div><dt className="inline text-muted">{c.reference}: </dt><dd className="inline font-latin font-semibold" dir="ltr">{t.payer_reference ?? "-"}</dd></div>
                  {t.payer_note && <div className="sm:col-span-2"><dt className="inline text-muted">{c.note}: </dt><dd className="inline" dir="auto">{t.payer_note}</dd></div>}
                </dl>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <ActionForm action={T.confirmTicketAction} confirmText={a.confirmPaid + ": " + money(t) + "?"}>
                    <input type="hidden" name="order_id" value={t.id} />
                    <SubmitButton size="sm">{a.confirmPaid}</SubmitButton>
                  </ActionForm>
                  <ActionForm action={T.rejectTicketAction} className="flex flex-1 flex-wrap items-end gap-2">
                    <input type="hidden" name="order_id" value={t.id} />
                    <div className="min-w-56 flex-1"><label htmlFor={"r-" + t.id} className="sr-only">{a.rejectReason}</label><Input id={"r-" + t.id} name="note" placeholder={a.rejectPlaceholder} className="h-9" /></div>
                    <SubmitButton size="sm" variant="secondary">{a.rejectTicket}</SubmitButton>
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <form className="flex gap-2">
        <Select name="status" defaultValue={status ?? ""} className="w-56" aria-label={a.filterStatus}><option value="">{d.common.all}</option>{ST.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
        <SubmitButton variant="secondary">{d.common.filter}</SubmitButton>
      </form>
      <Table head={["#", d.common.name, d.nav.programs, a.amount, d.common.status, d.common.actions]}>
        {rows.map((o) => (
          <tr key={o.id}>
            <Td className="font-latin text-xs" dir="ltr">{o.order_number}<div className="text-subtle">{formatDateTime(o.created_at, locale)}</div></Td>
            <Td className="font-semibold">{o.profiles?.full_name ?? "-"}</Td>
            <Td>{o.courses ? pick(o.courses, "title", locale) : "-"}</Td>
            <Td className="font-latin" dir="ltr">{formatMoney(Number(o.total), o.currency, locale)}{o.is_sandbox && o.provider === "sandbox" && <Badge tone="warning" className="ms-2">{a.sandboxOrder}</Badge>}</Td>
            <Td><Badge tone={toneFor(o.status)}>{o.status}</Badge><div className="text-xs text-subtle">{o.provider === "manual" ? method(o.payment_method) : o.provider}</div></Td>
            <Td>
              {o.status === "pending" && !o.submitted_at && (
                <ActionForm action={T.confirmTicketAction} confirmText={a.markCashPaid + ": " + money(o) + "?"}>
                  <input type="hidden" name="order_id" value={o.id} />
                  <SubmitButton size="sm" variant="secondary">{a.markCashPaid}</SubmitButton>
                </ActionForm>
              )}
              {o.status === "paid" && (
                <ActionForm action={A.refundOrderAction} confirmText={`${a.refund}?`} className="flex flex-wrap gap-1">
                  <input type="hidden" name="id" value={o.id} />
                  <Input name="amount" type="number" step="0.001" defaultValue={Number(o.total)} aria-label={a.amount} className="h-9 w-28" />
                  <Input name="reference" placeholder={a.reference} aria-label={a.reference} className="h-9 w-32" />
                  <SubmitButton size="sm" variant="secondary">{a.refund}</SubmitButton>
                </ActionForm>
              )}
            </Td>
          </tr>
        ))}
      </Table>
      <section aria-labelledby="pay-settings" className="space-y-3 rounded-2xl bg-paper p-5 ring-1 ring-line">
        <h2 id="pay-settings" className="text-lg font-bold">{a.paySettingsTitle}</h2>
        <p className="text-sm text-muted">{a.paySettingsHint}</p>
        <ActionForm action={T.savePaymentSettingsAction} className="grid gap-5 md:grid-cols-2">
          <fieldset className="space-y-3 rounded-xl p-4 ring-1 ring-line">
            <legend className="px-1 font-semibold">{c.methods.cliq}</legend>
            <CheckField name="cliq_enabled" label={a.offerMethod} defaultChecked={settings?.cliq_enabled ?? true} />
            <TextField name="cliq_alias" label={c.cliqAlias} dir="ltr" defaultValue={settings?.cliq_alias} />
            <TextField name="cliq_name" label={c.cliqName} defaultValue={settings?.cliq_name} />
          </fieldset>
          <fieldset className="space-y-3 rounded-xl p-4 ring-1 ring-line">
            <legend className="px-1 font-semibold">{c.methods.bank_transfer}</legend>
            <CheckField name="bank_enabled" label={a.offerMethod} defaultChecked={settings?.bank_enabled ?? true} />
            <TextField name="bank_name" label={c.bankName} defaultValue={settings?.bank_name} />
            <TextField name="account_name" label={c.accountName} defaultValue={settings?.account_name} />
            <TextField name="iban" label={c.iban} dir="ltr" defaultValue={settings?.iban} placeholder="JO71CBJO0000000000001234567890" />
          </fieldset>
          <fieldset className="space-y-3 rounded-xl p-4 ring-1 ring-line">
            <legend className="px-1 font-semibold">{c.methods.wallet}</legend>
            <CheckField name="wallet_enabled" label={a.offerMethod} defaultChecked={settings?.wallet_enabled ?? true} />
            <AreaField name="wallet_details_en" label={a.walletDetails + " (EN)"} dir="ltr" rows={2} defaultValue={settings?.wallet_details_en} />
            <AreaField name="wallet_details_ar" label={a.walletDetails + " (AR)"} dir="rtl" rows={2} defaultValue={settings?.wallet_details_ar} />
          </fieldset>
          <fieldset className="space-y-3 rounded-xl p-4 ring-1 ring-line">
            <legend className="px-1 font-semibold">{c.methods.cash}</legend>
            <CheckField name="cash_enabled" label={a.offerMethod} defaultChecked={settings?.cash_enabled ?? true} />
            <AreaField name="cash_note_en" label={a.cashNote + " (EN)"} dir="ltr" rows={2} defaultValue={settings?.cash_note_en} />
            <AreaField name="cash_note_ar" label={a.cashNote + " (AR)"} dir="rtl" rows={2} defaultValue={settings?.cash_note_ar} />
          </fieldset>
          <AreaField name="instructions_en" label={a.extraInstructions + " (EN)"} dir="ltr" rows={3} defaultValue={settings?.instructions_en} />
          <AreaField name="instructions_ar" label={a.extraInstructions + " (AR)"} dir="rtl" rows={3} defaultValue={settings?.instructions_ar} />
          <div className="md:col-span-2"><SubmitButton pendingLabel={d.common.saving}>{a.saveSettings}</SubmitButton></div>
        </ActionForm>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{a.transactions}</h2>
        <Table head={[a.time, a.provider, a.reference, a.amount, d.common.status]}>
          {((txs ?? []) as Tx[]).map((t) => (
            <tr key={t.id}>
              <Td className="text-xs">{formatDateTime(t.created_at, locale)}</Td>
              <Td className="text-xs">{t.provider} · {t.type}{t.is_sandbox ? " · sandbox" : ""}</Td>
              <Td className="font-latin text-xs" dir="ltr">{t.provider_reference ?? "-"}<div className="text-subtle">{t.result_code}</div></Td>
              <Td className="font-latin" dir="ltr">{formatMoney(Number(t.amount), t.currency, locale)}</Td>
              <Td><Badge tone={toneFor(t.status)}>{t.status}</Badge></Td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
