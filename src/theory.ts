/**
 * «ادبیات تحقیق» (مبانی نظری) همراه ارائه، به‌صورت فایل Word جدا از «پیشینه پژوهش».
 * مسیر: fetchTheoryData (مقاله‌های واقعی OpenAlex + گزیده‌ی متن کامل) ← makeTheory (JSON از مدل) ← Handout ← buildDocx.
 *
 * قواعد صداقت علمی (مثل پیشینه): مدل فقط از گزیده‌های فهرست‌شده می‌نویسد و فقط با {{n}} ارجاع می‌دهد؛ نام/سال/DOI را کد از متادیتا می‌گذارد.
 * مدل مجاز است جایی که منبع کافی نیست «بدون ارجاع» و عمومی بنویسد؛ آن بخش‌ها در پایان فایل صریحاً برچسب «نیازمند منبع» می‌خورند.
 * نام پژوهشگر/سالی که فقط در گزیده آمده مجاز است و حتماً باید «به نقل از» همان منبع باشد (ارجاع ثانویه).
 */
import type { Env } from "./env";
import type { Deck } from "./types";
import { TONES } from "./themes";
import { LlmError, askJson, hasKey } from "./llm";
import { langInfo, type OutLang } from "./lang";
import { deckDigest, type Handout } from "./handout";
import type { TheoryData } from "./theory-data";
import { withCites } from "./review";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

export function normalizeTheory(data: any, topic: string, td: TheoryData, lang?: OutLang): Handout {
  const rtl = langInfo(lang).rtl;
  const papers = td.sources.map((s) => s.item);
  const cited = new Set<number>();
  const track = (t: string) => { for (const m of t.matchAll(/\{\{\s*(\d{1,2})\s*\}\}/g)) cited.add(Number(m[1])); };
  const uncited: string[] = [];
  const para = (label: string, text: string, max: number): string => {
    const raw = str(text).slice(0, max);
    if (!raw) return "";
    track(raw);
    const t = withCites(raw, papers);
    if (!/⟦\(/.test(t) && label) uncited.push(label);
    return label ? `${label}: ${t}` : t;
  };

  const defs = arr(data?.concepts).slice(0, 5).map((c) => para(str(c?.term).slice(0, 80), c?.definition, 700)).filter((t) => t.length > 30);
  const theories = arr(data?.theories).slice(0, 4).map((c) => para(str(c?.name).slice(0, 80), c?.text, 900)).filter((t) => t.length > 30);
  const framework = para("", data?.framework, 1000);
  const summary = para("", data?.summary, 700);
  const intro = para("", data?.intro, 600);
  if (defs.length + theories.length < 2) throw new Error("model returned no valid theoretical foundations");

  const sections: Handout["sections"] = [];
  if (defs.length) sections.push({ heading: rtl ? "تعاریف و مفاهیم کلیدی" : "Key Concepts and Definitions", text: "", bullets: [], paras: defs });
  if (theories.length) sections.push({ heading: rtl ? "نظریه‌ها و مدل‌های مرتبط" : "Related Theories and Models", text: "", bullets: [], paras: theories });
  if (framework) sections.push({ heading: rtl ? "چارچوب مفهومی پیشنهادی" : "Conceptual Framework", text: framework, bullets: [] });
  if (summary) sections.push({ heading: rtl ? "جمع‌بندی مبانی نظری" : "Summary", text: summary, bullets: [] });
  const note = rtl
    ? `این متن بر پایه‌ی گزیده‌هایی از ${td.sources.length} مقاله‌ی علمی واقعی (OpenAlex) نوشته شده است${td.fullCount ? ` و برای ${td.fullCount} مورد از متن کامل مقاله استفاده شده` : " (فقط از چکیده‌ها)"}. ` +
      (uncited.length ? `بخش‌های بدون ارجاع (${uncited.slice(0, 6).join("، ") || "توضیحات عمومی"}) توضیح عمومی‌اند و پیش‌از استفاده در پایان‌نامه یا مقاله باید با منبع معتبر تکمیل شوند. ` : "") +
      "تعاریف کلاسیک را همیشه با مراجعه به منبع اصلی تطبیق دهید."
    : `Based on excerpts from ${td.sources.length} real scholarly papers (OpenAlex)${td.fullCount ? `, ${td.fullCount} of them from the full text` : " (abstracts only)"}. ` +
      (uncited.length ? "Passages without citation are general explanations and must be completed with a reliable source before use. " : "") +
      "Always verify classic definitions against the original sources.";
  sections.push({ heading: rtl ? "یادداشت درباره‌ی منابع" : "Note on Sources", text: note, bullets: [] });

  return {
    title: str(data?.title).slice(0, 140) || topic,
    intro,
    sections,
    keypoints: [],
    image_query: "",
    kicker: rtl ? "ادبیات تحقیق – فصل ۲ پایان‌نامه" : "Theoretical Foundations",
    // فقط منابعی که واقعاً ارجاع خورده‌اند؛ اگر هیچ نشانگری نبود همه
    refs: (cited.size ? papers.filter((_p, i) => cited.has(i + 1)) : papers).map((p) => p.ref).sort((a, b) => a.localeCompare(b, "en")),
    refsTitle: rtl ? "منابع (OpenAlex)" : "References (OpenAlex)",
  };
}

export async function makeTheory(env: Env, topic: string, deck: Deck, td: TheoryData, o: { tone?: string; model?: string; lang?: OutLang }): Promise<Handout> {
  if (!hasKey(env)) throw new LlmError("کلید API تنظیم نشده است", true);
  const list = td.sources.map((s, i) => `[${i + 1}] ${s.item.title} — ${s.item.authors} (${s.item.year})${s.item.venue ? `, ${s.item.venue}` : ""}${s.type === "review" ? " · review article" : ""}${s.item.cited ? ` · cited by ${s.item.cited}` : ""}\n    ${s.full ? "Excerpts from the full text" : "Abstract"} (your ONLY evidence for this source):\n    ${s.excerpt.replace(/\n/g, "\n    ")}`).join("\n\n");
  const prompt = `Write the "ادبیات تحقیق" (theoretical foundations: key concepts and definitions, theories and models, conceptual framework) chapter section of a Persian thesis / paper about the topic below, about THREE to FOUR A4 pages (about 1000 to 1300 Persian words).
Topic: ${topic}
Presentation title: ${deck.title}
Tone: ${TONES[o.tone ?? ""] ?? TONES.educational}
Presentation content (only to understand the angle of the topic):
${deckDigest(deck).slice(0, 1800)}

Verified sources (real scholarly papers from OpenAlex, numbered):
${list}

Rules:
- Formal academic Persian with correct half-spaces (نیم‌فاصله). Keep the standard English term in parentheses after the Persian term when useful, e.g. «مدل پذیرش فناوری (Technology Acceptance Model)».
- Cite ONLY with the marker {{n}} (n = source number above). NEVER write citation years, DOIs, reference lists or titles yourself, and never cite anything outside the list. Several markers are allowed in one sentence.
- Definitions and theory descriptions must come ONLY from the excerpts: paraphrase them faithfully; never add facts, dates, numbers, authors or claims the excerpts do not support. If an excerpt itself attributes a definition or theory to a named scholar and year, you MAY mention that name/year, but only as a secondary citation: write «به نقل از» before the marker, e.g. «... (دیویس، ۱۹۸۹، به نقل از {{2}})».
- If the sources do not cover something a theory chapter needs, write a short general-knowledge statement WITHOUT any marker and without naming scholars, or skip it. Do not pretend a source says it. Prefer fewer, well-grounded items over many weak ones.
- "intro": 2 sentences (35 to 55 words) on what this chapter covers.
- "concepts": 3 or 4 items {"term":"Persian term (English term)","definition":"one paragraph, 45 to 80 words, definition(s) with markers"}.
- "theories": 2 or 3 items {"name":"Persian name (English)","text":"one paragraph, 60 to 100 words: what the theory/model says, its main constructs, how it relates to the topic, with markers"}; only theories/models actually present in the sources.
- "framework": one paragraph (90 to 130 words) integrating the concepts and theories into a conceptual framework for studying the topic (relationships between the main constructs), grounded in the sources.
- "summary": one paragraph (60 to 90 words).
- Output language is Persian.
Return ONLY one JSON object with exactly this shape:
{"title":"short Persian title of the topic (max 10 words)","intro":"...","concepts":[{"term":"...","definition":"..."}],"theories":[{"name":"...","text":"..."}],"framework":"...","summary":"..."}`;
  const data = await askJson(env, prompt, 8000, o.model, o.lang);
  return normalizeTheory(data, topic, td, o.lang);
}
