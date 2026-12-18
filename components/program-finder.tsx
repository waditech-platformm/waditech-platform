"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

const groups = [
  ["start", "Start here", "ابدأ هنا"],
  ["build", "Robotics & hardware", "الروبوتات والإلكترونيات"],
  ["code", "AI & coding", "الذكاء والبرمجة"],
  ["teams", "Camps & competitions", "المخيمات والمسابقات"],
  ["schools", "Schools & trainers", "المدارس والمدرّبون"],
] as const;

type Group = (typeof groups)[number][0];
type Path = [Group, string, string, string, string, string, string];
// Program descriptions are editorial. Only the live catalog below supplies dates, fees and availability.
const paths: Path[] = [
  ["start", "WadiTech Future Makers", "صنّاع المستقبل", "Ages 10–17 · Build an annual portfolio of circuits, code and smart devices.", "من 10 إلى 17 سنة · برنامج سنوي يجمع بناء الدوائر والبرمجة والأجهزة الذكية.", "hero/workbench-1600.webp", "/contact?topic=enrollment"],
  ["start", "Robotics for beginners", "الروبوتات للمبتدئين", "Program a robot to follow a line using sensors and motors.", "برمج روبوتًا يتتبّع خطًا باستخدام الحساسات والمحركات.", "reel/line-track.jpg", "robotics"],
  ["start", "AI for Good", "ذكاء من أجل الخير", "Explore how technology projects can address a local community need.", "مبادرة مجتمعية توظّف مشاريع التقنية لحل مشكلة من واقع المجتمع.", "hero/lab-room-1600.webp", "/contact"],
  ["build", "Arduino & electronics", "أردوينو والإلكترونيات", "Wire a circuit, read sensors and control outputs.", "وصّل دائرة واقرأ الحساسات وتحكّم بالمخرجات.", "reel/breadboard.jpg", "electronics"],
  ["build", "Raspberry Pi & IoT", "راسبيري باي وإنترنت الأشياء", "Connect a sensor to a smart system and track its readings.", "اربط حساسًا بنظام ذكي وتابع قراءاته.", "reel/lcd-build.jpg", "iot"],
  ["build", "Robotics & automation", "الروبوتات والأتمتة", "Explore motion and control with SPIKE, EV3 and mBot2.", "استكشف الحركة والتحكّم باستخدام SPIKE وEV3 وmBot2.", "reel/robot-arm.jpg", "robotics"],
  ["build", "3D design & printing", "التصميم والطباعة ثلاثية الأبعاد", "Model and print a part for a working prototype.", "صمّم قطعة واطبعها لتستخدمها في نموذجك الأولي.", "reel/robotic-hand.jpg", "3d_printing"],
  ["build", "Drone technology", "تقنيات الطائرات المسيّرة", "Explore flight principles, assembly and safe operation.", "استكشف مبادئ الطيران وتجميع الأجزاء والتشغيل الآمن.", "hero/drone-blue-1600.webp", "drones"],
  ["build", "Embedded systems", "الأنظمة المدمجة", "Program microcontrollers in C and C++ and connect them to sensors.", "برمج المتحكمات بلُغتَي C وC++ واربطها بالحساسات.", "hero/soldering-1600.webp", "embedded"],
  ["code", "Artificial intelligence", "الذكاء الاصطناعي", "Train a model and use computer vision to recognize a gesture.", "درّب نموذجًا واستخدم الرؤية الحاسوبية للتعرّف على حركة اليد.", "reel/gesture-ai.jpg", "ai"],
  ["code", "Programming & game design", "البرمجة وتصميم الألعاب", "From Scratch to Python, C++ and web applications.", "من سكراتش إلى بايثون وC++ وتطبيقات الويب.", "hero/code-screen-1600.webp", "programming"],
  ["code", "Cybersecurity & CTF", "الأمن السيبراني وCTF", "Practice digital safety and solve challenges in a supervised lab.", "تدرّب على الحماية الرقمية وحلّ التحديات في مختبر بإشراف مدرّب.", "brand/lab-classroom.webp", "cybersecurity"],
  ["teams", "Sumo robot camp", "معسكر روبوتات السومو", "Build a competition robot, tune its sensors and test it in the ring.", "ابنِ روبوتًا للمنافسة واضبط حساساته واختبره في الحلبة.", "reel/sumo-arena.jpg", "/competitions"],
  ["teams", "Technology camps", "المخيمات التقنية", "Hackathon and Next Generation camps combine team challenges with practical builds.", "يجمع مخيّما الهاكاثون والجيل القادم بين تحديات الفرق وبناء المشاريع.", "hero/lab-room-1600.webp", "/contact?topic=enrollment"],
  ["teams", "Competition coaching", "تدريب فرق المسابقات", "Prepare a robotics or innovation project and practise presenting it to judges.", "حضّر مشروع روبوتات أو ابتكار وتدرّب على عرضه أمام لجنة التحكيم.", "reel/robot.jpg", "/competitions"],
  ["schools", "Nexora Education", "نيكسورا للتعليم", "A school curriculum connecting AI and robotics across grades 7–10.", "منهاج مدرسي متكامل للذكاء الاصطناعي والروبوتات من الصف السابع إلى العاشر.", "brand/lab-classroom.webp", "/contact?topic=schools"],
  ["schools", "STEM labs & school clubs", "مختبرات STEM والأندية المدرسية", "Bring hands-on learning to class or start an after-school club.", "أدخل المشاريع العملية إلى الحصص أو أطلق ناديًا بعد الدوام.", "hero/lab-room-1600.webp", "/schools"],
  ["schools", "Embedded systems for trainers", "إعداد مدرّبي الأنظمة المدمجة", "Turn microcontroller projects into practical classroom lessons.", "حوّل مشاريع المتحكمات إلى دروس صفية عملية.", "hero/soldering-1600.webp", "/contact?topic=schools"],
  ["schools", "Drone instructor training", "إعداد مدرّبي الطائرات المسيّرة", "Plan and lead practical drone workshops.", "تعلّم تخطيط ورش الطائرات المسيّرة وتنفيذها.", "hero/drone-build-1600.webp", "/contact?topic=schools"],
];

export function ProgramFinder({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const [group, setGroup] = useState<Group>("start");
  const t = (en: string, arabic: string) => ar ? arabic : en;
  return (
    <section id="academy-paths" className="scroll-mt-28 pb-10" aria-labelledby="path-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="path-title" className="text-xl font-bold text-navy-900 sm:text-2xl">{t("Explore by interest", "اختر حسب اهتمامك")}</h2>
        <a href="#course-catalog" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-royal-600 hover:underline">{t("Search published courses", "ابحث في الدورات المنشورة")} ↓</a>
      </div>
      <div role="group" aria-labelledby="path-title" className="my-5 flex flex-wrap gap-2">
        {groups.map(([key, en, arabic]) => (
          <button type="button" key={key} onClick={() => setGroup(key)} aria-pressed={group === key} aria-controls="path-cards"
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${group === key ? "bg-action text-white" : "bg-paper text-ink ring-1 ring-line hover:bg-surface"}`}>
            {t(en, arabic)}
          </button>
        ))}
      </div>
      <div id="path-cards" aria-live="polite" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {paths.filter(([key]) => key === group).map(([, en, arabic, bodyEn, bodyAr, photo, target]) => {
          const category = !target.startsWith("/");
          const action = category ? t("Related courses", "دورات ذات صلة") : target === "/competitions" ? t("Explore competitions", "استكشف المسابقات") : target === "/schools" ? t("School solutions", "حلول المدارس") : t("Ask the academy", "استفسر من الأكاديمية");
          return (
            <Link key={en} href={`/${locale}${category ? "/programs?category=" + target + "#course-catalog" : target}`}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-paper ring-1 ring-line transition-shadow hover:shadow-[var(--shadow-lift)]">
              <div className="relative aspect-[2/1] overflow-hidden bg-surface">
                <Image src={`/media/${photo}`} fill alt="" sizes="(min-width: 1280px) 390px, (min-width: 1024px) 31vw, (min-width: 640px) 46vw, 94vw" className="object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-lg font-bold text-navy-900">{t(en, arabic)}</h3>
                <p className="mt-2 mb-4 text-sm leading-6 text-muted">{t(bodyEn, bodyAr)}</p>
                <span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-royal-600 group-hover:underline">{action}<ArrowRight aria-hidden className="size-4 rtl:rotate-180" /></span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
