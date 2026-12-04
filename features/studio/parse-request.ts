import type { Channel, DeliverableKind } from "./types";

/**
 * Turns a natural-language request (Arabic or English) into a structured campaign order.
 * Deterministic and offline: it is the first step of the orchestrator whether or not an LLM is
 * configured, so counts and duration never depend on a model "guessing".
 */
export type ParsedRequest = {
  locale: "ar" | "en";
  durationDays: number;
  programHint: string | null;
  counts: Record<DeliverableKind, number>;
  channels: Channel[];
  wantsPlan: boolean;
  warnings: string[];
};

const AR_NUM: Record<string, number> = {
  واحد: 1, واحده: 1, اثنين: 2, اثنتين: 2, اثنان: 2, ثنتين: 2, ثلاث: 3, ثلاثه: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5,
  ست: 6, سته: 6, سبع: 7, سبعه: 7, ثماني: 8, ثمانيه: 8, ثمان: 8, تسع: 9, تسعه: 9, عشر: 10, عشره: 10,
};
const EN_NUM: Record<string, number> = { one: 1, a: 1, an: 1, single: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Normalise Arabic spelling variants so matching is robust (hamzas, taa marbuta, diacritics, digits). */
export function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .toLowerCase();
}

const KINDS: { kind: DeliverableKind; re: RegExp }[] = [
  { kind: "carousel", re: /^(كاروسيل|كاروسيلات|كروسيل|carousels?)$/ },
  { kind: "reel", re: /^(ريل|ريلز|ريلات|reels?|ريلين)$/ },
  { kind: "story", re: /^(ستوري|ستوريز|قصه|stor(y|ies))$/ },
  { kind: "ad", re: /^(اعلان|اعلانات|اعلاني|اعلانيه|اعلانيين|اعلانيتين|اعلانين|ads?|adverts?)$/ },
  { kind: "post", re: /^(منشور|منشورات|منشورين|بوست|بوستات|بوستين|posts?)$/ },
];

const stripPrefix = (w: string) => (/^(و|ف)/.test(w) && w.length > 3 && !(w in AR_NUM) ? w.slice(1) : w);
/** Arabic dual nouns ("منشورين", "إعلانيتين", "ريلين") mean exactly two. */
const isDual = (w: string) => w.length > 4 && /ين$/.test(w);

function numberAt(w: string | undefined): number | null {
  if (!w) return null;
  const digits = w.replace(/^[وف](?=\d)/, ""); // "و٤" → "4"
  if (/^\d{1,2}$/.test(digits)) return Number(digits);
  const x = stripPrefix(w);
  if (x in AR_NUM) return AR_NUM[x]!;
  if (w in EN_NUM) return EN_NUM[w]!;
  if (/^(نسختين|نسخيتين)$/.test(x)) return 2;
  return null;
}

export function parseRequest(raw: string): ParsedRequest {
  const text = normalizeAr(raw);
  const locale: "ar" | "en" = /[؀-ۿ]/.test(raw) ? "ar" : "en";
  const words = text.split(/[\s،,.؛;:!?؟()\-–]+/).filter(Boolean);
  const counts: Record<DeliverableKind, number> = { post: 0, carousel: 0, reel: 0, ad: 0, story: 0 };
  const warnings: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const rawW = words[i]!;
    const w = KINDS.some((k) => k.re.test(rawW)) ? rawW : stripPrefix(rawW);
    const hit = KINDS.find((k) => k.re.test(w));
    if (!hit) continue;
    // "copies" style words between the number and the noun: "two ad copies", "نسختين إعلانيتين"
    let n = numberAt(words[i - 1]) ?? (/(copy|copies|نسخ|نسخه)/.test(words[i - 1] ?? "") ? numberAt(words[i - 2]) : null);
    if (n === null && words[i + 1] && /^(copies|variants|versions)$/.test(words[i + 1]!)) n = numberAt(words[i - 1]);
    if (n === null && locale === "ar" && isDual(w)) n = 2;
    if (n === null && /^(\d+)$/.test(words[i + 1] ?? "")) n = Number(words[i + 1]);
    counts[hit.kind] = Math.max(counts[hit.kind], Math.min(n ?? 1, 10));
  }

  let durationDays = 14;
  const ui = words.findIndex((w) => /^(اسبوعين|اسابيع|اسبوع|weeks?|يوم|ايام|يوما|days?|شهر|شهرين|اشهر|months?)$/.test(stripPrefix(w)));
  if (ui >= 0) {
    const unit = stripPrefix(words[ui]!);
    const n = numberAt(words[ui - 1]) ?? 1;
    if (unit === "اسبوعين") durationDays = 14;
    else if (unit === "شهرين") durationDays = 60;
    else if (/^(اسبوع|اسابيع|week)/.test(unit)) durationDays = n * 7;
    else if (/^(شهر|اشهر|month)/.test(unit)) durationDays = n * 30;
    else durationDays = n;
  } else warnings.push("duration_defaulted_14");
  durationDays = Math.min(Math.max(durationDays, 3), 90);

  const channels: Channel[] = [];
  if (/(انستغرام|انستجرام|انستا|instagram|\big\b)/.test(text)) channels.push("instagram");
  if (/(فيسبوك|فيس بوك|facebook|\bfb\b)/.test(text)) channels.push("facebook");
  if (/(لينكد|لنكد|linkedin)/.test(text)) channels.push("linkedin");
  if (channels.length === 0) channels.push("instagram", "facebook", "linkedin");

  const pm = /(future makers|صناع المستقبل|صناع)/.exec(text) ?? /(waditech [a-z ]+?)(?=[.,،]|$)/.exec(text);
  const programHint = pm ? (pm[1]!.includes("صناع") ? "future makers" : pm[1]!.replace(/^waditech /, "").trim()) : null;

  if (Object.values(counts).every((c) => c === 0)) {
    warnings.push("no_deliverables_found_default_pack");
    counts.post = 3;
    counts.carousel = 1;
    counts.reel = 1;
    counts.ad = 2;
  }
  return { locale, durationDays, programHint, counts, channels, wantsPlan: /(خطه|خطة|plan)/.test(text), warnings };
}
