/**
 * ربات بله: دریافت وبهوک، تبدیل آپدیت بله به شکل آپدیت تلگرام و ثبت وبهوک.
 *
 * تمام منطق ربات (منوها، ویزارد، اعتبار، Workflowها) همان bot.ts است؛ این ماژول فقط
 *  ۱) شناسه‌های کاربر/چت بله را با BALE_ID_BASE جمع می‌کند تا با تلگرام قاطی نشود (bale-format.ts)،
 *  ۲) آپدیت را با env علامت‌خورده‌ی PLATFORM="bale" به handleUpdate می‌دهد؛ ارسال پاسخ‌ها در telegram.ts از روی شناسه به بله می‌رود.
 * بله هدر محرمانه‌ی وبهوک ندارد (setWebhook فقط url می‌گیرد)، پس راز در خود آدرس است: /bale/<راز>.
 */
import type { Env } from "./env";
import { handleUpdate } from "./bot";
import { handlePreCheckout, handleSuccessfulPayment } from "./bale-pay";
import { BOT_COMMANDS, sendMessage, tg } from "./telegram";
import { normalizeBaleUpdate } from "./bale-format";

export const baleEnabled = (env: Env): boolean => !!env.BALE_BOT_TOKEN;

/** راز آدرس وبهوک: همان TELEGRAM_WEBHOOK_SECRET (بدون هیچ شرطی) */
export function baleSecret(env: Env): string {
  return (env.TELEGRAM_WEBHOOK_SECRET || "").trim();
}

/** آدرس کامل وبهوک که به بله داده می‌شود (دامنه‌ی سایت؛ بله از ایران به آن می‌زند) */
export function baleWebhookUrl(env: Env): string {
  const base = (env.BALE_WEBHOOK_BASE || env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
  return `${base}/bale/${baleSecret(env)}`;
}

/** پردازش یک آپدیت بله (در ctx.waitUntil صدا زده می‌شود) */
export async function handleBaleUpdate(env: Env, update: unknown): Promise<void> {
  const u = normalizeBaleUpdate(update);
  if (!u) return;
  const cqChat = u.callback_query?.message?.chat?.id;
  const benv: Env = { ...env, PLATFORM: "bale", ...(typeof cqChat === "number" ? { BALE_CQ_CHAT: cqChat } : {}) };
  try {
    if (u.pre_checkout_query) await handlePreCheckout(benv, u.pre_checkout_query);
    else if (u.message?.successful_payment) await handleSuccessfulPayment(benv, u.message);
    else await handleUpdate(benv, u);
  } catch (e) {
    console.error("handleBaleUpdate", e instanceof Error ? e.message.slice(0, 300) : e);
    const chatId = u.message?.chat?.id ?? u.callback_query?.message?.chat?.id;
    if (chatId) await sendMessage(benv, chatId, "⚠️ مشکلی پیش آمد. چند لحظه بعد دوباره امتحان کن.").catch(() => {});
  }
}

const BALE_WELCOME = "📊 پاورپوینت‌ساز فارسی با هوش مصنوعی\n\nموضوعت را بفرست و فایل پاورپوینت آماده تحویل بگیر.\nبرای شروع، دکمه‌ی «شروع» را بزن 👇";
const BALE_ABOUT = "ساخت پاورپوینت فارسی با هوش مصنوعی، مستقیم داخل بله";

/** پیام خوش‌آمد و توضیحات بازو؛ فقط اگر خالی باشند (متنی که در @botfather نوشته شده دست نمی‌خورد). خطا مانع ثبت وبهوک نمی‌شود */
async function setBaleProfile(benv: Env): Promise<void> {
  try {
    const d = await tg<{ description?: string }>(benv, "getMyDescription");
    if (!d?.description) await tg(benv, "setMyDescription", { description: BALE_WELCOME });
    const s = await tg<{ short_description?: string }>(benv, "getMyShortDescription");
    if (!s?.short_description) await tg(benv, "setMyShortDescription", { short_description: BALE_ABOUT });
  } catch (e) {
    console.error("setBaleProfile", String(e).slice(0, 200));
  }
}

/** ثبت وبهوک و دستورها روی بله (از /bale-setup صدا زده می‌شود) */
export async function setupBale(env: Env): Promise<{ ok: boolean; error?: string; bot?: string; webhook?: string; pending?: number; last_error?: string }> {
  if (!baleEnabled(env)) return { ok: false, error: "BALE_BOT_TOKEN تنظیم نشده است." };
  if (!baleSecret(env)) return { ok: false, error: "TELEGRAM_WEBHOOK_SECRET تنظیم نشده است." };
  const benv: Env = { ...env, PLATFORM: "bale" };
  try {
    const me = await tg<{ username?: string }>(benv, "getMe");
    await tg(benv, "setWebhook", { url: baleWebhookUrl(env) });
    await tg(benv, "setMyCommands", { commands: BOT_COMMANDS.map((c) => c.command === "profile" ? { ...c, description: "پروفایل: ثبت موبایل، و ایمیل (۱ اعتبار هدیه‌ی ایمیل)" } : c) }); // مستند است: یک فهرست برای همه‌ی کاربران (scope/language_code پشتیبانی نمی‌شود)؛ فرمان نامعتبر کل درخواست را رد می‌کند
    await setBaleProfile(benv);
    const info = await tg<{ url?: string; pending_update_count?: number; last_error_message?: string }>(benv, "getWebhookInfo").catch(() => null);
    const host = (() => { try { return new URL(info?.url || baleWebhookUrl(env)).host; } catch { return ""; } })();
    return { ok: true, bot: me.username ? `@${me.username}` : undefined, webhook: `https://${host}/bale/…`, pending: info?.pending_update_count, last_error: info?.last_error_message };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : String(e) };
  }
}
