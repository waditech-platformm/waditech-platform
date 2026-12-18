import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n/dictionary";
import { AuthShell } from "@/components/layout/auth-shell";
import { Alert } from "@/components/ui/primitives";
import { LoginForm, RegisterForm } from "@/features/identity/ui/forms";
import { AccountTabs } from "@/features/identity/ui/account-tabs";
import { getViewer } from "@/lib/auth/session";
import { homePath, safeNext } from "@/lib/auth/roles";

export async function generateMetadata({ params }: PageProps<"/[locale]/login">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "en").auth.accountTitle, robots: { index: false } };
}

/** The one place to sign in or join. /register redirects here with ?mode=join. */
export default async function Account({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale: l } = await params; const locale = isLocale(l) ? l : "en"; const d = getDict(locale);
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  const viewer = await getViewer();
  if (viewer && viewer.profile.account_status === "active") redirect(next || `/${locale}${homePath(viewer.roles)}`);
  const err = sp.error === "link" ? d.auth.invalidLink : sp.error === "suspended" ? d.auth.suspended : null;
  if (/^\/(ar|en)\/admin(?:[/?#]|$)/.test(next)) {
    const ar = locale === "ar";
    return (
      <AuthShell title={ar ? "دخول الإدارة" : "Administration sign-in"}
        subtitle={ar ? "استخدم حسابك الإداري الحالي. إنشاء حساب طالب أو ولي أمر لا يمنح صلاحية الإدارة." : "Use your existing staff account. Student and parent registration does not grant admin access."}>
        {err && <Alert tone="danger" className="mb-4">{err}</Alert>}
        <LoginForm next={next} />
        <a className="mt-6 block text-center text-sm font-semibold text-royal-600" href={`/${locale}/login`}>{ar ? "دخول الطلاب وأولياء الأمور" : "Student and parent sign-in"}</a>
      </AuthShell>
    );
  }
  const mode = sp.mode === "join" ? "join" : "signin";
  return (
    <AuthShell title={d.auth.accountTitle} subtitle={d.auth.accountSubtitle}>
      {err && <Alert tone="danger" className="mb-4">{err}</Alert>}
      <AccountTabs
        initial={mode}
        labels={{ signin: d.auth.tabSignIn, join: d.auth.tabJoin, group: d.auth.accountTitle }}
        signin={<LoginForm next={next || undefined} />}
        join={<RegisterForm />}
      />
    </AuthShell>
  );
}
