/**
 * ربات گپ (https://my.gap.im/doc/botplatform): توابع خالص (بدون وابستگی به بقیه‌ی ماژول‌ها) برای شناسه‌ها، قالب پیام و دکمه‌ها.
 *
 * API گپ (https://api.gap.im/<method>، هدر token) با تلگرام فرق دارد: متن ساده است (parse_mode ندارد)، نوع پیام با `type` و محتوا با `data`
 * مشخص می‌شود، و کیبوردها با کلیدهای `inline_keyboard` (دکمه‌ی cb_data / url) و `reply_keyboard` (آبجکت {"keyboard": [...]}) به‌صورت رشته‌ی JSON می‌روند.
 * شناسه‌ی چت (chat_id) و شناسه‌ی پیام (id) در گپ عدد صحیح است، پس بدون جدول نگاشت کار می‌کنیم.
 *
 * مثل بقیه‌ی پلتفرم‌ها، شناسه‌ی هر کاربر با GAP_ID_BASE جمع می‌شود تا با بقیه هرگز یکی نشود (اعتبار، پلن، فایل‌ها جدا بمانند)
 * و همچنان عددی مثبت و کمتر از ۱۵ رقم بماند (normTgId در link.ts).
 * بازه‌ها: تلگرام < ۱۰^۱۴ ≤ بله < ۲×۱۰^۱۴ ≤ روبیکا < ۳×۱۰^۱۴ ≤ ایتا < ۴×۱۰^۱۴ ≤ سروش‌پلاس < ۵×۱۰^۱۴ ≤ گپ < ۱۰^۱۵.
 */

export const GAP_ID_BASE = 500_000_000_000_000; // ۵×۱۰^۱۴
const GAP_ID_LIMIT = 1_000_000_000_000_000; // ۱۰^۱۵
const GAP_RAW_MAX = 100_000_000_000_000; // سقف شناسه‌ی خود گپ (شناسه‌های واقعی خیلی کوچک‌ترند)
export const GAP_API_DEFAULT = "https://api.gap.im";
/** نام کاربری ربات گپ (بدون @)؛ اگر env.GAP_BOT_USERNAME تنظیم باشد آن اولویت دارد */
export const GAP_BOT_USERNAME_DEFAULT = "pptsaz_bot";
export const gapBotUsername = (env: { GAP_BOT_USERNAME?: string }): string => (env.GAP_BOT_USERNAME || GAP_BOT_USERNAME_DEFAULT).replace(/^@/, "").trim();

export const isGapId = (n: unknown): boolean => {
  const v = typeof n === "string" && /^\d+$/.test(n) ? Number(n) : n;
  return typeof v === "number" && Number.isSafeInteger(v) && v >= GAP_ID_BASE && v < GAP_ID_LIMIT;
};
export const toGapId = (n: number): number => GAP_ID_BASE + n;
export const fromGapId = (n: number): number => n - GAP_ID_BASE;
export const validGapRawId = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n < GAP_RAW_MAX;

/** «شناسه‌ی گپ» از هر ورودی (عدد داخلی با پایه یا شناسه‌ی خام) ← شناسه‌ی خام برای API گپ */
export const rawGapChat = (id: unknown): number => {
  const n = Number(id);
  return isGapId(n) ? fromGapId(n) : n;
};

// ---------- قالب‌بندی ----------
const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");
const stripTags = (s: string) => s.replace(/<[^>]+>/g, "");

/** متن‌های «تلگرام» در پیام‌های گپ به «گپ» تبدیل می‌شوند (فقط متن ارسالی؛ لینک‌ها دست نمی‌خورند چون فارسی ندارند) */
export function gapWording(s: string): string {
  return s.replace(/تلگرامت/g, "گپت").replace(/تلگرامی/g, "گپی").replace(/تلگرام/g, "گپ");
}

/** HTML تلگرام ← متن ساده: تگ‌های قالب‌بندی حذف می‌شوند و لینک http(s) به شکل «متن: آدرس» می‌آید (گپ قالب‌بندی متن را مستند نکرده است) */
export function htmlToGapText(html: string): string {
  const s = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<a\s+[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi, (_m, d1: string | undefined, d2: string | undefined, label: string) => {
      const url = decode(d1 ?? d2 ?? "");
      const t = decode(stripTags(label)).trim();
      if (!/^https?:\/\//i.test(url)) return t; // tg:// و … در گپ بی‌معنی است؛ فقط متن می‌ماند
      return !t || t === url ? url : `${t}: ${url}`;
    })
    .replace(/<[^>]+>/g, "");
  return decode(s);
}

/** متن/کپشن HTML تلگرام ← متن ارسالی به گپ */
export const gapText = (html: string, max = 4096): string => gapWording(htmlToGapText(html)).trim().slice(0, max);

type AnyBtn = { text?: string; callback_data?: string; url?: string; web_app?: { url?: string }; [k: string]: unknown };
export interface GapInlineBtn { text: string; cb_data?: string; url?: string; open_in?: string }

/** دکمه‌های شیشه‌ای تلگرام ← inline_keyboard گپ (cb_data یا url)؛ دکمه‌ی web_app (Mini App) به لینک سایت تبدیل می‌شود. هیچ دکمه‌ای نماند ⇒ undefined */
export function gapInlineKeyboard(markup: unknown, siteUrl: string): GapInlineBtn[][] | undefined {
  const mk = markup as { inline_keyboard?: AnyBtn[][] } | undefined;
  if (!mk || !Array.isArray(mk.inline_keyboard)) return undefined;
  const rows = mk.inline_keyboard.map((row) => row.flatMap((b): GapInlineBtn[] => {
    const text = gapWording(stripTags(String(b.text ?? ""))).trim() || "•";
    if (b.web_app) return [{ text, url: String(b.web_app.url || siteUrl), open_in: "webview_with_header" }];
    if (b.url) return /^https?:\/\//i.test(String(b.url)) ? [{ text, url: String(b.url) }] : []; // آدرس غیر http(s) (مثل tg://) در گپ باز نمی‌شود
    if (b.callback_data !== undefined) return [{ text, cb_data: String(b.callback_data).slice(0, 64) }];
    return [];
  })).filter((r) => r.length);
  return rows.length ? rows : undefined;
}

export interface GapReplyKb { keyboard?: Record<string, string>[][]; askPhone: boolean; remove: boolean }

/**
 * کیبورد پایین چت تلگرام ← reply_keyboard گپ: {"keyboard": [[{"کلید": "برچسب"}]]}.
 * با زدن دکمه «کلید» به‌عنوان متن پیام برای ما می‌آید؛ پس کلید را همان برچسب می‌گذاریم تا ربات دقیقاً همان متنی را بگیرد که روی دکمه بود
 * (مثل «⏭ فعلاً نه»). دکمه‌ی request_contact به {"$contact": ...} و request_location به {"$location": ...} تبدیل می‌شود.
 */
export function gapReplyKeyboard(markup: unknown): GapReplyKb {
  const mk = markup as { keyboard?: { text?: string; request_contact?: boolean; request_location?: boolean }[][]; remove_keyboard?: boolean } | undefined;
  if (mk?.remove_keyboard) return { askPhone: false, remove: true };
  if (!mk || !Array.isArray(mk.keyboard)) return { askPhone: false, remove: false };
  let askPhone = false;
  const keyboard = mk.keyboard.map((row) => row.map((b): Record<string, string> => {
    const text = gapWording(stripTags(String(b.text ?? ""))).trim() || "•";
    if (b.request_contact) { askPhone = true; return { $contact: text }; }
    if (b.request_location) return { $location: text };
    return { [text]: text };
  })).filter((r) => r.length);
  return keyboard.length ? { keyboard, askPhone, remove: false } : { askPhone: false, remove: false };
}

/** رشته‌ی JSON را اگر بشود parse می‌کند؛ وگرنه همان مقدار را برمی‌گرداند (گپ فیلدهای from/data را گاهی به‌صورت رشته‌ی JSON می‌فرستد) */
export function parseMaybeJson(v: unknown): any {
  if (typeof v !== "string") return v;
  const t = v.trim();
  if (!/^[[{]/.test(t)) return v;
  try { return JSON.parse(t); } catch { return v; }
}
