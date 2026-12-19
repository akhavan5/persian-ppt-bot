/**
 * ربات گپ: دریافت وبهوک، تبدیل آپدیت گپ به شکل آپدیت تلگرام و راهنمای ثبت وبهوک.
 *
 * تمام منطق ربات (منوها، ویزارد، اعتبار، Workflowها) همان bot.ts است؛ این ماژول فقط
 *  ۱) شناسه‌های کاربر/چت گپ را با GAP_ID_BASE جمع می‌کند تا با بقیه‌ی پلتفرم‌ها قاطی نشود (gap-format.ts، gap-update.ts)،
 *  ۲) آپدیت را با env علامت‌خورده‌ی PLATFORM="gap" به handleUpdate می‌دهد؛ ارسال پاسخ‌ها در telegram.ts از روی شناسه به گپ می‌رود (gap-api.ts).
 * گپ هدر محرمانه‌ی وبهوک ندارد و آدرس callback را کاربر هنگام ساخت ربات در پرتال (my.gap.im ← بات پلتفرم) وارد می‌کند؛ پس راز در خود آدرس است:
 * /gap/<TELEGRAM_WEBHOOK_SECRET>. برخلاف تلگرام/بله، API ثبت وبهوک ندارد؛ /gap-setup فقط آدرس آماده‌ی ثبت در پرتال را برمی‌گرداند.
 * ربات باید از نوع «تعاملی» ساخته شود تا کاربران بتوانند پیام بفرستند.
 */
import type { Env } from "./env";
import { handleUpdate } from "./bot";
import { sendMessage } from "./telegram";
import { normalizeGapUpdate } from "./gap-update";

// توابع خالص (راز و آدرس وبهوک، خواندن بدنه، راهنمای ثبت) در gap-api.ts هستند تا بدون بارگذاری bot.ts قابل آزمون باشند
export { gapEnabled, gapSecret, gapWebhookUrl, readGapBody, setupGap } from "./gap-api";

/** پردازش یک آپدیت گپ (در ctx.waitUntil صدا زده می‌شود) */
export async function handleGapUpdate(env: Env, body: unknown): Promise<void> {
  const genv: Env = { ...env, PLATFORM: "gap" };
  let u: any = null;
  try {
    u = await normalizeGapUpdate(genv, body);
    if (!u) return;
    const cqChat = u.callback_query?.message?.chat?.id;
    await handleUpdate(typeof cqChat === "number" ? { ...genv, GAP_CQ_CHAT: cqChat } : genv, u);
  } catch (e) {
    console.error("handleGapUpdate", e instanceof Error ? e.message.slice(0, 300) : e);
    const chatId = u?.message?.chat?.id ?? u?.callback_query?.message?.chat?.id;
    if (chatId) await sendMessage(genv, chatId, "⚠️ مشکلی پیش آمد. چند لحظه بعد دوباره امتحان کن.").catch(() => {});
  }
}
