import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";

/** Sign-in and sign-up live on one page now; keep /register working for old links and emails. */
export default async function Register({ params }: PageProps<"/[locale]/register">) {
  const { locale: l } = await params;
  redirect(`/${isLocale(l) ? l : "en"}/login?mode=join`);
}
