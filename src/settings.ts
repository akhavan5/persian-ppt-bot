import { BALE_ID_BASE, isBaleId } from "./bale-format";
import { isRubikaId } from "./rubika-format";
import { isEitaaId } from "./eitaa-format";
import { isSplusId } from "./splus-format";
import { isGapId } from "./gap-format";
import type { Env } from "./env";
import type { Mode, Settings } from "./types";
import { FONTS, THEMES, TONES, isMode, isPlanMode } from "./themes";
import { DEFAULT_TEMPLATE, isTemplate } from "./template";
import { modelList } from "./llm";
import { priceFa } from "./price";
import { toFa } from "./util";
import { normLang } from "./lang";
import type { AppPlatform, PwaPlatform } from "./app-ua";

/** شناسه‌ی کاربر: عددی برای تلگرام، رشته‌ی «w_…» برای کاربران وب */
export type Uid = number | string;
export const isWebId = (id: Uid) => typeof id === "string" && id.startsWith("w_");

export const DEFAULTS: Settings = { lang: "fa", theme: "violet", template: DEFAULT_TEMPLATE, font: "Vazirmatn", slides: 6, tone: "formal", digits: true, images: true, imagesMany: false, mode: "normal", sources: false, questions: false, notes: true };
export const SLIDE_CHOICES = [5, 6, 8, 10, 12, 15];

// ---------- سقف اسلاید: رایگان ۶، پلاس ۲۰، پرو ۳۵ ----------
export const FREE_MAX_SLIDES = 6;
export const ABS_MAX_SLIDES = 35;
export const PLAN_MAX_SLIDES: Record<string, number> = { plus: 20, pro: 35 };
// ---------- سقف تصویر در هر ارائه: رایگان ۱، پلاس ۴، پرو ۷ (سقف پلن = بیشترین تعداد در حالت «زیاد») ----------
// حالت «نرمال» حداکثر BASE_MAX_IMAGES (۶) تصویر می‌گیرد (پلاس تا ۳ چون حداکثر ۲۰ اسلاید دارد)؛ «زیاد» (فقط پلن‌دارها) یکی بیشتر: پلاس ۴، پرو ۷.
export const FREE_MAX_IMAGES = 1;
export const BASE_MAX_IMAGES = 6;
export const ABS_MAX_IMAGES = BASE_MAX_IMAGES + 1;
export const PLAN_MAX_IMAGES: Record<string, number> = { plus: 4, pro: 7 };
/** تعداد تصویر ارائه به‌صورت ضمنی از روی تعداد اسلاید (کاربر فقط «اسلاید تصویر داشته باشد؟ بله/خیر» را می‌بیند):
 *  تا ۱۰ اسلاید ۱ تصویر، تا ۱۵ → ۲، تا ۲۰ → ۳، تا ۲۵ → ۴، تا ۳۰ → ۵، تا ۳۵ → ۶ */
export const imagesForSlides = (slides: number): number => Math.max(1, Math.min(BASE_MAX_IMAGES, Math.ceil((Math.round(Number(slides) || 0) - 5) / 5)));
/** تعداد تصویر ارائه: «نرمال» = فرمول imagesForSlides (حداکثر سقف پلن)؛ «زیاد» (فقط پلن‌دارها) = همان عدد + ۱ */
export const imageCountFor = (slides: number, maxImg: number, many: boolean): number =>
  Math.min(Math.max(1, maxImg), Math.max(1, Math.min(imagesForSlides(slides), maxImg)) + (many ? 1 : 0));
/** گزینه‌های انتخاب تعداد اسلاید در وب (گزینه‌های بالاتر از سقف پلن کاربر قفل نمایش داده می‌شوند) */
export const WEB_SLIDE_CHOICES = [5, 6, 8, 10, 12, 15, 20, 25, 30, 35];

/** max پیش‌فرض ۲۰ است تا رفتار ربات تلگرام تغییر نکند؛ وب سقف پلن کاربر را پاس می‌دهد */
export const clampSlides = (n: number, max = 20) => Math.min(max, Math.max(3, Math.round(n)));

export async function getSettings(env: Env, userId: Uid): Promise<Settings> {
  const raw = (await env.KV.get(`u:${userId}`, "json")) as Partial<Settings> | null;
  const s = { ...DEFAULTS, ...(raw ?? {}) };
  if (!(s.theme in THEMES)) s.theme = DEFAULTS.theme;
  s.template = isTemplate(s.template) ? s.template : DEFAULT_TEMPLATE;
  if (!(s.tone in TONES)) s.tone = DEFAULTS.tone;
  if (!(FONTS as readonly string[]).includes(s.font)) s.font = DEFAULTS.font;
  s.slides = clampSlides(Number(s.slides) || DEFAULTS.slides, ABS_MAX_SLIDES);
  s.lang = normLang(s.lang);
  s.digits = !!s.digits;
  s.images = !!s.images;
  s.imagesMany = !!s.imagesMany;
  delete (s as { imageCount?: unknown }).imageCount; // فیلد قدیمی (تعداد تصویر)؛ حالا از روی تعداد اسلاید محاسبه می‌شود
  s.mode = isMode(s.mode) ? s.mode : "normal";
  if (isPlanMode(s.mode) && !(await hasPlanAccess(env, userId))) s.mode = "normal"; // حالت‌های دارای حداقل اسلاید فقط برای پلن‌دارها؛ بقیه به «عادی» برمی‌گردند
  s.sources = !!s.sources;
  s.questions = !!s.questions;
  s.papers = typeof s.papers === "boolean" ? s.papers : undefined; // ذخیره نشده ⇒ خاموش (wantPapers)؛ فقط انتخاب صریح کاربر روشنش می‌کند
  // یادداشت سخنرانی: انتخاب صریح کاربر؛ وگرنه پلن‌دار روشن و رایگان خاموش. «خاموش» ذخیره‌شده‌ی قدیمی هم انتخاب کاربر حساب می‌شود
  if (typeof s.notesChoice !== "boolean" && raw?.notes === false) s.notesChoice = false;
  s.notes = s.notesChoice ?? (await hasPlanAccess(env, userId));
  const models = modelList(env);
  s.model = models.some((m) => m.id === s.model) ? s.model : defaultModelId(env); // کاربر جدید / مدل نامعتبر ⇒ اولین مدل custom
  // مدل‌هایی که پرچم free ندارند (ارائه‌دهنده‌ی دیگر، EXTRA_LLM_MODELS) فقط برای مدیر و دارندگان پلن فعال؛ بقیه به مدل رایگان برمی‌گردند
  const cur = models.find((m) => m.id === s.model);
  if (cur && !cur.free && !(await hasPlanAccess(env, userId))) s.model = freeModelId(env);
  return s;
}

export async function saveSettings(env: Env, userId: Uid, s: Settings) {
  // مقدار پیش‌فرضِ یادداشت ذخیره نمی‌شود تا با خرید پلن خودش روشن شود
  await env.KV.put(`u:${userId}`, JSON.stringify(s.notesChoice === undefined ? { ...s, notes: undefined } : s));
}

// ---------- تماس برای شارژ ----------
export const SUPPORT_CONTACT = "@akhavan8";
/** پشتیبانی در بله (کاربران بله به‌جای تلگرام به این حساب وصل می‌شوند) */
export const SUPPORT_CONTACT_BALE = "@akhavan4";
/** پشتیبانی در روبیکا (کاربران روبیکا به این حساب وصل می‌شوند؛ لینک روبیکا متن آماده ندارد) */
export const SUPPORT_CONTACT_RUBIKA = "@akhavan7";
/** پشتیبانی در ایتا (کاربران برنامک ایتا به این حساب وصل می‌شوند؛ لینک ایتا متن آماده ندارد) */
export const SUPPORT_CONTACT_EITAA = "@akhavan5";
/** پشتیبانی در سروش‌پلاس (کاربران سروش‌پلاس به این حساب وصل می‌شوند؛ نام کاربری را در صورت نیاز عوض کن) */
export const SUPPORT_CONTACT_SPLUS = "@akhavan2";
/** پشتیبانی در گپ (کاربران گپ به این حساب وصل می‌شوند؛ خالی = حساب تلگرام) */
export const SUPPORT_CONTACT_GAP: string = "@akhavan1";
const contactUrl = (userId: Uid, text: string) =>
  isGapId(userId) && SUPPORT_CONTACT_GAP
    ? `https://gap.im/${SUPPORT_CONTACT_GAP.replace(/^@/, "")}`
    : isSplusId(userId)
    ? `https://splus.ir/${SUPPORT_CONTACT_SPLUS.slice(1)}`
    : isEitaaId(userId)
    ? `https://eitaa.com/${SUPPORT_CONTACT_EITAA.slice(1)}`
    : isRubikaId(userId)
    ? `https://rubika.ir/${SUPPORT_CONTACT_RUBIKA.slice(1)}`
    : isBaleId(userId)
    ? `https://ble.ir/${SUPPORT_CONTACT_BALE.slice(1)}?text=${encodeURIComponent(text)}`
    : `https://t.me/${SUPPORT_CONTACT.slice(1)}?text=${encodeURIComponent(text)}`;
/** لینک پیام به پشتیبان با متن آماده‌ای که شناسه‌ی کاربر داخلش هست (کاربر فقط «ارسال» را می‌زند) */
export const supportLink = (userId: Uid) =>
  contactUrl(userId, `سلام، می‌خواهم اعتبار ربات ساخت پاورپوینت را شارژ کنم.\nشناسه‌ی من: ${userId}`);

/** لینک خرید پلن ماهانه (وقتی درگاه پرداخت فعال نیست) */
export const planLink = (userId: Uid, name: string, price: number) =>
  contactUrl(userId, `سلام، می‌خواهم پلن ${name} (${priceFa(price)} تومان در ماه) پاورپوینت‌ساز را بخرم.\nشناسه‌ی من: ${userId}`);
// ---------- مجوز، مدیر و مسدودسازی ----------
const idList = (v?: string) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
/** مدیرها: ADMIN_IDS (تلگرام، یا شناسه‌ی جابه‌جاشده‌ی بله) + BALE_ADMIN_IDS (شناسه‌ی خام یا عدد /id در بله؛ اگر خام باشد خودکار با BALE_ID_BASE جمع می‌شود) */
export const adminIds = (env: Env): string[] => {
  // هر دو شکل پذیرفته می‌شود: شناسه‌ی خام (مثل 568227577) یا همان عددِ ۱۵رقمیِ /id که از قبل با BALE_ID_BASE جمع شده
  const bale = idList(env.BALE_ADMIN_IDS).filter((x) => /^\d{1,15}$/.test(x)).map((x) => (Number(x) >= BALE_ID_BASE ? String(Number(x)) : String(BALE_ID_BASE + Number(x))));
  return [...new Set([...idList(env.ADMIN_IDS), ...bale])];
};
export const isAdmin = (env: Env, userId: Uid) => adminIds(env).includes(String(userId));

export function isAllowed(env: Env, userId: Uid): boolean {
  if (isAdmin(env, userId)) return true;
  const list = idList(env.ALLOWED_USER_IDS);
  return list.length === 0 || list.includes(String(userId));
}

export const isBanned = async (env: Env, userId: Uid) => (await env.KV.get(`ban:${userId}`)) !== null;
export const setBanned = (env: Env, userId: Uid, on: boolean) =>
  on ? env.KV.put(`ban:${userId}`, "1") : env.KV.delete(`ban:${userId}`);

// ---------- اعتبار: اعتبار هدیه/اضافه (ثبت‌نام، دعوت، شارژ دستی) + اعتبار پلن ماهانه ----------
// هر حساب جدید یک‌بار SIGNUP_CREDITS اعتبار هدیه می‌گیرد؛ علاوه بر آن «اعتبار رایگان روزانه» (DAILY_FREE_CREDITS) هر روز به حسابی که اعتبارش صفر است اضافه می‌شود.
/** اعتبار هدیه‌ی ثبت‌نام (برای هر حساب جدید وب یا ربات، فقط یک‌بار) */
export const SIGNUP_CREDITS = 1;
/** اعتبار رایگان روزانه: هر روز (UTC) به حسابی که اعتبار کل‌اش (پلن + هدیه) صفر است ۱ اعتبار اضافه می‌شود؛ ۰ = خاموش */
export const DAILY_FREE_CREDITS = 1;
/** پیام تلگرام هنگام افزودن اعتبار رایگان روزانه */
export const DAILY_FREE_MSG = "🎁 اعتبار رایگان امروزت اضافه شد! ۱ ارائه‌ی رایگان داری؛ همین حالا موضوع ارائه‌ات را بفرست.\nهر روز ۱ اعتبار رایگان هدیه می‌گیری. موجودی: /credit";

export const today = () => new Date().toISOString().slice(0, 10);
/** روزِ شمارنده‌های آمار (YYYY-MM-DD) به وقت ایران (UTC+3:30، بدون ساعت تابستانی). پیش‌تر UTC بود و بین ۰۰:۰۰ تا ۰۳:۳۰ بامداد ایران
 *  آمار به روز قبل می‌رفت ⇒ در پنل (که هفته را به وقت ایران حساب می‌کند) جمعه به هفته‌ی جدید قاطی می‌شد. today() برای سهمیه‌ی روزانه همان UTC می‌ماند. */
export const statDay = (ms: number = Date.now()) => new Date(ms + 12_600_000).toISOString().slice(0, 10);
const bonusKey = (userId: Uid) => `bonus:${userId}`;

export async function getBonus(env: Env, userId: Uid): Promise<number> {
  return Math.max(0, Math.floor(Number(await env.KV.get(bonusKey(userId))) || 0));
}
export async function setBonus(env: Env, userId: Uid, n: number) {
  n = Math.max(0, Math.floor(n));
  if (n === 0) await env.KV.delete(bonusKey(userId));
  else await env.KV.put(bonusKey(userId), String(n));
}

/** اعتبار هدیه‌ی ثبت‌نام: برای هر حساب جدید فقط یک بار (کلید sg:) به اعتبار اضافه‌ی او افزوده می‌شود */
export async function grantSignupCredit(env: Env, userId: Uid): Promise<void> {
  if (SIGNUP_CREDITS <= 0) return;
  const k = `sg:${userId}`;
  if ((await env.KV.get(k)) !== null) return;
  await env.KV.put(k, "1");
  // روز ثبت‌نام سهم روزانه ندارد: همین هدیه سهم امروز است؛ اعتبار روزانه از روز بعد (همه‌ی پلتفرم‌ها از همین تابع می‌گذرند)
  await env.KV.put(dailyKey(userId), today(), { expirationTtl: 3 * 86_400 });
  await setBonus(env, userId, (await getBonus(env, userId)) + SIGNUP_CREDITS);
}

// ---------- پلن ماهانه (پلاس / پرو) — فقط وب ----------
/** plan: شناسه‌ی پلن؛ exp: تاریخ پایان پلن (ms)؛ credits: اعتبار ماهانه‌ی باقی‌مانده. گذشتن تاریخ پلن را نمی‌بندد؛ فقط مدیر آن را منقضی می‌کند */
/** closed: زمان (ms) منقضی‌کردن پلن توسط مدیر */
/** paid: مبلغ واقعیِ آخرین خرید به تومان (در لحظه‌ی خرید ثبت می‌شود؛ برای اشتراک‌های قدیمی یا هدیه/دستی نیست) */
/** bought: اعتبارِ پلنِ همان آخرین خرید (در لحظه‌ی خرید) */
export interface Sub { plan: string; exp: number; credits: number; paid?: number; bought?: number; closed?: number }
const subKey = (userId: Uid) => `sub:${userId}`;

/** پلن باز کاربر؛ null = ندارد، مدیر منقضی‌اش کرده، یا تاریخش گذشته و اعتباری هم نمانده */
export async function getSub(env: Env, userId: Uid): Promise<Sub | null> {
  const s = (await env.KV.get(subKey(userId), "json")) as Sub | null;
  if (!s || !Number.isFinite(s.exp) || s.closed || (s.exp <= Date.now() && !(Number(s.credits) > 0))) return null;
  const paid = Math.round(Number(s.paid) || 0), bought = Math.round(Number(s.bought) || 0);
  return { plan: String(s.plan), exp: s.exp, credits: Math.max(0, Math.floor(Number(s.credits) || 0)), ...(paid > 0 ? { paid } : {}), ...(bought > 0 ? { bought } : {}) };
}
/** پلن «فعال» = پلنی که مدیر منقضی نکرده و اعتبارش تمام نشده؛ در غیر این صورت کاربر مثل پلن رایگان رفتار می‌کند. */
export async function getActiveSub(env: Env, userId: Uid): Promise<Sub | null> {
  const s = await getSub(env, userId);
  return s && s.credits > 0 ? s : null;
}
export async function putSub(env: Env, userId: Uid, s: Sub) {
  // پلن باز انقضای ردیف ندارد؛ پلن منقضی‌شده ۲۴ ساعت می‌ماند (برای نظرسنجی پایان پلن)
  await env.KV.put(subKey(userId), JSON.stringify(s), s.closed ? { expirationTtl: 86_400 } : {});
}
/** منقضی‌کردن پلنِ تاریخ‌گذشته توسط مدیر (اتمی). true = همین حالا بسته شد */
export async function closeSub(env: Env, userId: Uid): Promise<boolean> {
  const db = await rawDb(env);
  const r = await db.prepare(
    "UPDATE kv SET v = json_set(v, '$.closed', ?2), exp = ?3 WHERE k = ?1 AND json_extract(v,'$.closed') IS NULL AND json_extract(v,'$.exp') <= ?2")
    .bind(subKey(userId), Date.now(), nowSec() + 86_400).run();
  return changed(r);
}

// ---------- دسترسی به مدل‌ها ----------
/** مدل پیش‌فرض برای کاربرانی که هنوز مدلی انتخاب نکرده‌اند = اولین مدل CUSTOM_LLM_MODELS؛ اگر نبود، اولین مدل فهرست */
export const defaultModelId = (env: Env) => { const l = modelList(env); return (l.find((m) => m.custom) ?? l[0])?.id ?? ""; };
/** مدل پیش‌فرضِ رایگان (برای کاربر بدون پلن که مدل ویژه دارد) = اولین مدل custom با free:true؛ بعد اولین مدل کلودفلر (نه extra)؛ اگر نبود، اولین مدل با پرچم free */
export const freeModelId = (env: Env) => { const l = modelList(env); return (l.find((m) => m.custom && m.free) ?? l.find((m) => !m.extra) ?? l.find((m) => m.free) ?? l[0])?.id ?? ""; };
/** دسترسی به مدل‌های ویژه (بدون پرچم free): مدیر یا دارنده‌ی پلن فعال */
export async function hasPlanAccess(env: Env, userId: Uid): Promise<boolean> {
  return isAdmin(env, userId) || !!(await getActiveSub(env, userId));
}
export const EXTRA_IMAGES_MSG = "🔒 تصویر «زیاد» فقط برای کاربران دارای پلن پلاس/پرو فعال است.";
export const EXTRA_MODE_MSG = "🔒 حالت‌های دانشجویی، کسب‌وکار، معلم و دفاع پایان‌نامه (دارای حداقل اسلاید) فقط برای کاربران دارای پلن پلاس/پرو فعال است.";
export const EXTRA_MODEL_MSG = "🔒 این مدل فقط برای کاربران دارای پلن پلاس/پرو فعال است.";
/** حالت‌های دارای حداقل اسلاید (دانشجویی، کسب‌وکار، معلم، دفاع پایان‌نامه) فقط برای مدیر و دارندگان پلن فعال؛ «عادی» برای همه */
export async function canUseMode(env: Env, userId: Uid, mode: Mode): Promise<boolean> {
  return !isPlanMode(mode) || (await hasPlanAccess(env, userId));
}
/** مدل باید در فهرست باشد؛ مدل‌های ویژه (free نیست) فقط برای مدیر و دارندگان پلن فعال مجازند. */
export async function canUseModel(env: Env, userId: Uid, modelId: string): Promise<boolean> {
  const m = modelList(env).find((x) => x.id === modelId);
  if (!m) return false;
  return m.free || (await hasPlanAccess(env, userId));
}

/** سقف تعداد اسلاید هر ارائه: مدیر ۳۵؛ عضو پلن فعال طبق پلن (پلاس ۲۰، پرو ۳۵)؛ بقیه ۶ */
export async function maxSlidesFor(env: Env, userId: Uid): Promise<number> {
  if (isAdmin(env, userId)) return ABS_MAX_SLIDES;
  const sub = await getActiveSub(env, userId);
  return sub ? (PLAN_MAX_SLIDES[sub.plan] ?? FREE_MAX_SLIDES) : FREE_MAX_SLIDES;
}

/** سقف تعداد تصویر هر ارائه (حالت «زیاد»): مدیر ۷؛ عضو پلن فعال طبق پلن (پلاس ۴، پرو ۷)؛ بقیه ۱ */
export async function maxImagesFor(env: Env, userId: Uid): Promise<number> {
  if (isAdmin(env, userId)) return ABS_MAX_IMAGES;
  const sub = await getActiveSub(env, userId);
  return sub ? (PLAN_MAX_IMAGES[sub.plan] ?? FREE_MAX_IMAGES) : FREE_MAX_IMAGES;
}

export type CreditSource = "plan" | "bonus" | "none";
export interface CreditInfo { unlimited: boolean; plan: number; bonus: number; total: number }

/** وضعیت اعتبار بدون مصرف کردن آن. فقط مدیرها نامحدودند؛ بقیه = اعتبار پلن + اعتبار هدیه/اضافه. */
export async function getCredit(env: Env, userId: Uid): Promise<CreditInfo> {
  if (isAdmin(env, userId)) return { unlimited: true, plan: 0, bonus: 0, total: Infinity };
  const [bonus, sub] = await Promise.all([getBonus(env, userId), getSub(env, userId)]);
  const plan = sub?.credits ?? 0;
  return { unlimited: false, plan, bonus, total: plan + bonus };
}

// ---------- کسر/برگشت اعتبار و قفل: عملیات «اتمی» روی D1 ----------
// هر تغییر یک دستور SQL شرطی است (UPDATE ... WHERE موجودی > 0) و موفقیتش از meta.changes فهمیده می‌شود؛ پس خواندن و نوشتن جدا
// (که با درخواست‌های موازی دوبار کسر/هیچ‌کسر می‌کرد) وجود ندارد. D1 دستورها را پشت‌سرهم اجرا می‌کند و batch یک تراکنش است.
const nowSec = () => Math.floor(Date.now() / 1000);
const changed = (r: D1Result) => (r.meta?.changes ?? 0) > 0;
const rawDb = async (env: Env): Promise<D1Database> => { await env.KV.ready(); return env.DB; };

/** یک ارائه اعتبار برمی‌دارد: اول اعتبار پلن ماهانه، بعد اعتبار هدیه/اضافه.
 *  هر مرحله اتمی است: اگر هم‌زمان کسی آخرین اعتبار را برداشته باشد، همین مرحله شکست می‌خورد و نوبت منبع بعدی می‌شود. */
export async function spendCredit(env: Env, userId: Uid): Promise<{ ok: boolean; source: CreditSource; day: string; left: number; unlimited: boolean }> {
  const day = today();
  let c = await getCredit(env, userId);
  if (c.unlimited) return { ok: true, source: "none", day, left: Infinity, unlimited: true };
  // اعتبار صفر ⇒ اعتبار رایگان امروز (اگر هنوز نگرفته)
  if (c.total === 0 && (await grantDailyFree(env, userId, c).catch((e) => { console.error("dailyFree", e); return false; }))) c = await getCredit(env, userId);
  const db = await rawDb(env);
  const now = nowSec();
  const ok = (source: CreditSource) => ({ ok: true, source, day, left: Math.max(0, c.total - 1), unlimited: false });

  // ۱) اعتبار پلن ماهانه
  if (c.plan > 0) {
    const r = await db.prepare(
      "UPDATE kv SET v = json_set(v, '$.credits', json_extract(v, '$.credits') - 1) " +
      "WHERE k = ?1 AND (exp IS NULL OR exp > ?2) AND json_extract(v, '$.credits') > 0 AND json_extract(v, '$.closed') IS NULL AND ?3 IS NOT NULL")
      .bind(subKey(userId), now, Date.now()).run();
    if (changed(r)) return ok("plan");
  }
  // ۲) اعتبار هدیه/اضافه
  if (c.bonus > 0) {
    const r = await db.prepare(
      "UPDATE kv SET v = CAST(CAST(v AS INTEGER) - 1 AS TEXT) WHERE k = ?1 AND (exp IS NULL OR exp > ?2) AND CAST(v AS INTEGER) > 0")
      .bind(bonusKey(userId), now).run();
    if (changed(r)) return ok("bonus");
  }
  return { ok: false, source: "none", day, left: 0, unlimited: false };
}

/** برگرداندن اعتبار وقتی ساخت ارائه شکست خورد (اتمی). */
export async function refundCredit(env: Env, userId: Uid, source: CreditSource, day: string) {
  if (source === "none") return;
  const db = await rawDb(env);
  if (source === "plan") {
    // اگر پلن در این فاصله منقضی شده باشد، چیزی برنمی‌گردد
    await db.prepare(
      "UPDATE kv SET v = json_set(v, '$.credits', json_extract(v, '$.credits') + 1) WHERE k = ?1 AND (exp IS NULL OR exp > ?2) AND json_extract(v, '$.closed') IS NULL AND ?3 IS NOT NULL")
      .bind(subKey(userId), nowSec(), Date.now()).run();
  } else if (source === "bonus") {
    await db.prepare(
      "INSERT INTO kv (k, v, exp) VALUES (?1, '1', NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = NULL")
      .bind(bonusKey(userId)).run();
  }
}

// ---------- اعتبار رایگان روزانه ----------
const dailyKey = (userId: Uid) => `df:${userId}`;

/** «گرفتنِ» سهم امروز: اتمی و فقط یک‌بار در روز برای هر حساب (ردیف df: = روزِ آخرین دریافت). بررسی صفر بودن اعتبار با فراخواننده است. */
export async function claimDailyFree(env: Env, userId: Uid): Promise<boolean> {
  if (DAILY_FREE_CREDITS <= 0) return false;
  const db = await rawDb(env);
  const r = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp WHERE v != excluded.v")
    .bind(dailyKey(userId), today(), nowSec() + 3 * 86_400).run();
  if (!changed(r)) return false; // امروز قبلاً گرفته
  await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
    .bind(bonusKey(userId), String(DAILY_FREE_CREDITS)).run();
  return true;
}

/** نسخه‌ی گروهی claimDailyFree: برای کل دسته فقط ۲ زیردرخواست D1 (به‌جای ۲ تا برای هر کاربر).
 *  خروجی: همان uidهایی که همین حالا سهم امروزشان ثبت شد (هر کدام در روز فقط یک‌بار). */
export async function claimDailyFreeMany(env: Env, userIds: Uid[]): Promise<Uid[]> {
  if (DAILY_FREE_CREDITS <= 0 || !userIds.length) return [];
  const db = await rawDb(env);
  const day = today(), exp = nowSec() + 3 * 86_400;
  const claims = await db.batch(userIds.map((u) => db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp WHERE v != excluded.v")
    .bind(dailyKey(u), day, exp)));
  const won = userIds.filter((_, i) => changed(claims[i]));
  if (won.length) {
    await db.batch(won.map((u) => db.prepare(
      "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
      .bind(bonusKey(u), String(DAILY_FREE_CREDITS))));
  }
  return won;
}

/** اگر اعتبار کل کاربر صفر است (بدون پلن یا پلنِ تمام‌شده، و بدون اعتبار هدیه) و امروز سهمش را نگرفته، ۱ اعتبار رایگان به او می‌دهد.
 *  مدیر (نامحدود) و مسدودشده چیزی نمی‌گیرند. true = همین حالا اضافه شد. known: اگر وضعیت اعتبار از قبل خوانده شده، دوباره خوانده نمی‌شود. */
export async function grantDailyFree(env: Env, userId: Uid, known?: CreditInfo): Promise<boolean> {
  if (DAILY_FREE_CREDITS <= 0 || isAdmin(env, userId)) return false;
  const c = known ?? await getCredit(env, userId);
  if (c.unlimited || c.total > 0) return false;
  if (await isBanned(env, userId)) return false;
  return claimDailyFree(env, userId);
}

// ---------- اعتبار هدیه‌ی ثبت نظر در تلگرام ----------
/** اعتبار هدیه برای ثبت نظر (دکمه‌ی «ارسال نظر» زیر ارائه)؛ برای هر حساب فقط یک‌بار. ۰ = خاموش */
export const FEEDBACK_CREDITS = 1;
/** حداقل طول نظر (نویسه) برای دریافت اعتبار */
export const FEEDBACK_MIN_CHARS = 1;
const feedbackKey = (userId: Uid) => `fbr:${userId}`;

/** آیا این حساب قبلاً اعتبار هدیه‌ی نظر را گرفته؟ */
export async function hasFeedbackReward(env: Env, userId: Uid): Promise<boolean> {
  return (await env.KV.get(feedbackKey(userId))) !== null;
}

/** اعتبار هدیه‌ی نظر: اتمی و فقط یک‌بار برای هر حساب (INSERT OR IGNORE روی ردیف fbr:). true = همین حالا اضافه شد.
 *  userId باید شناسه‌ی اصلیِ حساب باشد (uid) تا تلگرام و وبِ یک حساب دوبار پاداش نگیرند. */
export async function claimFeedbackReward(env: Env, userId: Uid): Promise<boolean> {
  if (FEEDBACK_CREDITS <= 0) return false;
  const db = await rawDb(env);
  const r = await db.prepare("INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?1, ?2, NULL)").bind(feedbackKey(userId), today()).run();
  if (!changed(r)) return false; // قبلاً گرفته
  await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
    .bind(bonusKey(userId), String(FEEDBACK_CREDITS)).run();
  return true;
}

// ---------- اعتبار هدیه‌ی ویدئو جایزه‌ای (اپ اندروید، تبلیغ تپسل) ----------
/** هر AD_REWARD_EVERY ویدئوی کامل = AD_REWARD_CREDITS اعتبار رایگان. ۰ = خاموش */
export const AD_REWARD_EVERY = 5;
export const AD_REWARD_CREDITS = 1;
/** سقف ویدئوی حساب‌شده در هر روز (= حداکثر ۱ اعتبار در روز) و حداقل فاصله‌ی دو ویدئو؛ چون تایید «ویدئو دیده شد» سمت کلاینت است، این دو سقف سوءاستفاده را محدود می‌کنند. */
export const AD_REWARD_DAILY_MAX = AD_REWARD_EVERY * AD_REWARD_CREDITS; // ۵ ویدئو ⇒ حداکثر ۱ اعتبار در روز
export const AD_REWARD_MIN_GAP_S = 20;
const adProgKey = (uid: Uid) => `adr:p:${uid}`;

/** تعداد ویدئوهای حساب‌شده برای اعتبار بعدی (۰ تا EVERY-1). */
export async function adRewardProgress(env: Env, uid: Uid): Promise<number> {
  return Math.max(0, Math.floor(Number(await env.KV.get(adProgKey(uid))) || 0)) % Math.max(1, AD_REWARD_EVERY);
}

export type AdRewardResult = { ok: true; progress: number; granted: number } | { ok: false; error: string; status: number };

/** تعداد ویدئوی باقی‌مانده‌ی امروز (۰ = سقف روزانه تمام شده؛ اپ دکمه را غیرفعال می‌کند تا ویدئوی بی‌جایزه پخش نشود). */
export async function adRewardLeft(env: Env, uid: Uid): Promise<number> {
  const db = await rawDb(env);
  const row = await db.prepare("SELECT v FROM kv WHERE k = ?1").bind(`adr:d:${uid}:${today()}`).first<{ v: string }>();
  return Math.max(0, AD_REWARD_DAILY_MAX - (Number(row?.v) || 0));
}

/** ثبت یک ویدئوی جایزه‌ای دیده‌شده. هر EVERY ویدئو ⇒ CREDITS اعتبار هدیه (به اعتبار هدیه‌ی bonus اضافه می‌شود). */
export async function claimAdView(env: Env, uid: Uid): Promise<AdRewardResult> {
  if (AD_REWARD_EVERY <= 0 || AD_REWARD_CREDITS <= 0) return { ok: false, error: "این قابلیت فعال نیست.", status: 404 };
  if (await isBanned(env, uid)) return { ok: false, error: "این قابلیت برای حساب شما فعال نیست.", status: 403 };
  const db = await rawDb(env), now = nowSec();
  // حداقل فاصله بین دو ویدئو (ردیف با انقضا؛ فقط وقتی منقضی شده باشد دوباره گرفته می‌شود)
  const gap = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', ?2) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp WHERE exp IS NOT NULL AND exp <= ?3")
    .bind(`adr:g:${uid}`, now + AD_REWARD_MIN_GAP_S, now).run();
  if (!changed(gap)) return { ok: false, error: "کمی صبر کنید و بعد ویدئوی بعدی را ببینید.", status: 429 };
  // سقف روزانه
  const dayRow = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', ?2) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT) RETURNING v")
    .bind(`adr:d:${uid}:${today()}`, now + 90000).first<{ v: string }>();
  if ((Number(dayRow?.v) || 0) > AD_REWARD_DAILY_MAX) return { ok: false, error: "سقف ویدئوهای امروز تمام شد؛ فردا دوباره امتحان کنید.", status: 429 };
  // شمارنده‌ی پیشرفت
  const row = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = NULL RETURNING v")
    .bind(adProgKey(uid)).first<{ v: string }>();
  const n = Number(row?.v) || 1;
  if (n < AD_REWARD_EVERY) return { ok: true, progress: n, granted: 0 };
  await db.batch([
    db.prepare("UPDATE kv SET v = CAST(CAST(v AS INTEGER) - ?2 AS TEXT) WHERE k = ?1").bind(adProgKey(uid), AD_REWARD_EVERY),
    db.prepare("INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
      .bind(bonusKey(uid), String(AD_REWARD_CREDITS)),
  ]);
  return { ok: true, progress: n - AD_REWARD_EVERY, granted: AD_REWARD_CREDITS };
}

// ---------- اعتبار هدیه‌ی تکمیل پروفایل (موبایل یا ایمیل «تاییدشده با کد یک‌بارمصرف») ----------
/** هدیه‌ی ثبت و تایید موبایل/ایمیل برای حسابی که آن را نداشت؛ به‌ازای «هر مورد» (موبایل ۱ و ایمیل ۱) برای هر حساب یک‌بار و برای هر شماره/ایمیل یک‌بار. ۰ = خاموش */
export const CONTACT_CREDITS = 1;
/** جمله‌ی کنار هدیه در همه‌ی پلتفرم‌ها (سایت، اپ، ربات‌ها): حساب و اعتبار یکی است */
export const CONTACT_REWARD_NOTE = "با حفظ یکپارچگی در همه‌ی پلتفرم‌ها؛ اعتبار و فایل‌هایت در سایت، اپ، تلگرام، بله، روبیکا و ایتا یکی می‌ماند.";
export type ContactKind = "mobile" | "email";
const contactAcctKey = (uid: Uid, kind: ContactKind) => `pcr:u:${uid}:${kind}`;
const contactValKey = (v: string) => `pcr:c:${v}`;

/** آیا این حساب قبلاً هدیه‌ی همین مورد (موبایل یا ایمیل) را گرفته؟ */
export async function hasContactReward(env: Env, uid: Uid, kind: ContactKind): Promise<boolean> {
  return (await env.KV.get(contactAcctKey(uid, kind))) !== null;
}

/** هدیه‌ی تکمیل پروفایل: اتمی (INSERT OR IGNORE). contact مثل «mobile:09123456789» یا «email:a@b.com».
 *  دو قفل: یکی روی حساب و یکی روی خودِ شماره/ایمیل؛ پس با ساختن و حذف حساب‌های تازه برای یک شماره هدیه‌ی دوباره داده نمی‌شود.
 *  true = همین حالا اضافه شد. uid باید شناسه‌ی اصلیِ حساب باشد تا وب و ربات‌های یک حساب دوبار پاداش نگیرند. */
export async function claimContactReward(env: Env, uid: Uid, contact: string): Promise<boolean> {
  if (CONTACT_CREDITS <= 0 || isAdmin(env, uid)) return false;
  const db = await rawDb(env);
  const ins = "INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?1, ?2, NULL)";
  const kind: ContactKind = contact.startsWith("email:") ? "email" : "mobile";
  if (!changed(await db.prepare(ins).bind(contactAcctKey(uid, kind), contact).run())) return false; // این حساب هدیه‌ی همین مورد را قبلاً گرفته
  if (!changed(await db.prepare(ins).bind(contactValKey(contact), String(uid)).run())) {
    await db.prepare("DELETE FROM kv WHERE k = ?1").bind(contactAcctKey(uid, kind)).run(); // این شماره/ایمیل قبلاً برای حساب دیگری هدیه گرفته؛ حساب می‌تواند با مورد دیگری امتحان کند
    return false;
  }
  await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
    .bind(bonusKey(uid), String(CONTACT_CREDITS)).run();
  return true;
}

// ---------- قفل: هر کاربر در هر لحظه یک ارائه ----------
// TTL فقط شبکه‌ی ایمنی است تا اگر Workflow اصلاً به پایان نرسید، کاربر برای همیشه قفل نماند.
const lockKey = (userId: Uid) => `lock:${userId}`;
export const isLocked = async (env: Env, userId: Uid) => (await env.KV.get(lockKey(userId))) !== null;
/** گرفتن اتمی قفل: true = قفل مال ماست؛ false = کار دیگری در جریان است. ردیف قفلِ منقضی‌شده بازپس گرفته می‌شود.
 *  در همان تراکنش، شناسه‌ی کارِ قبلی (wj:) هم پاک می‌شود تا وضعیت کار قبلی با قفل تازه اشتباه نشود. */
export async function acquireLock(env: Env, userId: Uid): Promise<boolean> {
  const db = await rawDb(env);
  const token = crypto.randomUUID(), now = nowSec();
  const [r] = await db.batch([
    db.prepare("INSERT INTO kv (k, v, exp) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, exp = excluded.exp WHERE exp IS NOT NULL AND exp <= ?4")
      .bind(lockKey(userId), token, now + 900, now),
    db.prepare("DELETE FROM kv WHERE k = ?1 AND EXISTS (SELECT 1 FROM kv WHERE k = ?2 AND v = ?3)").bind(`wj:${userId}`, lockKey(userId), token),
  ]);
  return changed(r);
}
export const releaseLock = (env: Env, userId: Uid) => env.KV.delete(lockKey(userId));

// ---------- آمار ----------
export type StatName = "started" | "ok" | "fail" | "newusers" | "newapp";
/** پلتفرم‌های سرویس: ربات تلگرام (و Mini App آن)، ربات بله/روبیکا/ایتا، سایت، اپ اندروید به تفکیک فروشگاه
 *  (bazaar / myket = نسخه‌ای که فروشگاه را در User-Agent می‌فرستد؛ app = نسخه‌ی قدیمی اپ که فروشگاهش معلوم نیست)،
 *  اپ iOS (ios) و وب‌اپ نصب‌شده (pwa_ios = iPhone/iPad، pwa = بقیه) */
export type Platform = "tg" | "bale" | "rubika" | "eitaa" | "splus" | "gap" | "web" | AppPlatform | PwaPlatform;
export const PLATFORMS: Platform[] = ["tg", "bale", "rubika", "eitaa", "splus", "gap", "web", "bazaar", "myket", "app", "ios", "pwa_ios", "pwa"];
export const isPlatform = (x: unknown): x is Platform => PLATFORMS.includes(x as Platform);
/** پلتفرم از روی شناسه‌ی عددی گیرنده/کاربر ربات: شناسه‌های بله با BALE_ID_BASE جدا شده‌اند */
export const botPlatform = (id: unknown): Platform => (isGapId(id) ? "gap" : isSplusId(id) ? "splus" : isEitaaId(id) ? "eitaa" : isRubikaId(id) ? "rubika" : isBaleId(id) ? "bale" : "tg");

/** شمارنده‌ی روزانه: همیشه کل (stat:نام:تاریخ) و، اگر پلتفرم معلوم باشد، شمارنده‌ی همان پلتفرم (pst:پلتفرم:نام:تاریخ).
 *  شمارنده‌ی کل از همه‌ی پلتفرم‌ها جداست تا آمار و نمای ماهانه‌ی قبلی دست‌نخورده بماند. */
export async function bumpStat(env: Env, name: StatName, plat?: Platform) {
  const day = statDay();
  const keys = [`stat:${name}:${day}`, ...(plat ? [`pst:${plat}:${name}:${day}`] : [])];
  // یک batch با افزایش اتمی داخل خود SQL: پیش‌تر هر کلید یک خواندن + یک نوشتن جدا بود (۴ رفت‌وبرگشت به D1) و
  // دو رویداد هم‌زمان می‌توانستند یک شمارش را گم کنند (خواندن → +۱ → نوشتن). حالا یک رفت‌وبرگشت و بدون گم‌شدن شمارش.
  const db = await rawDb(env);
  const exp = nowSec() + STAT_TTL;
  await db.batch(keys.map((k) => db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', ?2) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = excluded.exp",
  ).bind(k, exp)));
}

/** شمارنده‌ی روزانه‌ی ابزارهای پولی (tts / stt / ocr / img / pdf / search) برای گزارش هفتگی پنل مدیر: tst:<ابزار>:<started|fail>:<روز>.
 *  «موفق» جدا ثبت نمی‌شود و در گزارش = شروع‌شده − ناموفق است (هر شکست یک‌بار refund می‌شود). */
export type ToolStatTool = "stt" | "tts" | "ocr" | "img" | "pdf" | "search" | "gamma";
export const TOOL_STAT_TOOLS: ToolStatTool[] = ["tts", "stt", "ocr", "img", "pdf", "search", "gamma"];
export async function bumpToolStat(env: Env, tool: ToolStatTool, name: "started" | "fail") {
  const db = await rawDb(env);
  await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', ?2) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = excluded.exp",
  ).bind(`tst:${tool}:${name}:${statDay()}`, nowSec() + STAT_TTL).run();
}

/** آمار روزانه ۱۰۰ روز (≈ ۳ ماه) نگه داشته می‌شود؛ پیش‌تر ۴۰۰ روز بود.
 *  ردیف‌های قدیمی‌تر خودبه‌خود با purgeExpired پاک می‌شوند و پرس‌وجوهای پنل مدیر روی ردیف‌های کمتری اجرا می‌شوند. */
const STAT_TTL = 60 * 60 * 24 * 100;

/** ثبت یک ارائه‌ی موفق برای «قیف کاربران» پنل مدیر: act:<حساب> = {f: اولین ارائه، l: آخرین، n: تعداد} (ms).
 *  یک نوشتن اتمی؛ بدون TTL (یک ردیف کوچک برای هر حسابی که ارائه ساخته).
 *  خروجی: تعداد ارائه‌های موفق این حساب تا همین ارائه (۱ = اولین ارائه)؛ ۰ = نامشخص. برای تکمیل پاداش دعوت (referral.ts) به کار می‌رود. */
export async function noteDeckDone(env: Env, userId: Uid, deckId?: string): Promise<number> {
  const db = await rawDb(env);
  const now = Date.now();
  // d = شناسه‌ی آخرین ارائه (برای اعلان «پوستر/جزوه/پادکست» در lifecycle.ts؛ متن ارائه فقط ۲۴ ساعت می‌ماند)
  const d = deckId && /^[\w-]{1,100}$/.test(deckId) ? deckId : null;
  const row = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = json_set(v, '$.l', ?3, '$.n', COALESCE(json_extract(v, '$.n'), 0) + 1, '$.d', COALESCE(?4, json_extract(v, '$.d'))) RETURNING json_extract(v, '$.n') AS n")
    .bind(`act:${userId}`, JSON.stringify({ f: now, l: now, n: 1, ...(d ? { d } : {}) }), now, d).first<{ n: number }>();
  return Math.max(0, Math.floor(Number(row?.n) || 0));
}

/** تعداد ارائه‌های موفق این حساب (از ردیف act:<حساب>؛ ۰ = هنوز نساخته). برای یادآور محلی اپ اندروید در /api/me. */
export async function getDeckCount(env: Env, userId: Uid): Promise<number> {
  const a = (await env.KV.get(`act:${userId}`, "json")) as { n?: number } | null;
  return Math.max(0, Math.floor(Number(a?.n) || 0));
}

export interface SeenUser { t: string; u: string | null; n?: string }

/** نام نمایشی کاربر تلگرام (نام + نام خانوادگی) */
export const displayName = (from: any): string =>
  [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim().slice(0, 64);

/** اولین دفعه‌ای که کاربر مجاز پیام می‌دهد ثبت می‌شود (برای آمار و /user). زمان، نام کاربری و نام نمایشی.
 *  اگر نام یا نام کاربری بعداً عوض شود (یا برای کاربران قدیمی که نامشان ثبت نشده)، به‌روز می‌شود. */
export async function touchUser(env: Env, userId: Uid, username?: string, name?: string): Promise<boolean> {
  const k = `seen:${userId}`;
  const cur = (await env.KV.get(k, "json")) as SeenUser | null;
  if (cur === null) {
    await env.KV.put(k, JSON.stringify({ t: new Date().toISOString(), u: username ?? null, n: name ?? "" }));
    await bumpStat(env, "newusers", botPlatform(userId)).catch(() => {});
    return true; // کاربر جدید
  }
  if ((username ?? null) !== (cur.u ?? null) || (name && name !== cur.n)) {
    await env.KV.put(k, JSON.stringify({ ...cur, u: username ?? null, n: name || cur.n || "" }));
  }
  return false;
}

// ---------- ۱۰ کاربر اخیر (بر اساس آخرین پیام) ----------
export interface RecentUser { id: number; n: string; u: string | null; t: number }
const RECENT_KEY = "recent:users";
const RECENT_MAX = 10;

export async function getRecentUsers(env: Env): Promise<RecentUser[]> {
  const raw = (await env.KV.get(RECENT_KEY, "json")) as RecentUser[] | null;
  return Array.isArray(raw) ? raw.filter((x) => x && Number.isSafeInteger(x.id)) : [];
}

/** کاربر را به ابتدای فهرست «اخیر» می‌آورد. اگر همین کاربر کمتر از ۱ دقیقه پیش بالای فهرست بوده، نوشتن تکراری انجام نمی‌شود. */
export async function noteActive(env: Env, userId: Uid, username?: string, name?: string) {
  const list = await getRecentUsers(env);
  const top = list[0];
  const u = username ?? null, n = name ?? "";
  if (top && top.id === userId && top.u === u && top.n === n && Date.now() - top.t < 60_000) return;
  const next = [{ id: userId, n, u, t: Date.now() }, ...list.filter((x) => x.id !== userId)].slice(0, RECENT_MAX);
  await env.KV.put(RECENT_KEY, JSON.stringify(next));
}

// ---------- دعوت دوستان ----------
// قانون: به ازای هر دوستِ جدید (REF_EVERY = ۱) که با لینک دعوت وارد شود و «اولین ارائه‌اش را بسازد»، ۱ اعتبار معمولی (= ۱ ارائه؛ همان bonus) به دعوت‌کننده داده می‌شود؛
// و به ازای هر REF_PLUS_EVERY (۴) دعوت، علاوه بر آن ۱ اعتبار «پلن پلاس»؛ حداکثر تا REF_MAX (۲۰) دعوت (= ۲۰ اعتبار معمولی + ۵ اعتبار پلاس).
// قانون قدیمی (تا پیش از این تغییر): هر ۵ دعوت = ۱ اعتبار «پلن پلاس». پلاس‌هایی که قبلاً داده شده دست‌نخورده می‌مانند؛ دعوت‌های تسویه‌نشده‌ی قبلی با settleReferralCredits (و تسویه‌ی یک‌باره‌ی مدیر) به اعتبار معمولی تبدیل می‌شوند.
/** حداکثر تعداد دعوت‌هایی که شمرده می‌شوند (جلوگیری از سوءاستفاده با حساب‌های ساختگی) */
export const REF_MAX = 20;
/** هر چند دعوتِ موفق یک اعتبار معمولی می‌دهد */
export const REF_EVERY = 1;
/** اعتبار معمولی‌ای که به ازای هر REF_EVERY دعوت داده می‌شود */
export const REF_CREDITS = 1;
/** هر چند دعوتِ موفق یک اعتبار پلن پلاس می‌دهد (علاوه بر اعتبارهای معمولی)؛ REF_MAX باید مضرب REF_EVERY و REF_PLUS_EVERY باشد */
export const REF_PLUS_EVERY = 4;
/** اعتبار پلن پلاسِ هر دسته‌ی دعوت؛ اگر پلن فعالی نباشد، پلن پلاس REF_PLUS_DAYS روزه با همین اعتبار ساخته می‌شود */
export const REF_PLUS_CREDITS = 1;
export const REF_PLUS_DAYS = 30;
/** قانون قدیمی: هر چند دعوت یک اعتبار پلاس می‌داد (فقط برای محاسبه‌ی دعوت‌هایی که قبلاً تسویه شده‌اند) */
const REF_LEGACY_EVERY = 5;

/** n اعتبار به پلنِ فعالِ کاربر اضافه می‌کند (انقضای پلن دست‌نخورده)؛ اگر پلن فعال ندارد، پلنِ planId را از همین الان برای days روز با n اعتبار می‌سازد.
 *  افزودن اعتبار به پلن فعال یک دستور SQL اتمی است (مثل کسر اعتبار). */
export async function grantPlanCredit(env: Env, userId: Uid, planId: string, days: number, n = 1): Promise<"added" | "new"> {
  n = Math.max(1, Math.floor(n));
  const db = await rawDb(env);
  const r = await db.prepare(
    `UPDATE kv SET v = json_set(v, '$.credits', json_extract(v, '$.credits') + ${n}) ` +
    "WHERE k = ?1 AND (exp IS NULL OR exp > ?2) AND json_extract(v, '$.credits') > 0 AND json_extract(v, '$.closed') IS NULL AND ?3 IS NOT NULL")
    .bind(subKey(userId), nowSec(), Date.now()).run();
  if (changed(r)) return "added";
  await putSub(env, userId, { plan: planId, exp: Date.now() + days * 86_400_000, credits: n });
  return "new";
}

export interface RefResult {
  /** تعداد کل دعوت‌های موفق (بعد از این دعوت) */ count: number;
  /** با همین دعوت یک دسته‌ی کامل شد و اعتبار معمولی به دعوت‌کننده داده شد */ creditGranted: boolean;
  /** با همین دعوت دسته‌ی REF_PLUS_EVERY‌تایی کامل شد و اعتبار پلن پلاس داده شد (تعداد دسته‌ها) */ plusGranted: number;
  /** چند دعوت دیگر تا اعتبار بعدی (۱ تا REF_EVERY؛ در سقف بی‌معنی است) */ left: number }

// ورود با لینک دعوت فقط یک «دعوت در انتظار» ثبت می‌کند (holdReferral: refp:<دعوت‌شده> = <دعوت‌کننده>، ۳۰ روز اعتبار)؛ وقتی دوست اولین ارائه‌اش را ساخت،
// referral.ts ← completeReferral آن را با rewardReferral به دعوتِ شمرده‌شده تبدیل می‌کند. حساب‌های ساختگی که هیچ ارائه‌ای نمی‌سازند چیزی نمی‌شمارند.
const REF_PENDING_TTL = 30 * 86_400;
const refPendingKey = (newUserId: RefId) => `refp:${newUserId}`;

/** شناسه‌ی دعوت: عدد (شناسه‌ی پیام‌رسان: تلگرام/بله/روبیکا/ایتا) یا شناسه‌ی حساب وب «w_…» (کاربرِ فقط وب/اپ اندروید).
 *  هر دو قالب در کلیدهای refc:/ref:/refp: می‌آیند؛ حساب وبِ وصل‌به‌پیام‌رسان همیشه با شناسه‌ی پیام‌رسانش شمرده می‌شود (referral.ts ← refIdOf) تا شمارنده یکی بماند. */
export type RefId = number | string;
const REF_WEB_ID = /^w_[0-9a-f]{16}$/;
/** کد دعوت (از لینک یا ورودی کاربر) ← شناسه‌ی معتبر؛ نامعتبر = null */
export function parseRefId(raw: unknown): RefId | null {
  const s = String(raw ?? "").trim();
  if (REF_WEB_ID.test(s)) return s;
  if (!/^\d{1,15}$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
/** دعوت‌کننده باید کاربر واقعی باشد: پیام‌رسان ← seen:<شناسه>؛ حساب وب ← wu:<شناسه> */
async function refUserExists(env: Env, id: RefId): Promise<boolean> {
  return (await env.KV.get(typeof id === "number" ? `seen:${id}` : `wu:${id}`)) !== null;
}
const sameRef = (a: RefId, b: RefId) => String(a) === String(b);

/** ثبت دعوت در انتظار برای کاربرِ تازه‌واردی که با لینک دعوت آمده (هنوز شمرده نمی‌شود). false = ثبت نشد (نامعتبر، تکراری یا دعوت‌کننده مسدود/ناشناس). */
export async function holdReferral(env: Env, inviterId: RefId, newUserId: RefId): Promise<boolean> {
  const inviter = parseRefId(inviterId), invitee = parseRefId(newUserId);
  if (inviter === null || invitee === null || sameRef(inviter, invitee)) return false;
  if ((await env.KV.get(`ref:${invitee}`)) !== null) return false;     // قبلاً شمرده شده
  if (!(await refUserExists(env, inviter))) return false;              // دعوت‌کننده باید کاربر واقعی باشد
  if (await isBanned(env, inviter)) return false;
  await env.KV.put(refPendingKey(invitee), String(inviter), { expirationTtl: REF_PENDING_TTL });
  return true;
}
/** دعوت‌کننده‌ی در انتظارِ این کاربر (اگر دارد) */
export async function pendingInviter(env: Env, newUserId: RefId): Promise<RefId | null> {
  return parseRefId(await env.KV.get(refPendingKey(newUserId)).catch(() => null));
}
export const clearPendingReferral = (env: Env, newUserId: RefId) => env.KV.delete(refPendingKey(newUserId));

/** ثبت یک دعوتِ جدید (بعد از ساخت اولین ارائه‌ی دوست)؛ هر کاربر جدید فقط یک بار حساب می‌شود. null = دعوت شمرده نشد (نامعتبر، تکراری یا رسیدن به سقف).
 *  شمارنده‌ی دعوت‌کننده (refc:) با یک دستور SQL اتمی بالا می‌رود تا دعوت‌های هم‌زمان هم‌زمان را جا نیندازند یا دوبار حساب نکنند.
 *  creditTo: اگر دعوت‌کننده حسابش را به وب وصل کرده، شناسه‌ی حساب وب (پلن و اعتبار روی حساب اصلی ثبت می‌شود). */
export async function rewardReferral(env: Env, inviterId: RefId, newUserId: RefId, creditTo: Uid = inviterId): Promise<RefResult | null> {
  const inviter = parseRefId(inviterId), invitee = parseRefId(newUserId);
  if (inviter === null || invitee === null || sameRef(inviter, invitee)) return null;
  inviterId = inviter; newUserId = invitee;
  if ((await env.KV.get(`ref:${newUserId}`)) !== null) return null;
  if (!(await refUserExists(env, inviter))) return null; // دعوت‌کننده باید کاربر واقعی باشد
  if (await isBanned(env, inviter)) return null;
  const db = await rawDb(env);
  const row = await db.prepare(
    "INSERT INTO kv (k, v, exp) VALUES (?1, '1', NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = NULL WHERE CAST(v AS INTEGER) < ?2 RETURNING v")
    .bind(`refc:${inviterId}`, REF_MAX).first<{ v: string }>();
  if (!row) return null; // به سقف رسیده
  await env.KV.put(`ref:${newUserId}`, String(inviterId));
  const count = Number(row.v) || 1;
  // دعوت‌های قبل از این یکی (count-1) با قانون قدیمی تسویه شده‌اند؛ اگر این دعوت‌کننده هنوز refpaid: ندارد از همان پایه شروع می‌کنیم
  const n = await settleReferralCredits(env, inviterId, count, creditTo, count - 1).catch((e) => { console.error("referralCredit", inviterId, count, e); return 0; });
  // پلاس: دعوت‌های قبل از این یکی (count-1) پایه‌ی تسویه‌اند؛ پس دعوت‌کننده‌ای که قبلاً مثلاً ۲۵ دعوت داشته برای گذشته پلاس نمی‌گیرد (قبلاً پلاس‌های قانون قدیمی را گرفته)
  const plus = await settleReferralPlus(env, inviterId, count, creditTo, count - 1).catch((e) => { console.error("referralPlus", inviterId, count, e); return 0; });
  const paid = await refPaid(env, inviterId, count);
  return { count, creditGranted: n > 0, plusGranted: plus, left: REF_EVERY - (Math.min(count, REF_MAX) - paid) % REF_EVERY };
}

// ---- تسویه‌ی اعتبار دعوت: refpaid:<دعوت‌کننده> = تعداد دعوت‌هایی که پاداششان (اعتبار معمولی یا پلاسِ قانون قدیمی) پرداخت/تسویه شده ----
const refPaidKey = (id: RefId) => `refpaid:${id}`;
/** پایه‌ی تسویه برای کسی که هنوز refpaid: ندارد = دعوت‌هایی که قانون قدیمی (هر ۵ دعوت = ۱ پلاس) پاداششان را داده */
const legacyPaid = (legacyCount: number) => Math.floor(Math.min(Math.max(0, legacyCount), REF_MAX) / REF_LEGACY_EVERY) * REF_LEGACY_EVERY;

/** تعداد دعوت‌های تسویه‌شده‌ی یک دعوت‌کننده (بدون نوشتن). count = دعوت‌های موفق فعلی او. */
export async function refPaid(env: Env, inviterId: RefId, count: number): Promise<number> {
  const v = await env.KV.get(refPaidKey(inviterId)).catch(() => null);
  return v === null ? legacyPaid(count) : Math.max(0, Math.floor(Number(v) || 0));
}

/** اعتبار معمولیِ دعوت را برای همه‌ی دسته‌های تسویه‌نشده می‌دهد و تعداد اعتبارِ داده‌شده را برمی‌گرداند (۰ = چیزی نبود).
 *  - count: دعوت‌های موفق فعلی (حداکثر REF_MAX شمرده می‌شود)؛ legacyCount: تعدادی که قانون قدیمی تا قبل از این تغییر برایش تسویه کرده بود
 *    (فقط وقتی refpaid: هنوز نیست استفاده می‌شود؛ برای دعوت تازه count-1، برای تسویه‌ی یک‌باره‌ی مدیر همان count).
 *  - هم‌زمانی: پیشروی refpaid: با «مقایسه و جایگزینی» (CAS) انجام می‌شود؛ فقط برنده‌ی CAS اعتبار می‌دهد، پس دوبار پرداخت نمی‌شود.
 *    اگر اعطای اعتبار خطا بدهد، refpaid: به مقدار قبل برمی‌گردد تا بار بعد دوباره تلاش شود. */
export async function settleReferralCredits(env: Env, inviterId: RefId, count: number, creditTo: Uid = inviterId, legacyCount: number = count): Promise<number> {
  const db = await rawDb(env);
  const key = refPaidKey(inviterId);
  await db.prepare("INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?1, ?2, NULL)").bind(key, String(legacyPaid(legacyCount))).run();
  const target = Math.min(Math.max(0, Math.floor(count)), REF_MAX);
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await db.prepare("SELECT v FROM kv WHERE k = ?1").bind(key).first<{ v: string }>();
    const paid = Math.max(0, Math.floor(Number(row?.v) || 0));
    const pairs = Math.floor((target - paid) / REF_EVERY);
    if (pairs <= 0) return 0;
    const next = paid + pairs * REF_EVERY;
    const cas = await db.prepare("UPDATE kv SET v = ?3 WHERE k = ?1 AND CAST(v AS INTEGER) = ?2").bind(key, paid, String(next)).run();
    if (!changed(cas)) continue; // هم‌زمان کس دیگری پیش برد؛ دوباره می‌خوانیم
    try {
      await db.prepare(
        "INSERT INTO kv (k, v, exp) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT), exp = NULL")
        .bind(bonusKey(creditTo), String(pairs * REF_CREDITS)).run();
    } catch (e) {
      await db.prepare("UPDATE kv SET v = ?3 WHERE k = ?1 AND CAST(v AS INTEGER) = ?2").bind(key, next, String(paid)).run().catch(() => {});
      throw e;
    }
    return pairs * REF_CREDITS;
  }
  return 0;
}

// ---- تسویه‌ی پلاسِ دعوت: refplus:<دعوت‌کننده> = تعداد دعوت‌هایی که پلاسشان تسویه شده (همیشه مضرب REF_PLUS_EVERY) ----
const refPlusKey = (id: RefId) => `refplus:${id}`;

/** اعتبار پلن پلاسِ دعوت: با پلن فعال، فقط اعتبار اضافه می‌شود (انقضا دست‌نخورده)؛ بدون پلن فعال، پلن پلاس ۳۰ روزه با همین اعتبار ساخته می‌شود. */
async function grantReferralPlus(env: Env, uid: Uid, n: number): Promise<void> {
  await grantPlanCredit(env, uid, "plus", REF_PLUS_DAYS, n * REF_PLUS_CREDITS);
}

/** پلاس‌های تسویه‌نشده را می‌دهد و تعدادشان را برمی‌گرداند (۰ = چیزی نبود). مثل settleReferralCredits با CAS؛ اگر اعطا خطا بدهد برمی‌گردد تا بار بعد دوباره تلاش شود.
 *  legacyCount: پایه‌ی کسی که هنوز refplus: ندارد (دعوت‌های قبل از این قانون)؛ فقط دعوت‌های بعد از آن به پلاس حساب می‌شوند. */
export async function settleReferralPlus(env: Env, inviterId: RefId, count: number, creditTo: Uid = inviterId, legacyCount: number = count): Promise<number> {
  const db = await rawDb(env);
  const key = refPlusKey(inviterId);
  const base = Math.floor(Math.min(Math.max(0, legacyCount), REF_MAX) / REF_PLUS_EVERY) * REF_PLUS_EVERY;
  await db.prepare("INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?1, ?2, NULL)").bind(key, String(base)).run();
  const target = Math.min(Math.max(0, Math.floor(count)), REF_MAX);
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await db.prepare("SELECT v FROM kv WHERE k = ?1").bind(key).first<{ v: string }>();
    const paid = Math.max(0, Math.floor(Number(row?.v) || 0));
    const n = Math.floor((target - paid) / REF_PLUS_EVERY);
    if (n <= 0) return 0;
    const next = paid + n * REF_PLUS_EVERY;
    const cas = await db.prepare("UPDATE kv SET v = ?3 WHERE k = ?1 AND CAST(v AS INTEGER) = ?2").bind(key, paid, String(next)).run();
    if (!changed(cas)) continue;
    try { await grantReferralPlus(env, creditTo, n); }
    catch (e) {
      await db.prepare("UPDATE kv SET v = ?3 WHERE k = ?1 AND CAST(v AS INTEGER) = ?2").bind(key, next, String(paid)).run().catch(() => {});
      throw e;
    }
    return n;
  }
  return 0;
}

/** پیام تلگرام به دعوت‌کننده بعد از هر دعوتِ موفق (دوست اولین ارائه‌اش را ساخته) */
export function referralMsg(r: RefResult): string {
  const c = toFa(String(r.count)), max = toFa(String(REF_MAX));
  const plusLine = r.plusGranted > 0
    ? `\n\n👑 <b>${toFa(String(r.plusGranted * REF_PLUS_CREDITS))} اعتبار پلن پلاس</b> هم به‌خاطر هر ${toFa(String(REF_PLUS_EVERY))} دعوت به حسابت اضافه شد!` : "";
  const capLine = r.count >= REF_MAX ? `\n\n✅ به سقف ${max} دعوت رسیدی و تمام پاداش‌ها را گرفتی. ممنون که پاورپوینت‌ساز را معرفی کردی! 🙏` : "";
  const reward = r.creditGranted ? `\n\n🏆 <b>${toFa(String(REF_CREDITS))} اعتبار</b> (یک ارائه‌ی رایگان) به حسابت اضافه شد. برای دیدن اعتبار: /credit` : "";
  return `🎉 یکی از دوستانت با لینک تو وارد پاورپوینت‌ساز شد و اولین ارائه‌اش را ساخت. دعوت‌های موفق تو: <b>${c}</b> از ${max}` + reward + plusLine + capLine;
}

export async function getUserSeen(env: Env, userId: Uid): Promise<SeenUser | null> {
  return (await env.KV.get(`seen:${userId}`, "json")) as any;
}

export async function getStats(env: Env, days = 7) {
  let users = 0, cursor: string | undefined;
  for (let i = 0; i < 20; i++) {
    const r = await env.KV.list({ prefix: "seen:", cursor });
    users += r.keys.length;
    if (r.list_complete) break;
    cursor = (r as any).cursor;
  }
  const names: StatName[] = ["started", "ok", "fail", "newusers"];
  const dates = Array.from({ length: days }, (_, i) => statDay(Date.now() - i * 86_400_000));
  const rows = await Promise.all(dates.map((d) => Promise.all(names.map(async (n) => Number(await env.KV.get(`stat:${n}:${d}`)) || 0))));
  const pack = (v: number[]) => ({ started: v[0], ok: v[1], fail: v[2], newusers: v[3] });
  const week = pack(names.map((_, j) => rows.reduce((a, r) => a + r[j], 0)));
  return { users, today: pack(rows[0]), week };
}
