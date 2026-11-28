"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/action-form";
import { Input, Label, Textarea } from "@/components/ui/form";
import { submitTicketAction } from "./tickets";
import type { PaymentMethod } from "./queries";

/** "I've paid": the family picks how they paid and gives the reference. */
export function TicketForm({ orderId, methods }: { orderId: string; methods: PaymentMethod[] }) {
  const { dict: d } = useI18n();
  const c = d.checkout;
  const [method, setMethod] = useState<PaymentMethod>(methods[0]);
  const cash = method === "cash";
  return (
    <ActionForm action={submitTicketAction} className="space-y-4">
      <input type="hidden" name="order_id" value={orderId} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy-900">{c.method}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {methods.map((m) => (
            <label key={m} className="flex cursor-pointer items-center gap-2 rounded-xl p-3 text-sm font-semibold ring-1 ring-line has-[:checked]:bg-royal-50 has-[:checked]:ring-royal-500">
              <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="accent-royal-600" />
              {c.methods[m]}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="ticket-reference">{cash ? c.cashReference : c.reference}</Label>
        <Input id="ticket-reference" name="reference" dir="ltr" required={!cash} maxLength={80} autoComplete="off" className="font-latin" aria-describedby="ticket-reference-hint" />
        <p id="ticket-reference-hint" className="mt-1 text-xs text-subtle">{c.referenceHint}</p>
        <FieldError name="reference" />
      </div>
      <div>
        <Label htmlFor="ticket-note">{c.note}</Label>
        <Textarea id="ticket-note" name="note" maxLength={500} className="min-h-20" />
      </div>
      <SubmitButton size="lg" className="w-full" pendingLabel={c.submitting}>{c.submit}</SubmitButton>
    </ActionForm>
  );
}

/** Copy an alias / IBAN with one tap (they are long and easy to mistype). */
export function CopyValue({ value }: { value: string }) {
  const { dict: d } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked: value stays visible */ } }}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-royal-600 ring-1 ring-line hover:bg-royal-50"
      aria-label={`${d.checkout.copy} ${value}`}
    >
      {done ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{done ? d.checkout.copied : d.checkout.copy}
    </button>
  );
}
