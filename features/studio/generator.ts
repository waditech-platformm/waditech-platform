import type {
  AdCopy, Bilingual, CalendarEntry, Campaign, CampaignBrief, CarouselSlide, Channel, ChannelCopy, Deliverable, DeliverableKind,
  Program, ReelScene, Task, Track, VersionContent, Brand, Asset,
} from "./types";
import type { ParsedRequest } from "./parse-request";

/**
 * Template writer: the zero-cost, offline content provider. It writes from the brand kit and the
 * program's verified facts only — it never invents statistics, testimonials or partners. Facts that
 * are flagged `verify` are listed as open questions instead of being used in copy.
 * An LLM writer can replace or refine these drafts (see writer.ts); the structure stays the same.
 */

export type GenerationContext = {
  brand: Brand;
  program: Program | null;
  clips: Asset[]; // consented video assets usable in reels
  images: Asset[]; // consented images for posts
  today: Date;
  newId: (p: string) => string;
  userId: string;
};

export type GeneratedCampaign = {
  campaign: Omit<Campaign, "generation">;
  deliverables: Omit<Deliverable, "versions" | "currentVersionId">[];
  contents: Record<string, VersionContent>;
  tasks: Task[];
  calendar: CalendarEntry[];
};

const day = (d: Date, n: number) => {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n, 7, 0, 0)); // 10:00 Amman
  return x.toISOString();
};
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function utmUrl(base: string, p: { source: string; medium: string; campaign: string; content: string }) {
  const u = new URL(base);
  u.searchParams.set("utm_source", p.source);
  u.searchParams.set("utm_medium", p.medium);
  u.searchParams.set("utm_campaign", p.campaign);
  u.searchParams.set("utm_content", p.content);
  return u.toString();
}

const PROGRAM_FALLBACK = { en: "WadiTech program", ar: "برنامج وادي تك" };

function programName(program: Program | null): Bilingual {
  return program ? { en: program.name, ar: program.nameAr } : PROGRAM_FALLBACK;
}

/** Verified (non-"verify") fact by English label, if present. */
function fact(program: Program | null, label: string): Bilingual | null {
  const f = program?.facts.find((x) => x.label.en.toLowerCase() === label.toLowerCase() && !x.verify);
  return f ? f.value : null;
}

const HASHTAGS = ["#WadiTech", "#وادي_تك", "#FutureMakers", "#صناع_المستقبل", "#Robotics", "#AI", "#STEM", "#Jordan", "#الأردن"];

function channelCopies(channels: Channel[], base: Bilingual, cta: Bilingual, link: (c: Channel) => string, handle: string | undefined): ChannelCopy[] {
  return channels.map((channel) => {
    if (channel === "instagram")
      return {
        channel,
        caption: { ar: `${base.ar}\n\n${cta.ar} — الرابط في البايو${handle ? ` ${handle}` : ""}`, en: `${base.en}\n\n${cta.en} — link in bio${handle ? ` ${handle}` : ""}` },
        hashtags: HASHTAGS,
      };
    if (channel === "facebook")
      return { channel, caption: { ar: `${base.ar}\n\n${cta.ar}: ${link(channel)}`, en: `${base.en}\n\n${cta.en}: ${link(channel)}` }, hashtags: HASHTAGS.slice(0, 4) };
    return {
      channel,
      caption: {
        ar: `${base.ar}\n\nنرحب بتواصل المدارس وأولياء الأمور المهتمين بتعليم الذكاء الاصطناعي والروبوتات.\n${cta.ar}: ${link(channel)}`,
        en: `${base.en}\n\nSchools and parents interested in AI and robotics education are welcome to get in touch.\n${cta.en}: ${link(channel)}`,
      },
      hashtags: ["#WadiTech", "#STEMEducation", "#Robotics", "#ArtificialIntelligence", "#Jordan"],
    };
  });
}

type PostAngle = { title: Bilingual; headline: Bilingual; body: Bilingual };

function postAngles(p: Bilingual, ages: Bilingual | null, scholarship: Bilingual | null): PostAngle[] {
  const ageAr = ages ? ` للأعمار ${ages.ar}` : "";
  const ageEn = ages ? ` for ages ${ages.en}` : "";
  return [
    {
      title: { ar: "إعلان البرنامج والمنحة", en: "Program + scholarship announcement" },
      headline: scholarship
        ? { ar: `منحة تميز جزئية ${scholarship.ar}`, en: `${scholarship.en} partial merit scholarship` }
        : { ar: `${p.ar}: التسجيل مفتوح`, en: `${p.en}: applications open` },
      body: {
        ar: `أطلقت أكاديمية وادي تك برنامج ${p.ar}، البرنامج السنوي لصنّاع المستقبل${ageAr}.${scholarship ? ` ويمكن للطلبة المتميزين التقدّم لمنحة تميز جزئية بنسبة ${scholarship.ar}.` : ""}\nتعلّم، ابنِ، ابتكر — مع مدربين متخصصين في الذكاء الاصطناعي والروبوتات.`,
        en: `WadiTech Academy has launched ${p.en}, our annual program for future makers${ageEn}.${scholarship ? ` Outstanding students can apply for a ${scholarship.en} partial merit scholarship.` : ""}\nLearn, build, innovate — with specialist AI and robotics trainers.`,
      },
    },
    {
      title: { ar: "ماذا يبني الطلبة", en: "What students build" },
      headline: { ar: "من الفكرة إلى روبوت يعمل", en: "From an idea to a working robot" },
      body: {
        ar: `في ${p.ar} يتعلّم الطلبة البرمجة والإلكترونيات والذكاء الاصطناعي بالتطبيق العملي: يصمّمون، ويركّبون، ويبرمجون مشاريعهم بأيديهم داخل مختبر الأكاديمية.`,
        en: `In ${p.en}, students learn programming, electronics and AI hands-on: they design, assemble and code their own projects in the academy lab.`,
      },
    },
    {
      title: { ar: "رسالة لأولياء الأمور", en: "Message for parents" },
      headline: { ar: "اصنع اليوم مستقبلك غدًا", en: "Build today, shape tomorrow" },
      body: {
        ar: `برنامج سنوي منظّم${ageAr} يبني مهارات التفكير وحل المشكلات والعمل الجماعي، ويحوّل شغف أبنائكم بالتكنولوجيا إلى مشاريع حقيقية.`,
        en: `A structured annual program${ageEn} that builds problem-solving, critical thinking and teamwork, turning your child's passion for technology into real projects.`,
      },
    },
    {
      title: { ar: "تذكير بالتقديم", en: "Application reminder" },
      headline: { ar: "المقاعد محدودة — قدّم الآن", en: "Seats are limited — apply now" },
      body: {
        ar: `تذكير: باب التقديم لبرنامج ${p.ar} ما زال مفتوحًا.${scholarship ? ` قدّم الآن للمنحة الجزئية.` : ""}`,
        en: `Reminder: applications for ${p.en} are still open.${scholarship ? " Apply now for the partial scholarship." : ""}`,
      },
    },
  ];
}

function carouselSlides(p: Bilingual, ages: Bilingual | null, scholarship: Bilingual | null): CarouselSlide[] {
  return [
    { title: { ar: p.ar, en: p.en }, body: { ar: "البرنامج السنوي لصنّاع المستقبل", en: "The annual program for future makers" } },
    { title: { ar: "ماذا سيتعلم الطلبة؟", en: "What will students learn?" }, body: { ar: "البرمجة • الإلكترونيات • الروبوتات • الذكاء الاصطناعي", en: "Coding • Electronics • Robotics • AI" } },
    { title: { ar: "تعلّم بالبناء", en: "Learn by building" }, body: { ar: "مشاريع عملية في المختبر، من الفكرة إلى النموذج الذي يعمل", en: "Hands-on lab projects, from idea to working prototype" } },
    { title: { ar: "لمن البرنامج؟", en: "Who is it for?" }, body: ages ? { ar: `للطلبة من عمر ${ages.ar}`, en: `Students aged ${ages.en}` } : { ar: "لطلبة المدارس المهتمين بالتكنولوجيا", en: "School students who love technology" } },
    {
      title: { ar: "قدّم الآن", en: "Apply now" },
      body: scholarship ? { ar: `منحة تميز جزئية ${scholarship.ar} — الرابط في البايو`, en: `${scholarship.en} partial merit scholarship — link in bio` } : { ar: "الرابط في البايو", en: "Link in bio" },
    },
  ];
}

function reelScenes(p: Bilingual, scholarship: Bilingual | null, clips: Asset[]): ReelScene[] {
  const clip = (i: number) => (clips.length ? clips[i % clips.length]!.id : null);
  const s = (seconds: number, visual: string, i: number, onScreen: Bilingual, subtitle: Bilingual): ReelScene => ({ seconds, visual, clipAssetId: clip(i), onScreen, subtitle });
  return [
    s(3, "Hook: robot in motion, close-up", 0, { ar: "هل تحب أن تبني روبوتك الخاص؟", en: "Want to build your own robot?" }, { ar: "هل تحب أن تبني روبوتك الخاص؟", en: "Want to build your own robot?" }),
    s(3, "Hands assembling electronics", 1, { ar: "تعلّم • ابنِ • ابتكر", en: "Learn • Build • Innovate" }, { ar: "في وادي تك نتعلّم بالبناء", en: "At WadiTech we learn by building" }),
    s(3, "Project running: AI / sensors", 2, { ar: "برمجة وذكاء اصطناعي", en: "Coding and AI" }, { ar: "برمجة، إلكترونيات، وذكاء اصطناعي", en: "Coding, electronics and AI" }),
    s(3, "Team at work in the lab", 3, scholarship ? { ar: `منحة تميز ${scholarship.ar}`, en: `${scholarship.en} merit scholarship` } : { ar: p.ar, en: p.en }, scholarship ? { ar: `منحة تميز جزئية ${scholarship.ar} للمتميزين`, en: `A ${scholarship.en} partial merit scholarship` } : { ar: p.ar, en: p.en }),
    s(3, "End card: logo + CTA", 4, { ar: "قدّم الآن", en: "Apply now" }, { ar: `قدّم الآن على ${p.ar}`, en: `Apply now for ${p.en}` }),
  ];
}

function adVariants(p: Bilingual, ages: Bilingual | null, scholarship: Bilingual | null): { title: Bilingual; ad: AdCopy; headline: Bilingual; body: Bilingual }[] {
  const audience = `Parents in Jordan (Amman first), 30–55, interested in education, STEM, robotics, programming${ages ? `; children aged ${ages.en}` : ""}. Exclude existing students list when available.`;
  const a: AdCopy = {
    primaryText: scholarship
      ? { ar: `ابنك يحب التكنولوجيا؟ برنامج ${p.ar} من وادي تك يحوّل شغفه إلى مشاريع روبوتات وذكاء اصطناعي حقيقية — مع منحة تميز جزئية ${scholarship.ar}.`, en: `Does your child love technology? WadiTech's ${p.en} turns that passion into real robotics and AI projects — with a ${scholarship.en} partial merit scholarship.` }
      : { ar: `ابنك يحب التكنولوجيا؟ برنامج ${p.ar} يحوّل شغفه إلى مشاريع حقيقية.`, en: `Does your child love technology? ${p.en} turns that passion into real projects.` },
    headline: scholarship ? { ar: `منحة تميز ${scholarship.ar}`, en: `${scholarship.en} merit scholarship` } : { ar: "التسجيل مفتوح", en: "Applications open" },
    description: { ar: "أكاديمية وادي تك للذكاء الاصطناعي والروبوتات", en: "WadiTech Academy of AI & Robotics" },
    cta: { ar: "قدّم الآن", en: "Apply now" },
    audience,
  };
  const b: AdCopy = {
    primaryText: { ar: `برنامج سنوي${ages ? ` للأعمار ${ages.ar}` : ""}: برمجة، إلكترونيات، روبوتات وذكاء اصطناعي — تعلّم بالبناء في مختبر وادي تك.`, en: `An annual program${ages ? ` for ages ${ages.en}` : ""}: coding, electronics, robotics and AI — learning by building in the WadiTech lab.` },
    headline: { ar: "تعلّم • ابنِ • ابتكر", en: "Learn • Build • Innovate" },
    description: { ar: p.ar, en: p.en },
    cta: { ar: "اعرف المزيد", en: "Learn more" },
    audience,
  };
  return [
    { title: { ar: "إعلان A — المنحة", en: "Ad A — scholarship" }, ad: a, headline: a.headline, body: a.primaryText },
    { title: { ar: "إعلان B — المهارات", en: "Ad B — skills" }, ad: b, headline: b.headline, body: b.primaryText },
    { title: { ar: "إعلان C — تذكير", en: "Ad C — reminder" }, ad: { ...a, headline: { ar: "قدّم قبل اكتمال المقاعد", en: "Apply before seats fill" } }, headline: { ar: "قدّم قبل اكتمال المقاعد", en: "Apply before seats fill" }, body: a.primaryText },
  ];
}

/** Spread n items across the campaign, avoiding day 0 collisions. */
function spread(n: number, days: number, offset: number) {
  return Array.from({ length: n }, (_, i) => Math.min(days - 1, Math.round(((i + 0.5) * days) / n) + offset));
}

export function generateCampaign(req: ParsedRequest, requestText: string, ctx: GenerationContext): GeneratedCampaign {
  const { brand, program, newId, userId, today } = ctx;
  const p = programName(program);
  const ages = fact(program, "Ages");
  const scholarship = fact(program, "Scholarship");
  const start = day(today, 1);
  const end = day(today, req.durationDays);
  const campaignId = newId("cmp");
  const ym = start.slice(0, 7);
  const utmCampaign = `${slug(program?.name ?? "waditech")}-${ym}`;
  const landing = program?.landingUrl ?? "https://app.waditech.co/ar";
  const handle = brand.handles.instagram;

  const openQuestions: Bilingual[] = [];
  for (const f of program?.facts ?? []) {
    if (f.verify) openQuestions.push({ ar: `تحقّق قبل الاستخدام: ${f.label.ar} = ${f.value.ar} (المصدر: ${f.source})`, en: `Verify before use: ${f.label.en} = ${f.value.en} (source: ${f.source})` });
  }
  openQuestions.push({ ar: "أكّد صفحة الهبوط النهائية لاستقبال طلبات التقديم.", en: "Confirm the final landing page that receives applications." });
  if (req.counts.ad > 0) openQuestions.push({ ar: "الميزانية الإعلانية مقترحة فقط ولا تُصرف قبل موافقة المالك أو الإدارة.", en: "The ad budget is a proposal only; nothing is spent before owner/admin approval." });

  const adDays = req.durationDays;
  const proposedBudgetJod = req.counts.ad > 0 ? req.counts.ad * adDays * 5 : null;

  const brief: CampaignBrief = {
    objective: { ar: `زيادة طلبات التقديم على ${p.ar} خلال ${req.durationDays} يومًا، ورفع الوعي بالمنحة.`, en: `Grow applications to ${p.en} over ${req.durationDays} days and raise awareness of the scholarship.` },
    audience: {
      ar: `أولياء الأمور في الأردن (عمّان أولًا)${ages ? ` لأبناء بعمر ${ages.ar}` : ""}، والطلبة المهتمون بالتكنولوجيا، والمدارس الشريكة.`,
      en: `Parents in Jordan (Amman first)${ages ? ` of children aged ${ages.en}` : ""}, tech-curious students, and partner schools.`,
    },
    offer: scholarship ? { ar: `منحة تميز جزئية ${scholarship.ar}`, en: `${scholarship.en} partial merit scholarship` } : { ar: "التسجيل مفتوح", en: "Applications open" },
    keyMessages: [
      { ar: "تعلّم • ابنِ • ابتكر", en: "Learn • Build • Innovate" },
      { ar: "تعلّم عملي بالمشاريع داخل المختبر", en: "Hands-on, project-based learning in the lab" },
      { ar: "اصنع اليوم مستقبلك غدًا", en: "Build today, shape tomorrow" },
    ],
    proposedBudgetJod,
    budgetNote: proposedBudgetJod
      ? { ar: `مقترح: ${req.counts.ad} نسخ × ${adDays} يومًا × 5 د.أ يوميًا. يحتاج اعتمادًا قبل التفعيل.`, en: `Proposal: ${req.counts.ad} variants × ${adDays} days × 5 JOD/day. Needs approval before activation.` }
      : { ar: "لا توجد إعلانات مدفوعة في هذا الطلب.", en: "No paid ads in this request." },
    landingUrl: landing,
    utmBase: { source: "{channel}", medium: "{organic_social|paid_social}", campaign: utmCampaign },
    openQuestions,
  };

  const deliverables: GeneratedCampaign["deliverables"] = [];
  const contents: Record<string, VersionContent> = {};
  const tasks: Task[] = [];
  const calendar: CalendarEntry[] = [];
  const linkFor = (dId: string, track: Track) => (c: Channel) =>
    utmUrl(landing, { source: c, medium: track === "paid" ? "paid_social" : "organic_social", campaign: utmCampaign, content: dId });
  const cta = { ar: "قدّم الآن", en: "Apply now" };

  const add = (kind: DeliverableKind, track: Track, title: Bilingual, dayIndex: number, content: Omit<VersionContent, "channels">, channels: Channel[]) => {
    const id = newId("dlv");
    const scheduledFor = day(today, 1 + dayIndex);
    deliverables.push({ id, campaignId, kind, track, title, channels, scheduledFor, status: "draft", outputMode: "text_draft", assignee: null });
    contents[id] = { ...content, channels: channelCopies(channels, content.body, cta, linkFor(id, track), handle) };
    for (const c of channels) calendar.push({ date: scheduledFor, deliverableId: id, channel: c, note: title });
    return id;
  };

  const organic = req.channels;
  const angles = postAngles(p, ages, scholarship);
  spread(req.counts.post, req.durationDays, 0).forEach((d, i) => {
    const a = angles[i % angles.length]!;
    add("post", "organic", { ar: `منشور ${i + 1}: ${a.title.ar}`, en: `Post ${i + 1}: ${a.title.en}` }, d, { headline: a.headline, body: a.body, imageAssetId: ctx.images[i % Math.max(ctx.images.length, 1)]?.id ?? null }, organic);
  });
  spread(req.counts.carousel, req.durationDays, 1).forEach((d, i) => {
    const slides = carouselSlides(p, ages, scholarship);
    add("carousel", "organic", { ar: `كاروسيل ${i + 1}: تعرّف على البرنامج`, en: `Carousel ${i + 1}: meet the program` }, d,
      { headline: slides[0]!.title, body: { ar: slides.map((s) => `• ${s.title.ar}: ${s.body.ar}`).join("\n"), en: slides.map((s) => `• ${s.title.en}: ${s.body.en}`).join("\n") }, slides },
      organic);
  });
  spread(req.counts.reel, req.durationDays, 2).forEach((d, i) => {
    const scenes = reelScenes(p, scholarship, ctx.clips);
    add("reel", "organic", { ar: `ريل ${i + 1}: تعلّم بالبناء`, en: `Reel ${i + 1}: learn by building` }, d,
      { headline: { ar: "هل تحب أن تبني روبوتك الخاص؟", en: "Want to build your own robot?" }, body: { ar: `من المختبر إلى المستقبل — ${p.ar}.`, en: `From the lab to the future — ${p.en}.` }, scenes },
      organic.filter((c) => c !== "linkedin").length ? organic.filter((c) => c !== "linkedin") : organic);
  });
  spread(req.counts.story, req.durationDays, 3).forEach((d, i) => {
    add("story", "organic", { ar: `ستوري ${i + 1}`, en: `Story ${i + 1}` }, d, { headline: { ar: "قدّم الآن", en: "Apply now" }, body: { ar: p.ar, en: p.en } }, ["instagram", "facebook"].filter((c) => organic.includes(c as Channel)) as Channel[]);
  });
  const ads = adVariants(p, ages, scholarship);
  for (let i = 0; i < req.counts.ad; i++) {
    const v = ads[i % ads.length]!;
    add("ad", "paid", v.title, 0, { headline: v.headline, body: v.body, ad: v.ad, imageAssetId: ctx.images[(i + 1) % Math.max(ctx.images.length, 1)]?.id ?? null }, ["facebook", "instagram"]);
  }

  // Team tasks follow the approval sequence: brief → draft → review → approve → schedule → measure
  const t = (title: Bilingual, owner: Task["owner"], dueDay: number, deliverableId?: string) =>
    tasks.push({ id: newId("tsk"), campaignId, title, owner, due: day(today, dueDay), done: false, deliverableId });
  t({ ar: "مراجعة الموجز والإجابة على الأسئلة المفتوحة", en: "Review the brief and answer open questions" }, "owner", 0);
  for (const d of deliverables) {
    t({ ar: `تجهيز وتصدير: ${d.title.ar}`, en: `Produce & export: ${d.title.en}` }, "editor", 0, d.id);
    t({ ar: `مراجعة واعتماد: ${d.title.ar}`, en: `Review & approve: ${d.title.en}` }, "reviewer", 0, d.id);
  }
  if (req.counts.ad > 0) t({ ar: "اعتماد الميزانية الإعلانية وسقف الإنفاق", en: "Approve the ad budget and spend cap" }, "owner", 0);
  t({ ar: "تنزيل حزمة النشر اليدوي وجدولة المنشورات", en: "Download the manual publishing pack and schedule posts" }, "admin", 1);
  t({ ar: "قياس النتائج: الوصول، النقرات، الطلبات", en: "Measure results: reach, clicks, applications" }, "admin", req.durationDays);

  const campaign: GeneratedCampaign["campaign"] = {
    id: campaignId,
    brandId: brand.id,
    programId: program?.id ?? null,
    name: { ar: `حملة ${p.ar} — ${req.durationDays} يومًا`, en: `${p.en} campaign — ${req.durationDays} days` },
    request: requestText,
    requestLocale: req.locale,
    startDate: start,
    endDate: end,
    channels: Array.from(new Set([...req.channels, ...(req.counts.ad ? (["facebook", "instagram"] as Channel[]) : [])])),
    brief,
    status: "planning",
    createdAt: new Date().toISOString(),
    createdBy: userId,
  };
  return { campaign, deliverables, contents, tasks, calendar };
}
