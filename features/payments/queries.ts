import "server-only";
import { createClient } from "@/lib/supabase/server";

export type PaymentMethod = "cliq" | "bank_transfer" | "cash" | "wallet";
export type PaymentSettings = {
  cliq_enabled: boolean; cliq_alias: string | null; cliq_name: string | null;
  bank_enabled: boolean; bank_name: string | null; account_name: string | null; iban: string | null;
  cash_enabled: boolean; cash_note_en: string | null; cash_note_ar: string | null;
  wallet_enabled: boolean; wallet_details_en: string | null; wallet_details_ar: string | null;
  instructions_en: string | null; instructions_ar: string | null;
};

export async function getPaymentSettings(): Promise<PaymentSettings | null> {
  const s = await createClient();
  const { data } = await s.from("payment_settings").select("*").maybeSingle();
  return (data as PaymentSettings | null) ?? null;
}

/** Methods a family can actually use: switched on AND with the details they need filled in. */
export function availableMethods(s: PaymentSettings | null): PaymentMethod[] {
  if (!s) return [];
  const m: PaymentMethod[] = [];
  if (s.cliq_enabled && s.cliq_alias) m.push("cliq");
  if (s.bank_enabled && s.iban) m.push("bank_transfer");
  if (s.wallet_enabled && (s.wallet_details_en || s.wallet_details_ar)) m.push("wallet");
  if (s.cash_enabled) m.push("cash");
  return m;
}
