/**
 * «پیشینه پژوهش» (Literature Review) همراه ارائه، به‌صورت فایل Word.
 * مسیر: مقاله‌های واقعی OpenAlex (fetchPaperItems) + محتوای همان ارائه ← JSON ساختاریافته از مدل (makeReview) ← Handout ← buildDocx (handout.ts).
 *
 * قواعد صداقت علمی:
 *  • مدل فقط از مقاله‌های فهرست‌شده می‌نویسد و فقط با نشانگر {{n}} ارجاع می‌دهد؛ نام نویسنده/سال را خودش نمی‌نویسد (از روی نشانگر در کد جایگزین می‌شود)؛
 *  • یافته، عدد یا روشی که در چکیده‌ی مقاله نیست نوشته نمی‌شود؛
 *  • فهرست منابع مستقیم از متادیتای OpenAlex ساخته می‌شود (نه از مدل) و شامل DOI است.
 */
import type { Env } from "./env";
import type { Deck } from "./types";
import { TONES } from "./themes";
import { LlmError, askJson, hasKey } from "./llm";
import { langInfo, type OutLang } from "./lang";
import { deckDigest, type Handout } from "./handout";
import type { PaperItem } from "./openalex";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
/** نشانگرهای ⟦⟧ فقط توسط کد گذاشته می‌شوند؛ اگر مدل خودش نوشته بود پاک می‌شود */
const noMarks = (s: string) => s.replace(/[⟦⟧]/g, "");

/** {{n}} ← ⟦(cite)⟧ (ارجاع لاتین درون‌متنی)؛ n نامعتبر حذف می‌شود */
function withCites(text: string, papers: PaperItem[]): string {
  return noMarks(text)
    .replace(/\{\{\s*(\d{1,2})\s*\}\}/g, (_m, n: string) => { const p = papers[Number(n) - 1]; return p ? `⟦(${p.cite})⟧` : ""; })
    .replace(/\s{2,}/g, " ").replace(/\s+([.،؛:!؟])/g, "$1").trim();
}

export function normalizeReview(data: any, topic: string, papers: PaperItem[], lang?: OutLang): Handout {
  const rtl = langInfo(lang).rtl;
  const raw: unknown[] = Array.isArray(data?.studies) ? data.studies : [];
  // یک پاراگراف برای هر مقاله به ترتیب فهرست؛ اگر نشانگر ارجاعش را نگذاشته بود، در پایان اضافه می‌شود
  const studies = papers.map((p, i) => {
    const e: any = raw[i];
    const text = str(typeof e === "string" ? e : e?.text).slice(0, 900);
    if (!text) return "";
    const t = withCites(text, papers);
    return t.includes(`⟦(${p.cite})⟧`) ? t : `${t} ⟦(${p.cite})⟧`;
  }).filter(Boolean);
  if (studies.length < 2) throw new Error("model returned no valid literature review");

  const background = withCites(str(data?.background).slice(0, 1100), papers);
  const synthesis = withCites(str(data?.synthesis).slice(0, 1100), papers);
  const gaps = strArr(data?.gaps).slice(0, 3).map((g) => withCites(g.slice(0, 240), papers)).filter(Boolean);
  const intro = withCites(str(data?.intro).slice(0, 700), papers);

  const sections: Handout["sections"] = [];
  if (background) sections.push({ heading: rtl ? "چارچوب مفهومی" : "Conceptual Background", text: background, bullets: [] });
  sections.push({ heading: rtl ? "مرور پژوهش‌های پیشین" : "Review of Previous Studies", text: "", bullets: [], paras: studies });
  if (synthesis || gaps.length) sections.push({ heading: rtl ? "جمع‌بندی و شکاف پژوهشی" : "Synthesis and Research Gap", text: synthesis, bullets: gaps });

  return {
    title: str(data?.title).slice(0, 140) || topic,
    intro,
    sections,
    keypoints: [],
    image_query: "",
    kicker: rtl ? "پیشینه پژوهش بر پایه‌ی مقالات علمی" : "Literature Review",
    refs: [...papers].map((p) => p.ref).sort((a, b) => a.localeCompare(b, "en")),
    refsTitle: rtl ? "منابع (OpenAlex)" : "References (OpenAlex)",
  };
}

export async function makeReview(env: Env, topic: string, deck: Deck, papers: PaperItem[], o: { tone?: string; model?: string; lang?: OutLang }): Promise<Handout> {
  if (!hasKey(env)) throw new LlmError("کلید API تنظیم نشده است", true);
  const list = papers.map((p, i) => `[${i + 1}] ${p.title} — ${p.authors} (${p.year})${p.venue ? `, ${p.venue}` : ""}\n    Abstract: ${p.abstract.slice(0, 700)}`).join("\n");
  const prompt = `Write the "پیشینه پژوهش" (Literature Review) section of a Persian academic paper / thesis proposal about the topic below, about TWO A4 pages (about 650 to 800 Persian words), based ONLY on the verified scientific papers listed.
Topic: ${topic}
Presentation title: ${deck.title}
Tone: ${TONES[o.tone ?? ""] ?? TONES.educational}
Presentation content (use it only to understand the angle of the topic):
${deckDigest(deck).slice(0, 2500)}

Verified papers (real papers from the OpenAlex catalog, numbered; the abstracts are your ONLY evidence):
${list}

Rules:
- Formal academic Persian with correct half-spaces (نیم‌فاصله); neutral past-tense reporting ("بررسی کرد"، "نشان داد"، "گزارش کرد").
- Cite ONLY with the marker {{n}} where n is the paper number from the list (e.g. "... گزارش کردند {{2}}."). NEVER write author names, years, titles or DOIs yourself and never cite anything outside the list.
- NEVER invent findings, numbers, sample sizes, methods, countries or conclusions. Report only what the abstract states; if the abstract is vague, stay general. Do not claim a paper proves something it does not say.
- "intro": 2 sentences (40 to 60 words): what this section covers and how the studies were selected (scientific papers found via OpenAlex), without naming the tool.
- "background": one paragraph (90 to 120 words) on the conceptual framework and key terms of the topic, general knowledge only, no statistics.
- "studies": EXACTLY ${papers.length} items, in the SAME ORDER as the numbered list. Each item is one paragraph of 2 to 4 sentences (45 to 90 words) describing what that study did and found according to its abstract, and it must contain its own marker {{n}}.
- "synthesis": one paragraph (80 to 110 words) comparing the studies (agreements, differences, trends) using markers.
- "gaps": 2 or 3 short bullets (max 24 words each) naming research gaps or open questions that remain after these studies; do not claim absolute novelty.
- Output language is Persian.
Return ONLY one JSON object with exactly this shape:
{"title":"short Persian title of the topic (max 10 words)","intro":"...","background":"...","studies":[{"text":"..."}],"synthesis":"...","gaps":["..."]}`;
  const data = await askJson(env, prompt, 8000, o.model, o.lang);
  return normalizeReview(data, topic, papers, o.lang);
}
