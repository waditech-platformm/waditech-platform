import type { Metadata } from "next";
import Link from "next/link";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n/dictionary";
import { Container, EmptyState, PageHeader } from "@/components/ui/primitives";
import { Input, Select, Label } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { ProgramFinder } from "@/components/program-finder";
import { CourseCard } from "@/components/cards";
import { listCourses } from "@/features/catalog/queries";
import { courseStats } from "@/features/community/queries";

const CATS = ["robotics", "ai", "programming", "cybersecurity", "electronics", "embedded", "iot", "drones", "3d_printing", "stem"] as const;
const AGES = ["", ...Array.from({length: 13}, (_, i) => String(i + 6))];

export async function generateMetadata({ params }: PageProps<"/[locale]/programs">): Promise<Metadata> {
  const { locale } = await params; const d = getDict(isLocale(locale) ? locale : "en");
  return { title: d.programs.title, description: d.programs.subtitle, alternates: { canonical: `/${locale}/programs`, languages: { en: "/en/programs", ar: "/ar/programs" } } };
}

export default async function Programs({ params, searchParams }: PageProps<"/[locale]/programs">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const d = getDict(locale);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const f = { category: one("category"), level: one("level"), mode: one("mode"), availability: one("availability"), age: Number(one("age")) || undefined, grade: Number(one("grade")) || undefined, q: one("q") };
  const safe = {
    category: (CATS as readonly string[]).includes(f.category) ? f.category : undefined,
    level: ["beginner", "intermediate", "advanced"].includes(f.level) ? f.level : undefined,
    mode: ["in_person", "online", "hybrid"].includes(f.mode) ? f.mode : undefined,
    availability: ["open", "waitlist", "closed", "coming_soon"].includes(f.availability) ? f.availability : undefined,
    age: f.age && f.age >= 4 && f.age <= 99 ? f.age : undefined,
    grade: f.grade && f.grade >= 1 && f.grade <= 12 ? f.grade : undefined,
    q: f.q.slice(0, 60) || undefined,
  };
  const [result, stats] = await Promise.all([listCourses(safe).catch(() => null), courseStats().catch(() => null)]);
  const courses = result ?? [];
  const ar = locale === "ar";
  const active = Object.values(safe).some(Boolean);
  return (
    <>
      <PageHeader title={d.programs.title} subtitle={d.programs.subtitle} />
      <Container className="py-8">
        {!active && <ProgramFinder locale={locale} />}
        <section id="course-catalog" className="scroll-mt-28" aria-labelledby="course-catalog-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="course-catalog-title" className="text-xl font-bold text-navy-900 sm:text-2xl">{ar ? "الدورات المنشورة" : "Published courses"}</h2>
          {active && <Link className="text-sm font-semibold text-royal-600 hover:underline" href={`/${locale}/programs#academy-paths`}>{ar ? "استكشف جميع المسارات" : "Explore all paths"}</Link>}
        </div>
        <form method="get" action={`/${locale}/programs#course-catalog`} className="grid gap-4 rounded-2xl bg-paper p-5 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_auto] lg:items-end" role="search">
          <div><Label htmlFor="q">{d.common.search}</Label><Input id="q" name="q" type="search" maxLength={60} defaultValue={safe.q} placeholder={d.common.search} /></div>
          <div><Label htmlFor="category">{d.programs.category}</Label>
            <Select id="category" name="category" defaultValue={safe.category ?? ""}><option value="">{d.common.all}</option>{CATS.map((c) => <option key={c} value={c}>{d.enums.category[c]}</option>)}</Select></div>
          <div><Label htmlFor="age">{d.programs.ageGroup}</Label>
            <Select id="age" name="age" defaultValue={safe.age ? String(safe.age) : ""}>{AGES.map((v) => <option key={v} value={v}>{v ? `${v} ${d.common.years}` : d.common.all}</option>)}</Select></div>
          <Button type="submit" className="h-11">{ar ? "بحث" : "Search"}</Button>
          <details className="col-span-full" open={Boolean(safe.grade || safe.level || safe.mode || safe.availability)}>
            <summary className="cursor-pointer py-2 text-sm font-semibold text-royal-600">{ar ? "خيارات إضافية: الصف والمستوى وطريقة الدراسة والتسجيل" : "More filters: grade, level, format and availability"}</summary>
            <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><Label htmlFor="grade">{d.community.grade}</Label>
            <Select id="grade" name="grade" defaultValue={safe.grade ? String(safe.grade) : ""}><option value="">{d.common.all}</option>{Array.from({ length: 12 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>{d.community.gradeN.replace("{n}", String(g))}</option>)}</Select></div>
          <div><Label htmlFor="level">{d.programs.level}</Label>
            <Select id="level" name="level" defaultValue={safe.level ?? ""}><option value="">{d.common.all}</option>{(["beginner", "intermediate", "advanced"] as const).map((v) => <option key={v} value={v}>{d.enums.level[v]}</option>)}</Select></div>
          <div><Label htmlFor="mode">{d.programs.mode}</Label>
            <Select id="mode" name="mode" defaultValue={safe.mode ?? ""}><option value="">{d.common.all}</option>{(["in_person", "online", "hybrid"] as const).map((v) => <option key={v} value={v}>{d.enums.mode[v]}</option>)}</Select></div>
          <div><Label htmlFor="availability">{d.programs.availability}</Label>
            <Select id="availability" name="availability" defaultValue={safe.availability ?? ""}><option value="">{d.common.all}</option>{(["open", "waitlist", "closed", "coming_soon"] as const).map((v) => <option key={v} value={v}>{d.enums.availability[v]}</option>)}</Select></div>
            </div>
            <Button type="submit" variant="secondary" className="mt-4">{d.common.filter}</Button>
          </details>
        </form>
        {result === null ? <div className="mt-6 rounded-xl bg-surface p-5" role="alert">
          <p>{ar ? "تعذّر تحميل الدورات الآن. جرّب مجددًا أو استفسر من الأكاديمية." : "Courses could not load. Try again or contact the academy."}</p>
          <Link href={`/${locale}/contact?topic=enrollment`} className="mt-3 inline-block font-semibold text-royal-600">{d.nav.contact}</Link>
        </div> : <>
        <div className="mt-6 flex items-center justify-between text-sm text-muted">
          <p aria-live="polite"><span className="font-bold text-navy-900">{courses.length}</span> {d.programs.results}</p>
          {active && <Link href={`/${locale}/programs#course-catalog`} className="font-semibold text-royal-600">{d.common.clearFilters}</Link>}
        </div>
        <div className="wt-stagger mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{courses.map((c) => <CourseCard key={c.id} c={c} locale={locale} d={d} stats={stats?.get(c.id)} />)}</div>
        {courses.length === 0 && (active
          ? <EmptyState title={d.programs.noResults} action={<Link href={`/${locale}/programs#course-catalog`} className="font-semibold text-royal-600">{d.common.clearFilters}</Link>} />
          : <EmptyState title={d.programs.comingSoonTitle} body={d.programs.comingSoonBody} action={<Link href={`/${locale}/contact?topic=enrollment`} className="font-semibold text-royal-600">{d.nav.contact}</Link>} />)}
        </>}
        </section>
      </Container>
    </>
  );
}

