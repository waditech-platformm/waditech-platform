import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, FlaskConical, QrCode, School, Users, Wrench } from "lucide-react";
import { isLocale, pick, type Locale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n/dictionary";
import { Container } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { listCourses } from "@/features/catalog/queries";
import { listCompetitions, listLabs, listMedia } from "@/features/content/queries";
import { HeroBackdrop, type BackdropSlide } from "@/components/hero-backdrop";
import { LabReel, type ReelItem } from "@/components/lab-reel";
import { publicReviews } from "@/features/community/queries";
import { Star } from "lucide-react";
import { CircuitField } from "@/components/circuit-field";
import { BrandLogo } from "@/components/brand-logo";

/** Product names of lab providers (brand names, same in both languages). */
const PROVIDERS: Record<string, string> = { wokwi: "Wokwi", python_online: "Python", tinkercad: "Tinkercad", scratch: "Scratch", internal: "WadiTech" };

const nfFor = (l: Locale) => new Intl.NumberFormat(l === "ar" ? "ar-JO" : "en-JO");

/** Eyebrow + headline + optional link, used by every section so the page keeps one rhythm. */
function SectionHead({ eyebrow, title, href, link, dark }: { eyebrow: string; title: string; href?: string; link?: string; dark?: boolean }) {
  return (
    <div className="wt-reveal mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <p className={`text-sm font-semibold ${dark ? "text-cyan-300" : "text-royal-600"}`}>{eyebrow}</p>
        <h2 className={`mt-3 text-3xl font-bold tracking-tight text-balance sm:text-[2.6rem] sm:leading-[1.12] rtl:leading-[1.45] ${dark ? "text-white" : "text-navy-900"}`}>{title}</h2>
      </div>
      {href && link && (
        <Link href={href} className={`group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline ${dark ? "text-cyan-300" : "text-royal-600"}`}>
          {link}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "en";
  const d = getDict(locale);
  const h = d.home;
  const nf = nfFor(locale);
  const ar = locale === "ar";
  const paths = "/programs#academy-paths";
  const p = (s: string) => `/${locale}${s}`;
  const [courses, labs, comps, photos, testimonials] = await Promise.all([listCourses(), listLabs(), listCompetitions(4), listMedia({ kind: "image", limit: 6 }), publicReviews(null, 3)]);

  // Real facts only, computed from published data.
  const cats = d.enums.category as Record<string, string>;
  const descs = h.trackDesc as Record<string, string>;
  const byTrack = new Map<string, typeof courses>();
  for (const c of courses) byTrack.set(c.category, [...(byTrack.get(c.category) ?? []), c]);
  const tracks = [...byTrack.entries()].sort((a, b) => b[1].length - a[1].length);
  const ages = courses.flatMap((c) => [c.age_min, c.age_max]).filter((n): n is number => typeof n === "number");
  const facts = [
    tracks.length ? { v: nf.format(tracks.length), k: h.factTracks } : null,
    ages.length ? { v: `${nf.format(Math.min(...ages))}–${nf.format(Math.max(...ages))}`, k: h.factAges } : null,
    labs.length ? { v: nf.format(labs.length), k: h.factLabs } : null,
  ].filter(Boolean) as { v: string; k: string }[];

  const alt = (m: { alt_en: string | null; alt_ar: string | null }) => pick(m, "alt", locale) || "";
  // Hero background: lab and project photos with no identifiable students (public/media/hero).
  // kb = start offset of the slow Ken Burns drift, so each photo moves differently.
  const hp = h.heroPhotos;
  const heroPhotos = [
    { src: "/media/hero/lab-room-1600.webp", label: hp.labRoom, kb: ["-2%", "-1%"] },
    { src: "/media/hero/drone-blue-1600.webp", label: hp.droneBlue, kb: ["2%", "1%"] },
    { src: "/media/hero/code-screen-1600.webp", label: hp.codeScreen, kb: ["-1%", "2%"] },
    { src: "/media/hero/drone-build-1600.webp", label: hp.droneBuild, kb: ["1.5%", "-1.5%"] },
    { src: "/media/hero/soldering-1600.webp", label: hp.soldering, kb: ["-2%", "1%"] },
    { src: "/media/hero/workbench-1600.webp", label: hp.workbench, kb: ["2%", "-1%"] },
  ] satisfies BackdropSlide[];
  // Lab reel: 6-second muted clips (public/media/reel) mixed with lab photos. Projects and hands, no student faces.
  const rl = h.reel;
  const clip = (name: keyof typeof rl): ReelItem => ({ kind: "video", src: `/media/reel/${name}.mp4`, poster: `/media/reel/${name}.jpg`, label: rl[name] });
  const still = (src: string, label: string): ReelItem => ({ kind: "image", src, label });
  const reelRows: [ReelItem[], ReelItem[]] = [
    [clip("robot"), still("/media/hero/drone-build-1600.webp", hp.droneBuild), clip("sumo-arena"), clip("robotic-hand"), still("/media/hero/soldering-1600.webp", hp.soldering), clip("line-track"), clip("gesture-ai")],
    [clip("robot-arm"), still("/media/hero/code-screen-1600.webp", hp.codeScreen), clip("robot-dog"), clip("lcd-build"), still("/media/hero/drone-blue-1600.webp", hp.droneBlue), clip("breadboard"), still("/media/hero/workbench-1600.webp", hp.workbench)],
  ];
  // These are WadiTech's own equipment photos and video posters, never sample courses.
  const shortcuts = [
    { href: "/programs", label: ar ? "ابحث عن دورة" : "Find a course", detail: ar ? "للطلاب وأولياء الأمور" : "Students & families", src: "/media/hero/workbench-1600.webp" },
    { href: "/labs", label: ar ? "جرّب مختبرًا" : "Try a virtual lab", detail: ar ? "تجارب تفاعلية" : "Interactive experiments", src: "/media/hero/code-screen-1600.webp" },
    { href: "/schools", label: ar ? "خطّط لبرنامج مدرسي" : "Plan a school program", detail: ar ? "للمدارس والمعلمين" : "Schools & teachers", src: "/media/hero/lab-room-1600.webp" },
  ];
  const trackPhotos: Record<string, string> = {
    robotics: "/media/reel/robot.jpg", ai: "/media/reel/gesture-ai.jpg", electronics: "/media/reel/breadboard.jpg",
    programming: "/media/hero/code-screen-1600.webp", embedded: "/media/reel/lcd-build.jpg",
    drones: "/media/hero/drone-blue-1600.webp", "3d_printing": "/media/reel/robotic-hand.jpg",
  };
  const schoolCards = [
    { icon: School, t: h.school1Title, b: h.school1Body, img: { url: "/media/reel/robot-arm.jpg", alt_en: "Robotic arm in the lab", alt_ar: "ذراع روبوتية في المختبر" } },
    { icon: FlaskConical, t: h.school2Title, b: h.school2Body, img: { url: "/media/brand/lab-classroom.webp", alt_en: "WadiTech lab workstations", alt_ar: "محطات العمل في مختبر وادي تك" } },
    { icon: Users, t: h.school3Title, b: h.school3Body, img: { url: "/media/hero/soldering-1600.webp", alt_en: hp.soldering, alt_ar: hp.soldering } },
  ];
  const steps = [1, 2, 3, 4, 5, 6].map((n) => ({ t: h[`step${n}Title` as "step1Title"], b: h[`step${n}Body` as "step1Body"] }));
  const compPhoto = comps.find((c) => c.cover_url)?.cover_url ?? "/media/reel/sumo-arena.jpg";
  const gallery = photos.slice(0, 6);
  const arrow = <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />;

  return (
    <>
      {/* Keep the photos and their controls visible. The site header already contains the logo. */}
      <section className="dark-island relative isolate flex min-h-[490px] items-center overflow-hidden bg-deep-950 lg:min-h-[min(69vh,675px)]">
        <HeroBackdrop slides={heroPhotos} labels={{ region: h.slidesLabel, pause: h.slidePause, play: h.slidePlay, go: h.slideGo }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-deep-950/95 via-deep-950/75 to-deep-950/20 rtl:bg-gradient-to-l" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-36 bg-gradient-to-t from-deep-950/95 to-transparent" />
        <Container className="relative pb-24 pt-12 sm:pb-28 sm:pt-16 lg:pt-20">
          <div className="max-w-2xl">
            <p className="flex items-center gap-3 text-sm font-semibold text-cyan-300">
              <span className="h-0.5 w-8 bg-cyan-300" aria-hidden />{h.heroSubtitle}
            </p>
            <h1 className="wt-rise mt-5 text-balance text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl rtl:leading-[1.4]">
              {ar ? "من أول سطر برمجي إلى روبوت تصنعه بنفسك." : h.heroTitle}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              {ar ? "في مختبر وادي تك بعمّان، يتعلّم الطلاب البرمجة والروبوتات والذكاء الاصطناعي من خلال مشاريع عملية بإشراف مدرّبين." : "In our Amman lab, students learn robotics, coding and AI through hands-on projects with a trainer by their side."}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink href={p(paths)} size="lg" variant="accent">{h.ctaExplore}{arrow}</ButtonLink>
              <ButtonLink href={p("/login?mode=join")} variant="onDark" size="lg">{d.nav.register}</ButtonLink>
            </div>
            {facts.length > 0 && (
              <dl className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
                {facts.map((f) => (
                  <div key={f.k} className="flex items-baseline gap-2">
                    <dt>{f.k}</dt><dd dir="ltr" className="order-first text-lg font-bold text-white tabular-nums">{f.v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </Container>
      </section>

      <nav className="border-b border-line bg-paper" aria-label={ar ? "ابدأ من هنا" : "Start here"}>
        <Container className="grid gap-1 py-4 md:grid-cols-3 md:gap-4 md:py-6">
          {shortcuts.map(({ href, label, detail, src }) => (
            <Link key={href} href={p(href)} className="group flex min-w-0 items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-royal-600 lg:gap-4">
              <Image src={src} alt="" width={88} height={72} className="h-14 w-16 shrink-0 rounded-xl object-cover md:size-14 lg:h-[72px] lg:w-[88px]" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-subtle">{detail}</span>
                <span className="mt-1 block font-bold text-navy-900 group-hover:text-royal-600 lg:text-lg">{label}</span>
              </span>
              <span className="shrink-0 text-royal-600">{arrow}</span>
            </Link>
          ))}
        </Container>
      </nav>

      {/* 2. Find your direction */}
      {tracks.length > 0 && (
        <section className="bg-surface/45 py-12 sm:py-20">
          <Container>
            <SectionHead eyebrow={h.directionEyebrow} title={h.directionTitle} href={p("/programs")} link={h.allPrograms} />
            <ul className="wt-stagger grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {tracks.slice(0, 8).map(([key, list], i) => {
                const cover = list.find((c) => c.thumbnail_url || c.cover_url);
                const thumb = cover?.thumbnail_url || cover?.cover_url || trackPhotos[key];
                return (
                  <li key={key}>
                    <Link href={p(`/programs?category=${key}`)} className="group flex h-full overflow-hidden rounded-[24px] bg-paper ring-1 ring-line transition-shadow sm:flex-col duration-300 hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal-100">
                      <span className="relative block w-28 shrink-0 overflow-hidden bg-deep-900 sm:aspect-[16/10] sm:w-auto">
                        {thumb ? <Image src={thumb} alt="" fill sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 112px" className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" /> : <span className="absolute inset-0 grid place-items-center text-cyan-300" aria-hidden><FlaskConical className="size-10" /></span>}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                        <span className="font-latin text-xs font-semibold text-subtle tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                        <span className="mt-2 text-lg font-bold text-navy-900">{cats[key] ?? key}</span>
                        <span className="mt-2 flex-1 text-sm leading-relaxed text-muted">{descs[key] ?? ""}</span>
                        <span className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                          <span className="whitespace-nowrap text-subtle">{list.length === 1 ? h.programs1 : h.programsN.replace("{n}", nf.format(list.length))}</span>
                          <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-royal-600">{h.explorePath}<ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden /></span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              {tracks.length % 4 !== 0 && tracks.length < 8 && (
                <li className="hidden lg:block">
                  <Link href={p("/programs")} className="group flex h-full flex-col justify-end rounded-[24px] bg-deep-950 p-7 text-white transition-colors hover:bg-deep-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal-100">
                    <span className="text-2xl font-bold leading-snug">{h.allPrograms}</span>
                    <span className="mt-2 text-sm text-white/70">{h.programsN.replace("{n}", nf.format(courses.length))}</span>
                    <span className="mt-6 grid size-11 place-items-center rounded-full bg-cyan-500 text-navy-950 transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1"><ArrowRight className="size-5 rtl:-scale-x-100" aria-hidden /></span>
                  </Link>
                </li>
              )}
            </ul>
          </Container>
        </section>
      )}

      {/* 2b. Lab reel: short clips and photos from the lab, gliding in two rows */}
      <section aria-label={h.reelTitle} className="dark-island relative isolate overflow-hidden bg-deep-950 py-12 sm:py-16">
        <CircuitField onDark density={0.6} className="-z-10 opacity-60" />
        <Container>
          <SectionHead eyebrow={h.reelEyebrow} title={h.reelTitle} href={p("/gallery")} link={h.galleryAll} dark />
        </Container>
        <LabReel rows={reelRows} />
      </section>

      {/* 3. For schools */}
      <section className="bg-paper/70 py-12 sm:py-20">
        <Container>
          <SectionHead eyebrow={h.schoolsEyebrow} title={h.schoolsHeadline} href={p("/schools")} link={h.schoolSolutions} />
          <div className="wt-stagger grid gap-5 md:grid-cols-3">
            {schoolCards.map((c) => (
              <article key={c.t} className="flex flex-col overflow-hidden rounded-[24px] bg-surface ring-1 ring-line">
                <div className="relative aspect-[16/10] bg-deep-900">{c.img && <Image src={c.img.url} alt={alt(c.img)} fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" />}</div>
                <div className="flex flex-1 flex-col p-7">
                  <c.icon className="size-6 text-royal-600" aria-hidden />
                  <h3 className="mt-4 text-xl font-bold text-navy-900">{c.t}</h3>
                  <p className="mt-2 flex-1 leading-relaxed text-muted">{c.b}</p>
                  <Link href={p("/contact?topic=schools")} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 underline-offset-4 hover:underline">{h.schoolDiscuss}{arrow}</Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* 4. Learning journey */}
      <section className="border-y border-line bg-surface/45 py-12 sm:py-20">
        <Container>
          <SectionHead eyebrow={h.journeyEyebrow} title={h.journeyHeadline} />
          <ol className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-6">
            {steps.map((s, i) => (
              <li key={s.t} className="border-t-2 border-navy-900/10 pt-5 first:border-royal-600">
                <span className="font-latin text-sm font-semibold text-royal-600 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-xl font-bold text-navy-900">{s.t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.b}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 5. Interactive labs */}
      {labs.length > 0 && (
        <section className="bg-paper/70 py-12 sm:py-20">
          <Container>
            <SectionHead eyebrow={h.labsEyebrow} title={h.labsHeadline} href={p("/labs")} link={h.exploreLabs} />
            <div className="wt-stagger grid gap-5 md:grid-cols-3">
              {labs.slice(0, 3).map((lab, i) => (
                <Link key={lab.id} href={p(`/labs/${lab.slug}`)} className="group flex flex-col rounded-[24px] bg-deep-900 p-7 text-white ring-1 ring-deep-900 transition-colors hover:bg-deep-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-royal-100">
                  <span className="flex items-center justify-between">
                    <span className="font-latin text-sm font-semibold text-cyan-300 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 font-latin text-xs font-semibold text-white/85">{PROVIDERS[lab.provider] ?? lab.provider}</span>
                  </span>
                  <span className="mt-10 text-xl font-bold">{pick(lab, "title", locale)}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-white/75">{pick(lab, "summary", locale)}</span>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300">{h.openLab}{arrow}</span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 6. Competitions & innovation (split) */}
      <section className="bg-surface/45 py-12 sm:py-20">
        <Container className="grid grid-cols-1 items-center gap-12 [&>*]:min-w-0 lg:grid-cols-2 lg:gap-20">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-deep-900 ring-1 ring-line">
            {compPhoto && <Image src={compPhoto} alt="" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover object-top" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-royal-600">{h.compEyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-[1.12]">{h.compHeadline}</h2>
            <p className="mt-5 text-lg leading-relaxed text-muted">{h.compBody}</p>
            <p className="mt-6 flex items-center gap-2 text-sm font-semibold text-navy-900"><Wrench className="size-4 text-cyan-600" aria-hidden />{h.compTags}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={p("/competitions")}>{h.exploreComps}{arrow}</ButtonLink>
              <ButtonLink href={p("/projects")} variant="secondary">{d.nav.projects}</ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      {/* 7. Credentials (split, reversed) */}
      <section className="bg-paper/70 py-12 sm:py-20">
        <Container className="grid grid-cols-1 items-center gap-12 [&>*]:min-w-0 lg:grid-cols-2 lg:gap-20">
          <div className="lg:order-2">
            <div className="mx-auto max-w-md rounded-[28px] bg-surface p-8 text-navy-900 ring-1 ring-line sm:p-10">
              <div className="flex items-center gap-4">
                <span className="shrink-0"><BrandLogo alt={d.meta.fullName} className="h-16 w-auto" /></span>
                <p className="text-lg font-bold">{h.credCardTitle}</p>
              </div>
              <ul className="mt-8 space-y-4">
                {[[BadgeCheck, h.credCard1], [QrCode, h.credCard2], [School, h.credCard3]].map(([I, t]) => {
                  const Icon = I as typeof BadgeCheck;
                  return <li key={t as string} className="flex items-center gap-3 border-t border-line pt-4 text-navy-900"><Icon className="size-5 text-royal-600" aria-hidden />{t as string}</li>;
                })}
              </ul>
            </div>
          </div>
          <div className="lg:order-1">
            <p className="text-sm font-semibold text-royal-600">{h.credEyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-[1.12]">{h.credHeadline}</h2>
            <p className="mt-5 text-lg leading-relaxed text-muted">{h.credBody}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={p("/verify")}>{h.credVerify}{arrow}</ButtonLink>
              <ButtonLink href={p("/dashboard/certificates")} variant="secondary">{h.credMine}</ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      {/* 7b: Testimonials: only approved, featured reviews from verified learners/parents */}
      {testimonials.length > 0 && (
        <section className="bg-surface/45 py-12 sm:py-20">
          <Container>
            <SectionHead eyebrow={d.community.testimonialsEyebrow} title={d.community.testimonialsTitle} />
            <ul className="wt-stagger grid gap-5 md:grid-cols-3">
              {testimonials.map((t) => (
                <li key={t.id}>
                  <figure className="flex h-full flex-col rounded-[24px] bg-paper p-7 ring-1 ring-line">
                    <span className="flex" role="img" aria-label={d.community.stars.replace("{n}", String(t.rating))}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-4 ${n <= t.rating ? "fill-amber-400 text-amber-400" : "text-line"}`} aria-hidden />)}</span>
                    <blockquote className="mt-4 flex-1 text-lg leading-relaxed text-navy-900" lang={t.locale}>{t.body}</blockquote>
                    <figcaption className="mt-6 border-t border-line pt-4 text-sm">
                      <span className="font-semibold text-navy-900">{t.author_first_name}</span> <span className="text-subtle">· {t.author_role === "parent" ? d.community.parent : d.community.student}</span>
                      <Link href={p(`/programs/${t.course_slug}`)} className="mt-1 block text-royal-600 hover:underline">{pick({ title_en: t.course_title_en, title_ar: t.course_title_ar }, "title", locale)}</Link>

                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* 8. Gallery */}
      {gallery.length > 0 && (
        <section className="bg-surface/45 py-12 sm:py-20">
          <Container>
            <SectionHead eyebrow={h.galleryEyebrow} title={h.galleryHeadline} href={p("/gallery")} link={h.galleryAll} />
            <ul className="wt-stagger grid grid-cols-2 gap-4 md:grid-cols-3">
              {gallery.map((m) => (
                <li key={m.id}>
                  <figure>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-deep-900">
                      <Image src={m.url} alt={alt(m)} fill sizes="(min-width:768px) 33vw, 50vw" className="object-cover" />
                    </div>
                    {pick(m, "title", locale) && <figcaption className="mt-2 text-sm text-muted">{pick(m, "title", locale)}</figcaption>}
                  </figure>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* 9. Final call to action */}
      <section className="bg-paper/70 py-12 sm:py-20">
        <Container>
          <div className="relative isolate overflow-hidden rounded-[32px] bg-deep-950 px-8 py-16 ring-1 ring-white/10 text-center text-white sm:px-14 sm:py-20">
            <CircuitField onDark density={0.9} className="-z-10 [mask-image:radial-gradient(75%_90%_at_50%_50%,transparent_25%,black_80%)]" />
            <h2 className="mx-auto max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">{h.finalHeadline}</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/75">{h.finalBody}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <ButtonLink href={p("/login?mode=join")} variant="accent" size="lg">{d.nav.register}{arrow}</ButtonLink>
              <ButtonLink href={p("/contact?topic=schools")} variant="onDark" size="lg">{h.partner}</ButtonLink>
              <ButtonLink href={p("/contact")} variant="onDark" size="lg">{h.getInTouch}</ButtonLink>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
