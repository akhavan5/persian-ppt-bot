/**
 * جستجوی آنلاین «پشت‌صحنه» برای ساخت ارائه (بدون هیچ تغییری در UI وب/تلگرام) — کاملاً رایگان.
 *
 * منابع (همه‌ی آن‌ها بدون هزینه؛ هر کدام جدا شکست بخورد بقیه ادامه می‌دهند):
 *   ۱) ویکی‌پدیای فارسی + انگلیسی (API رسمی، بدون کلید): چکیده‌ی مقاله‌های مرتبط — متن واقعی، نه فقط عنوان
 *   ۲) DuckDuckGo (نسخه‌ی HTML، بدون کلید): عنوان و خلاصه‌ی نتایج عمومی وب
 *   ۳) اختیاری: Tavily (۱۰۰۰ جستجوی رایگان در ماه) — فقط اگر TAVILY_API_KEY را در داشبورد کلودفلر بگذارید
 *   ۴) اختیاری: Exa (جستجوی معنایی؛ برای متن فارسی هم خوب است) — فقط اگر EXA_API_KEY را بگذارید؛ هر دو (Tavily و Exa) چند کلیدی و چرخشی‌اند
 *
 * خروجی یک یادداشت کوتاه متنی است که فقط به پرامپت مدل اضافه می‌شود. هر خطا/خالی بودن ⇒ رشته‌ی خالی؛
 * یعنی جستجو هرگز ساخت ارائه را خراب یا کند نمی‌کند.
 *
 * متغیرهای اختیاری: WEB_SEARCH=off (خاموش کردن کامل)، TAVILY_API_KEY، EXA_API_KEY
 */
import type { Env } from "./env";
import { askQuick } from "./llm";
import { tavilyEnabled, tavilyFetch } from "./tavily";
import { exaEnabled, exaErrBrief, exaFetch } from "./exa";
import { fetchPapers, openalexEnabled } from "./openalex";

interface Hit { src: string; title: string; text: string; /** موتور جستجو: wiki-fa | wiki-en | ddg | tavily | exa */ via: string }

/** تصویر مرتبط با موضوع (برای اسلایدهای تصویری)؛ desc برای تطبیق با اسلاید */
export interface FoundImage { url: string; desc: string; via: string }
/** papers: مرجع‌های واقعی OpenAlex (نویسندگان، سال، عنوان، مجله، DOI) برای اسلاید منابع؛ چکیده‌ی همان مقاله‌ها داخل notes است */
export interface Research { notes: string; images: FoundImage[]; papers?: string[] }
const EMPTY: Research = { notes: "", images: [] };
/** لوگو، آیکن، بنر و فرمت‌هایی که PowerPoint/PptxGenJS درست نمایش نمی‌دهد */
const BAD_IMG = /\.(svg|gif|webp|ico|avif)(\?|$)|logo|icon|sprite|avatar|banner|placeholder|favicon|emoji|badge/i;

/** تصویر Tavily فقط از منابع بدون واترمارک/لوگو پذیرفته می‌شود (تصویر سایت‌های تجاری و وبلاگ‌ها معمولاً لوگو، شماره‌تلفن یا نشانی سایت رویشان است).
 *  تصویر ردشده جایش با ساخت تصویر هوش مصنوعی (بدون متن) پر می‌شود. */
const CLEAN_IMG_HOSTS = /(^|\.)(wikimedia\.org|wikipedia\.org|unsplash\.com|pexels\.com|pixabay\.com|nasa\.gov|esa\.int|noaa\.gov|usgs\.gov|loc\.gov|si\.edu|europeana\.eu)$/i;
const cleanImgHost = (url: string) => { try { return CLEAN_IMG_HOSTS.test(new URL(url).hostname); } catch { return false; } };

/** ویکی‌پدیا در یادداشت‌های متنی خاموش است (نتیجه‌های بی‌ربط می‌آورد). برای روشن کردن: true. تصاویر ویکی‌پدیا جداست و تغییری نکرده. */
const WIKI_NOTES = false;
/** DuckDuckGo از IPهای کلودفلر تایم‌اوت می‌شود (لاگ واقعی) و هر ارائه را ~۸ ثانیه کند می‌کرد؛ خاموش است. برای روشن کردن: true. */
const DDG_NOTES = false;
const MAX_NOTES_CHARS = 10000;
/** سقف جداگانه‌ی «خلاصه‌ی پژوهشی Exa Deep»: از بودجه‌ی ۱۰ هزار کاراکتری بالا کسر نمی‌شود تا Tavily و بقیه‌ی منبع‌ها کم نیایند */
const EXA_BRIEF_MAX = 7000;
const TIMEOUT_MS = 8_000;
/** Tavily با include_images کندتر است؛ زمان بیشتر می‌گیرد (زیر سقف ۴۵ ثانیه‌ی مرحله‌ی research در workflow) */
const TAVILY_TIMEOUT_MS = 20_000;
const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";
const clean = (s: unknown, n: number) => String(s ?? "").normalize("NFKC").replace(/[\u200e\u200f]/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim().slice(0, n);

export const searchEnabled = (env: Env) => !/^(off|0|false|no)$/i.test((env.WEB_SEARCH || "").trim());

// ---------- پاک‌سازی عبارت جستجو ----------
// متن کاربر («در حوزه مدیریت دانش یک پاورپوینت ده اسلایدی برام بساز») درخواست ساخت است، نه موضوع جستجو.
// اگر همین‌طور به Tavily برود، نتیجه‌ها درباره‌ی «آموزش ساخت پاورپوینت / ۱۰ اسلاید» می‌شود نه خودِ موضوع.
// تعداد اسلاید را هم از منوی ربات می‌گیریم، پس اینجا کاملاً حذف می‌شود.
const NUM_ONES = "یک|دو|سه|چهار|پنج|شش|شیش|هفت|هشت|نه";
const NUM_WORD = `(?:بیست|سی|چهل|پنجاه)(?:\\s+و\\s+(?:${NUM_ONES}))?|یازده|دوازده|سیزده|چهارده|پانزده|شانزده|هفده|هجده|نوزده|${NUM_ONES}|ده`;
const NB = "(?<![\\p{L}\\p{N}])", NA = "(?![\\p{L}\\p{N}])"; // مرز کلمه برای حروف فارسی (\b با یونیکد کار نمی‌کند)
const COUNT_LEAD = "(?:(?:در|با|حدود|حداقل|حداکثر|تقریباً|تقریبا|به\\s*تعداد|در\\s*قالب)\\s+)?";
const COUNT_NUM = `(?:[0-9۰-۹٠-٩]{1,3}|${NUM_WORD})`;
/** «۱۰ اسلاید»، «ده اسلایدی»، «۱۲ تا اسلاید»، «10 slides» */
const SLIDE_COUNT = new RegExp(`${COUNT_LEAD}${NB}(?:${COUNT_NUM}\\s*(?:الی|تا|[-–—])\\s*)?${COUNT_NUM}\\s*(?:تا\\s*)?(?:اسلایدی|اسلاید|slides?)${NA}`, "giu"); // بازه‌ی «۵ الی ۶ اسلاید» هم کامل حذف می‌شود
/** «صفحه» فقط وقتی تعداد اسلاید است که متن از ارائه حرف بزند (تا «سایت ۳ صفحه‌ای» دست نخورد) */
const PAGE_COUNT = new RegExp(`${COUNT_LEAD}${NB}${COUNT_NUM}\\s*(?:تا\\s*)?صفحه(?:[\\u200c\\s]*ای)?${NA}`, "giu");
/** مشخصات زبان/قالب ارائه («پاورپوینت انگلیسی- فارسی»، «ارائه دو زبانه»، «اسلاید به انگلیسی») موضوع نیستند؛ فقط وقتی بلافاصله بعد از واژه‌ی ارائه بیایند حذف می‌شوند (تا موضوعی مثل «ترجمه انگلیسی به فارسی» دست نخورد) */
const LANG = "(?:انگلیسی|فارسی|english|persian|farsi)(?!\s*(?:\u200c|[-–—])?\s*(?:سازی|ساز))";
const PPT_HEAD = "(?:پاور\\s*پوینت|پرزنتیشن|ارائه|اسلایدها|اسلاید|powerpoint|presentation|slides?)(?:\\s*های)?";
const TOPIC_MARK = "(?=\\s+(?:درباره|در\\s*باره|در\\s*مورد|پیرامون|راجع|با\\s+موضوع|به\\s+موضوع|در\\s+حوزه|در\\s+خصوص|about|on)(?![\\p{L}\\p{N}]))";
/** فقط حالت‌های بی‌ابهام: «دو زبانه»، جفت زبان («انگلیسی- فارسی»)، «به (زبان) انگلیسی»، یا یک زبان که بلافاصله بعدش «درباره/در مورد…» بیاید.
 *  «پاورپوینت زبان انگلیسی برای کودکان» یا «پاورپوینت فارسی‌سازی…» موضوع‌اند و دست نمی‌خورند. */
const LANG_SPEC = new RegExp(`${NB}(${PPT_HEAD})\\s+(?:دو\\s*زبانه|دوزبانه|bilingual|${LANG}\\s*(?:[-–—/]|\\s+و\\s+|\\s+به\\s+|\\s+)\\s*${LANG}|به\\s+(?:زبان\\s+)?${LANG}|${LANG}${TOPIC_MARK})${NA}`, "giu");
const PPT_WORDS = /ارائه|پاورپوینت|پاور\s*پوینت|پرزنت|اسلاید|slide|presentation|ppt/i;
/** واژه‌های درخواست («یک پاورپوینت … برام بساز») که ربطی به موضوع ندارند */
const REQ_NOISE = new RegExp(
  `(?:(?:یک|یه)\\s+)?${NB}(?:` +
  "لطفاً|لطفا|پاور\\s*پوینتی|پاور\\s*پوینت|پرزنتیشن|پرزنت|اسلایدها|اسلایدی|اسلاید|powerpoint|pptx|ppt|slides?|presentation|" +
  "می[\\u200c\\s]?خواهم|می[\\u200c\\s]?خوام|نیاز\\s+دارم|لازم\\s+دارم|برایم|برام|برای\\s+من|" +
  "بسازید|بساز|درست\\s+کنید|درست\\s+کن|تهیه\\s+کنید|تهیه\\s+کن|آماده\\s+کنید|آماده\\s+کن|تولید\\s+کن|ایجاد\\s+کن|بنویس|" +
  `ارائه‌ای)${NA}`, "giu");
/** ابتدای عبارت، بخش بی‌خطر: «یک ارائه درباره‌ی …»، «در حوزه‌ی …»، «موضوع …» */
const LEAD_SAFE = /^(?:(?:یک|یه)\s+)?(?:ارائه\s*)?(?:(?:در\s+(?:حوزه|مورد|زمینه|خصوص|باره)(?:[\u200c\s]?ی)?|درباره(?:[\u200c\s]?ی)?|راجع\s+به|پیرامون|با\s+موضوع|به\s+موضوع|موضوع)\s+)+/u;
/** حرف اضافه‌ی ساده‌ی ابتدای عبارت («از درس دوم …»): فقط وقتی اعمال می‌شود که قبلش جمله‌ی درخواست/تعداد حذف شده باشد، تا «به سوی آینده» دست نخورد */
const LEAD_BARE = /^(?:(?:از|در|برای|به)\s+)+/u;
/** انتهای عبارت: حرف اضافه/نشانه‌ی مفعول آویزان بعد از حذف واژه‌های درخواست */
const TRAIL_FILLER = /(?:[\s،,.:;!؟?\-–—]+(?:و|را|رو|از|در|به|با|برای|که|تا|هم|یه|یک))+[\s،,.:;!؟?\-–—]*$/u;

/** عبارت تمیز برای موتورهای جستجو: بدون تعداد اسلاید و بدون جمله‌ی درخواست ساخت. اگر چیزی نماند، متن اصلی. */
export function searchQuery(topic: string): string {
  const orig = String(topic ?? "").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
  const quoted = orig.match(/[«“"]([^»”"]{4,150})[»”"]/)?.[1]; // موضوع داخل «» مطمئن‌ترین سرنخ است
  if (quoted) return quoted.replace(/\s+/g, " ").trim();
  let q = orig.replace(LANG_SPEC, "$1").replace(SLIDE_COUNT, " ");
  if (PPT_WORDS.test(q)) q = q.replace(PAGE_COUNT, " ");
  q = q.replace(REQ_NOISE, " ");
  const changed = q.replace(/\s+/g, " ").trim() !== orig.replace(/\s+/g, " ").trim(); // آیا چیزی از جمله‌ی درخواست حذف شد؟
  q = q.replace(/\s+/g, " ").replace(/^[\s،,.:;!؟?\-–—]+|[\s،,.:;!؟?\-–—]+$/g, "");
  q = q.replace(LEAD_SAFE, "");
  if (changed) q = q.replace(LEAD_BARE, "").replace(TRAIL_FILLER, "");
  q = q.replace(/\s+/g, " ").trim();
  return q.length >= 2 ? q : orig.trim();
}

/** استخراج عبارت جستجو با «مدل انتخابی کاربر»؛ هر خطا/تایم‌اوت/خروجی نامعتبر ⇒ برگشت به searchQuery */
const QUERY_SYSTEM =
  "You extract a web-search query from a user's request to build a presentation. " +
  "Output ONLY the core scientific/educational topic as a short search phrase (max 12 words), in the same language as the topic. " +
  "Remove: build commands, slide counts, design/colors/fonts, images, notes, output format, slide lists, and presenter/lecture instructions. " +
  "Keep grade or lesson names only if the topic itself depends on them. No quotes, no explanation, a single line.";
export async function extractQuery(env: Env, topic: string, modelId?: string): Promise<string> {
  const fallback = searchQuery(topic);
  try {
    const raw = await askQuick(env, QUERY_SYSTEM, String(topic ?? "").slice(0, 1500), { modelId, maxTokens: 80, timeoutMs: 8000 });
    const q = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").replace(/^[\s\S]*<\/think>/i, " ")
      .split("\n").map((l) => l.trim()).find(Boolean)?.replace(/^(?:query|عبارت(?:\s*جستجو)?|موضوع)\s*[:：]\s*/i, "")
      .replace(/[«»"“”`*]/g, " ").replace(/\s+/g, " ").trim() ?? "";
    if (q.length < 2 || q.length > 150) { console.log("research-query-llm-invalid", JSON.stringify(raw.slice(0, 120))); return fallback; }
    console.log("research-query-llm", q);
    return q;
  } catch (e) {
    console.error("extractQuery", e instanceof Error ? e.message : e);
    return fallback;
  }
}

/** ویکی‌پدیا: جستجوی متنی + چکیده‌ی مقاله‌ها در یک درخواست */
async function wikipedia(lang: "fa" | "en", query: string, limit: number): Promise<Hit[]> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  const p: Record<string, string> = {
    action: "query", format: "json", formatversion: "2", generator: "search", gsrsearch: query.slice(0, 250), gsrlimit: String(limit),
    prop: "extracts", exintro: "1", explaintext: "1", exchars: "650", exlimit: String(limit),
  };
  for (const k in p) u.searchParams.set(k, p[k]);
  const r = await fetch(u, { headers: { "user-agent": UA, "api-user-agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`wikipedia ${lang} ${r.status}`);
  const pages = ((await r.json()) as any)?.query?.pages;
  if (!Array.isArray(pages)) return [];
  return pages
    .sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0))
    .filter((x: any) => x?.extract)
    .map((x: any) => ({ src: `${lang}.wikipedia.org`, title: clean(x.title, 100), text: clean(x.extract, 650), via: `wiki-${lang}` }));
}

/** DuckDuckGo HTML (بدون کلید). ممکن است گاهی محدود شود؛ در آن صورت فقط نادیده گرفته می‌شود. */
async function duckduckgo(query: string, limit: number): Promise<Hit[]> {
  const r = await fetch("https://html.duckduckgo.com/html/", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "Mozilla/5.0 (compatible; persian-ppt-bot/1.0)", "accept-language": "fa,en;q=0.8" },
    body: new URLSearchParams({ q: query.slice(0, 300), ...(/آخرین|اخیر|جدید|امروز|latest|news/i.test(query) ? { df: "m" } : {}) }).toString(), // موضوع‌های «آخرین/اخیر»: فقط نتایج یک ماه گذشته
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`duckduckgo ${r.status}`);
  const html = await r.text();
  const out: Hit[] = [];
  const re = /<a[^>]+class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < limit) {
    let host = "";
    try {
      const raw = m[1].startsWith("//") ? "https:" + m[1] : m[1];
      const link = new URL(raw);
      host = new URL(link.searchParams.get("uddg") || raw).hostname.replace(/^www\./, "");
    } catch { /* آدرس نامعتبر */ }
    const text = clean(m[3], 400);
    if (host && text) out.push({ src: host, title: clean(m[2], 110), text, via: "ddg" });
  }
  return out;
}

/** Tavily (اختیاری، سطح رایگان) */
async function tavily(env: Env, query: string, limit: number, sink?: FoundImage[]): Promise<Hit[]> {
  if (!tavilyEnabled(env)) return [];
  // چند کلید: اگر سهمیه‌ی یک کلید پر شد خودکار با کلید بعدی تکرار می‌شود (tavily.ts)
  const r = await tavilyFetch(env, "search", { query: query.slice(0, 380), max_results: limit, search_depth: "basic", ...(sink ? { include_images: true, include_image_descriptions: true } : {}) }, TAVILY_TIMEOUT_MS);
  if (!r.ok) throw new Error(`tavily ${r.status}`);
  const j = (await r.json()) as any;
  if (sink && Array.isArray(j?.images)) { // تصویرها یا رشته‌ی نشانی‌اند یا {url, description}
    for (const im of j.images) {
      const url = typeof im === "string" ? im : String(im?.url ?? "");
      if (/^https:\/\//i.test(url) && !BAD_IMG.test(url) && cleanImgHost(url)) sink.push({ url, desc: clean(typeof im === "string" ? "" : im?.description, 200), via: "tavily" });
    }
  }
  return (Array.isArray(j?.results) ? j.results : []).map((x: any) => {
    let host = ""; try { host = new URL(x.url).hostname.replace(/^www\./, ""); } catch { /* */ }
    return { src: host || "web", title: clean(x.title, 110), text: clean(x.content, 1000), via: "tavily" };
  });
}

/** Exa (اختیاری) در حالت Deep: چند جستجوی پی‌درپی + بررسی شواهد + خلاصه‌ی پژوهشی مستند (گران‌تر و کندتر از Tavily basic، ولی عمیق‌تر).
 *  نوع جستجو با EXA_SEARCH_TYPE عوض می‌شود (deep | deep-lite | auto | lite؛ پیش‌فرض deep). چند کلید: با تمام شدن اعتبار یا محدودیت نرخ، خودکار کلید بعدی (exa.ts) */
const EXA_TYPES = new Set(["deep", "deep-lite", "auto", "lite"]);
/** Deep بین ۴ تا ۱۵ ثانیه طول می‌کشد؛ زیر سقف ۴۵ ثانیه‌ی مرحله‌ی research در workflow */
const EXA_TIMEOUT_MS = 30_000;
const EXA_EXCLUDE = ["facebook.com", "instagram.com", "x.com", "twitter.com", "t.me", "youtube.com", "youtu.be", "tiktok.com", "pinterest.com", "aparat.com", "eitaa.com", "rubika.ir"]; // هم‌سو با BAD_HOSTS
const EXA_SYSTEM = "Research this topic for a Persian-language presentation. Prefer authoritative, educational, official and encyclopedic sources (universities, government, textbooks, reputable news and reference sites), and include Persian-language sources when the topic is Iranian or in Persian. Avoid social media, forums, shops and ad-driven pages. Be factual and specific: key definitions, figures, dates, names and examples. Do not pad with generic advice.";
const EXA_OUTPUT = { type: "text", description: "A concise, factual research brief written in Persian (Farsi): the most important facts, figures, dates and examples about the topic, grounded in the sources found." };

async function exa(env: Env, query: string, limit: number): Promise<Hit[]> {
  if (!exaEnabled(env)) return [];
  const want = (env.EXA_SEARCH_TYPE ?? "").trim().toLowerCase();
  const type = EXA_TYPES.has(want) ? want : "deep";
  const base = { query: query.slice(0, 380), numResults: limit, excludeDomains: EXA_EXCLUDE, moderation: true, contents: { highlights: { maxCharacters: 1200 } } };
  let fellBack = false;
  let r = await exaFetch(env, "search", { ...base, type, systemPrompt: EXA_SYSTEM, outputSchema: EXA_OUTPUT }, EXA_TIMEOUT_MS);
  if (r.status === 400 || r.status === 403 || r.status === 422) { // پارامتری رد شد یا برای این حساب مجاز نیست (Deep، systemPrompt، outputSchema، moderation…): یک بار با کمترین پارامتر تا تحقیق از دست نرود
    const why = exaErrBrief(await r.clone().text().catch(() => ""));
    console.error("exa rich request rejected", r.status, "type:", type, why);
    if (why.startsWith("[html-block]")) throw new Error(`exa ${r.status} blocked by firewall`); // بلاک شبکه است نه پارامتر؛ تکرار بی‌فایده است
    r = await exaFetch(env, "search", { query: base.query, numResults: limit, contents: { highlights: { maxCharacters: 1200 } } }, 20_000);
    fellBack = true;
  }
  if (!r.ok) throw new Error(`exa ${r.status}`);
  const j = (await r.json()) as any;
  const hits: Hit[] = [];
  // خلاصه‌ی Deep: شماره‌های درون‌متنی [1][2] در پاسخ API به هیچ لیستی وصل نیستند (در مستندات Exa فقط output.grounding[].citations = {url,title} هست و نگاشتی به این شماره‌ها ندارد)، پس حذف می‌شوند؛ به‌جایش منبع‌های واقعیِ grounding در انتهای خلاصه می‌آید
  const rawBrief = typeof j?.output?.content === "string" ? String(j.output.content).replace(/(?:\s*\[\d+\])+/g, "") : "";
  const briefAll = rawBrief ? clean(rawBrief, EXA_BRIEF_MAX) : "";
  const cut = Math.max(briefAll.lastIndexOf(". "), briefAll.lastIndexOf("؛ "), briefAll.lastIndexOf("] "));
  let brief = rawBrief.length > EXA_BRIEF_MAX && cut > EXA_BRIEF_MAX * 0.65 ? briefAll.slice(0, cut + 1) : briefAll; // اگر طولانی بود در پایان یک جمله قطع شود، نه وسط کلمه // خلاصه‌ی مستندِ Exa؛ اول از همه می‌آید
  if (brief) {
    // output.grounding: [{ field, citations: [{ url, title }], confidence: low|medium|high }] — منبع‌های هر فیلد (برای خروجی text فیلد «content»)
    const hosts = new Set<string>();
    let lowConf = false;
    for (const g of Array.isArray(j?.output?.grounding) ? j.output.grounding : []) {
      if (g?.confidence === "low") lowConf = true;
      for (const c of Array.isArray(g?.citations) ? g.citations : []) {
        try { hosts.add(new URL(c.url).hostname.replace(/^www\./, "")); } catch { /* */ }
      }
    }
    if (hosts.size) brief += ` (منبع‌های این خلاصه: ${[...hosts].slice(0, 12).join("، ")}${lowConf ? " — اطمینان بخشی از آن پایین گزارش شده؛ ادعاهای دقیق عددی را با احتیاط بگیر" : ""})`;
  }
  if (brief) hits.push({ src: "exa.ai", title: "خلاصه‌ی پژوهشی (Exa Deep)", text: brief, via: "exa" });
  for (const x of Array.isArray(j?.results) ? j.results : []) {
    let host = ""; try { host = new URL(x.url).hostname.replace(/^www\./, ""); } catch { /* */ }
    const hl = Array.isArray(x?.highlights) ? x.highlights.join(" ") : "";
    const text = clean(hl || x.summary || x.text, 1000);
    if (text) hits.push({ src: host || "web", title: clean(x.title, 110), text, via: "exa" });
  }
  console.log("exa", fellBack ? "FALLBACK-simple" : `requested:${type}`, `resolved:${j?.resolvedSearchType || "-"}`, `results:${hits.length - (brief ? 1 : 0)}`, brief ? "brief:yes" : "brief:no", j?.costDollars?.total ?? "");
  return hits;
}

/** نرمال‌سازی فارسی: ی/ک عربی، نیم‌فاصله، اعراب، حروف بزرگ */
const norm = (s: string) => s.toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u0640]/g, "").replace(/\u200c/g, " ");
const STOP = new Set(["و", "در", "به", "از", "که", "با", "برای", "این", "آن", "را", "یا", "درباره", "مورد", "ارائه", "پاورپوینت", "اسلاید", "دیدگاه", "دیدگاهها", "نگاه", "نظر", "نظرات", "استاد", "دکتر", "آقای", "بررسی", "تحلیل", "چیست", "چگونه", "آخرین", "وضعیت", "سناریو", "سناریوها", "سناریوی", "سناریوهای", "پیش", "رو", "روی", "پیشرو", "آینده", "تحولات", "چشم", "انداز", "اخیر", "جدید", "مورد", "بین", "رابطه", "خصوص", "زمینه", "پیرامون", "موضوع", "مسئله", "مساله", "ماجرا", "خبر", "اخبار", "علت", "دلایل", "دلیل", "همه", "چه", "چرا", "the", "of", "and", "in", "to", "for", "a", "about", "presentation"]);
/** کلمه‌های معنادار پرسش */
const keyTokens = (q: string) => norm(q).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 2 && !STOP.has(t));
/** نتایج بی‌ربط (جستجوی متنی ویکی‌پدیا/وب گاهی فقط یک کلمه‌ی مشترک دارند) حذف می‌شوند:
 *  دست‌کم بخش بزرگی از کلمه‌های موضوع باید در عنوان/متن بیاید (با چشم‌پوشی از فاصله و نیم‌فاصله: «رحیم‌پور» = «رحیم پور») */
function matchCount(tokens: string[], h: Hit): number {
  const words = norm(`${h.title} ${h.text}`).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const bag = new Set(words);
  for (let i = 0; i + 1 < words.length; i++) bag.add(words[i] + words[i + 1]); // «رحیم‌پور» = «رحیم پور»
  const same = (t: string, w: string) => t === w || (t.length >= 4 && w.length >= 4 && (w.startsWith(t) || t.startsWith(w))); // ایران ~ ایرانی (بدون تطبیق وسط کلمه)
  return tokens.filter((t) => { for (const w of bag) if (same(t.replace(/\s+/g, ""), w)) return true; return false; }).length;
}
/** حداقل نیمی از کلمه‌های اصلی (و دست‌کم دو کلمه) باید بیاید؛ پرسش‌های ۱ یا ۲ کلمه‌ای همه را می‌خواهند */
function relevant(tokens: string[], h: Hit): boolean {
  if (BAD_HOSTS.test(h.src)) return false;
  if (!tokens.length) return true;
  const hit = matchCount(tokens, h);
  return hit >= Math.min(2, tokens.length) && hit / tokens.length >= (tokens.length <= 2 ? 1 : 0.5);
}
/** شبکه‌های اجتماعی/ویدیویی منبع مناسبی برای یادداشت پژوهشی نیستند */
const BAD_HOSTS = /(facebook|instagram|twitter|(^|\.)x\.com|t\.me|telegram|youtube|youtu\.be|tiktok|pinterest|aparat|eitaa|rubika)/i;

const safe = (name: string, p: Promise<Hit[]>): Promise<Hit[]> => p.catch((e) => { console.error("search", name, e instanceof Error ? e.message : e); return []; });

async function researchNotes(env: Env, q: string, sink: FoundImage[], paid: boolean): Promise<string> {
  try {
    const useTav = tavilyEnabled(env);
    const useExa = exaEnabled(env);
    const useWeb = useTav || useExa;
    // کاربران رایگان: متن پژوهشی اختصاصی Exa در اولویت است؛ Tavily فقط وقتی
    // Exa متن Deep قابل استفاده‌ای نداد (یا در دسترس نبود) فراخوانی می‌شود.
    // کاربران پلن‌دار: مسیر قبلی بدون تغییر، با اجرای موازی هر دو سرویس.
    let tav: Hit[] = [];
    let exr: Hit[] = [];
    if (paid) {
      [tav, exr] = await Promise.all([
        safe("tavily", tavily(env, q, useTav ? 10 : 5, sink)),
        safe("exa", exa(env, q, useTav ? 8 : 10)),
      ]);
    } else {
      exr = await safe("exa", exa(env, q, 10));
      const exaBriefReady = exr.some((h) => h.via === "exa" && h.src === "exa.ai" && h.text.trim().length >= 200);
      if (!exaBriefReady) {
        exr = []; // نتیجه‌های خام Exa جایگزین متن پژوهشی Deep نیستند؛ در این حالت فقط fallback نمایش داده شود.
        if (useTav) tav = await safe("tavily-fallback", tavily(env, q, 10, sink));
      }
    }
    const [wfa, wen, ddg] = await Promise.all([
      WIKI_NOTES ? safe("wiki-fa", wikipedia("fa", q, 3)) : Promise.resolve([] as Hit[]),
      WIKI_NOTES && /[A-Za-z]{3}/.test(q) ? safe("wiki-en", wikipedia("en", q, 2)) : Promise.resolve([] as Hit[]),
      DDG_NOTES ? safe("ddg", duckduckgo(q, 5)) : Promise.resolve([] as Hit[]),
    ]);
    const tokens = keyTokens(q);
    const raw: Record<string, Hit[]> = { "wiki-fa": wfa, tavily: tav, exa: exr, ddg, "wiki-en": wen };
    const order = useWeb ? ["tavily", "exa", "wiki-fa", "ddg", "wiki-en"] : ["wiki-fa", "tavily", "exa", "ddg", "wiki-en"]; // از هر منبع به‌نوبت برداشته می‌شود تا یکی بقیه را پر نکند
    const lists = order.map((k) => ((k === "tavily" || k === "exa") && useWeb) ? raw[k] : raw[k].filter((h) => { // Tavily و Exa بدون فیلتر؛ ویکی‌پدیا و DuckDuckGo فقط با فیلتر ارتباط (جستجوی متنی‌شان گاهی فقط یک کلمه‌ی مشترک دارد)
      const ok = relevant(tokens, h);
      if (!ok) console.log("research-drop", h.via, h.src, `${matchCount(tokens, h)}/${tokens.length}`, "|", h.title.slice(0, 70)); // برای عیب‌یابی: چرا نتیجه‌ای کنار گذاشته شد
      return ok;
    }));
    console.log("research-tokens", tokens.join(","));
    // فقط در لاگ Worker (داشبورد کلودفلر ← Logs): هر منبع چند نتیجه آورد → چند تا ماند
    console.log("research", JSON.stringify(Object.fromEntries(order.map((k, i) => [k, `${raw[k].length}→${lists[i].length}`]))), useWeb ? "mode:web-first" : "mode:filtered", "q:", q.slice(0, 80));
    const lines: string[] = [];
    const seen = new Set<string>();
    let used = 0;
    for (let i = 0; used < MAX_NOTES_CHARS; i++) {
      let any = false;
      for (const l of lists) {
        const h = l[i];
        if (!h) continue;
        any = true;
        const key = (h.src + h.title).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const line = `- [${h.src} · ${h.via}] ${h.title}: ${h.text}`;
        const isBrief = h.via === "exa" && h.src === "exa.ai"; // خلاصه‌ی Deep: بودجه‌ی جدا (EXA_BRIEF_MAX)
        if (!isBrief && used + line.length > MAX_NOTES_CHARS) continue;
        lines.push(line);
        console.log("research-hit", h.via, h.src, "|", h.title.slice(0, 90));
        if (!isBrief) used += line.length;
      }
      if (!any) break;
    }
    return lines.join("\n");
  } catch (e) {
    console.error("researchTopic", e instanceof Error ? e.message : e);
    return "";
  }
}

/** تصویر اصلی مقاله‌های ویکی‌پدیای فارسی که عنوانشان به موضوع می‌خورد (رایگان، با مجوز مشخص) */
async function wikiImages(q: string): Promise<FoundImage[]> {
  const u = new URL("https://fa.wikipedia.org/w/api.php");
  const p: Record<string, string> = { action: "query", format: "json", formatversion: "2", generator: "search", gsrsearch: q.slice(0, 250), gsrlimit: "4", prop: "pageimages", piprop: "thumbnail", pithumbsize: "1000", pilimit: "4" };
  for (const k in p) u.searchParams.set(k, p[k]);
  const r = await fetch(u, { headers: { "user-agent": UA, "api-user-agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`wiki images ${r.status}`);
  const pages = ((await r.json()) as any)?.query?.pages;
  if (!Array.isArray(pages)) return [];
  const tokens = keyTokens(q);
  return pages
    .sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0))
    .filter((x: any) => x?.thumbnail?.source && !BAD_IMG.test(x.thumbnail.source) && relevant(tokens, { src: "fa.wikipedia.org", title: clean(x.title, 100), text: "", via: "wiki-fa" }))
    .map((x: any) => ({ url: String(x.thumbnail.source), desc: clean(x.title, 100), via: "wiki-fa" }));
}

/** پژوهش پشت‌صحنه: یادداشت متنی برای مدل + تصاویر مرتبط برای اسلایدها. در هر مشکلی خالی. */
export async function researchTopic(env: Env, topic: string, modelId?: string, opts: { papers?: boolean; paid?: boolean } = {}): Promise<Research> {
  const web = searchEnabled(env);
  const wantPapers = !!opts.papers && openalexEnabled(env); // مقاله‌ها از WEB_SEARCH مستقل‌اند (WEB_SEARCH=off فقط جستجوی وب را می‌بندد)
  if (!web && !wantPapers) return EMPTY;
  const q = await extractQuery(env, topic, modelId); // یک بار؛ برای یادداشت‌ها، تصاویر و مقاله‌ها
  const sink: FoundImage[] = [];
  const [webNotes, wiki, papers] = await Promise.all([
    web ? researchNotes(env, q, sink, opts.paid === true).catch(() => "") : Promise.resolve(""),
    web ? wikiImages(q).catch((e) => { console.error("wikiImages", e instanceof Error ? e.message : e); return [] as FoundImage[]; }) : Promise.resolve([] as FoundImage[]),
    wantPapers ? fetchPapers(env, q, modelId).catch(() => null) : Promise.resolve(null),
  ]);
  const notes = [webNotes, papers?.notes ? `Peer-reviewed papers (OpenAlex), most relevant first:\n${papers.notes}` : ""].filter(Boolean).join("\n");
  const seen = new Set<string>();
  const images = [...sink, ...wiki].filter((i) => !seen.has(i.url) && seen.add(i.url)).slice(0, 14);
  console.log("research-images", JSON.stringify(images.map((i) => `${i.via}:${new URL(i.url).hostname}`)));
  return { notes, images, papers: papers?.refs };
}
