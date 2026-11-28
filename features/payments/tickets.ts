"use server";
/**
 * Payment tickets (migration 0012). The family says how they paid; only an admin can confirm,
 * which activates the enrollment. Every rule is enforced again in the database functions.
 */
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError, fdOptional, fdString, formLocale, zodErrors, type ActionResult } from "@/lib/actions";
import { getDict } from "@/lib/i18n/dictionary";

const uuid = z.string().uuid();
const METHODS = ["cliq", "bank_transfer", "cash", "wallet"] as const;

export async function submitTicketAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const locale = formLocale(fd);
  const d = getDict(locale);
  const parsed = z.object({
    order_id: uuid,
    method: z.enum(METHODS),
    reference: z.string().trim().max(80, "max").nullable(),
    note: z.string().trim().max(500, "max").nullable(),
  }).safeParse({ order_id: fdString(fd, "order_id"), method: fdString(fd, "method"), reference: fdOptional(fd, "reference"), note: fdOptional(fd, "note") });
  if (!parsed.success) return { ok: false, fieldErrors: zodErrors(parsed.error, locale) };
  if (parsed.data.method !== "cash" && (!parsed.data.reference || parsed.data.reference.length < 3)) {
    return { ok: false, fieldErrors: { reference: d.validation.required } };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_payment_ticket", {
    p_order: parsed.data.order_id, p_method: parsed.data.method, p_reference: parsed.data.reference ?? "", p_note: parsed.data.note,
  });
  if (error) return { ok: false, error: dbError(error, locale) };
  revalidatePath(`/${locale}/checkout/${parsed.data.order_id}`);
  return { ok: true, message: d.checkout.submitted };
}

export async function confirmTicketAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const locale = formLocale(fd);
  const id = uuid.safeParse(fdString(fd, "order_id"));
  if (!id.success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_confirm_payment_ticket", { p_order: id.data, p_note: fdOptional(fd, "note") });
  if (error) return { ok: false, error: dbError(error, locale) };
  revalidatePath(`/${locale}/admin/payments`);
  return { ok: true, message: getDict(locale).common.saved };
}

export async function rejectTicketAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const locale = formLocale(fd);
  const d = getDict(locale);
  const id = uuid.safeParse(fdString(fd, "order_id"));
  const note = fdString(fd, "note").trim();
  if (!id.success) return { ok: false };
  if (note.length < 3) return { ok: false, fieldErrors: { note: d.validation.required } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_reject_payment_ticket", { p_order: id.data, p_note: note.slice(0, 500) });
  if (error) return { ok: false, error: dbError(error, locale) };
  revalidatePath(`/${locale}/admin/payments`);
  return { ok: true, message: d.common.saved };
}

const opt = (max: number) => z.string().trim().max(max, "max").nullable();
export async function savePaymentSettingsAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const locale = formLocale(fd);
  const on = (k: string) => fd.get(k) === "on";
  const iban = fdOptional(fd, "iban")?.replace(/\s+/g, "").toUpperCase() ?? null;
  const parsed = z.object({
    cliq_alias: opt(60), cliq_name: opt(120), bank_name: opt(120), account_name: opt(120),
    iban: z.string().regex(/^[A-Z]{2}[0-9A-Z]{10,32}$/, "iban").nullable(),
    cash_note_en: opt(300), cash_note_ar: opt(300), wallet_details_en: opt(300), wallet_details_ar: opt(300),
    instructions_en: opt(600), instructions_ar: opt(600),
  }).safeParse({
    ...Object.fromEntries(["cliq_alias", "cliq_name", "bank_name", "account_name", "cash_note_en", "cash_note_ar", "wallet_details_en", "wallet_details_ar", "instructions_en", "instructions_ar"].map((k) => [k, fdOptional(fd, k)])),
    iban,
  });
  if (!parsed.success) return { ok: false, fieldErrors: zodErrors(parsed.error, locale) };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("payment_settings").update({
    ...parsed.data,
    cliq_enabled: on("cliq_enabled"), bank_enabled: on("bank_enabled"), cash_enabled: on("cash_enabled"), wallet_enabled: on("wallet_enabled"),
    updated_by: u.user?.id ?? null,
  }).eq("id", true);
  if (error) return { ok: false, error: dbError(error, locale) };
  revalidatePath(`/${locale}/admin/payments`);
  return { ok: true, message: getDict(locale).common.saved };
}
