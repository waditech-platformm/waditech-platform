import type { Metadata } from "next";
import { isLocale, pick, type Locale } from "@/lib/i18n/config";
import { getDict } from "@/lib/i18n/dictionary";
import { Container, PageHeader } from "@/components/ui/primitives";
import { ActivityViewer, type Activity } from "@/components/activity-viewer";
import { listMedia } from "@/features/content/queries";
const CATS = ["competition", "classroom", "projects", "labs", "events", "general", "brand"] as const;
export async function generateMetadata({ params }: PageProps<"/[locale]/gallery">): Promise<Metadata> {
  const { locale } = await params; const d = getDict(isLocale(locale) ? locale : "en"); return { title: d.gallery.title, description: d.gallery.subtitle };
}
export default async function Gallery({ params, searchParams }: PageProps<"/[locale]/gallery">) {
  const { locale: l } = await params; const locale: Locale = isLocale(l) ? l : "en"; const d = getDict(locale);
  const sp = await searchParams;
  const cat = typeof sp.category === "string" && (CATS as readonly string[]).includes(sp.category) ? sp.category : undefined;
  const [photos, videos] = await Promise.all([listMedia({ kind: "image", limit: 80 }), listMedia({ kind: "video", limit: 40 })]);
  const items: Activity[] = [...videos, ...photos].map(m=>({
    kind:m.kind === "video" ? "video" : "image", src:m.url, poster:m.poster_url, category:m.category,
    label:pick(m,"alt",locale) || pick(m,"title",locale) || (m.kind==="video" ? d.gallery.videos : d.gallery.photos),
  }));
  const add=(item:Activity)=>{ if(!items.some(m=>m.src===item.src)) items.push(item); };
  const hp=d.home.heroPhotos;
  const shots=[
    ["lab-room",hp.labRoom,"labs"],["drone-blue",hp.droneBlue,"projects"],
    ["code-screen",hp.codeScreen,"classroom"],["drone-build",hp.droneBuild,"projects"],
    ["soldering",hp.soldering,"classroom"],["workbench",hp.workbench,"labs"]
  ];
  for(const [name,label,category] of shots) add({kind:"image",src:`/media/hero/${name}-1600.webp`,label,category});
  const clips=["robot","sumo-arena","robot-arm","robotic-hand","robot-dog","line-track","gesture-ai","lcd-build","breadboard"] as const;
  for(const key of clips) add({kind:"video",src:`/media/reel/${key}.mp4`,poster:`/media/reel/${key}.jpg`,label:d.home.reel[key],
    category:key==="sumo-arena"?"competition":key==="breadboard"?"classroom":key==="robot-dog"?"events":"projects"});
  return <>
    <PageHeader title={d.gallery.title} subtitle={d.gallery.subtitle}/>
    <Container className="py-8">
      <ActivityViewer key={cat??"all"} items={items} initial={cat??""} locale={locale} labels={d.gallery.categories}/>
    </Container>
  </>;
}
