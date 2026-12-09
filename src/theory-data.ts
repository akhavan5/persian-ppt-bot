/**
 * داده‌ی «ادبیات تحقیق» (مبانی نظری): مقاله‌های واقعی OpenAlex که متن کامل (TEI/GROBID) دارند + گزیده‌ی بخش‌های تعریف/نظریه/مدل از متن کامل.
 *
 * چرا متن کامل؟ چکیده فقط «یافته» را می‌گوید، نه تعریف مفاهیم و شرح نظریه‌ها. پس برای چند مقاله‌ی بنیادی/مروری (نه همه‌ی مقاله‌ها)
 * فایل TEI را از content.openalex.org می‌گیریم، فقط پاراگراف‌های تعریفی/نظری را (حدود ۲٫۶ هزار نویسه برای هر مقاله) برمی‌داریم و به مدل می‌دهیم؛
 * مدل فقط از همین گزیده‌ها می‌نویسد. اگر متن کامل نبود/دانلود نشد، همان چکیده جایگزین می‌شود.
 *
 * هزینه (حدود): هر جستجو ۱ واحد (۰٫۰۰۱$)، هر دانلود متن کامل ≈ ۱۰ واحد (۰٫۰۱$) ⇒ حدود ۵۵ واحد برای یک فایل؛ با سقف روزانه‌ی هر کلید (OPENALEX_DAILY_CAP) شمرده می‌شود.
 */
import type { Env } from "./env";
import { askJson } from "./llm";
import type { OutLang } from "./lang";
import {
  SELECT, UA, budgetLeft, clean, englishQuery, oaGet, oaKeys, openalexEnabled, secondsToMidnightUtc, spend, switchOff, thisYear, toItem, type PaperItem,
} from "./openalex";

export interface TheorySource { item: PaperItem; /** شناسه‌ی کوتاه OpenAlex (Wxxxx) */ id: string; type: string; excerpt: string; /** true ⇒ از متن کامل، false ⇒ از چکیده */ full: boolean }
export interface TheoryData { sources: TheorySource[]; concepts: string[]; fullCount: number }

const CONTENT = "https://content.openalex.org/works";
const EXCERPT_MAX = 2600;
const DL_UNITS = 10, MAX_SOURCES = 5, MAX_QUERIES = 4;

const decode = (s: string) => s
  .replace(/<[^>]+>/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, n: string) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&")
  .normalize("NFKC").replace(/\s+/g, " ").trim();

const GOOD_HEAD = /defin|theor|framework|model|concept|background|foundation|overview|terminolog|literature|review|principle|perspective|approach|paradigm|construct|typolog|taxonom/i;
const BAD_HEAD = /method|result|finding|discussion|conclusion|experiment|dataset|data collection|limitation|acknowledg|appendix|implication|funding|conflict|future work|evaluation|analysis|procedure|participants|sample|statistic/i;
const DEF_CUE = /\b(defin(?:e|ed|es|ition|itions)|refers? to|is conceptuali[sz]ed|is understood as|is described as|is characteri[sz]ed|can be seen as|proposed|posits?|argues? that|framework|theory|model|construct|according to)\b/i;

/** پاراگراف‌های تعریفی/نظری از TEI ⇒ گزیده‌ی حداکثر EXCERPT_MAX نویسه (به ترتیب سند) */
export function excerptFromTei(xml: string, queryWords: string[]): string {
  const body = xml.slice(Math.max(0, xml.indexOf("<body")));
  const end = body.indexOf("</body>");
  const text = end > 0 ? body.slice(0, end) : body;
  const paras: { head: string; t: string; score: number; idx: number }[] = [];
  let idx = 0;
  for (const m of text.matchAll(/<div\b[^>]*>([\s\S]*?)<\/div>/g)) {
    const h = /<head\b[^>]*>([\s\S]*?)<\/head>/.exec(m[1]);
    const head = h ? decode(h[1]).slice(0, 80) : "";
    for (const p of m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
      const t = decode(p[1]);
      if (t.length < 160) { idx++; continue; }
      let sc = 0;
      if (head && GOOD_HEAD.test(head)) sc += 3;
      if (head && BAD_HEAD.test(head)) sc -= 4;
      if (/^(1\.?\s*)?introduction/i.test(head)) sc += 1;
      if (DEF_CUE.test(t)) sc += 2;
      const low = t.toLowerCase();
      sc += Math.min(3, queryWords.filter((w) => low.includes(w)).length);
      paras.push({ head, t: t.slice(0, 900), score: sc, idx: idx++ });
    }
  }
  const chosen: typeof paras = [];
  let used = 0;
  for (const p of [...paras].sort((a, b) => b.score - a.score || a.idx - b.idx)) {
    if (p.score < 2) break;
    if (used + p.t.length > EXCERPT_MAX) continue;
    chosen.push(p); used += p.t.length;
    if (used > EXCERPT_MAX - 200) break;
  }
  return chosen.sort((a, b) => a.idx - b.idx).map((p) => (p.head ? `[${p.head}] ` : "") + p.t).join("\n");
}

/** مفاهیم/نظریه‌هایی که باید جستجو شوند: از مدل می‌خواهیم فقط «عبارت جستجوی انگلیسی» بدهد؛ تعریف را خودش نمی‌نویسد */
async function planConcepts(env: Env, topic: string, digest: string, modelId?: string, lang?: OutLang): Promise<string[]> {
  const base = await englishQuery(env, topic, modelId);
  if (!base) return [];
  const out: string[] = [`${base} theoretical framework`, `${base} concept definition`];
  try {
    const d = await askJson(env,
      `List the 2 most important established THEORIES or MODELS and 1 key CONCEPT that a theoretical-foundations chapter of a research proposal about the topic below must cover.\nTopic: ${topic}\nContext: ${digest.slice(0, 700)}\nReturn ONLY JSON: {"queries":["short English academic search phrase for a theory/model/concept (3-7 words)", "..."]} with 2 or 3 phrases; no explanations.`,
      500, modelId, lang);
    for (const q of Array.isArray(d?.queries) ? d.queries : []) {
      const s = clean(q, 90).replace(/[^\p{L}\p{N}\s-]+/gu, " ").replace(/\s+/g, " ").trim();
      if (s.length >= 6 && !/[؀-ۿ]/.test(s) && !out.includes(s)) out.push(s);
    }
  } catch (e) { console.error("planConcepts", e instanceof Error ? e.message : e); }
  return out.slice(0, MAX_QUERIES);
}

const shortId = (id: unknown) => String(id ?? "").replace(/^https?:\/\/openalex\.org\//, "");

async function downloadTei(env: Env, id: string, ki: number): Promise<string | null> {
  const key = oaKeys(env)[ki] ?? oaKeys(env)[0] ?? "";
  try {
    const r = await fetch(`${CONTENT}/${id}.grobid-xml?api_key=${encodeURIComponent(key)}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
    if (r.ok) { const t = await r.text(); return t.length > 2000 ? t.slice(0, 900_000) : null; }
    const body = await r.text().catch(() => "");
    if (r.status === 401 || r.status === 403) await switchOff(env, 3600, ki);
    else if (r.status === 429 && /daily_budget|budget/i.test(body)) await switchOff(env, secondsToMidnightUtc(), ki);
    console.error("openalex content", r.status, id, body.slice(0, 100));
  } catch (e) { console.error("openalex content fetch", id, e instanceof Error ? e.message : e); }
  return null;
}

/** مقاله‌های نظری با متن کامل + گزیده‌ها. کمتر از ۲ منبع ⇒ null (نوشتن بدون منبع ممنوع نیست، اما از چنین داده‌ای فایل نمی‌سازیم) */
export async function fetchTheoryData(env: Env, topic: string, digest: string, modelId?: string, lang?: OutLang): Promise<TheoryData | null> {
  try {
    if (!openalexEnabled(env)) return null;
    const probe = await budgetLeft(env, MAX_QUERIES + DL_UNITS * MAX_SOURCES);
    if (!probe.ok) return null;
    const queries = await planConcepts(env, topic, digest, modelId, lang);
    if (!queries.length) return null;
    const units = queries.length + DL_UNITS * MAX_SOURCES;
    const b = await budgetLeft(env, units); // دوباره (کلید ممکن است عوض شود) و سپس مصرف
    if (!b.ok) return null;
    await spend(env, b, units);
    const common = { select: SELECT, per_page: "8" };
    const flt = (full: boolean) => ["type:article|review", "has_abstract:true", "is_retracted:false", "language:en", `publication_year:1990-${thisYear()}`, ...(full ? ["has_content.grobid_xml:true"] : [])].join(",");
    let fullMode = true;
    let res = await Promise.all(queries.map((q) => oaGet(env, { ...common, "search.title_abstract_keywords": q, filter: flt(true) }, b.i)));
    if (res.every((r) => !Array.isArray(r?.results) || !r.results.length)) { // فیلتر متن کامل رد/خالی شد ⇒ فقط چکیده
      fullMode = false;
      res = await Promise.all(queries.map((q) => oaGet(env, { ...common, "search.title_abstract_keywords": q, filter: flt(false) }, b.i)));
    }
    const pool = new Map<string, { s: TheorySource; score: number; q: number }>();
    res.forEach((r, qi) => {
      const arr: any[] = Array.isArray(r?.results) ? r.results : [];
      arr.forEach((w, rank) => {
        const item = toItem(w); if (!item) return;
        const id = shortId(w?.id); if (!/^W\d+$/.test(id)) return;
        const type = String(w?.type ?? "");
        // مقاله‌ی مروری و پراستناد برای تعریف/نظریه مناسب‌تر است؛ رتبه‌ی ارتباط هم لحاظ می‌شود
        const score = 0.45 * (1 - rank / Math.max(1, arr.length)) + 0.4 * Math.min(1, Math.log1p(item.cited) / Math.log(2000)) + (type === "review" ? 0.15 : 0);
        const cur = pool.get(id);
        if (!cur || score > cur.score) pool.set(id, { s: { item, id, type, excerpt: "", full: false }, score, q: qi });
      });
    });
    // از هر جستجو بهترین‌ها (حداکثر ۲) تا پوشش مفاهیم متنوع شود؛ بعد بقیه با بیشترین امتیاز
    const ranked = [...pool.values()].sort((a, b2) => b2.score - a.score);
    const picked: typeof ranked = [], perQ = new Map<number, number>();
    for (const c of ranked) { if ((perQ.get(c.q) ?? 0) >= 2) continue; picked.push(c); perQ.set(c.q, (perQ.get(c.q) ?? 0) + 1); if (picked.length >= MAX_SOURCES) break; }
    if (picked.length < 2) return null;
    const words = [...new Set(queries.join(" ").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 4 && !["theoretical", "framework", "concept", "definition"].includes(w)))];
    const sources = await Promise.all(picked.map(async ({ s }) => {
      let ex = "", full = false;
      if (fullMode) {
        const xml = await downloadTei(env, s.id, b.i);
        if (xml) { ex = excerptFromTei(xml, words); full = ex.length >= 400; }
      }
      if (!full) ex = s.item.abstract.slice(0, 1500);
      return { ...s, excerpt: ex, full };
    }));
    const concepts = queries;
    return { sources, concepts, fullCount: sources.filter((x) => x.full).length };
  } catch (e) {
    console.error("fetchTheoryData", e instanceof Error ? e.message : e);
    return null;
  }
}
