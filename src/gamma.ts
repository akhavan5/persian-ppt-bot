/**
 * ابزار پولی «پاورپوینت گاما»: ساخت ارائه با API رسمی Gamma (https://developers.gamma.app) — فقط fetch، بدون وابستگی.
 *
 * - احراز هویت: هدر X-API-KEY (secret: wrangler secret put GAMMA_API_KEY). هزینه از کردیت صاحب کلید کم می‌شود؛ بدون آن ابزار خاموش است.
 * - چند کلید (با کاما، «;»، فاصله یا خط جدید): اگر کلیدی نامعتبر، بی‌کردیت یا محدود بود کلید بعدی امتحان می‌شود و آن کلید مدتی کنار می‌ماند.
 *   هر ساخت تا آخر با همان کلیدی که شروع شده دنبال می‌شود (اثر انگشت کلید، نه خود کلید، در وضعیت Workflow می‌ماند).
 * - مسیر: POST /generations (format=presentation) ← GET /generations/{id} ← فایل PPTX (exportAs یا POST /gammas/{id}/export).
 * - قیمت برای کاربر: ۱ اعتبار؛ تا GAMMA_FREE_PAGES صفحه برای همه، بیشتر (تا GAMMA_MAX_PAGES) فقط با پلن فعال (tools.ts).
 * - لینک صفحه‌ی Gamma به کاربر داده نمی‌شود (روی حساب صاحب کلید است)؛ فقط فایل PPTX تحویل می‌شود.
 */
import type { Env } from "./env";
import { exaErrBrief as htmlBrief } from "./exa"; // خلاصه‌ی صفحه‌ی بلاک کلودفلر (کد خطا و عنوان)

const DEFAULT_BASE = "https://public-api.gamma.app/v1.0";
const TIMEOUT_MS = 30_000;

export const GAMMA_FREE_PAGES = 3; // تا این تعداد: ۱ اعتبار معمولی (هر کاربر)
export const GAMMA_MAX_PAGES = 10; // بیشتر از GAMMA_FREE_PAGES: فقط پلن‌دار
export const GAMMA_PROMPT_MAX = 3000;
export const GAMMA_DAILY_MAX = 10; // سقف روزانه‌ی هر کاربر (محافظ کردیت Gamma؛ مدیرها هم)
export const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
/** ارزان‌ترین مدل تصویر (هزینه‌ی هر تصویر در حساب Gamma) */
const IMAGE_MODEL = "flux-1-quick";

export interface GammaStatus {
  id: string;
  state: "pending" | "completed" | "failed";
  gammaId?: string;
  exportUrl?: string;
  error?: string;
}

export class GammaError extends Error {
  constructor(message: string, public status: number, public code?: string, public retryAfter?: number, public body?: unknown) {
    super(message);
    this.name = "GammaError";
  }
  /** خطاهایی که تکرار همان درخواست شاید جواب بدهد (نه کلید/کردیت/ورودی نامعتبر) */
  get retryable() { return this.status === 429 || this.status >= 500 || this.status === 0 || this.code === "waf_block"; }
  get noCredits() { return this.code !== "waf_block" && (this.status === 402 || this.status === 403 || this.code === "insufficient_credits"); }
}

/** user-agent صریح: بعضی فایروال‌ها درخواست بدون آن را با ۴۰۳ HTML رد می‌کنند */
const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";
const MAX_KEYS = 20;
const CD_PREFIX = "gammacd:";
/** کولدان (ثانیه): محدودیت نرخ یک دقیقه، تمام شدن کردیت ۶ ساعت، دسترسی ۵ دقیقه، کلید نامعتبر یک ساعت */
const cooldownFor = (e: GammaError) => (e.status === 429 ? 60 : e.status === 402 || e.code === "insufficient_credits" ? 6 * 3600 : e.status === 403 ? 300 : 3600);
/** فقط خطاهایی که مطمئنیم چیزی ساخته نشده (تا کردیت دو بار خرج نشود): کلید، کردیت، محدودیت نرخ. خطای شبکه و ۵xx نه. */
const failover = (e: unknown): e is GammaError => e instanceof GammaError && (e.status === 401 || e.status === 429 || e.noCredits);

export function gammaKeys(env: Env): string[] {
  const raw = String(env.GAMMA_API_KEY ?? "").replace(/#[^\n]*/g, " ");
  return [...new Set(raw.split(/[\s;,]+/).filter(Boolean))].slice(0, MAX_KEYS);
}
export const gammaEnabled = (env: Env) => gammaKeys(env).length > 0;

async function fingerprint(key: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return [...d.subarray(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** کلیدِ همان اثر انگشت؛ اگر از تنظیمات حذف شده باشد خطا (کلید دیگر آن ساخت را نمی‌بیند) */
async function keyOf(env: Env, print: string): Promise<string> {
  for (const k of gammaKeys(env)) if ((await fingerprint(k)) === print) return k;
  throw new GammaError("کلید Gamma این ساخت دیگر تنظیم نیست", 0, "no_key");
}
const base = (env: Env) => (env.GAMMA_API_BASE?.trim() || DEFAULT_BASE).replace(/\/+$/, "");

/** رله‌ی Vercel (relay/api/search.js): همان EXA_BASE_URL که Exa استفاده می‌کند (مثل https://<پروژه>.vercel.app/api)؛ مسیر Gamma در هدر x-relay-path فرستاده می‌شود. اگر تنظیم نباشد درخواست مستقیم می‌رود */
const relayUrl = (env: Env) => {
  const b = String(env.EXA_BASE_URL ?? "").trim().replace(/\/+$/, "").replace(/\/search$/, "");
  return b ? `${b}/search` : null;
};
const relayToken = (env: Env) => String(env.GAMMA_RELAY_TOKEN || env.EXA_RELAY_TOKEN || "").trim();

type Query = Record<string, string | number | boolean | undefined>;

async function call<T = any>(env: Env, key: string, method: "GET" | "POST" | "DELETE", path: string, opts: { body?: unknown; query?: Query; raw?: BodyInit; headers?: Record<string, string> } = {}): Promise<T> {
  if (!key) throw new GammaError("GAMMA_API_KEY تنظیم نشده است", 0, "no_key");
  const via = relayUrl(env);
  let url = new URL((via ? new URL(DEFAULT_BASE).href : base(env)) + path);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const relay = relayToken(env);
  const headers: Record<string, string> = { "X-API-KEY": key, Accept: "application/json", "User-Agent": UA, ...(relay ? { "x-relay-token": relay } : {}), ...opts.headers };
  let body: BodyInit | undefined = opts.raw;
  if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
  if (via) {
    headers["x-relay-target"] = "gamma";
    headers["x-relay-path"] = url.pathname + url.search;
    url = new URL(via);
  }
  let res: Response;
  try {
    res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    throw new GammaError(`ارتباط با Gamma برقرار نشد: ${String(e).slice(0, 120)}`, 0, "network");
  }
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* پاسخ غیر JSON */ }
  if (via && res.status === 403 && text.trim() === "forbidden") {
    throw new GammaError("رله رمز را نپذیرفت: RELAY_TOKEN در Vercel باید با EXA_RELAY_TOKEN (یا GAMMA_RELAY_TOKEN) یکی باشد", 0, "relay_auth");
  }
  if (res.status === 403 && /<html|<!doctype/i.test(text)) {
    // بلاک فایروال، نه مشکل کلید: کلید عوض یا کنار گذاشته نمی‌شود
    throw new GammaError(`Gamma HTTP 403 ${htmlBrief(text)} ray:${res.headers.get("cf-ray") ?? "-"}`, 403, "waf_block");
  }
  if (!res.ok) {
    const msg = json?.error?.message ?? json?.message ?? (typeof json?.error === "string" ? json.error : "") ?? "";
    const code = json?.error?.code ?? json?.error?.reason ?? json?.code;
    const ra = Number(res.headers.get("Retry-After"));
    throw new GammaError(`Gamma HTTP ${res.status}${msg ? `: ${String(msg).slice(0, 200)}` : text ? `: ${text.slice(0, 120)}` : ""}`, res.status, code ? String(code) : undefined, Number.isFinite(ra) && ra > 0 ? ra : undefined, json ?? text);
  }
  return json as T;
}

// ---------- تمپلیت: Gamma خودش بر اساس موضوع انتخاب نمی‌کند (بدون themeId تم پیش‌فرض حساب است)، پس ما می‌فرستیم ----------
export interface Theme { id: string; name: string; words: string }
/** شناسه‌ی تمِ انتخابی کاربر (حالت دستی)؛ هر چیز نامعتبر = خودکار */
export const normThemeId = (x: unknown): string | undefined => typeof x === "string" && /^[A-Za-z0-9_-]{1,56}$/.test(x) ? x : undefined;
const THEMES_KEY = "gamma:themes:v3:"; // + اثر انگشت کلید (تم‌های سفارشی هر حساب جدا هستند)
/** تم سفارشیِ فارسی: در حساب Gamma تمی با فونت Vazirmatn بساز که در نامش «وزیر» یا vazir باشد؛ برای فارسی خودکار استفاده می‌شود */
const isVazir = (t: Theme) => /vazir|وزیر/i.test(t.name);
/** تم‌های استاندارد Gamma به‌علاوه‌ی تم‌های وزیرِ همان حساب؛ ۱ ساعت در KV. در خطا فهرست خالی (ساخت متوقف نمی‌شود) */
async function themes(env: Env, key: string): Promise<Theme[]> {
  try {
    const cacheKey = THEMES_KEY + (await fingerprint(key));
    const cached = (await env.KV.get(cacheKey, "json")) as Theme[] | null;
    if (cached?.length) return cached;
    const load = async (type: "standard" | "custom"): Promise<Theme[]> => {
      const r = await call<any>(env, key, "GET", "/themes", { query: { type, limit: 50 } });
      return (r?.data ?? []).filter((t: any) => typeof t?.id === "string").map((t: any) => ({ id: t.id, name: String(t.name ?? t.id).slice(0, 40), words: [...(t.toneKeywords ?? []), ...(t.colorKeywords ?? [])].join(" ").toLowerCase() }));
    };
    const custom = await load("custom").then((l) => l.filter(isVazir)).catch(() => [] as Theme[]);
    const out = [...custom, ...(await load("standard"))];
    if (out.length) await env.KV.put(cacheKey, JSON.stringify(out), { expirationTtl: 3600 });
    return out;
  } catch (e) {
    console.error("gamma themes", e instanceof Error ? e.message.slice(0, 200) : e);
    return [];
  }
}

/** تم نهایی: انتخاب دستی کاربر (اگر در حساب همین کلید هست)، وگرنه خودکار؛ برای فارسی اول تم‌های وزیر */
function chooseTheme(list: Theme[], input: { text: string; lang: "fa" | "en"; themeId?: string }): string | undefined {
  const manual = normThemeId(input.themeId);
  if (manual && (!list.length || list.some((t) => t.id === manual))) return manual;
  const vazir = input.lang === "fa" ? list.filter(isVazir) : [];
  const standard = list.filter((t) => !isVazir(t));
  if (!vazir.length) return pickTheme(standard, input.text);
  let h = 0;
  for (const c of input.text) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return pickTheme(vazir, input.text) ?? vazir[h % vazir.length].id;
}

/** موضوع ← کلیدواژه‌های مناسب؛ اولین دسته‌ای که بخورد، وگرنه دسته‌ی آخر (حرفه‌ای) */
const TOPIC_STYLES: [RegExp, string[]][] = [
  [/کودک|دبستان|بازی کودک|مهدکودک|kids|children/i, ["playful", "fun", "bright", "colorful"]],
  [/محیط.?زیست|طبیعت|کشاورز|گیاه|انرژی|environment|nature|energy|agricultur/i, ["green", "natural", "earthy", "organic"]],
  [/پزشک|سلامت|بیمار|دارو|پرستار|روان.?شناس|سلامت روان|health|medic|psycholog/i, ["clean", "calm", "light", "blue"]],
  [/هوش مصنوعی|فناوری|برنامه.?نویس|نرم.?افزار|کامپیوتر|رایانه|شبکه|tech|software|\bAI\b|cyber/i, ["tech", "modern", "futuristic", "dark"]],
  [/هنر|معماری|طراحی|مد و |لباس|عکاسی|\bart\b|design|architect|fashion/i, ["creative", "bold", "stylish", "elegant"]],
  [/تاریخ|ادبیات|فرهنگ|(^|\s)دین($|\s)|اسلام|قرآن|history|literature|culture/i, ["classic", "elegant", "warm", "traditional"]],
  [/./, ["professional", "corporate", "minimal", "clean"]],
];

/** از بین ۵ تم هم‌خوان با موضوع یکی (ثابت برای همان موضوع)؛ بدون تم هم‌خوان undefined = پیش‌فرض Gamma */
export function pickTheme(list: Theme[], topic: string): string | undefined {
  const want = TOPIC_STYLES.find(([re]) => re.test(topic))![1];
  const best = list.map((t) => ({ id: t.id, n: want.filter((w) => t.words.includes(w)).length })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
  let h = 0;
  for (const c of topic) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return best.length ? best[h % best.length].id : undefined;
}

/** فهرست تم‌ها برای انتخاب دستی کاربر */
export async function listGammaThemes(env: Env): Promise<{ id: string; name: string }[]> {
  for (const key of gammaKeys(env)) {
    const list = await themes(env, key);
    if (list.length) return list.map(({ id, name }) => ({ id, name }));
  }
  return [];
}

/** موتور ساخت: classic (پیش‌فرض، /generations) یا g5 (ایجنت Gamma 5، /agent/generations؛ هزینه‌ی کردیت به مقدار کار بستگی دارد) */
export type GammaEngine = "classic" | "g5";
export const normEngine = (x: unknown): GammaEngine => (x === "g5" ? "g5" : "classic");
const genPath = (engine: unknown) => (normEngine(engine) === "g5" ? "/agent/generations" : "/generations");

// ---------- ساخت ----------
/** موضوع یا متن کاربر ← ارائه‌ی ۱۶:۹ با تعداد صفحه‌ی مشخص و خروجی PPTX */
export async function createGammaDeck(env: Env, input: { text: string; pages: number; lang: "fa" | "en"; themeId?: string; engine?: GammaEngine }): Promise<{ generationId: string; key: string }> {
  const keys = gammaKeys(env);
  if (!keys.length) throw new GammaError("GAMMA_API_KEY تنظیم نشده است", 0, "no_key");
  const prints = await Promise.all(keys.map(fingerprint));
  const cooled = await Promise.all(prints.map(async (p) => (await env.KV.get(CD_PREFIX + p).catch(() => null)) !== null));
  const idx = keys.map((_, i) => i);
  const order = [...idx.filter((i) => !cooled[i]), ...idx.filter((i) => cooled[i])]; // کنارگذاشته‌ها آخرین فرصت
  const request = {
    body: {
      inputText: input.text.trim().slice(0, GAMMA_PROMPT_MAX),
      textMode: "generate",
      format: "presentation",
      numCards: input.pages,
      cardSplit: "auto",
      exportAs: "pptx",
      cardOptions: { dimensions: "16x9" },
      textOptions: { language: input.lang },
      imageOptions: { source: "aiGenerated", model: IMAGE_MODEL },
      additionalInstructions: (input.lang === "en" ? "Write all text in English. " : "Write all text in Persian (Farsi), right-to-left. ") + "Do not invent statistics, names or quotes.",
    },
  };
  if (normEngine(input.engine) === "g5") {
    // اسکیمای ایجنت جداست: بدون textOptions/imageOptions؛ زبان و تعداد صفحه در دستور. quality ثابت تا پیش‌فرض گران‌تر انتخاب نشود
    request.body = {
      prompt: request.body.inputText,
      format: "presentation",
      numCards: input.pages,
      quality: "standard",
      exportAs: "pptx",
      additionalInstructions: `${request.body.additionalInstructions} Create exactly ${input.pages} cards in 16:9.`,
    } as any;
  }
  let r: any, print = "", last: GammaError | undefined;
  for (const i of order) {
    try {
      const themeId = chooseTheme(await themes(env, keys[i]), input);
      r = await call<any>(env, keys[i], "POST", genPath(input.engine), { body: { ...request.body, ...(themeId ? { themeId } : {}) } });
      print = prints[i];
      if (cooled[i]) await env.KV.delete(CD_PREFIX + print).catch(() => {});
      break;
    } catch (e) {
      if (!failover(e)) throw e;
      console.error("gamma key skipped", `#${i + 1}/${keys.length}`, e.status, e.message);
      await env.KV.put(CD_PREFIX + prints[i], String(e.status), { expirationTtl: cooldownFor(e) }).catch(() => {});
      last = e;
    }
  }
  if (!print) throw last!;
  const id = r?.generationId ?? r?.id;
  if (!id) throw new GammaError("پاسخ Gamma شناسه‌ی ساخت ندارد", 502, "bad_response", undefined, r);
  return { generationId: String(id), key: print };
}

// ---------- وضعیت ----------
function normalize(id: string, r: any): GammaStatus {
  const s = String(r?.status ?? "").toLowerCase();
  const state: GammaStatus["state"] = s === "completed" || s === "complete" || s === "done" || s === "succeeded" ? "completed" : s === "failed" || s === "error" ? "failed" : "pending";
  const errMsg = r?.error ? [r.error.reason, r.error.message].filter(Boolean).join(": ") || String(r.error) : undefined;
  return { id, state, gammaId: r?.gamma?.gammaId ?? r?.gammaId, exportUrl: r?.exportUrl ?? r?.gamma?.exportUrl, error: state === "failed" ? (errMsg ?? "ساخت ناموفق بود") : undefined };
}
export async function getGeneration(env: Env, key: string, id: string, engine?: GammaEngine): Promise<GammaStatus> {
  return normalize(id, await call(env, await keyOf(env, key), "GET", `${genPath(engine)}/${encodeURIComponent(id)}`));
}
// ---------- تصویرساز گاما (POST /images ← GET /images/{id}) ----------
export const GAMMA_IMG_PROMPT_MAX = 2000;
export const GAMMA_IMG_DAILY_MAX = 20;
/** نوع طرح ← دستور انگلیسی که جلوی متن کاربر می‌آید */
export const GAMMA_IMG_KINDS = {
  free: { title: "دلخواه", icon: "✨", hint: "" },
  infographic: { title: "اینفوگرافیک", icon: "📈", hint: "A clear infographic with sections, icons and visual hierarchy." },
  poster: { title: "پوستر", icon: "🖼", hint: "An eye-catching poster with a strong headline area." },
  team: { title: "ساختار تیم", icon: "👥", hint: "A team organization chart showing roles and reporting lines." },
  invite: { title: "دعوت‌نامه", icon: "💌", hint: "An elegant invitation card." },
  calendar: { title: "تقویم/برنامه", icon: "🗓", hint: "A tidy calendar or schedule layout." },
  diagram: { title: "دیاگرام", icon: "🔀", hint: "A clean diagram with labeled boxes and arrows." },
  logo: { title: "لوگو", icon: "💠", hint: "A simple, memorable logo, centered on a plain background." },
  social: { title: "پست شبکه اجتماعی", icon: "📱", hint: "A bold social media post graphic." },
} as const;
export const GAMMA_IMG_STYLES = {
  illustration: { title: "تصویرسازی", type: "illustration" },
  photo: { title: "عکس واقعی", type: "photo" },
  abstract: { title: "انتزاعی", type: "abstract" },
  scene: { title: "صحنه", type: "scene" },
} as const;
export const GAMMA_IMG_SIZES = {
  square: { title: "مربع (پست)", preset: "social-square" },
  portrait: { title: "عمودی (پست)", preset: "social-portrait" },
  story: { title: "استوری", preset: "story" },
  slide: { title: "اسلاید", preset: "slide" },
  banner: { title: "بنر", preset: "banner" },
} as const;
export type GammaImgKind = keyof typeof GAMMA_IMG_KINDS;
export type GammaImgStyle = keyof typeof GAMMA_IMG_STYLES;
export type GammaImgSize = keyof typeof GAMMA_IMG_SIZES;
export interface GammaImgOpts { kind: GammaImgKind; style: GammaImgStyle; size: GammaImgSize }
const own = <T extends object>(o: T, k: unknown, d: keyof T): keyof T => (typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k) ? (k as keyof T) : d);
export const normGammaImg = (x: { kind?: unknown; style?: unknown; size?: unknown } | null | undefined): GammaImgOpts => ({
  kind: own(GAMMA_IMG_KINDS, x?.kind, "free"), style: own(GAMMA_IMG_STYLES, x?.style, "illustration"), size: own(GAMMA_IMG_SIZES, x?.size, "square"),
});
export function gammaImgPrompt(text: string, o: GammaImgOpts): string {
  const t = text.trim().slice(0, GAMMA_IMG_PROMPT_MAX);
  const fa = /[\u0600-\u06FF]/.test(t) ? "Any text shown inside the image must be in Persian, spelled exactly as given, right-to-left." : "";
  return [GAMMA_IMG_KINDS[o.kind].hint, t, fa].filter(Boolean).join("\n");
}

/** درخواست تصویر؛ همان چرخش کلیدِ ساخت ارائه (فقط خطاهایی که چیزی نساخته‌اند) */
export async function createGammaImage(env: Env, text: string, o: GammaImgOpts): Promise<{ generationId: string; key: string }> {
  const keys = gammaKeys(env);
  if (!keys.length) throw new GammaError("GAMMA_API_KEY تنظیم نشده است", 0, "no_key");
  const prints = await Promise.all(keys.map(fingerprint));
  const cooled = await Promise.all(prints.map(async (p) => (await env.KV.get(CD_PREFIX + p).catch(() => null)) !== null));
  const idx = keys.map((_, i) => i);
  const body = { prompt: gammaImgPrompt(text, o), type: GAMMA_IMG_STYLES[o.style].type, sizePreset: GAMMA_IMG_SIZES[o.size].preset };
  let last: GammaError | undefined;
  for (const i of [...idx.filter((i) => !cooled[i]), ...idx.filter((i) => cooled[i])]) {
    try {
      const r = await call<any>(env, keys[i], "POST", "/images", { body });
      if (cooled[i]) await env.KV.delete(CD_PREFIX + prints[i]).catch(() => {});
      const id = r?.imageGenerationId ?? r?.generationId ?? r?.id;
      if (!id) throw new GammaError("پاسخ Gamma شناسه‌ی ساخت ندارد", 502, "bad_response", undefined, r);
      return { generationId: String(id), key: prints[i] };
    } catch (e) {
      if (!failover(e)) throw e;
      console.error("gamma key skipped", `#${i + 1}/${keys.length}`, e.status, e.message);
      await env.KV.put(CD_PREFIX + prints[i], String(e.status), { expirationTtl: cooldownFor(e) }).catch(() => {});
      last = e;
    }
  }
  throw last!;
}

export async function getGammaImage(env: Env, key: string, id: string): Promise<{ state: GammaStatus["state"]; url?: string; error?: string }> {
  const r = await call<any>(env, await keyOf(env, key), "GET", `/images/${encodeURIComponent(id)}`);
  const n = normalize(id, r);
  return { state: n.state, url: r?.image?.url ?? r?.imageUrl, error: n.error };
}

// ---------- export ----------
/** درخواست export بعد از ساخت (وقتی exportAs در ساخت نبوده). سپس getExport را poll کنید. */
export async function exportGamma(env: Env, key: string, gammaId: string, exportAs: "pptx"): Promise<{ exportId?: string; exportUrl?: string }> {
  const r = await call<any>(env, await keyOf(env, key), "POST", `/gammas/${encodeURIComponent(gammaId)}/export`, { body: { exportAs } });
  return { exportId: r?.exportId ?? r?.id, exportUrl: r?.exportUrl ?? r?.url };
}
export async function getExport(env: Env, key: string, exportId: string): Promise<{ state: GammaStatus["state"]; exportUrl?: string; error?: string }> {
  const r = await call<any>(env, await keyOf(env, key), "GET", `/exports/${encodeURIComponent(exportId)}`);
  const n = normalize(exportId, r);
  return { state: n.state, exportUrl: n.exportUrl ?? r?.url, error: n.error };
}
/** دانلود فایل export (لینک حدود یک هفته معتبر است؛ بدون هدر کلید) */
export async function downloadExport(env: Env, url: string, maxBytes = 40 * 1024 * 1024): Promise<Uint8Array> {
  let res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
  const via = relayUrl(env);
  if (res.status === 403 && via) {
    res = await fetch(via, { headers: { "User-Agent": UA, "x-relay-token": relayToken(env), "x-relay-target": "gamma-file", "x-relay-url": url }, signal: AbortSignal.timeout(60_000) });
  }
  if (!res.ok) throw new GammaError(`دانلود فایل Gamma ناموفق بود (HTTP ${res.status})`, res.status, "download");
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > maxBytes) throw new GammaError("فایل Gamma از سقف حجم بزرگ‌تر است", 413, "too_large");
  return buf;
}
