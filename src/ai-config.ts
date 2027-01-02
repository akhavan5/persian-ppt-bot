/**
 * تنظیمات هوش مصنوعی از پنل مدیریت (تلگرام و بله).
 * مقدارهای پنل در D1 (کلید cfg:ai) ذخیره می‌شوند و روی متغیرهای هم‌نامِ داشبورد کلودفلر می‌نشینند؛
 * با «بازگشت به داشبورد» مقدار پنل حذف می‌شود. بقیه‌ی کد بدون تغییر همان env.X را می‌خواند.
 */
import type { Env } from "./env";
import { parseCustom } from "./llm";

export type AiGroup = "llm" | "image" | "ocr" | "voice" | "search" | "gamma";
type Kind =
  | "model"    // نام یک مدل
  | "text"     // متن آزاد (فهرست مدل‌ها، نام صدا، ...)
  | "url"
  | "secret"   // یک یا چند کلید؛ هیچ‌وقت کامل نمایش داده نمی‌شود
  | "custom"   // JSON مدل‌های مستقل (کلید داخلش است)
  | "enum"
  | "int";

export interface AiVar { group: AiGroup; kind: Kind; label: string; hint: string; options?: string[]; range?: [number, number] }

export const AI_GROUPS: Record<AiGroup, string> = {
  llm: "🧠 مدل‌های متنی",
  image: "🖼 تولید تصویر",
  ocr: "📝 OCR",
  voice: "🎙 صدا",
  search: "🔎 جستجو و چت PDF",
  gamma: "📊 Gamma",
};

const v = (group: AiGroup, kind: Kind, label: string, hint: string, extra: Partial<AiVar> = {}): AiVar => ({ group, kind, label, hint, ...extra });

export const AI_VARS = {
  LLM_PROVIDER: v("llm", "enum", "ارائه‌دهنده", "openai (سازگار با OpenAI) یا anthropic", { options: ["openai", "anthropic"] }),
  CUSTOM_LLM_MODELS: v("llm", "custom", "مدل‌های مستقل (JSON)", "مثال:\n[{\"model\":\"نام-مدل\",\"base\":\"https://host/v1\",\"key\":\"sk-...\",\"free\":true,\"name\":\"نام نمایشی\"}]\nکل فهرست جایگزین می‌شود. متن بلند را به‌صورت فایل .json یا .txt بفرست."),
  OPENAI_API_KEY: v("llm", "secret", "کلید / حساب‌های OpenAI و کلودفلر", "هر خط یک حساب: کلید، یا ACCOUNT_ID|API_TOKEN، یا https://host/v1|کلید"),
  OPENAI_BASE_URL: v("llm", "url", "آدرس پایه‌ی OpenAI", "آدرس تا /v1"),
  OPENAI_MODELS: v("llm", "text", "فهرست مدل‌ها", "با کاما یا خط جدید؛ نام نمایشی با | — مثال: gpt-4o-mini|سریع, gpt-4o|دقیق"),
  OPENAI_MODEL: v("llm", "model", "مدل اصلی", "فقط وقتی «فهرست مدل‌ها» خالی است استفاده می‌شود."),
  OPENAI_MODEL_2: v("llm", "model", "مدل دوم", "فقط وقتی «فهرست مدل‌ها» خالی است استفاده می‌شود."),
  EXTRA_LLM_BASE_URL: v("llm", "url", "ارائه‌دهنده‌ی دوم: آدرس", "آدرس تا /v1"),
  EXTRA_LLM_API_KEY: v("llm", "secret", "ارائه‌دهنده‌ی دوم: کلید", "کلید همان گیت‌وی"),
  EXTRA_LLM_MODELS: v("llm", "text", "ارائه‌دهنده‌ی دوم: مدل‌ها", "همان قالب «فهرست مدل‌ها»؛ فقط برای پلن‌دارها"),
  ANTHROPIC_API_KEY: v("llm", "secret", "کلید Anthropic", "sk-ant-..."),
  ANTHROPIC_MODEL: v("llm", "model", "مدل Anthropic", "نام مدل Claude"),

  OPENAI_IMAGE_MODEL: v("image", "model", "مدل تصویر", "مثال: @cf/black-forest-labs/flux-1-schnell یا gpt-image-1"),
  OPENAI_IMAGE_SIZE: v("image", "text", "اندازه‌ی تصویر", "مثال: 1536x1024"),
  OPENAI_IMAGE_BASE_URL: v("image", "url", "آدرس اجرای مدل تصویر", "آدرس کلودفلر تا /ai/run"),

  OCR_VISION_MODELS: v("ocr", "text", "مدل‌های Vision", "با کاما، به ترتیب اولویت"),
  OCR_SPACE_API_KEY: v("ocr", "secret", "کلید OCR.space", "کلید سرویس ocr.space"),

  GEMINI_API_KEYS: v("voice", "secret", "کلیدهای Gemini", "هر خط یک کلید"),
  GEMINI_TTS_MODEL: v("voice", "text", "مدل‌های TTS", "با کاما، به ترتیب اولویت"),
  GEMINI_TTS_VOICE: v("voice", "model", "صدای اسلاید", "مثال: Kore"),
  GEMINI_TTS_VOICE_A: v("voice", "model", "صدای مجری پادکست", "مثال: Achird"),
  GEMINI_TTS_VOICE_B: v("voice", "model", "صدای مهمان پادکست", "مثال: Sulafat"),
  GEMINI_TTS_PACE: v("voice", "enum", "سرعت گفتار", "normal | brisk | fast", { options: ["normal", "brisk", "fast"] }),
  GEMINI_TTS_SAMPLE_RATE: v("voice", "enum", "نرخ نمونه‌برداری", "8000 | 16000 | 24000", { options: ["8000", "16000", "24000"] }),
  GEMINI_KEY_STEP: v("voice", "int", "درخواست پشت‌سرهم هر کلید", "عدد ۱ تا ۵۰", { range: [1, 50] }),
  GEMINI_BASE_URL: v("voice", "url", "آدرس پایه‌ی Gemini", "آدرس پروکسی در صورت نیاز"),
  DEEPGRAM_API_KEY: v("voice", "secret", "کلیدهای Deepgram", "هر خط یک کلید"),
  DEEPGRAM_MODEL: v("voice", "model", "مدل Deepgram", "مثال: nova-3"),
  DEEPGRAM_LANGUAGE: v("voice", "model", "زبان Deepgram", "fa | auto | multi"),

  TAVILY_API_KEY: v("search", "secret", "کلیدهای Tavily", "هر خط یک کلید"),
  EXA_API_KEY: v("search", "secret", "کلیدهای Exa", "هر خط یک کلید"),
  EXA_BASE_URL: v("search", "url", "آدرس Exa (رله)", "خالی = api.exa.ai"),
  EXA_RELAY_TOKEN: v("search", "secret", "رمز رله‌ی Exa", "رمز مشترک با رله"),
  EXA_SEARCH_TYPE: v("search", "enum", "نوع جستجوی پشت‌صحنه", "deep | deep-lite | auto | lite", { options: ["deep", "deep-lite", "auto", "lite"] }),
  SEARCH_EXA_TYPE: v("search", "enum", "نوع جستجوی موتور جستجو", "deep | deep-lite | deep-reasoning | auto", { options: ["deep", "deep-lite", "deep-reasoning", "auto"] }),
  CHATPDF_API_KEY: v("search", "secret", "کلیدهای چت با PDF", "هر خط یک کلید"),

  GAMMA_API_KEY: v("gamma", "secret", "کلید Gamma", "Gamma ← Settings ← API Keys"),
  GAMMA_API_BASE: v("gamma", "url", "آدرس پایه‌ی Gamma", "پیش‌فرض: https://public-api.gamma.app/v1.0"),
  GAMMA_RELAY_TOKEN: v("gamma", "secret", "رمز رله‌ی Gamma", "رمز مشترک با رله"),
} satisfies Record<string, AiVar>;

export type AiKey = keyof typeof AI_VARS;
export type AiOverrides = Partial<Record<AiKey, string>>;
export const AI_KEYS = Object.keys(AI_VARS) as AiKey[];
export const isAiKey = (k: unknown): k is AiKey => typeof k === "string" && Object.prototype.hasOwnProperty.call(AI_VARS, k);

const KV_KEY = "cfg:ai";
const TTL_MS = 10_000; // تغییر پنل حداکثر بعد از این مدت در همه‌ی ایزوله‌ها اثر می‌کند
const cache = new WeakMap<object, { at: number; o: AiOverrides }>();

export async function loadAiOverrides(env: Env, fresh = false): Promise<AiOverrides> {
  const c = cache.get(env.DB);
  if (!fresh && c && Date.now() - c.at < TTL_MS) return c.o;
  const raw = (await env.KV.get(KV_KEY, "json")) as Record<string, unknown> | null;
  const o: AiOverrides = {};
  for (const [k, val] of Object.entries(raw ?? {})) if (isAiKey(k) && typeof val === "string") o[k] = val;
  cache.set(env.DB, { at: Date.now(), o });
  return o;
}

/** مقدارهای پنل را روی همین شیء env می‌نشاند (env باید خروجی withStore باشد، نه env خام Worker). چندبار صدا زدن بی‌خطر است.
 *  اگر D1 در دسترس نبود، آخرین مقدار شناخته‌شده و در نبود آن مقدارهای داشبورد استفاده می‌شوند. */
export async function applyAiConfig(env: Env): Promise<Env> {
  const o = await loadAiOverrides(env).catch((e) => {
    console.error("ai config load", String(e).slice(0, 200));
    return cache.get(env.DB)?.o ?? {};
  });
  const target = env as unknown as Record<string, unknown>;
  const base = (env.AI_DASHBOARD ??= Object.fromEntries(AI_KEYS.map((k) => [k, target[k]])));
  for (const k of AI_KEYS) target[k] = k in o ? o[k] : base[k];
  return env;
}

/** value = null ⇒ حذف مقدار پنل (بازگشت به داشبورد)؛ رشته‌ی خالی ⇒ غیرفعال‌کردن متغیر */
export async function saveAiOverride(env: Env, key: AiKey, value: string | null): Promise<void> {
  const o = { ...(await loadAiOverrides(env, true)) };
  if (value === null) delete o[key];
  else o[key] = value;
  await env.KV.put(KV_KEY, JSON.stringify(o));
  cache.set(env.DB, { at: Date.now(), o });
  await applyAiConfig(env);
}

const isHttpsUrl = (s: string) => { try { return new URL(s).protocol === "https:"; } catch { return false; } };

/** بررسی و مرتب‌سازی ورودی مدیر؛ خطا متن فارسی آماده است */
export function validateAiValue(key: AiKey, raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const def: AiVar = AI_VARS[key];
  const s = raw.trim();
  const bad = (error: string) => ({ ok: false as const, error });
  const good = (value: string) => ({ ok: true as const, value });
  if (!s) return bad("مقدار خالی است.");
  if (s.length > 20_000) return bad("مقدار بیش از حد بلند است.");
  switch (def.kind) {
    case "url":
      return isHttpsUrl(s) ? good(s.replace(/\/+$/, "")) : bad("آدرس باید کامل باشد و با https:// شروع شود.");
    case "model":
      return /^\S{1,200}$/.test(s) ? good(s) : bad("نام باید بدون فاصله باشد.");
    case "enum": {
      const x = s.toLowerCase();
      return def.options!.includes(x) ? good(x) : bad(`یکی از این‌ها را بفرست: ${def.options!.join(" | ")}`);
    }
    case "int": {
      const n = Number(s), [min, max] = def.range!;
      return Number.isInteger(n) && n >= min && n <= max ? good(String(n)) : bad(`یک عدد صحیح بین ${min} و ${max} بفرست (رقم انگلیسی).`);
    }
    case "custom": {
      const list = parseCustom(s);
      if (!list.length) return bad("JSON نامعتبر است.");
      const broken = list.findIndex((x) => !String(x?.model ?? "").trim() || !isHttpsUrl(String(x?.base ?? "").trim()) || !String(x?.key ?? "").trim());
      if (broken >= 0) return bad(`مدل شماره‌ی ${broken + 1} کامل نیست: model، base (با https) و key لازم است.`);
      return good(JSON.stringify(list));
    }
    default:
      if (key === "OPENAI_IMAGE_SIZE" && !/^\d{3,4}x\d{3,4}$/.test(s)) return bad("قالب درست: 1536x1024");
      return good(s);
  }
}

const tail = (k: string) => (k.length > 8 ? `…${k.slice(-4)}` : "…");

/** نمایش امن مقدار (متن خام، بدون HTML)؛ کلیدها فقط چهار نویسه‌ی آخر */
export function describeAiValue(key: AiKey, value: unknown): string {
  if (value === undefined || value === null || value === "") return "تنظیم نشده";
  const s = typeof value === "string" ? value : JSON.stringify(value);
  const def: AiVar = AI_VARS[key];
  if (def.kind === "custom") {
    const list = parseCustom(value);
    if (!list.length) return "⚠️ JSON نامعتبر";
    return list.map((x, i) => {
      let host = "?";
      try { host = new URL(String(x?.base)).host; } catch { /* آدرس نامعتبر */ }
      return `${i + 1}) ${String(x?.model ?? "?")} @ ${host} · کلید ${tail(String(x?.key ?? ""))}${x?.free ? " · رایگان" : ""}`;
    }).join("\n");
  }
  if (def.kind === "secret") {
    const parts = s.split("\n").flatMap((l) => (l.trim().startsWith("#") ? [] : l.split(/[\s,;]+/))).filter(Boolean);
    if (!parts.length) return "تنظیم نشده";
    return `${parts.length} مورد: ${parts.slice(0, 8).map(tail).join("، ")}${parts.length > 8 ? "، …" : ""}`;
  }
  return s.length > 600 ? s.slice(0, 600) + "…" : s;
}
