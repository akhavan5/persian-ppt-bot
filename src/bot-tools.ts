/**
 * «ابزارها» در ربات‌ها (تلگرام، بله، روبیکا، ایتا، سروش‌پلاس؛ همه از همین مسیر مشترک bot.ts می‌گذرند).
 *
 * جریان:
 *  1) /tools یا دکمه‌ی «🛠 ابزارها» ← منو ← «🎙 صدا به متن» یا «👥 پیاده‌سازی جلسه» (حالت ابزار ۱۰ دقیقه فعال می‌ماند)
 *  2) در حالت ابزار، هر ویس/فایل صوتی که بفرستی به متن تبدیل می‌شود (به‌جای «موضوع ارائه»)
 *  3) ویس/صدای «فوروارد‌شده» حالت ابزار لازم ندارد: ربات می‌پرسد «تبدیل به متن؟» (چون فوروارد‌کردن ویس دیگران یعنی می‌خواهی متنش را بخوانی)
 *  ویسی که خودت می‌فرستی و حالت ابزار روشن نیست مثل قبل «موضوع ارائه» است (ورودی صوتی ساخت ارائه، بدون تغییر).
 * هر ۲ پردازش = ۱ اعتبار (tools.ts). کار در ToolsWorkflow اجرا می‌شود و نتیجه همان‌جا در چت فرستاده می‌شود.
 */
import type { Env } from "./env";
import { BUY_SITE_NOTE, buyKbFor, miniappUrl } from "./deck-service";
import { editMessage, esc, sendMessage, tg } from "./telegram";
import { ttsEnabled } from "./gemini-tts";
import { POSTERS, isPosterTpl, posterCatalog } from "./poster";
import { TG_MAX_FILE, type TgFileRef } from "./tg-file";
import { PDF_DEFAULT_Q, PDF_MAX_BYTES, PDF_Q_MAX, normPdfQuestion, normPdfUrl, PDF_PRESETS, pdfEnabled, pdfEndSession, pdfHasSession, STT_LANGS, TOOL_PRICE_NOTE, audioExtOf, chargeToolRun, isSttKind, normSttLang, normTerms, refundToolRun, toolStateKey, toolStatus, TTS_MAX_CHARS, TTS_PACES, TTS_STYLES, TTS_VOICES, normTtsOpts, EDIT_PRESETS, IMG_ASPECTS, IMG_PROMPT_MAX, IMG_STYLES, imgEditEnabled, imgEnabled, imgPosterEnabled, isEditPreset, normImgOpts, type ImgOpts, OCR_MODES, OCR_IMAGE_MAX, ocrEnabled, isOcrMode, normOcrOpts, type OcrMode, type OcrOpts, type SttKind, type ToolOpts, type TtsOpts } from "./tools";
import { toFa } from "./util";
import { botPlatform, type Uid } from "./settings";
import { BLOCKED_MSG, checkPlatformPolicy, notifyBlockedTopic } from "./platform-policy";
import { normEngine, type GammaEngine, listGammaThemes, normThemeId, normGammaImg, GAMMA_IMG_KINDS, GAMMA_IMG_STYLES, GAMMA_IMG_SIZES, GAMMA_IMG_PROMPT_MAX, type GammaImgOpts, GAMMA_FREE_PAGES, GAMMA_MAX_PAGES, GAMMA_PROMPT_MAX, gammaEnabled } from "./gamma";
import { chargeGammaRun, chargeGammaImage, GAMMA_IMG_PRICE_NOTE, normGammaPages, GAMMA_PRICE_NOTE } from "./tools";
import { searchEndSession, searchToolEnabled, SEARCH_Q_MAX } from "./search";

type Btn = { text: string; callback_data?: string; url?: string };
const kb = (rows: Btn[][]) => ({ reply_markup: { inline_keyboard: rows } });
const STATE_TTL = 600;
const langKey = (userId: number) => `toollang:${userId}`;
const offerKey = (userId: number, mid: string) => `tooloffer:${userId}:${mid}`;
/** گزینه‌های ذخیره‌شده‌ی کاربر (زمان‌بندی، تفکیک گوینده، خلاصه، واژگان تخصصی) */
interface SavedOpts { t?: boolean; s?: boolean; m?: boolean; w?: string[] }
const optsKey = (userId: number) => `toolopts:${userId}`;
const termsAwaitKey = (userId: number) => `toolterms:${userId}`;
const getOpts = async (env: Env, userId: number): Promise<SavedOpts> => ((await env.KV.get(optsKey(userId), "json")) as SavedOpts | null) ?? {};
const putOpts = (env: Env, userId: number, o: SavedOpts) => env.KV.put(optsKey(userId), JSON.stringify(o), { expirationTtl: 90 * 86_400 });
const onOff = (x?: boolean) => (x ? "روشن ✅" : "خاموش");
const KIND_TITLE: Record<SttKind, string> = { stt: "🎙 صدا به متن", meeting: "👥 پیاده‌سازی جلسه" };

export const clearToolState = (env: Env, userId: number) => env.KV.delete(toolStateKey(userId)).catch(() => {});

/** حالت ابزارِ فعال کاربر (یا null)؛ هر بار استفاده تمدید می‌شود */
export type ToolState = SttKind | "tts" | "img" | "pdf" | "search" | "gamma" | "gammaimg" | `ocr:${OcrMode}` | `imgedit:${string}` | `poster:${string}`;
export async function activeToolKind(env: Env, userId: number): Promise<ToolState | null> {
  const v = await env.KV.get(toolStateKey(userId));
  return isSttKind(v) || v === "tts" || v === "img" || v === "pdf" || v === "search" || v === "gamma" || v === "gammaimg" || (typeof v === "string" && ((v.startsWith("ocr:") && isOcrMode(v.slice(4))) || (v.startsWith("imgedit:") && isEditPreset(v.slice(8))) || (v.startsWith("poster:") && isPosterTpl(v.slice(7))))) ? (v as ToolState) : null;
}

// ---- متن به صدا: گزینه‌های ذخیره‌شده‌ی کاربر (صدا، سبک، سرعت، زبان)
interface SavedTts { v?: string; y?: string; p?: string; l?: string }
const ttsKey = (userId: number) => `ttsopts:${userId}`;
const getTts = async (env: Env, userId: number): Promise<TtsOpts> => {
  const s = ((await env.KV.get(ttsKey(userId), "json")) as SavedTts | null) ?? {};
  return normTtsOpts({ voice: s.v, style: s.y, pace: s.p, lang: s.l });
};
const putTts = (env: Env, userId: number, o: TtsOpts) => env.KV.put(ttsKey(userId), JSON.stringify({ v: o.voice, y: o.style, p: o.pace, l: o.lang }), { expirationTtl: 90 * 86_400 });
const nextOf = (ids: string[], cur: string) => ids[(Math.max(0, ids.indexOf(cur)) + 1) % ids.length];

function ttsText(o: TtsOpts): string {
  return "🗣 <b>متن به صدا</b>\n" +
    `متن فارسی (یا انگلیسی) را بفرست تا با صدای طبیعی به فایل صوتی تبدیل شود (حداکثر ${TTS_MAX_CHARS.toLocaleString("fa-IR")} نویسه).\n\n` +
    `🎙 صدا: <b>${esc(TTS_VOICES.find((v) => v.id === o.voice)?.label ?? o.voice)}</b>\n🎭 سبک: <b>${TTS_STYLES[o.style].label}</b>\n⏩ سرعت: <b>${TTS_PACES[o.pace].label}</b> · 🌐 زبان: <b>${o.lang === "en" ? "English" : "فارسی"}</b>\n\n` +
    `💡 ${TOOL_PRICE_NOTE}؛ پردازش ناموفق حساب نمی‌شود. تا ۱۰ دقیقه هر متنی بفرستی به صدا تبدیل می‌شود.`;
}
const ttsKb = (): ReturnType<typeof kb> => kb([
  [{ text: "🎙 صدا ⟳", callback_data: "tl:tv" }, { text: "🎭 سبک ⟳", callback_data: "tl:ty" }],
  [{ text: "⏩ سرعت ⟳", callback_data: "tl:tp" }, { text: "🌐 زبان ⟳", callback_data: "tl:tl" }],
  [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }],
]);

// ---- تولید عکس: گزینه‌های ذخیره‌شده‌ی کاربر (سبک، نسبت، پرامپت‌ساز)
interface SavedImg { s?: string; a?: string; e?: boolean }
const imgKey = (userId: number) => `imgopts:${userId}`;
const getImg = async (env: Env, userId: number): Promise<ImgOpts> => {
  const s = ((await env.KV.get(imgKey(userId), "json")) as SavedImg | null) ?? {};
  return normImgOpts({ style: s.s, aspect: s.a, enhance: s.e });
};
const putImg = (env: Env, userId: number, o: ImgOpts) => env.KV.put(imgKey(userId), JSON.stringify({ s: o.style, a: o.aspect, e: o.enhance }), { expirationTtl: 90 * 86_400 });
function imgText(o: ImgOpts): string {
  return "🎨 <b>تولید عکس با هوش مصنوعی</b>\n" +
    `توضیح عکس را (فارسی یا انگلیسی) بفرست؛ مثلاً «گربه‌ی نارنجی روی پشت‌بام در غروب»؛ حداکثر ${IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه.\n\n` +
    `🎭 سبک: <b>${IMG_STYLES[o.style].label}</b>\n📐 نسبت: <b>${IMG_ASPECTS[o.aspect]}</b>\n🧠 بهبود خودکار توضیح: <b>${o.enhance ? "روشن ✅" : "خاموش"}</b>\n\n` +
    `💡 ${TOOL_PRICE_NOTE}؛ پردازش ناموفق حساب نمی‌شود. نوشتن متن فارسی داخل عکس قابل‌اعتماد نیست. تا ۱۰ دقیقه هر توضیحی بفرستی عکس می‌شود.`;
}
const imgKb = () => kb([
  [{ text: "🎭 سبک ⟳", callback_data: "tl:iy" }, { text: "📐 نسبت ⟳", callback_data: "tl:ia" }],
  [{ text: "🧠 بهبود توضیح ⟳", callback_data: "tl:ie" }],
  [{ text: "🖌 ویرایش عکس", callback_data: "tl:ed" }, { text: "📣 پوستر با متن فارسی", callback_data: "tl:pm" }],
  [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }],
]);

// ---- OCR: گزینه‌های ذخیره‌شده‌ی کاربر (اعداد، یکپارچه‌سازی خط‌ها، عدد اکسل)
interface SavedOcr { d?: string; r?: boolean; n?: boolean }
const ocrKey = (userId: number) => `ocropts:${userId}`;
const getOcr = async (env: Env, userId: number): Promise<OcrOpts> => {
  const s = ((await env.KV.get(ocrKey(userId), "json")) as SavedOcr | null) ?? {};
  return normOcrOpts({ digits: s.d, reflow: s.r, numbers: s.n });
};
const putOcr = (env: Env, userId: number, o: OcrOpts) => env.KV.put(ocrKey(userId), JSON.stringify({ d: o.digits, r: o.reflow, n: o.numbers }), { expirationTtl: 90 * 86_400 });
const DIGITS_LABEL: Record<string, string> = { keep: "مثل متن اصلی", fa: "فارسی ۱۲۳", en: "لاتین 123" };
function ocrText(o: OcrOpts, mode?: OcrMode): string {
  return "📷 <b>عکس و PDF اسکن به متن (OCR)</b>\n" +
    "یکی از حالت‌ها را بزن؛ بعد عکس یا PDF را بفرست:\n" +
    "• <b>عکس یا PDF اسکن به متن</b>: متن چاپی فارسی/انگلیسی\n• <b>عکس جزوه و کتاب</b>: با حفظ سرفصل و فهرست\n• <b>دست‌نوشته</b>: کلمه‌ی ناخوانا با [؟] مشخص می‌شود\n• <b>عکس جدول به اکسل</b>: فایل xlsx راست‌به‌چپ\n\n" +
    `🔢 ارقام: <b>${DIGITS_LABEL[o.digits]}</b> · یکپارچه‌سازی خط‌ها: <b>${o.reflow ? "روشن ✅" : "خاموش"}</b> · عدد اکسل: <b>${o.numbers ? "روشن ✅" : "خاموش"}</b>\n` +
    (mode ? `\n✅ حالت فعال: <b>${OCR_MODES[mode]}</b> — حالا عکس یا PDF را بفرست.\n` : "") +
    `\n💡 ${TOOL_PRICE_NOTE}؛ هر عکس یک پردازش است (چند صفحه را با PDF بفرست). عکس تا ۴ مگابایت، PDF تا ۲۰ مگابایت.`;
}
const ocrKb = (mode?: OcrMode) => kb([
  [{ text: `${mode === "text" ? "✅ " : ""}🖼 متن`, callback_data: "tl:om:text" }, { text: `${mode === "notes" ? "✅ " : ""}📓 جزوه`, callback_data: "tl:om:notes" }],
  [{ text: `${mode === "handwriting" ? "✅ " : ""}✍️ دست‌نوشته`, callback_data: "tl:om:handwriting" }, { text: `${mode === "table" ? "✅ " : ""}📊 جدول به اکسل`, callback_data: "tl:om:table" }],
  [{ text: "🔢 ارقام ⟳", callback_data: "tl:od" }, { text: "↩️ خط‌ها ⟳", callback_data: "tl:or" }, { text: "🔣 عدد اکسل ⟳", callback_data: "tl:on" }],
  [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }],
]);

// ---- پاورپوینت گاما: تعداد صفحه و زبان انتخابی کاربر
interface GammaPick { n: number; l: "fa" | "en"; m: "auto" | "manual"; themeId?: string; themeName?: string; e: GammaEngine }
const gammaKey = (userId: number) => `gammaopts:${userId}`;
const getGamma = async (env: Env, userId: number): Promise<GammaPick> => {
  const s = ((await env.KV.get(gammaKey(userId), "json")) as Partial<GammaPick> | null) ?? {};
  return { n: normGammaPages(s.n ?? GAMMA_FREE_PAGES), l: s.l === "en" ? "en" : "fa", m: s.m === "manual" ? "manual" : "auto", themeId: normThemeId(s.themeId), themeName: s.themeName, e: normEngine(s.e) };
};
const gammaText = (o: GammaPick) =>
  "📊 <b>پاورپوینت گاما</b>\n" +
  `موضوع ارائه (یا متن آن) را بنویس تا فایل PowerPoint با طراحی Gamma ساخته شود (حداکثر ${toFa(String(GAMMA_PROMPT_MAX))} نویسه).\n\n` +
  `📄 تعداد صفحه: <b>${toFa(String(o.n))}</b>${o.n > GAMMA_FREE_PAGES ? " (مخصوص پلن‌دارها)" : ""}\n🌐 زبان: <b>${o.l === "en" ? "English" : "فارسی"}</b>\n` +
  `🎨 تمپلیت: <b>${o.m === "manual" && o.themeId ? esc(o.themeName || o.themeId) : "خودکار (بر اساس موضوع)"}</b>\n⚙️ موتور: <b>${o.e === "g5" ? "Gamma 5 (ممکن است تا ۲۰ دقیقه طول بکشد)" : "Classic"}</b>\n\n` +
  `💡 ${GAMMA_PRICE_NOTE}؛ ساخت ناموفق حساب نمی‌شود. 🔒 = فقط با پلن. تا ۱۰ دقیقه هر متنی بفرستی ارائه می‌شود.`;
const chunk = (a: Btn[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const gammaKb = (o: GammaPick) => {
  const nums = Array.from({ length: GAMMA_MAX_PAGES }, (_, i) => i + 1)
    .map((n): Btn => ({ text: `${n === o.n ? "✅ " : n > GAMMA_FREE_PAGES ? "🔒 " : ""}${toFa(String(n))}`, callback_data: `tl:gn:${n}` }));
  const modes: Btn[] = [
    { text: `${o.m === "auto" ? "✅ " : ""}تمپلیت خودکار`, callback_data: "tl:gm:auto" },
    { text: `${o.m === "manual" ? "✅ " : ""}تمپلیت دستی`, callback_data: "tl:gp:0" },
  ];
  const engines: Btn[] = [
    { text: `${o.e === "classic" ? "✅ " : ""}Classic`, callback_data: "tl:ge:classic" },
    { text: `${o.e === "g5" ? "✅ " : ""}Gamma 5`, callback_data: "tl:ge:g5" },
  ];
  return kb([...chunk(nums, 5), modes, engines, [{ text: "🌐 زبان ⟳", callback_data: "tl:gl" }], [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]);
};
const THEMES_PER_PAGE = 8;
const gammaThemeKb = (themes: { id: string; name: string }[], page: number, cur?: string) => {
  const pages = Math.max(1, Math.ceil(themes.length / THEMES_PER_PAGE)), p = Math.min(Math.max(0, page | 0), pages - 1);
  const btns = themes.slice(p * THEMES_PER_PAGE, (p + 1) * THEMES_PER_PAGE).map((t): Btn => ({ text: `${t.id === cur ? "✅ " : ""}${t.name}`, callback_data: `tl:gt:${t.id}` }));
  const nav: Btn[] = [];
  if (p > 0) nav.push({ text: "‹ قبلی", callback_data: `tl:gp:${p - 1}` });
  nav.push({ text: `${toFa(String(p + 1))}/${toFa(String(pages))}`, callback_data: "tl:gx" });
  if (p < pages - 1) nav.push({ text: "بعدی ›", callback_data: `tl:gp:${p + 1}` });
  return kb([...chunk(btns, 2), nav, [{ text: "بازگشت", callback_data: "tl:gb" }]]);
};

// ---- تصویرساز گاما: نوع طرح، سبک و اندازه‌ی انتخابی کاربر
const gimgKey = (userId: number) => `gimgopts:${userId}`;
const getGimg = async (env: Env, userId: number) => normGammaImg((await env.KV.get(gimgKey(userId), "json")) as Partial<GammaImgOpts> | null);
const gimgText = (o: GammaImgOpts) =>
  "🖌 <b>تصویرساز گاما</b>\n" +
  `بنویس چه تصویری می‌خواهی (حداکثر ${toFa(String(GAMMA_IMG_PROMPT_MAX))} نویسه).\n\n` +
  `🧩 نوع طرح: <b>${GAMMA_IMG_KINDS[o.kind].title}</b>\n🎨 سبک: <b>${GAMMA_IMG_STYLES[o.style].title}</b>\n📐 اندازه: <b>${GAMMA_IMG_SIZES[o.size].title}</b>\n\n` +
  `💡 ${GAMMA_IMG_PRICE_NOTE}؛ ساخت ناموفق حساب نمی‌شود. متن فارسیِ داخل تصویر ممکن است غلط نوشته شود. تا ۱۰ دقیقه هر متنی بفرستی تصویر می‌شود.`;
const gimgKb = (o: GammaImgOpts) => {
  const opts = (list: Record<string, { title: string; icon?: string }>, cur: string, cb: string, n: number) =>
    chunk(Object.entries(list).map(([id, x]): Btn => ({ text: `${id === cur ? "✅ " : x.icon ? `${x.icon} ` : ""}${x.title}`, callback_data: `tl:${cb}:${id}` })), n);
  return kb([...opts(GAMMA_IMG_KINDS, o.kind, "ik", 3), ...opts(GAMMA_IMG_STYLES, o.style, "is", 4), ...opts(GAMMA_IMG_SIZES, o.size, "iz", 3), [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]);
};

const getLang = async (env: Env, userId: number) => normSttLang(await env.KV.get(langKey(userId)));

async function menuText(env: Env, uid: Uid, lang: string, so: SavedOpts = {}): Promise<string> {
  const st = await toolStatus(env, uid);
  const bal = st.unlimited ? "💳 اعتبار شما نامحدود است."
    : `💳 اعتبار: <b>${toFa(String(st.credits))}</b>`;
  return "🛠 <b>ابزارها</b>\n" +
    `💡 <b>${TOOL_PRICE_NOTE}</b> (پردازش ناموفق حساب نمی‌شود)\n\n` +
    "🔎 <b>موتور جستجوی هوشمند</b>\nپرسش خود را بنویس؛ وب جستجو می‌شود و پاسخ جمع‌بندی‌شده را با منابع می‌گیری.\n\n" +
    "🎙 <b>صدا به متن</b>\nویس یا فایل صوتی بفرست؛ متنش را تحویل بگیر.\n\n" +
    "👥 <b>پیاده‌سازی جلسه</b>\nفایل ضبط جلسه را بفرست؛ متن را با تفکیک گوینده‌ها و زمان‌بندی بگیر.\n\n" +
    "↪️ ویس کسی را برایم <b>فوروارد</b> کنی هم می‌پرسم تبدیل به متن شود یا نه.\n\n" +
    "🗣 <b>متن به صدا</b>\nمتنت را بفرست؛ با صدای طبیعی (چند صدای زنانه و مردانه) به فایل صوتی تبدیل می‌شود.\n\n" +
    "🎨 <b>تولید عکس</b>\nتصویر دلخواهت را توصیف کن؛ عکس با سبک و نسبت دلخواه ساخته می‌شود.\n\n" +
    "📷 <b>عکس به متن (OCR)</b>\nعکس، جزوه، دست‌نوشته یا PDF اسکن را به متن فارسی تبدیل کن و عکس جدول را به اکسل بگیر.\n\n" +
    "📄 <b>چت با PDF</b>\nیک PDF بفرست و درباره‌اش بپرس؛ پاسخ را با شماره‌ی صفحه‌های مرتبط می‌گیری.\n\n" +
    `🖌 <b>تصویرساز گاما</b>\nاینفوگرافیک، پوستر، لوگو و هر تصویر دیگر را با Gamma بساز. ${GAMMA_IMG_PRICE_NOTE}.\n\n` +
    `📊 <b>پاورپوینت گاما</b>\nموضوع را بنویس؛ فایل PowerPoint طراحی‌شده می‌گیری. ${GAMMA_PRICE_NOTE}.\n\n` +
    `🌐 زبان صدا: <b>${STT_LANGS[lang]}</b>\n` +
    `⚙️ زمان‌بندی: <b>${onOff(so.t)}</b> · تفکیک گوینده: <b>${onOff(so.s)}</b> · خلاصه‌ی هوشمند: <b>${onOff(so.m)}</b>` +
    `${so.w?.length ? `\n📚 واژگان تخصصی: ${esc(so.w.slice(0, 8).join("، "))}${so.w.length > 8 ? "…" : ""}` : ""}\n` +
    "(در «پیاده‌سازی جلسه» زمان‌بندی و گوینده همیشه روشن‌اند.)\n" +
    `${bal}\n` +
    "📎 حداکثر ۲۰ مگابایت در ربات (تا ۲۴ مگابایت در اپ و سایت).";
}

function menuKb(env: Env, lang: string, so: SavedOpts = {}) {
  return kb([
    [{ text: "🔎 موتور جستجو", callback_data: "tl:s:search" }],
    [{ text: KIND_TITLE.stt, callback_data: "tl:s:stt" }, { text: KIND_TITLE.meeting, callback_data: "tl:s:meeting" }],
    [{ text: "🗣 متن به صدا", callback_data: "tl:s:tts" }, { text: "📷 عکس به متن (OCR)", callback_data: "tl:ocr" }],
    [{ text: "🎨 تولید عکس", callback_data: "tl:s:img" }, { text: "📄 چت با PDF", callback_data: "tl:s:pdf" }],
    [{ text: "🖌 تصویرساز گاما", callback_data: "tl:s:gammaimg" }],
    [{ text: "📊 پاورپوینت گاما", callback_data: "tl:s:gamma" }],
    [{ text: `🌐 زبان: ${STT_LANGS[lang]} ⟳`, callback_data: "tl:lang" }],
    [{ text: `⏱ زمان‌بندی: ${onOff(so.t)}`, callback_data: "tl:o:t" }, { text: `👥 گوینده: ${onOff(so.s)}`, callback_data: "tl:o:s" }],
    [{ text: `🧠 خلاصه‌ی هوشمند: ${onOff(so.m)}`, callback_data: "tl:o:m" }, { text: so.w?.length ? "📚 واژگان تخصصی ✏️" : "📚 واژگان تخصصی", callback_data: "tl:terms" }],
    [{ text: "📱 باز کردن در اپ", web_app: { url: `${miniappUrl(env)}/app?tab=tools` } } as Btn],
    [{ text: "🏠 منوی اصلی", callback_data: "h:menu" }],
  ]);
}

export async function showTools(env: Env, chatId: number, uid: Uid, userId: number) {
  const lang = await getLang(env, userId), so = await getOpts(env, userId);
  return await sendMessage(env, chatId, await menuText(env, uid, lang, so), menuKb(env, lang, so));
}

/** دکمه‌های tl:* */
export async function handleToolsCallback(env: Env, cq: any, uid: Uid, userId: number, chatId: number, a: string | undefined, b: string | undefined) {
  const mid: number = cq.message?.message_id;
  const ack = (text?: string) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, ...(text ? { text } : {}) }).catch(() => {});

  if (a === "lang") { // چرخش زبان: فارسی ← English ← تشخیص خودکار
    const order = Object.keys(STT_LANGS);
    const next = order[(order.indexOf(await getLang(env, userId)) + 1) % order.length];
    await env.KV.put(langKey(userId), next, { expirationTtl: 30 * 86_400 });
    await ack();
    const so = await getOpts(env, userId);
    return await editMessage(env, chatId, mid, await menuText(env, uid, next, so), menuKb(env, next, so)).catch(() => {});
  }
  if (a === "o" && (b === "t" || b === "s" || b === "m")) { // روشن/خاموش‌کردن گزینه‌ها
    const so = await getOpts(env, userId);
    so[b] = !so[b];
    await putOpts(env, userId, so);
    await ack();
    const lang = await getLang(env, userId);
    return await editMessage(env, chatId, mid, await menuText(env, uid, lang, so), menuKb(env, lang, so)).catch(() => {});
  }
  if (a === "terms") { // پیام متنی بعدی = فهرست واژگان تخصصی
    await env.KV.put(termsAwaitKey(userId), "1", { expirationTtl: 300 });
    await ack();
    return await sendMessage(env, chatId, "📚 نام‌ها و واژه‌های تخصصی صدایت را بفرست (با کاما یا هر کدام در یک خط؛ حداکثر ۲۰ مورد).\nمثلاً: نام اشخاص، برند، اصطلاح‌های درس یا شرکت.\nبرای پاک‌کردن، بنویس: <b>پاک</b>", kb([[{ text: "انصراف", callback_data: "tl:termsx" }]]));
  }
  if (a === "termsx") { await env.KV.delete(termsAwaitKey(userId)).catch(() => {}); return await ack("انصراف داده شد"); }
  if ((a === "s" && b === "gamma") || /^g[nlmpbtxe]$/.test(a ?? "")) { // پاورپوینت گاما: گزینه‌ها؛ پیام متنیِ بعدی موضوع است
    if (!gammaEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    if (a === "gx") return await ack();
    const o = await getGamma(env, userId);
    const before = JSON.stringify(o);
    await env.KV.put(toolStateKey(userId), "gamma", { expirationTtl: STATE_TTL });
    if (a === "gp") { // تمپلیت دستی: فهرست تم‌ها
      const themes = await listGammaThemes(env);
      if (!themes.length) return await ack("فهرست تمپلیت‌ها فعلاً در دسترس نیست");
      await ack();
      return await editMessage(env, chatId, mid, "🎨 <b>تمپلیت را انتخاب کن</b>\nرنگ و فونت ارائه از تمپلیت گرفته می‌شود.", gammaThemeKb(themes, Number(b), o.themeId)).catch(() => {});
    }
    if (a === "gn") o.n = normGammaPages(b);
    if (a === "gl") o.l = o.l === "fa" ? "en" : "fa";
    if (a === "gm") o.m = "auto";
    if (a === "ge") o.e = normEngine(b);
    if (a === "gt") {
      const t = (await listGammaThemes(env)).find((x) => x.id === b);
      if (t) { o.m = "manual"; o.themeId = t.id; o.themeName = t.name; }
    }
    if (a !== "s") await env.KV.put(gammaKey(userId), JSON.stringify(o), { expirationTtl: 90 * 86_400 });
    await ack(a === "gn" && o.n > GAMMA_FREE_PAGES ? "بیش از ۳ صفحه مخصوص پلن‌دارهاست" : undefined);
    if (a === "s") return await sendMessage(env, chatId, gammaText(o), gammaKb(o));
    if (JSON.stringify(o) === before && a !== "gt" && a !== "gb") return;
    return await editMessage(env, chatId, mid, gammaText(o), gammaKb(o)).catch(() => {});
  }
  if ((a === "s" && b === "gammaimg") || /^i[ksz]$/.test(a ?? "")) { // تصویرساز گاما: گزینه‌ها؛ پیام متنیِ بعدی توضیح تصویر است
    if (!gammaEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    const cur = await getGimg(env, userId);
    const o = a === "s" ? cur : normGammaImg({ ...cur, ...(a === "ik" ? { kind: b } : a === "is" ? { style: b } : { size: b }) });
    await env.KV.put(toolStateKey(userId), "gammaimg", { expirationTtl: STATE_TTL });
    await ack();
    if (a === "s") return await sendMessage(env, chatId, gimgText(o), gimgKb(o));
    if (JSON.stringify(o) === JSON.stringify(cur)) return;
    await env.KV.put(gimgKey(userId), JSON.stringify(o), { expirationTtl: 90 * 86_400 });
    return await editMessage(env, chatId, mid, gimgText(o), gimgKb(o)).catch(() => {});
  }
  if (a === "s" && b === "search") { // موتور جستجو: پیام متنیِ بعدی پرسش است
    if (!searchToolEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    await searchEndSession(env, uid).catch(() => {}); // گفتگوی تازه
    await env.KV.put(toolStateKey(userId), "search", { expirationTtl: STATE_TTL });
    await ack();
    return await sendMessage(env, chatId, "🔎 <b>موتور جستجوی هوشمند</b>\n" +
      `پرسش خود را بنویس (حداکثر ${toFa(String(SEARCH_Q_MAX))} نویسه)؛ مثلاً «آخرین قیمت دلار» یا «بهترین روش یادگیری زبان».\n` +
      "پرسش‌های بعدی در ادامه‌ی همین گفتگو فهمیده می‌شوند.\n\n" +
      `💡 ${TOOL_PRICE_NOTE}؛ پردازش ناموفق حساب نمی‌شود. پاسخ را هوش مصنوعی از منابع وب می‌نویسد؛ نکته‌های مهم را از خود منبع بررسی کن.`,
      kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "s" && b === "img") { // تولید عکس: پیام متنیِ بعدی توصیف عکس است
    if (!imgEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    await env.KV.put(toolStateKey(userId), "img", { expirationTtl: STATE_TTL });
    await ack();
    return await sendMessage(env, chatId, imgText(await getImg(env, userId)), imgKb());
  }
  if (a === "ed") { // ویرایش عکس: انتخاب نوع ویرایش
    if (!imgEditEnabled(env)) { await ack("ویرایش عکس روی این سرویس فعال نیست"); return; }
    await ack();
    const rows = Object.entries(EDIT_PRESETS).map(([id, v]) => [{ text: v.label, callback_data: `tl:ep:${id}` }]);
    return await sendMessage(env, chatId, "🖌 <b>ویرایش عکس</b>\nنوع ویرایش را انتخاب کن؛ بعد عکس را بفرست.\nبرای «دستور دلخواه»، عکس را <b>همراه توضیح (caption)</b> بفرست؛ مثلاً: «پس‌زمینه را کافه کن».\n\n⚠️ تغییر چهره و بدن افراد، ساخت محتوای گمراه‌کننده از افراد واقعی و حذف واترمارک انجام نمی‌شود.\n💡 " + TOOL_PRICE_NOTE, kb([...rows, [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "ep" && isEditPreset(b)) {
    await env.KV.put(toolStateKey(userId), `imgedit:${b}`, { expirationTtl: STATE_TTL });
    await ack();
    return await sendMessage(env, chatId, `✅ <b>${esc(EDIT_PRESETS[b].label)}</b> فعال شد — حالا عکس را بفرست${b === "custom" ? " (همراه توضیح تغییر)" : ""}.`, kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "pm") { // پوستر: انتخاب قالب
    if (!imgPosterEnabled(env)) { await ack("ساخت پوستر روی این سرویس فعال نیست"); return; }
    await ack();
    const rows = posterCatalog().map((t) => [{ text: t.title, callback_data: `tl:pt:${t.id}` }]);
    return await sendMessage(env, chatId, "📣 <b>پوستر با متن فارسی</b>\nقالب را انتخاب کن؛ پس‌زمینه با هوش مصنوعی ساخته می‌شود و متن فارسی با فونت وزیرمتن درست روی آن می‌نشیند.\n💡 " + TOOL_PRICE_NOTE, kb([...rows, [{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "pt" && isPosterTpl(b)) {
    await env.KV.put(toolStateKey(userId), `poster:${b}`, { expirationTtl: STATE_TTL });
    await ack();
    const t = posterCatalog().find((x) => x.id === b)!;
    const list = t.fields.map((f, i) => `${(i + 1).toLocaleString("fa-IR")}) ${f.label}: <i>${esc(f.def)}</i>`).join("\n");
    return await sendMessage(env, chatId, `📣 <b>${esc(t.title)}</b>\nمتن‌های پوستر را در <b>یک پیام</b> بفرست؛ هر خط یک فیلد، به همین ترتیب (خط خالی یا «-» = همان پیش‌فرض):\n\n${list}\n\nیا فقط «ساخت» بفرست تا با متن‌های پیش‌فرض ساخته شود. (می‌توانی خط آخر را با «پس‌زمینه: …» شروع کنی تا توضیحی برای پس‌زمینه اضافه شود.)`, kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "iy" || a === "ia" || a === "ie") { // چرخش سبک / نسبت / بهبود توضیح
    const o = await getImg(env, userId);
    if (a === "iy") o.style = nextOf(Object.keys(IMG_STYLES), o.style);
    if (a === "ia") o.aspect = nextOf(Object.keys(IMG_ASPECTS), o.aspect) as ImgOpts["aspect"];
    if (a === "ie") o.enhance = !o.enhance;
    await putImg(env, userId, o);
    await env.KV.put(toolStateKey(userId), "img", { expirationTtl: STATE_TTL }).catch(() => {});
    await ack();
    return await editMessage(env, chatId, mid, imgText(o), imgKb()).catch(() => {});
  }
  if (a === "ocr" || a === "om" || a === "od" || a === "or" || a === "on") { // OCR: منو، انتخاب حالت، گزینه‌ها
    if (!ocrEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    const o = await getOcr(env, userId);
    let mode: OcrMode | undefined;
    if (a === "om" && isOcrMode(b)) {
      mode = b;
      await env.KV.put(toolStateKey(userId), `ocr:${b}`, { expirationTtl: STATE_TTL });
    } else if (a === "od") { o.digits = o.digits === "keep" ? "fa" : o.digits === "fa" ? "en" : "keep"; await putOcr(env, userId, o); }
    else if (a === "or") { o.reflow = !o.reflow; await putOcr(env, userId, o); }
    else if (a === "on") { o.numbers = !o.numbers; await putOcr(env, userId, o); }
    if (!mode) { const st = await activeToolKind(env, userId); if (st?.startsWith("ocr:")) mode = st.slice(4) as OcrMode; }
    await ack();
    if (a === "ocr") return await sendMessage(env, chatId, ocrText(o, mode), ocrKb(mode));
    return await editMessage(env, chatId, mid, ocrText(o, mode), ocrKb(mode)).catch(() => {});
  }
  if (a === "s" && b === "pdf") { // چت با PDF: پرسش (متن) و سپس PDF؛ یا PDF با پرسش در کپشن
    if (!pdfEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    await env.KV.put(toolStateKey(userId), "pdf", { expirationTtl: STATE_TTL });
    await env.KV.delete(pdfQKey(userId)).catch(() => {});
    await ack();
    return await sendMessage(env, chatId, pdfText(), kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "pq") { // دکمه‌ی آماده‌ی پرسش (خلاصه، نکات کلیدی، آزمون …) روی PDFِ نشست
    const preset = PDF_PRESETS.find((x) => x.id === b);
    if (!preset) { await ack(); return; }
    if (!(await pdfHasSession(env, uid))) { await ack("اول PDF را بفرست"); return await sendMessage(env, chatId, "⚠️ نشست PDF منقضی شده؛ PDF (یا لینک آن) را دوباره بفرست."); }
    await ack();
    return await startPdfFollowFromBot(env, chatId, uid, userId, preset.prompt);
  }
  if (a === "pdfend") { // پایان نشست: PDF از سرویس پاک می‌شود
    await pdfEndSession(env, uid).catch((e) => console.error("pdf end", e));
    await env.KV.delete(pdfQKey(userId)).catch(() => {});
    await ack("PDF پاک شد");
    return await sendMessage(env, chatId, "🗑 PDF از سرویس پاک شد. برای شروع دوباره، PDF تازه‌ای بفرست.", kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "s" && b === "tts") { // متن به صدا: پیام متنیِ بعدی تبدیل می‌شود
    if (!ttsEnabled(env)) { await ack("این ابزار فعلاً فعال نیست"); return; }
    await env.KV.put(toolStateKey(userId), "tts", { expirationTtl: STATE_TTL });
    await ack();
    return await sendMessage(env, chatId, ttsText(await getTts(env, userId)), ttsKb());
  }
  if (a === "tv" || a === "ty" || a === "tp" || a === "tl") { // چرخش صدا / سبک / سرعت / زبان
    const o = await getTts(env, userId);
    if (a === "tv") o.voice = nextOf(TTS_VOICES.map((v) => v.id), o.voice);
    if (a === "ty") o.style = nextOf(Object.keys(TTS_STYLES), o.style);
    if (a === "tp") o.pace = nextOf(Object.keys(TTS_PACES), o.pace);
    if (a === "tl") o.lang = o.lang === "fa" ? "en" : "fa";
    await putTts(env, userId, o);
    await env.KV.put(toolStateKey(userId), "tts", { expirationTtl: STATE_TTL }).catch(() => {});
    await ack();
    return await editMessage(env, chatId, mid, ttsText(o), ttsKb()).catch(() => {});
  }
  if (a === "s" && isSttKind(b)) { // انتخاب ابزار ← حالت ابزار روشن
    await env.KV.put(toolStateKey(userId), b, { expirationTtl: STATE_TTL });
    await ack();
    const hint = b === "meeting"
      ? "فایل صوتی جلسه را بفرست (یا ویس ضبط کن)؛ متن با تفکیک گوینده‌ها برمی‌گردد."
      : "حالا <b>ویس</b> یا <b>فایل صوتی</b> را بفرست؛ متنش برمی‌گردد.";
    return await sendMessage(env, chatId, `${KIND_TITLE[b]}\n${hint}\n\n💡 ${TOOL_PRICE_NOTE}. تا ۱۰ دقیقه هر صدایی بفرستی به متن تبدیل می‌شود.`,
      kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
  }
  if (a === "off") {
    await clearToolState(env, userId);
    await searchEndSession(env, uid).catch(() => {});
    await pdfEndSession(env, uid).catch((e) => console.error("pdf end", e)); // نشست «چت با PDF» با خروج از ابزار بسته می‌شود
    await ack("خارج شدی");
    return await sendMessage(env, chatId, "✅ از حالت ابزار خارج شدی. هر وقت خواستی موضوع ارائه‌ات را بفرست.", kb([[{ text: "🛠 ابزارها", callback_data: "h:tools" }, { text: "🏠 منوی اصلی", callback_data: "h:menu" }]]));
  }
  // صدای فورواردشده: tl:fs:<mid> (متن ساده) | tl:fm:<mid> (جلسه) | tl:fx:<mid> (انصراف)
  if ((a === "fs" || a === "fm" || a === "fx") && b) {
    const key = offerKey(userId, b);
    const ref = (await env.KV.get(key, "json")) as TgFileRef | null;
    await ack();
    if (a === "fx") { await env.KV.delete(key).catch(() => {}); return await editMessage(env, chatId, mid, "باشه، انجام ندادم.").catch(() => {}); }
    if (!ref) return await editMessage(env, chatId, mid, "⏳ این درخواست منقضی شد؛ صدا را دوباره بفرست.").catch(() => {});
    await env.KV.delete(key).catch(() => {}); // دوبار زدن دکمه دوبار کسر نمی‌کند
    await editMessage(env, chatId, mid, "⏳ شروع شد…").catch(() => {});
    return await startToolFromBot(env, chatId, uid, userId, ref, a === "fm" ? "meeting" : "stt");
  }
  return await ack();
}

/** ویس/صدای فوروارد‌شده ← پرسش «تبدیل به متن؟» (فایل موقتاً در KV می‌ماند؛ هنوز اعتباری کم نشده) */
export async function offerForwardedAudio(env: Env, chatId: number, userId: number, msgId: number, ref: TgFileRef) {
  const k = String(msgId);
  await env.KV.put(offerKey(userId, k), JSON.stringify(ref), { expirationTtl: 3600 });
  return await sendMessage(env, chatId,
    `↪️ این صدا فوروارد شده است. تبدیل به متن شود؟\n💡 ${TOOL_PRICE_NOTE}`,
    kb([[{ text: "🎙 تبدیل به متن", callback_data: `tl:fs:${k}` }, { text: "👥 جلسه (با گوینده)", callback_data: `tl:fm:${k}` }], [{ text: "✖️ نه", callback_data: `tl:fx:${k}` }]]));
}

/** کسر ۱ پردازش و شروع ToolsWorkflow؛ نتیجه را خود Workflow در چت می‌فرستد */
export async function startToolFromBot(env: Env, chatId: number, uid: Uid, userId: number, ref: TgFileRef, kind: SttKind) {
  const ext = audioExtOf(ref.name, ref.mime);
  if (!ext) return await sendMessage(env, chatId, "⚠️ فرمت صوتی پشتیبانی نمی‌شود (mp3، m4a، wav، ogg، opus، flac، aac).");
  if ((ref.size ?? 0) > TG_MAX_FILE) return await sendMessage(env, chatId, "⚠️ حجم فایل بیش از ۲۰ مگابایت است؛ آن را از «اپ» یا سایت (تا ۲۴ مگابایت) بفرست.", kb([[{ text: "📱 باز کردن در اپ", web_app: { url: `${miniappUrl(env)}/app?tab=tools` } } as Btn]]));
  if (!env.TOOLS_WORKFLOW) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");

  const c = await chargeToolRun(env, uid);
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), kind, { expirationTtl: STATE_TTL }).catch(() => {}); // اگر حالت ابزار روشن بود تمدید می‌شود
  const wait = await sendMessage(env, chatId, `⏳ در حال تبدیل… (${KIND_TITLE[kind]}؛ فایل‌های بلند چند دقیقه طول می‌کشند)`);
  const so = await getOpts(env, userId);
  const opts: ToolOpts = { timestamps: kind === "meeting" ? (so.t ?? true) : !!so.t, speakers: kind === "meeting" ? true : !!so.s, summary: !!so.m, terms: so.w };
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({
      id: jobId,
      params: { src: "bot", uid, jobId, kind, lang: await getLang(env, userId), opts, ext, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, ref },
    });
  } catch (e) {
    console.error("tools workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** پیام متنیِ بعد از «📚 واژگان تخصصی»: فهرست را ذخیره می‌کند. true = پیام مصرف شد */
export async function maybeSaveTerms(env: Env, chatId: number, userId: number, text: string): Promise<boolean> {
  if (!(await env.KV.get(termsAwaitKey(userId)))) return false;
  await env.KV.delete(termsAwaitKey(userId)).catch(() => {});
  const so = await getOpts(env, userId);
  if (/^\s*(پاک|حذف)\s*$/.test(text)) { delete so.w; await putOpts(env, userId, so); await sendMessage(env, chatId, "✅ واژگان تخصصی پاک شد."); return true; }
  const w = normTerms(text);
  if (!w.length) { await sendMessage(env, chatId, "واژه‌ای پیدا نشد؛ دوباره از «🛠 ابزارها» امتحان کن."); return true; }
  so.w = w; await putOpts(env, userId, so);
  await sendMessage(env, chatId, `✅ ${w.length.toLocaleString("fa-IR")} واژه ذخیره شد: ${esc(w.join("، "))}\nاز این به بعد در هر تبدیل صدا استفاده می‌شود.`, kb([[{ text: "🛠 ابزارها", callback_data: "h:tools" }]]));
  return true;
}

/** متن ← صدا: کسر ۱ پردازش و شروع ToolsWorkflow؛ فایل صدا را خود Workflow در چت می‌فرستد */
export async function startTtsFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !ttsEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const t = text.trim();
  if (t.length > TTS_MAX_CHARS) return await sendMessage(env, chatId, `⚠️ متن حداکثر ${TTS_MAX_CHARS.toLocaleString("fa-IR")} نویسه می‌تواند باشد (متن تو ${t.length.toLocaleString("fa-IR")}). آن را در چند پیام بفرست.`);
  const c = await chargeToolRun(env, uid, "tts");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), "tts", { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  const o = await getTts(env, userId);
  const wait = await sendMessage(env, chatId, "⏳ در حال ساخت صدا… (متن‌های بلندتر چند دقیقه طول می‌کشند)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "tts", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, tts: { text: t, o } } });
  } catch (e) {
    console.error("tools tts workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

// ---- چت با PDF: پرسشِ منتظر (متن قبل از ارسال PDF) و شروع کار
const pdfQKey = (userId: number) => `pdfq:${userId}`;
const pdfText = () =>
  "📄 <b>چت با PDF</b>\n" +
  "فایل <b>PDF</b> را بفرست و درباره‌اش بپرس؛ پاسخ را با شماره‌ی صفحه‌های مرتبط می‌گیری.\n\n" +
  "✍️ پرسش را می‌توانی <b>در کپشن</b> همان PDF بنویسی، یا اول پرسش را به‌صورت پیام متنی بفرستی و بعد PDF را. اگر پرسشی ننویسی، خلاصه‌ی سند را می‌دهم.\n" +
  "🔗 به‌جای فایل می‌توانی <b>لینک مستقیم PDF</b> را هم بفرستی (پرسش را بعد از لینک بنویس).\n" +
  "💬 بعد از اولین پاسخ، هر پیام متنی‌ای که بفرستی یک پرسش تازه درباره‌ی <b>همان PDF</b> است (بدون آپلود دوباره؛ تا ۱ ساعت). برای PDF دیگر، فایل جدید را بفرست.\n" +
  `📎 حداکثر ۲۰ مگابایت در ربات (تا ۲۴ مگابایت در اپ و سایت)؛ پرسش حداکثر ${PDF_Q_MAX.toLocaleString("fa-IR")} نویسه.\n` +
  `💡 ${TOOL_PRICE_NOTE}؛ هر پرسش یک پردازش است و پردازش ناموفق حساب نمی‌شود. PDF بعد از پاسخ از سرویس پاک می‌شود.`;

/** حالت «چت با PDF» فعال است و کاربر متن فرستاد: اگر نشست زنده دارد، پرسش بعدی همان PDF است؛ وگرنه پرسش ذخیره می‌شود تا PDF بعدی با آن پرسیده شود */
export async function savePdfQuestion(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  const link = normPdfUrl(text.trim().split(/\s+/)[0]);
  if (link) return await startPdfUrlFromBot(env, chatId, uid, userId, link, text.trim().slice(link.length).trim()); // لینک PDF (با پرسش اختیاری بعد از آن)
  if (await pdfHasSession(env, uid)) return await startPdfFollowFromBot(env, chatId, uid, userId, text);
  const q = normPdfQuestion(text);
  await env.KV.put(pdfQKey(userId), q, { expirationTtl: STATE_TTL });
  await env.KV.put(toolStateKey(userId), "pdf", { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  return await sendMessage(env, chatId, `✅ پرسش ثبت شد:\n<i>${esc(q)}</i>\n\nحالا <b>PDF</b> را بفرست.`, kb([[{ text: "⏹ خروج از ابزار", callback_data: "tl:off" }]]));
}

/** لینک مستقیم PDF ← پاسخ: PDF را خود سرویس از آدرس می‌گیرد (آپلود/دانلود لازم نیست)؛ ۱ پردازش کسر می‌شود */
async function startPdfUrlFromBot(env: Env, chatId: number, uid: Uid, userId: number, url: string, caption: string) {
  if (!env.TOOLS_WORKFLOW || !pdfEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const pending = await env.KV.get(pdfQKey(userId));
  const q = normPdfQuestion(caption || pending || PDF_DEFAULT_Q);
  const c = await chargeToolRun(env, uid, "pdf");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.delete(pdfQKey(userId)).catch(() => {});
  await env.KV.put(toolStateKey(userId), "pdf", { expirationTtl: STATE_TTL }).catch(() => {});
  const wait = await sendMessage(env, chatId, "⏳ در حال دریافت PDF از لینک و پاسخ به پرسش… (PDFهای بزرگ تا چند دقیقه طول می‌کشند)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "pdf", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, pdf: { q, url } } });
  } catch (e) {
    console.error("tools pdf url workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** پرسش بعدی روی PDFِ نشست: بدون آپلود دوباره (فقط یک پیام از سهمیه‌ی سرویس)؛ هنوز ۱ پردازش کسر می‌شود */
/** پرسش متنی در حالت «موتور جستجو» */
export async function startSearchFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !searchToolEnabled(env)) return await sendMessage(env, chatId, "⚠️ موتور جستجو فعلاً فعال نیست.");
  const q = text.trim().slice(0, SEARCH_Q_MAX);
  const jobId = `tool-${chatId}-${Date.now()}`;
  const c = await chargeToolRun(env, uid, "search");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${esc(c.error)}`);
  }
  await env.KV.put(toolStateKey(userId), "search", { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  const wait: any = await sendMessage(env, chatId, "🔎 در حال جستجو… (تا یک دقیقه)").catch(() => null);
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "search", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait?.message_id, search: { q, follow: true } } });
  } catch (e) {
    console.error("search workflow create", e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    return await sendMessage(env, chatId, "⚠️ شروع جستجو ناموفق بود؛ دوباره امتحان کن. پردازشی از اعتبارت کم نشد.");
  }
}

/** پیام متنی در حالت «پاورپوینت گاما» = موضوع ارائه */
export async function startGammaFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !gammaEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const t = text.trim();
  if (t.length < 3) return await sendMessage(env, chatId, "⚠️ موضوع ارائه را کمی کامل‌تر بنویس.");
  if (t.length > GAMMA_PROMPT_MAX) return await sendMessage(env, chatId, `⚠️ متن حداکثر ${toFa(String(GAMMA_PROMPT_MAX))} نویسه می‌تواند باشد.`);
  const plat = botPlatform(chatId);
  if (plat) {
    const pol = await checkPlatformPolicy(env, plat, t);
    if (pol.blocked) { await notifyBlockedTopic(env, plat, { id: String(uid) }, t, pol); return await sendMessage(env, chatId, `⚠️ ${BLOCKED_MSG}`); }
  }
  const o = await getGamma(env, userId);
  const c = await chargeGammaRun(env, uid, o.n, o.e);
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ ${c.needPlan ? c.error : "اعتبار شما تمام شده است."}\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${esc(c.error)}`);
  }
  await env.KV.put(toolStateKey(userId), "gamma", { expirationTtl: STATE_TTL }).catch(() => {});
  const wait: any = await sendMessage(env, chatId, "📊 در حال ساخت پاورپوینت با گاما… (معمولاً ۱ تا ۳ دقیقه)").catch(() => null);
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "gamma", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, credit: c.credit, chatId, waitId: wait?.message_id, gamma: { text: t, pages: o.n, lang: o.l, themeId: o.m === "manual" ? o.themeId : undefined, engine: o.e } } });
  } catch (e) {
    console.error("gamma workflow create (bot)", e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    return await sendMessage(env, chatId, "⚠️ شروع ساخت ناموفق بود؛ دوباره امتحان کن. اعتبارت برگشت.");
  }
}

/** پیام متنی در حالت «تصویرساز گاما» = توضیح تصویر */
export async function startGammaImageFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !gammaEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const t = text.trim();
  if (t.length < 3) return await sendMessage(env, chatId, "⚠️ توضیح تصویر را کمی کامل‌تر بنویس.");
  if (t.length > GAMMA_IMG_PROMPT_MAX) return await sendMessage(env, chatId, `⚠️ متن حداکثر ${toFa(String(GAMMA_IMG_PROMPT_MAX))} نویسه می‌تواند باشد.`);
  const plat = botPlatform(chatId);
  if (plat) {
    const pol = await checkPlatformPolicy(env, plat, t);
    if (pol.blocked) { await notifyBlockedTopic(env, plat, { id: String(uid) }, t, pol); return await sendMessage(env, chatId, `⚠️ ${BLOCKED_MSG}`); }
  }
  const o = await getGimg(env, userId);
  const c = await chargeGammaImage(env, uid);
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${esc(c.error)}`);
  }
  await env.KV.put(toolStateKey(userId), "gammaimg", { expirationTtl: STATE_TTL }).catch(() => {});
  const wait: any = await sendMessage(env, chatId, "🖌 در حال ساخت تصویر با گاما… (معمولاً تا یک دقیقه)").catch(() => null);
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "gammaimg", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, credit: c.credit, chatId, waitId: wait?.message_id, gimg: { text: t, o } } });
  } catch (e) {
    console.error("gamma image workflow create (bot)", e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    return await sendMessage(env, chatId, "⚠️ شروع ساخت ناموفق بود؛ دوباره امتحان کن. اعتبارت برگشت.");
  }
}

async function startPdfFollowFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !pdfEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const q = normPdfQuestion(text);
  const c = await chargeToolRun(env, uid, "pdf");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), "pdf", { expirationTtl: STATE_TTL }).catch(() => {});
  const wait = await sendMessage(env, chatId, "⏳ در حال پاسخ به پرسش…", kb([[{ text: "🗑 پایان و پاک‌کردن PDF", callback_data: "tl:pdfend" }]]));
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "pdf", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, pdf: { q, follow: true } } });
  } catch (e) {
    console.error("tools pdf follow workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** PDF ← پاسخ پرسش: کسر ۱ پردازش و شروع ToolsWorkflow؛ پاسخ را خود Workflow در چت می‌فرستد */
export async function startPdfFromBot(env: Env, chatId: number, uid: Uid, userId: number, ref: TgFileRef, caption: string) {
  const ext = (ref.name.split(".").pop() || "").toLowerCase();
  if (!(ext === "pdf" || ref.mime === "application/pdf")) return await sendMessage(env, chatId, "⚠️ در حالت «چت با PDF» فقط فایل PDF پذیرفته می‌شود؛ PDF را به‌صورت «فایل» بفرست.");
  if ((ref.size ?? 0) > TG_MAX_FILE) return await sendMessage(env, chatId, "⚠️ حجم فایل بیش از ۲۰ مگابایت است؛ آن را از «اپ» یا سایت (تا ۲۴ مگابایت) بفرست.");
  if ((ref.size ?? 0) > PDF_MAX_BYTES) return await sendMessage(env, chatId, "⚠️ حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد.");
  if (!env.TOOLS_WORKFLOW || !pdfEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const pending = await env.KV.get(pdfQKey(userId));
  const q = normPdfQuestion(caption.trim() || pending || PDF_DEFAULT_Q);

  const c = await chargeToolRun(env, uid, "pdf");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.delete(pdfQKey(userId)).catch(() => {});
  await env.KV.put(toolStateKey(userId), "pdf", { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  const wait = await sendMessage(env, chatId, "⏳ در حال خواندن PDF و پاسخ به پرسش… (PDFهای بزرگ تا چند دقیقه طول می‌کشند)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "pdf", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, ref, pdf: { q } } });
  } catch (e) {
    console.error("tools pdf workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

const OCR_EXT_MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

/** عکس/PDF ← متن یا جدول اکسل: کسر ۱ پردازش و شروع ToolsWorkflow؛ نتیجه را خود Workflow در چت می‌فرستد */
export async function startOcrFromBot(env: Env, chatId: number, uid: Uid, userId: number, ref: TgFileRef, mode: OcrMode) {
  const ext = (ref.name.split(".").pop() || "").toLowerCase();
  const mime = ref.isPhoto ? "image/jpeg" : OCR_EXT_MIME[ext] ?? (OCR_EXT_MIME[ref.mime.split("/").pop() ?? ""] ?? (ref.mime === "application/pdf" || ref.mime.startsWith("image/") ? ref.mime : ""));
  if (!mime || !(mime === "application/pdf" || mime.startsWith("image/"))) return await sendMessage(env, chatId, "⚠️ فقط عکس (jpg، png) یا PDF پشتیبانی می‌شود.");
  if (mime !== "application/pdf" && (ref.size ?? 0) > OCR_IMAGE_MAX) return await sendMessage(env, chatId, "⚠️ حجم عکس بیش از ۴ مگابایت است؛ آن را به‌صورت «عکس» (نه فایل) بفرست تا تلگرام کوچکش کند، یا از «اپ» استفاده کن.");
  if ((ref.size ?? 0) > TG_MAX_FILE) return await sendMessage(env, chatId, "⚠️ حجم فایل بیش از ۲۰ مگابایت است؛ آن را از «اپ» یا سایت (تا ۲۴ مگابایت) بفرست.");
  if (!env.TOOLS_WORKFLOW || !ocrEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");

  const c = await chargeToolRun(env, uid, "ocr");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), `ocr:${mode}`, { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  const o = await getOcr(env, userId);
  const wait = await sendMessage(env, chatId, `⏳ در حال خواندن… (${OCR_MODES[mode]}؛ PDFهای چندصفحه‌ای چند دقیقه طول می‌کشند)`);
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "ocr", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, ref, ocr: { mode, mime, o } } });
  } catch (e) {
    console.error("tools ocr workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** توضیح ← عکس: کسر ۱ پردازش و شروع ToolsWorkflow؛ عکس را خود Workflow در چت می‌فرستد */
export async function startImgFromBot(env: Env, chatId: number, uid: Uid, userId: number, text: string) {
  if (!env.TOOLS_WORKFLOW || !imgEnabled(env)) return await sendMessage(env, chatId, "⚠️ این ابزار فعلاً فعال نیست.");
  const t = text.trim();
  if (t.length < 3) return await sendMessage(env, chatId, "⚠️ توضیح عکس خیلی کوتاه است؛ چند کلمه بنویس.");
  if (t.length > IMG_PROMPT_MAX) return await sendMessage(env, chatId, `⚠️ توضیح عکس حداکثر ${IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد (متن تو ${t.length.toLocaleString("fa-IR")}).`);
  const c = await chargeToolRun(env, uid, "img");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), "img", { expirationTtl: STATE_TTL }).catch(() => {}); // حالت ابزار تمدید می‌شود
  const o = await getImg(env, userId);
  const wait = await sendMessage(env, chatId, "⏳ در حال ساخت عکس… (معمولاً چند ثانیه تا یک دقیقه)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "img", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, img: { text: t, o } } });
  } catch (e) {
    console.error("tools img workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** ویرایش عکس در ربات: کسر ۱ پردازش و شروع ToolsWorkflow (عکس از پیام‌رسان دانلود می‌شود) */
export async function startImgEditFromBot(env: Env, chatId: number, uid: Uid, userId: number, ref: TgFileRef, preset: string, caption: string) {
  const ext = (ref.name.split(".").pop() || "").toLowerCase();
  const mime = ref.isPhoto ? "image/jpeg" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ref.mime.startsWith("image/") ? ref.mime : "";
  if (!mime) return await sendMessage(env, chatId, "⚠️ فقط عکس (jpg، png، webp) پشتیبانی می‌شود.");
  if ((ref.size ?? 0) > OCR_IMAGE_MAX) return await sendMessage(env, chatId, "⚠️ حجم عکس بیش از ۴ مگابایت است؛ آن را به‌صورت «عکس» (نه فایل) بفرست تا تلگرام کوچکش کند، یا از «اپ» استفاده کن.");
  if (preset === "custom" && caption.trim().length < 3) return await sendMessage(env, chatId, "⚠️ برای «دستور دلخواه»، عکس را همراه یک توضیح (caption) بفرست؛ مثلاً «پس‌زمینه را کافه کن».");
  if (!env.TOOLS_WORKFLOW || !imgEditEnabled(env)) return await sendMessage(env, chatId, "⚠️ ویرایش عکس روی این سرویس فعال نیست.");
  const c = await chargeToolRun(env, uid, "img");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), `imgedit:${preset}`, { expirationTtl: STATE_TTL }).catch(() => {});
  const wait = await sendMessage(env, chatId, "⏳ در حال ویرایش عکس… (معمولاً چند ثانیه تا یک دقیقه)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "img", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, ref, img: { kind: "edit", text: caption.trim().slice(0, IMG_PROMPT_MAX), edit: { preset, mime } } } });
  } catch (e) {
    console.error("tools img-edit workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}

/** پوستر در ربات: پیام متنی (هر خط یک فیلد) ← کسر ۱ پردازش و شروع ToolsWorkflow */
export async function startPosterFromBot(env: Env, chatId: number, uid: Uid, userId: number, tplId: string, text: string) {
  if (!env.TOOLS_WORKFLOW || !imgPosterEnabled(env)) return await sendMessage(env, chatId, "⚠️ ساخت پوستر روی این سرویس فعال نیست.");
  const tpl = posterCatalog().find((x) => x.id === tplId);
  if (!tpl) return await sendMessage(env, chatId, "⚠️ قالب معتبر نیست؛ از «🛠 ابزارها» دوباره انتخاب کن.");
  let lines = text.split("\n").map((l) => l.trim());
  let extra = "";
  const bgIdx = lines.findIndex((l) => /^(پس‌?زمینه|background)\s*[:：]/i.test(l));
  if (bgIdx >= 0) { extra = lines[bgIdx].replace(/^[^:：]*[:：]/, "").trim().slice(0, 200); lines = lines.filter((_, i) => i !== bgIdx); }
  const values: Record<string, string> = {};
  if (!/^(ساخت|بساز|ok|go)$/i.test(text.trim())) tpl.fields.forEach((f, i) => { const v = lines[i]; if (v && v !== "-" && v !== "–") values[f.key] = v.slice(0, 60); });
  const c = await chargeToolRun(env, uid, "img");
  if (!c.ok) {
    if (c.noCredit) return await sendMessage(env, chatId, `⏳ اعتبار شما تمام شده است.\n\n${BUY_SITE_NOTE}`, await buyKbFor(env, uid, userId));
    return await sendMessage(env, chatId, `⚠️ ${c.error}`);
  }
  await env.KV.put(toolStateKey(userId), `poster:${tplId}`, { expirationTtl: STATE_TTL }).catch(() => {});
  const wait = await sendMessage(env, chatId, "⏳ در حال ساخت پوستر… (پس‌زمینه و سپس متن فارسی؛ تا یک دقیقه)");
  const jobId = `tool-${chatId}-${Date.now()}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "img", src: "bot", uid, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, chatId, waitId: wait.message_id, img: { kind: "poster", poster: { tpl: tplId, values, extra } } } });
  } catch (e) {
    console.error("tools poster workflow create (bot)", e instanceof Error ? e.message : e);
    await refundToolRun(env, uid, c).catch((er) => console.error("refund tool", er));
    await editMessage(env, chatId, wait.message_id, "⚠️ شروع پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.").catch(() => {});
  }
}
