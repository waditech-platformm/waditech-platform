import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { Container, Card, Alert } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { getStudioUser, demoLoginEnabled } from "@/features/studio/auth";
import { demoSignIn } from "@/features/studio/actions";
import { DEMO_USERS } from "@/features/studio/seed";
import { sd } from "@/features/studio/i18n";
import { getViewer } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: false } };

export default async function StudioLogin({ params }: PageProps<"/[locale]/studio/login">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const t = sd(locale);
  if (await getStudioUser()) redirect(`/${locale}/studio`);
  const viewer = await getViewer().catch(() => null);
  return (
    <Container className="max-w-2xl py-12">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal-600">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-navy-900">{t.login.title}</h1>
      <p className="mt-2 text-muted">{t.login.lead}</p>
      {viewer && <Alert tone="warning" className="mt-6">{t.login.noAccess}</Alert>}
      <Card className="mt-8 p-6">
        <Link href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/studio`)}`} className={buttonClass("primary", "md", "w-full")}>{t.login.platform}</Link>
      </Card>
      {demoLoginEnabled() && (
        <Card className="mt-6 p-6">
          <h2 className="font-bold text-navy-900">{t.login.demo}</h2>
          <p className="mt-1 text-sm text-muted">{t.login.demoNote}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {DEMO_USERS.map((u) => (
              <form key={u.id} action={demoSignIn}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="userId" value={u.id} />
                <button type="submit" data-testid={`demo-${u.role}`} className={buttonClass("secondary", "md", "w-full justify-between")}>
                  <span>{t.login.as} {t.roles[u.role]}</span><span className="text-xs text-subtle" dir="auto">{u.name}</span>
                </button>
              </form>
            ))}
          </div>
        </Card>
      )}
    </Container>
  );
}
