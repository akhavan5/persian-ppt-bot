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
 * طبق قوانین OpenAlex هر برنامه فقط یک کلید رایگان داشته باشد (چرخش چند کلید رایگان ممنوع است)؛ برای ظرفیت بیشتر، اعتبار پیش‌پرداخت روی همان کلید.
 *
 * متغیرها: OPENALEX_API_KEY (الزامی برای فعال شدن)، OPENALEX_DAILY_CAP (اختیاری)
 */
import type { Env } from "./env";
import { askQuick } from "./llm";

export interface Papers { /** خط‌های یادداشت برای مدل (با چکیده) */ notes: string; /** مرجع‌های آماده برای اسلاید منابع */ refs: string[] }

const API = "https://api.openalex.org/works";
const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";
const TIMEOUT_MS = 8_000;
const FETCH_N = 12; // چند اثر بخوانیم
const KEEP_N = 6;   // چند اثر بماند
const NOTES_MAX_CHARS = 3500; // سقف جدا؛ از بودجه‌ی یادداشت‌های وب کسر نمی‌شود
const ABSTRACT_MAX = 480;
const DEFAULT_CAP = 950;
const OFF_KEY = "oa:off";

export const openalexEnabled = (env: Env): boolean => !!String(env.OPENALEX_API_KEY ?? "").trim();

/** آیا برای این تنظیمات باید مقاله بیاوریم؟ پیش‌فرض در همه‌ی حالت‌ها خاموش است و فقط انتخاب صریح کاربر (روشن) آن را فعال می‌کند */
export const wantPapers = (s: { papers?: boolean }): boolean => s.papers === true;

const utcDay = () => new Date().toISOString().slice(0, 10);
/** ثانیه‌ی مانده تا نیمه‌شب UTC (زمان ریست بودجه‌ی OpenAlex)؛ حداقل ۶۰ چون کمترین TTL در KV همین است */
const secondsToMidnightUtc = () => {
  const n = new Date();
  const next = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
  return Math.max(60, Math.ceil((next - n.getTime()) / 1000));
};

/** آیا امروز هنوز بودجه هست؟ (فقط می‌خواند، چیزی مصرف نمی‌کند؛ پیش از کوئری هوش مصنوعی صدا زده می‌شود تا وقتی خاموش/پر است یک کوئری بیهوده نزنیم) */
async function budgetLeft(env: Env): Promise<{ ok: boolean; n: number; key: string }> {
  const key = `oa:n:${utcDay()}`;
  if ((await env.KV.get(OFF_KEY).catch(() => null)) !== null) return { ok: false, n: 0, key };
  const cap = Math.max(1, Math.floor(Number(env.OPENALEX_DAILY_CAP) || DEFAULT_CAP));
  const n = Number(await env.KV.get(key).catch(() => "0")) || 0;
  if (n >= cap) { console.log("openalex daily cap reached", n, "/", cap); return { ok: false, n, key }; }
  return { ok: true, n, key };
}
/** یک واحد از سقف روزانه برمی‌دارد (درست پیش از درخواست واقعی) */
const spend = (env: Env, b: { n: number; key: string }) => env.KV.put(b.key, String(b.n + 1), { expirationTtl: 2 * 86400 }).catch(() => {}); // KV اتمی نیست؛ برای یک سقف نرم کافی است
const switchOff = (env: Env, seconds: number) => env.KV.put(OFF_KEY, "1", { expirationTtl: Math.max(60, seconds) }).catch(() => {});

const clean = (s: unknown, n: number) => String(s ?? "").normalize("NFKC").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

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
async function englishQuery(env: Env, q: string, modelId?: string): Promise<string> {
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
}

const lastNameOf = (full: string) => full.split(/\s+/).filter(Boolean).pop() ?? full;
function citeOf(names: string[], year: number): string {
  const l = names.map(lastNameOf);
  return l.length === 1 ? `${l[0]}, ${year}` : l.length === 2 ? `${l[0]} & ${l[1]}, ${year}` : `${l[0]} et al., ${year}`;
}

/** جستجوی مقاله‌ها (یک کوئری هوش مصنوعی + یک درخواست OpenAlex). هر مشکلی ⇒ null. keep = حداکثر تعداد مقاله‌ی نگه‌داشته‌شده */
async function searchPapers(env: Env, q: string, modelId: string | undefined, keep: number, fetchN: number): Promise<PaperItem[] | null> {
  try {
    if (!openalexEnabled(env)) return null;
    const b = await budgetLeft(env);
    if (!b.ok) return null; // خاموش یا به سقف رسیده ⇒ نه کوئری هوش مصنوعی، نه درخواست OpenAlex
    const query = await englishQuery(env, q, modelId); // همیشه یک کوئری کوتاه به هوش مصنوعی
    if (!query) return null;
    await spend(env, b);

    const u = new URL(API);
    u.searchParams.set("search", query);
    u.searchParams.set("filter", "has_abstract:true,is_retracted:false");
    u.searchParams.set("per_page", String(fetchN));
    u.searchParams.set("select", "id,doi,display_name,publication_year,authorships,abstract_inverted_index,primary_location,cited_by_count");
    const r = await fetch(u, { headers: { authorization: `Bearer ${String(env.OPENALEX_API_KEY).trim()}`, "user-agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      if (r.status === 429 && /daily_budget/.test(body)) { await switchOff(env, secondsToMidnightUtc()); console.error("openalex daily budget spent; off until 00:00 UTC"); }
      else if (r.status === 401 || r.status === 403) { await switchOff(env, 3600); console.error("openalex key rejected", r.status, body.slice(0, 120)); } // کلید نامعتبر / فعال‌نشده (key_not_activated)
      else console.error("openalex", r.status, body.slice(0, 120));
      return null;
    }
    const results = ((await r.json()) as any)?.results;
    if (!Array.isArray(results)) return null;

    const seen = new Set<string>();
    const items: PaperItem[] = [];
    for (const w of results) {
      if (items.length >= keep) break;
      const title = clean(w?.display_name, 180);
      const year = Number(w?.publication_year) || 0;
      const abs = abstractOf(w?.abstract_inverted_index);
      const names: string[] = (Array.isArray(w?.authorships) ? w.authorships : []).map((a: any) => clean(a?.author?.display_name, 60)).filter(Boolean);
      const authors = authorsOf(w);
      const key = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
      if (title.length < 10 || abs.length < 120 || !authors || year < 1990 || seen.has(key)) continue;
      seen.add(key);
      const venue = clean(w?.primary_location?.source?.display_name, 90);
      const doi = doiOf(w);
      items.push({
        authors, year, title, venue, doi, abstract: abs,
        ref: `${authors} (${year}). ${title.slice(0, 160)}${venue ? `. ${venue}` : ""}${doi ? `. DOI: ${doi}` : ""}`,
        cite: citeOf(names, year),
      });
    }
    console.log("openalex", `q:${query.slice(0, 80)}`, `results:${results.length}→${items.length}`);
    return items.length ? items : null;
  } catch (e) {
    console.error("fetchPapers", e instanceof Error ? e.message : e);
    return null;
  }
}

/** جستجوی مقاله و ساخت یادداشت و مرجع (برای یادداشت‌های پژوهشِ ساخت ارائه). هر مشکلی ⇒ null */
export async function fetchPapers(env: Env, q: string, modelId?: string): Promise<Papers | null> {
  const items = await searchPapers(env, q, modelId, KEEP_N, FETCH_N);
  if (!items) return null;
  const lines: string[] = [];
  const refs: string[] = [];
  let used = 0;
  for (const p of items) {
    const line = `- [openalex.org · paper ${p.year}] ${p.title} — ${p.authors}${p.venue ? ` (${p.venue})` : ""}: ${p.abstract.slice(0, ABSTRACT_MAX)}`;
    if (used + line.length > NOTES_MAX_CHARS) break;
    used += line.length;
    lines.push(line);
    refs.push(p.ref);
  }
  return refs.length ? { notes: lines.join("\n"), refs } : null;
}

/** مقاله‌های ساختاریافته برای همراه «پیشینه پژوهش» (بیشتر از fetchPapers: تا ۸ مقاله با چکیده‌ی کامل‌تر) */
export const fetchPaperItems = (env: Env, q: string, modelId?: string, keep = 8): Promise<PaperItem[] | null> =>
  searchPapers(env, q, modelId, keep, 20);
