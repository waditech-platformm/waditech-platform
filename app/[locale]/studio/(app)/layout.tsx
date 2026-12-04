import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { Container, Badge } from "@/components/ui/primitives";
import { PortalNav } from "@/components/layout/portal-nav";
import { getStudioUser } from "@/features/studio/auth";
import { studioSignOut } from "@/features/studio/actions";
import { sd } from "@/features/studio/i18n";

export default async function StudioLayout({ children, params }: LayoutProps<"/[locale]/studio">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const user = await getStudioUser();
  if (!user) redirect(`/${locale}/studio/login`);
  const t = sd(locale);
  const a = (s: string) => `/${locale}/studio${s}`;
  return (
    <div className="bg-surface/60 min-h-dvh">
      <div className="border-b border-line bg-paper">
        <Container className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal-600">{t.eyebrow}</p>
              <p className="text-xl font-extrabold text-navy-900">{t.title}</p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted">{t.signedInAs} <b className="text-navy-900" dir="auto">{user.name}</b></span>
              <Badge tone="blue" data-testid="studio-role">{t.roles[user.role]}</Badge>
              {user.source === "demo" && <Badge tone="warning">demo</Badge>}
              <form action={studioSignOut}><input type="hidden" name="locale" value={locale} /><button className="text-sm font-semibold text-royal-600 hover:underline" type="submit">{t.nav.signOut}</button></form>
            </div>
          </div>
          <PortalNav items={[{ href: a(""), label: t.nav.dashboard, exact: true }, { href: a("/new"), label: t.nav.new }, { href: a("/library"), label: t.nav.library }]} />
        </Container>
      </div>
      <Container className="py-8">{children}</Container>
    </div>
  );
}
