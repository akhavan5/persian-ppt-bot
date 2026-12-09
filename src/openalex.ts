/**
 * مقالات پژوهشی واقعی از OpenAlex (openalex.org) برای ساخت ارائه.
 *
 * چه زمانی اجرا می‌شود؟ (wantPapers) فقط وقتی کاربر تنظیم «مقالات پژوهشی» را صریحاً روشن کرده باشد؛ پیش‌فرض در همه‌ی حالت‌ها خاموش است. و البته OPENALEX_API_KEY باید تنظیم شده باشد. هر خطا/خالی بودن ⇒ null؛ یعنی ساخت ارائه هرگز خراب یا کند نمی‌شود.
 *
 * خروجی دو چیز است:
 *   notes — خط‌های یادداشت (عنوان، نویسندگان، سال، چکیده) که کنار یادداشت‌های جستجوی وب به پرامپت مدل می‌روند
 *   refs  — مرجع‌های آماده‌ی واقعی (نویسندگان، سال، عنوان، مجله، DOI) برای اسلاید «منابع»؛ مدل فقط از میانشان انتخاب می‌کند و چیزی نمی‌سازد
 *
 * هزینه: از ۱۳ فوریه‌ی ۲۰۲۶ کلید API لازم است (رایگان). کلید رایگان بودجه‌ی روزانه‌ی حدود ۱ دلار دارد (نیمه‌شب UTC ریست می‌شود)
 * و هر جستجو حدود ۰٫۰۰۱ دلار است (نمونه‌ی پاسخ /rate-limit در مستندات؛ قیمت قطعی نیست). برای همین:
 *   • یک شمارنده‌ی روزانه در KV (OPENALEX_DAILY_CAP، پیش‌فرض ۹۵۰) قبل از رسیدن به سقف OpenAlex جلوی درخواست را می‌گیرد
 *   • با ۴۲۹ «daily_budget» یا خطای کلید (۴۰۱/۴۰۳) تا نیمه‌شب UTC (یا یک ساعت) خاموش می‌شود
 * چند کلید (اختیاری): OPENALEX_API_KEY می‌تواند فهرستی با جداکننده‌ی کاما/خط‌جدید باشد؛ درخواست‌ها بین کلیدها می‌چرخد، هر کلید سقف و کلید خاموش جدا دارد و اگر یکی تمام یا رد شد، کلید بعدی جایش را می‌گیرد.
 * توجه: OpenAlex کلید رایگان را شخصی و محدود به شبکه/دامنه‌ی ایمیل صادر می‌کند؛ استفاده از چند کلید باید مطابق شرایط خودشان باشد (راه رسمیِ ظرفیت بیشتر: اعتبار پیش‌پرداخت روی یک کلید).
 *
 * قابلیت‌های OpenAlex که استفاده می‌شوند:
 *   • search.title_abstract_keywords (پیش‌فرض خود openalex.org) + rerank=true (بازچینی ۱۰۰ نتیجه‌ی اول؛ +۰٫۰۰۱$)
 *   • فیلتر type:article|review، بازه‌ی سال، language:en، has_abstract، is_retracted (با تکرار بدون محدودیت اگر نتیجه کم بود)
 *   • کوئری دوم sort=cited_by_count:desc برای «پژوهش‌های بنیادین/پراستناد»؛ امتیاز نهایی = ارتباط + استناد + تازگی
 *   • open_access.oa_url / is_oa، cited_by_count، biblio (جلد/شماره/صفحه)، primary_topic برای مرجع کامل‌تر
 *   • search.semantic (جستجوی معنایی؛ حداکثر ۵۰ نتیجه، ۱ درخواست در ثانیه، فقط ۱۷ فیلتر مجاز) فقط برای پیشینه‌ی پژوهش؛ نتیجه‌اش با جستجوی کلیدواژه‌ای ادغام می‌شود (مقاله‌ای که هر دو پیدا کنند امتیاز بیشتری می‌گیرد)
 *   • group_by (publication_year، پژوهشگران، مجله‌ها، موضوع‌ها، سهم دسترسی آزاد، کشورها) برای «نگاه کمّی» پیشینه‌ی پژوهش و آمار اسلاید
 *   • تکرار خودکار با backoff برای ۴۲۹ (غیر از بودجه‌ی روزانه)، ۵xx و timeout
 * شمارنده‌ی روزانه به «واحد» (هزار یکم دلار) حساب می‌شود: جستجو ۱، rerank +۱، group_by همراه search ۱.
 *
 * متغیرها: OPENALEX_API_KEY (الزامی برای فعال شدن)، OPENALEX_DAILY_CAP (اختیاری)
 */
import type { Env } from "./env";
import { askQuick } from "./llm";

export interface Papers { /** خط‌های یادداشت برای مدل (با چکیده) */ notes: string; /** مرجع‌های آماده برای اسلاید منابع */ refs: string[] }

const API = "https://api.openalex.org/works";
export const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";
const TIMEOUT_MS = 8_000;
const KEEP_N = 6;   // چند اثر بماند
const NOTES_MAX_CHARS = 3500; // سقف جدا؛ از بودجه‌ی یادداشت‌های وب کسر نمی‌شود
const ABSTRACT_MAX = 480;
const DEFAULT_CAP = 950;
const OFF_KEY = "oa:off";

/** فهرست کلیدها (کاما/فاصله/خط‌جدید)، بدون تکرار */
export const oaKeys = (env: Env): string[] => [...new Set(String(env.OPENALEX_API_KEY ?? "").split(/[\s,;]+/).map((k) => k.trim()).filter(Boolean))];
export const openalexEnabled = (env: Env): boolean => oaKeys(env).length > 0;

/** آیا برای این تنظیمات باید مقاله بیاوریم؟ پیش‌فرض در همه‌ی حالت‌ها خاموش است و فقط انتخاب صریح کاربر (روشن) آن را فعال می‌کند */
export const wantPapers = (s: { papers?: boolean }): boolean => s.papers === true;

const utcDay = () => new Date().toISOString().slice(0, 10);
/** ثانیه‌ی مانده تا نیمه‌شب UTC (زمان ریست بودجه‌ی OpenAlex)؛ حداقل ۶۰ چون کمترین TTL در KV همین است */
export const secondsToMidnightUtc = () => {
  const n = new Date();
  const next = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
  return Math.max(60, Math.ceil((next - n.getTime()) / 1000));
};

const offKey = (i: number) => (i === 0 ? OFF_KEY : `${OFF_KEY}:${i}`);
const cntKey = (i: number) => (i === 0 ? `oa:n:${utcDay()}` : `oa:n:${utcDay()}:${i}`);
export interface Slot { ok: boolean; n: number; key: string; /** شماره‌ی کلید */ i: number }
/** آیا امروز هنوز بودجه هست؟ (فقط می‌خواند). با چند کلید، از یک نقطه‌ی شروع تصادفی می‌چرخد و اولین کلیدِ روشن و دارای ظرفیت را برمی‌گرداند */
export async function budgetLeft(env: Env, need = 1): Promise<Slot> {
  const keys = oaKeys(env), cap = Math.max(1, Math.floor(Number(env.OPENALEX_DAILY_CAP) || DEFAULT_CAP));
  if (!keys.length) return { ok: false, n: 0, key: cntKey(0), i: 0 };
  const start = Math.floor(Math.random() * keys.length);
  for (let t = 0; t < keys.length; t++) {
    const i = (start + t) % keys.length, key = cntKey(i);
    if ((await env.KV.get(offKey(i)).catch(() => null)) !== null) continue;
    const n = Number(await env.KV.get(key).catch(() => "0")) || 0;
    if (n + need > cap) continue;
    return { ok: true, n, key, i };
  }
  console.log("openalex: no key has budget left today", keys.length);
  return { ok: false, n: 0, key: cntKey(0), i: 0 };
}
/** واحد را از سقف روزانه‌ی همان کلید برمی‌دارد (درست پیش از درخواست واقعی) */
export const spend = (env: Env, b: { n: number; key: string }, units = 1) => env.KV.put(b.key, String(Math.round((b.n + units) * 10) / 10), { expirationTtl: 2 * 86400 }).catch(() => {}); // KV اتمی نیست؛ برای یک سقف نرم کافی است
export const switchOff = (env: Env, seconds: number, i = 0) => env.KV.put(offKey(i), "1", { expirationTtl: Math.max(60, seconds) }).catch(() => {});

export const clean = (s: unknown, n: number) => String(s ?? "").normalize("NFKC").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

/** OpenAlex چکیده را به شکل {کلمه: [جایگاه‌ها]} می‌دهد؛ به متن برمی‌گردانیم */
function abstractOf(inv: unknown): string {
  if (!inv || typeof inv !== "object") return "";
  const words: string[] = [];
  for (const [w, idx] of Object.entries(inv as Record<string, unknown>)) {
    if (!Array.isArray(idx)) continue;
    for (const i of idx) if (Number.isInteger(i) && i >= 0 && i < 6000) words[i as number] = w;
  }
  return clean(words.filter(Boolean).join(" ").replace(/^abstract\b[:.\s-]*/i, ""), 4000);
}

/** عبارت جستجوی مقاله: همیشه یک کوئری کوتاه به هوش مصنوعی (مدل انتخابی کاربر) می‌زنیم تا موضوع (فارسی یا انگلیسی، کوتاه یا بلند)
 *  به چند کلمه‌ی علمی انگلیسی مناسب جستجوی عنوان و چکیده‌ی مقاله‌ها تبدیل شود؛ بیشتر متادیتای OpenAlex انگلیسی است.
 *  اگر مدل خطا داد یا خروجی نامعتبر بود و موضوع خودش انگلیسی بود، همان موضوع تمیزشده؛ موضوع فارسیِ ترجمه‌نشده بی‌فایده است ⇒ "" */
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F]/;
const QUERY_SYSTEM =
  "You turn a presentation topic (in any language) into an English academic literature-search query. " +
  "Output ONLY 3 to 8 English keywords or a short phrase suited to searching scholarly paper titles and abstracts, " +
  "using standard scientific terminology. Capture the core research subject; drop slide counts, design or format words, and request phrasing. " +
  "No quotes, no operators, no explanation, a single line.";
export async function englishQuery(env: Env, q: string, modelId?: string): Promise<string> {
  const plain = (s: string) => s.replace(/[^\p{L}\p{N}\s-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 150);
  const fallback = ARABIC_SCRIPT.test(q) ? "" : plain(q);
  try {
    const raw = await askQuick(env, QUERY_SYSTEM, q.slice(0, 300), { modelId, maxTokens: 60, timeoutMs: 8000 });
    const line = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").replace(/^[\s\S]*<\/think>/i, " ").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
    const out = plain(line);
    if (out.length < 3 || ARABIC_SCRIPT.test(out)) { console.log("openalex-query-invalid", JSON.stringify(raw.slice(0, 100))); return fallback; }
    return out;
  } catch (e) {
    console.error("openalex englishQuery", e instanceof Error ? e.message : e);
    return fallback;
  }
}

function authorsOf(w: any): string {
  const names: string[] = (Array.isArray(w?.authorships) ? w.authorships : [])
    .map((a: any) => clean(a?.author?.display_name, 60)).filter(Boolean);
  if (!names.length) return "";
  return names.slice(0, 3).join(", ") + (names.length > 3 ? ", et al." : "");
}
const doiOf = (w: any) => clean(w?.doi, 120).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");

/** یک مقاله‌ی پاک‌سازی‌شده‌ی OpenAlex (برای پیشینه‌ی پژوهش) */
export interface PaperItem {
  authors: string; year: number; title: string; venue: string; doi: string; abstract: string;
  /** مرجع کامل (APA ساده، لاتین) */ ref: string;
  /** ارجاع درون‌متنی، مثل «Smith et al., 2020» */ cite: string;
  /** تعداد استناد (OpenAlex) */ cited: number;
  /** آیا دسترسی آزاد است */ isOa: boolean;
  /** لینک نسخه‌ی آزاد (در صورت وجود) */ oaUrl: string;
  /** موضوع اصلی (OpenAlex) */ topic: string;
}

/** نگاه کمّی به یک حوزه (از group_by): روند سالانه، پرکارترین پژوهشگران، مجله‌ها و موضوع‌ها */
export interface Landscape {
  /** تعداد کل مقاله‌های مرتبط در بازه‌ی سال‌ها */ total: number;
  byYear: { year: number; count: number }[];
  authors: { name: string; count: number }[];
  venues: { name: string; count: number }[];
  topics: { name: string; count: number }[];
  /** درصد مقاله‌های دسترسی آزاد (۰ تا ۱۰۰)؛ null اگر معلوم نشد */ oaPercent: number | null;
  countries: { name: string; count: number }[];
}

const lastNameOf = (full: string) => full.split(/\s+/).filter(Boolean).pop() ?? full;
function citeOf(names: string[], year: number): string {
  const l = names.map(lastNameOf);
  return l.length === 1 ? `${l[0]}, ${year}` : l.length === 2 ? `${l[0]} & ${l[1]}, ${year}` : `${l[0]} et al., ${year}`;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const thisYear = () => new Date().getUTCFullYear();

/** یک درخواست به OpenAlex با تکرار (backoff) برای ۴۲۹ غیر بودجه، ۵xx و timeout. خطای بودجه/کلید ⇒ خاموش‌کردن و null */
export async function oaGet(env: Env, params: Record<string, string>, ki = 0): Promise<any | null> {
  const apiKey = oaKeys(env)[ki] ?? oaKeys(env)[0] ?? "";
  const u = new URL(API);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(u, { headers: { authorization: `Bearer ${apiKey}`, "user-agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (r.ok) return await r.json();
      const body = await r.text().catch(() => "");
      if (r.status === 429 && /daily_budget/.test(body)) { await switchOff(env, secondsToMidnightUtc(), ki); console.error("openalex daily budget spent; key", ki, "off until 00:00 UTC"); return null; }
      if (r.status === 401 || r.status === 403) { await switchOff(env, 3600, ki); console.error("openalex key rejected", ki, r.status, body.slice(0, 120)); return null; }
      if ((r.status === 429 || r.status >= 500) && attempt < 2) { await sleep(700 * 2 ** attempt); continue; }
      console.error("openalex", r.status, body.slice(0, 120));
      return null;
    } catch (e) {
      if (attempt < 2) { await sleep(700 * 2 ** attempt); continue; }
      console.error("openalex fetch", e instanceof Error ? e.message : e);
      return null;
    }
  }
  return null;
}

export const SELECT = "id,doi,display_name,publication_year,authorships,abstract_inverted_index,primary_location,cited_by_count,open_access,biblio,primary_topic,type";
/** فیلتر پایه: مقاله/مرور، انگلیسی، دارای چکیده، غیر ابطال‌شده، از سال from به بعد. relaxed = بدون محدودیت زبان و سال */
const baseFilter = (o: { relaxed?: boolean; fromYear: number; minCited?: number }) => [
  "type:article|review", "has_abstract:true", "is_retracted:false",
  ...(o.relaxed ? [] : ["language:en", `publication_year:${o.fromYear}-${thisYear()}`]),
  ...(o.minCited ? [`cited_by_count:>${o.minCited}`] : []),
].join(",");

export function toItem(w: any): PaperItem | null {
  const title = clean(w?.display_name, 180);
  const year = Number(w?.publication_year) || 0;
  const abs = abstractOf(w?.abstract_inverted_index);
  const names: string[] = (Array.isArray(w?.authorships) ? w.authorships : []).map((a: any) => clean(a?.author?.display_name, 60)).filter(Boolean);
  const authors = authorsOf(w);
  if (title.length < 10 || abs.length < 120 || !authors || year < 1990) return null;
  const venue = clean(w?.primary_location?.source?.display_name, 90);
  const doi = doiOf(w);
  const oaUrl = w?.open_access?.is_oa ? clean(w?.open_access?.oa_url, 200) : "";
  const bi = w?.biblio ?? {};
  const vol = clean(bi.volume, 12), iss = clean(bi.issue, 12), fp = clean(bi.first_page, 12), lp = clean(bi.last_page, 12);
  const biblio = `${vol ? `, ${vol}` : ""}${vol && iss ? `(${iss})` : ""}${fp ? `, ${fp}${lp && lp !== fp ? `–${lp}` : ""}` : ""}`;
  const allNames = names.length > 6 ? names.slice(0, 6).join(", ") + ", et al." : names.join(", ");
  return {
    authors, year, title, venue, doi, abstract: abs,
    ref: `${allNames} (${year}). ${title.slice(0, 160)}${venue ? `. ${venue}${biblio}` : ""}${doi ? `. DOI: ${doi}` : oaUrl ? `. ${oaUrl}` : ""}`,
    cite: citeOf(names, year),
    cited: Math.max(0, Number(w?.cited_by_count) || 0),
    isOa: !!w?.open_access?.is_oa,
    oaUrl,
    topic: clean(w?.primary_topic?.display_name, 80),
  };
}

/** امتیاز ترکیبی: ارتباط (رتبه‌ی بعد از rerank) + استناد (لگاریتمی) + تازگی */
function pick(rel: PaperItem[], landmark: PaperItem[], keep: number, sem: PaperItem[] = []): PaperItem[] {
  const all = new Map<string, { p: PaperItem; r: number }>();
  const keyOf = (p: PaperItem) => p.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  rel.forEach((p, i) => { const k = keyOf(p); if (!all.has(k)) all.set(k, { p, r: rel.length > 1 ? 1 - i / (rel.length - 1) : 1 }); });
  // جستجوی معنایی: مقاله‌ای که کلیدواژه‌ای هم پیدا کرده بود امتیاز ارتباطش بالا می‌رود، وگرنه با رتبه‌ی معنایی (حداکثر ۰٫۸۵) وارد می‌شود
  sem.forEach((p, i) => {
    const k = keyOf(p), r = sem.length > 1 ? 0.85 * (1 - i / (sem.length - 1)) : 0.85;
    const e = all.get(k);
    if (e) e.r = Math.min(1, e.r + 0.15 * (r + 0.3));
    else all.set(k, { p, r });
  });
  // پراستناد‌های بنیادین رتبه‌ی ارتباط متوسط می‌گیرند تا فقط در صورت استناد بالا وارد شوند
  landmark.forEach((p) => { const k = keyOf(p); if (!all.has(k)) all.set(k, { p, r: 0.35 }); });
  const maxC = Math.max(1, ...[...all.values()].map((x) => Math.log1p(x.p.cited)));
  const y = thisYear();
  const scored = [...all.values()].map(({ p, r }) => ({
    p, s: 0.55 * r + 0.3 * (Math.log1p(p.cited) / maxC) + 0.15 * Math.max(0, 1 - (y - p.year) / 10),
  })).sort((a, b) => b.s - a.s);
  return scored.slice(0, keep).map((x) => x.p);
}

/** نتیجه‌ی جستجو + (اختیاری) کوئری پراستناد. relaxed = تکرار بدون فیلتر زبان/سال اگر نتیجه کم بود */
async function fetchCandidates(env: Env, query: string, keep: number, fetchN: number, landmarkN: number, semantic = false): Promise<PaperItem[] | null> {
  const run = async (relaxed: boolean) => {
    const units = 2 + (landmarkN ? 1 : 0) + (semantic ? 1 : 0);
    const b = await budgetLeft(env, units);
    if (!b.ok) return null;
    await spend(env, b, units); const get = (p: Record<string, string>) => oaGet(env, p, b.i); // جستجو + rerank (+ پراستناد) (+ معنایی)
    const common = { "search.title_abstract_keywords": query, select: SELECT };
    const [relData, lmData, semData] = await Promise.all([
      get({ ...common, filter: baseFilter({ relaxed, fromYear: thisYear() - 15 }), per_page: String(fetchN), rerank: "true" })
        .then((d) => d ?? get({ ...common, filter: baseFilter({ relaxed, fromYear: thisYear() - 15 }), per_page: String(fetchN) })), // اگر rerank رد شد بدون آن
      landmarkN
        ? get({ ...common, filter: baseFilter({ relaxed, fromYear: 2000, minCited: 50 }), sort: "cited_by_count:desc", per_page: String(landmarkN) })
        : Promise.resolve(null),
      // معنایی: بدون rerank/sort و فقط با فیلترهای مجاز (cited_by_count و topics.id مجاز نیستند ⇒ ۴۰۰)؛ خطا ⇒ null و نادیده گرفته می‌شود
      semantic
        ? get({ "search.semantic": query, select: SELECT, per_page: "25",
            filter: ["type:article|review", "has_abstract:true", "is_retracted:false", ...(relaxed ? [] : ["language:en", `publication_year:${thisYear() - 15}-${thisYear()}`])].join(",") })
        : Promise.resolve(null),
    ]);
    if (!Array.isArray(relData?.results) && !Array.isArray(semData?.results)) return null;
    const rel = (Array.isArray(relData?.results) ? relData.results as any[] : []).map(toItem).filter((x): x is PaperItem => !!x);
    const lm = Array.isArray(lmData?.results) ? (lmData.results as any[]).map(toItem).filter((x): x is PaperItem => !!x) : [];
    const sem = Array.isArray(semData?.results) ? (semData.results as any[]).map(toItem).filter((x): x is PaperItem => !!x) : [];
    return { rel, lm, sem };
  };
  let got = await run(false);
  if (!got || got.rel.length + got.lm.length + got.sem.length < Math.min(4, keep)) {
    const loose = await run(true); // موضوع کمیاب/غیرانگلیسی ⇒ بدون محدودیت زبان و سال
    if (loose && (!got || loose.rel.length + loose.lm.length + loose.sem.length > got.rel.length + got.lm.length + got.sem.length)) got = loose;
  }
  if (!got) return null;
  const items = pick(got.rel, got.lm, keep, got.sem);
  console.log("openalex", `q:${query.slice(0, 80)}`, `rel:${got.rel.length} landmark:${got.lm.length} semantic:${got.sem.length}→${items.length}`);
  return items.length ? items : null;
}

/** نگاه کمّی به حوزه با group_by؛ full=false فقط روند سالانه و موضوع‌ها (برای آمار اسلاید) */
async function fetchLandscape(env: Env, query: string, full: boolean): Promise<Landscape | null> {
  try {
    const dims = full
      ? ["publication_year", "authorships.author.id", "primary_location.source.id", "primary_topic.id", "open_access.is_oa", "authorships.countries"]
      : ["publication_year", "primary_topic.id"];
    const b = await budgetLeft(env, dims.length);
    if (!b.ok) return null;
    await spend(env, b, dims.length); const get = (p: Record<string, string>) => oaGet(env, p, b.i);
    const from = thisYear() - 9;
    const filter = `type:article|review,is_retracted:false,publication_year:${from}-${thisYear()}`;
    const res = await Promise.all(dims.map((g) => get({ "search.title_abstract_keywords": query, filter, group_by: g })));
    const groups = (i: number): { key: string; name: string; count: number }[] =>
      (Array.isArray(res[i]?.group_by) ? res[i].group_by : []).map((x: any) => ({ key: String(x?.key ?? ""), name: clean(x?.key_display_name, 80), count: Number(x?.count) || 0 }))
        .filter((x: any) => x.name && x.count > 0).sort((a: any, b: any) => b.count - a.count);
    const byYear = groups(0).map((g) => ({ year: Number(g.key), count: g.count })).filter((g) => g.year >= from && g.year <= thisYear()).sort((a, b) => a.year - b.year);
    if (byYear.length < 3) return null;
    const topics = groups(dims.indexOf("primary_topic.id")).slice(0, 4).map(({ name, count }) => ({ name, count }));
    const authors = full ? groups(1).slice(0, 5).map(({ name, count }) => ({ name, count })) : [];
    const venues = full ? groups(2).slice(0, 4).map(({ name, count }) => ({ name, count })) : [];
    let oaPercent: number | null = null;
    if (full) {
      const oa = groups(4), yes = oa.find((g) => g.key === "true")?.count ?? 0, all = oa.reduce((a, g) => a + g.count, 0);
      if (all > 0) oaPercent = Math.round((yes / all) * 100);
    }
    const countries = full ? groups(5).slice(0, 5).map((g) => ({ name: g.name || g.key, count: g.count })) : [];
    return { total: byYear.reduce((a, g) => a + g.count, 0), byYear, authors, venues, topics, oaPercent, countries };
  } catch (e) {
    console.error("fetchLandscape", e instanceof Error ? e.message : e);
    return null;
  }
}

/** یک خط آمار برای یادداشت‌های ارائه (اعداد واقعی OpenAlex؛ سال جاری ناقص است و کنار گذاشته می‌شود) */
function statsLine(l: Landscape): string {
  const yrs = l.byYear.filter((g) => g.year < thisYear());
  if (yrs.length < 3) return "";
  const first = yrs[0], last = yrs[yrs.length - 1];
  const growth = first.count > 0 ? Math.round((last.count / first.count - 1) * 100) : 0;
  return `- [openalex.org · stats] Research output on this topic: ${first.count} scholarly articles in ${first.year} vs ${last.count} in ${last.year}` +
    `${growth ? ` (${growth > 0 ? "+" : ""}${growth}%)` : ""}; ${l.total} articles ${yrs[0].year}-${thisYear()}.` +
    `${l.topics.length ? ` Main research subtopics: ${l.topics.map((t) => t.name).join("; ")}.` : ""}`;
}

/** عبارت جستجو: یک بار از هوش مصنوعی ("" ⇒ نمی‌شود جستجو کرد) */
async function prepare(env: Env, q: string, modelId?: string): Promise<string | null> {
  if (!openalexEnabled(env)) return null;
  const b = await budgetLeft(env, 1);
  if (!b.ok) return null; // خاموش یا به سقف رسیده ⇒ نه کوئری هوش مصنوعی، نه درخواست OpenAlex
  const query = await englishQuery(env, q, modelId);
  return query || null;
}

/** جستجوی مقاله و ساخت یادداشت و مرجع (برای یادداشت‌های پژوهشِ ساخت ارائه). هر مشکلی ⇒ null */
export async function fetchPapers(env: Env, q: string, modelId?: string): Promise<Papers | null> {
  try {
    const query = await prepare(env, q, modelId);
    if (!query) return null;
    const [items, land] = await Promise.all([fetchCandidates(env, query, KEEP_N, 40, 0), fetchLandscape(env, query, false)]);
    if (!items) return null;
    const lines: string[] = [];
    const refs: string[] = [];
    let used = 0;
    const st = land ? statsLine(land) : "";
    if (st) { lines.push(st); used += st.length; }
    for (const p of items) {
      const line = `- [openalex.org · paper ${p.year}${p.cited >= 20 ? ` · cited ${p.cited}` : ""}] ${p.title} — ${p.authors}${p.venue ? ` (${p.venue})` : ""}: ${p.abstract.slice(0, ABSTRACT_MAX)}`;
      if (used + line.length > NOTES_MAX_CHARS) break;
      used += line.length;
      lines.push(line);
      refs.push(p.ref);
    }
    return refs.length ? { notes: lines.join("\n"), refs } : null;
  } catch (e) {
    console.error("fetchPapers", e instanceof Error ? e.message : e);
    return null;
  }
}

/** همه‌ی داده‌ی «پیشینه پژوهش»: مقاله‌های ترکیبی (مرتبط + پراستناد، به ترتیب سال) و نگاه کمّی حوزه. بدون مقاله ⇒ null */
export async function fetchReviewData(env: Env, q: string, modelId?: string, keep = 10): Promise<{ papers: PaperItem[]; landscape: Landscape | null } | null> {
  try {
    const query = await prepare(env, q, modelId);
    if (!query) return null;
    const [items, landscape] = await Promise.all([fetchCandidates(env, query, keep, 50, 12, true), fetchLandscape(env, query, true)]);
    if (!items) return null;
    return { papers: [...items].sort((a, b) => a.year - b.year || b.cited - a.cited), landscape }; // ترتیب تاریخی برای مرور پیشینه
  } catch (e) {
    console.error("fetchReviewData", e instanceof Error ? e.message : e);
    return null;
  }
}

/** سازگاری با کد قبلی: فقط مقاله‌ها */
export const fetchPaperItems = async (env: Env, q: string, modelId?: string, keep = 10): Promise<PaperItem[] | null> =>
  (await fetchReviewData(env, q, modelId, keep))?.papers ?? null;
