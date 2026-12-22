/** متن، لینک و دکمه‌ی «دعوت دوستان» برای همه‌ی پلتفرم‌ها (تلگرام، بله، روبیکا، ایتا، سایت و اپ اندروید)؛ هم برای /invite در ربات، هم پیام همگانی (نشانه‌ی {invite})،
 *  هم یادآوری lifecycle و هم API سایت/اپ/Mini App استفاده می‌شود تا دقیقاً یکسان بمانند. */
import type { Env } from "./env";
import { REF_CREDITS, REF_EVERY, REF_MAX, REF_PLUS_CREDITS, REF_PLUS_EVERY, botPlatform, type RefId } from "./settings";
import { toFa } from "./util";
import { tg } from "./telegram";
import { eitaaLink } from "./eitaa";

/** اگر در متن پیام همگانی باشد، برای هر کاربر با بلوک /invite خودش (لینک اختصاصی + شمارنده) جایگزین می‌شود */
export const INVITE_TOKEN = "{invite}";

/** پلتفرم دعوت‌کننده: پیام‌رسان از روی بازه‌ی شناسه، «web» برای حساب فقط‌وب/اپ (شناسه‌ی w_…) */
export type InvitePlatform = "tg" | "bale" | "rubika" | "eitaa" | "splus" | "gap" | "web";
export const invitePlatform = (id: RefId): InvitePlatform => (typeof id === "string" ? "web" : (botPlatform(id) as InvitePlatform));

/** لینک اختصاصی دعوت (تلگرام) */
export const telegramInviteLink = (botUsername: string, userId: number) => `https://t.me/${botUsername}?start=ref_${userId}`;

const siteBase = (env: Env) => (env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
/** لینک دعوت سایت: صفحه‌ی اصلی با ?ref=<شناسه>؛ سایت و اپ اندروید هر دو همین را می‌فرستند (سایت کد را بعد از ورود ثبت می‌کند) */
export const webInviteLink = (env: Env, id: RefId) => `${siteBase(env)}/?ref=${encodeURIComponent(String(id))}`;
/** لینک دعوت برنامک ایتا: لینک مستقیم برنامک با startapp=ref_<شناسه> (Mini App آن را بعد از ورود ثبت می‌کند)؛ بدون EITAA_MINIAPP_LINK خالی */
export const eitaaInviteLink = (env: Env, id: RefId) => { const l = eitaaLink(env); return l ? `${l}${l.includes("?") ? "&" : "?"}startapp=ref_${id}` : ""; };

// نام کاربری هر ربات (getMe) در حافظه‌ی همین نمونه نگه داشته می‌شود؛ ربات‌ها عوض نمی‌شوند و getMe یک درخواست شبکه است
const botNames = new Map<string, string>();
const envOf = (env: Env, plat: "tg" | "bale" | "rubika" | "splus" | "gap"): Env =>
  plat === "tg" ? (env.PLATFORM ? { ...env, PLATFORM: undefined } : env) : env.PLATFORM === plat ? env : { ...env, PLATFORM: plat };
/** نام کاربری ربات پلتفرم (بدون @)؛ ناموفق = "".
 *  اصلاح کندی /api/me: قبلاً getMe تا ۳۰ ثانیه منتظر می‌ماند و خطا کش نمی‌شد؛ الان سقف ۳ ثانیه و نتیجه (موفق ۷ روز، ناموفق ۱۰ دقیقه) در KV کش می‌شود. */
export async function botUsername(env: Env, plat: "tg" | "bale" | "rubika" | "splus" | "gap"): Promise<string> {
  const hit = botNames.get(plat);
  if (hit) return hit;
  const key = `botname:${plat}`;
  const cached = await env.KV.get(key).catch(() => null);
  if (cached) { // "-" یعنی اخیراً ناموفق بوده؛ تا ۱۰ دقیقه دوباره امتحان نمی‌کنیم
    if (cached !== "-") botNames.set(plat, cached);
    return cached === "-" ? "" : cached;
  }
  const t0 = Date.now();
  let timedOut = false;
  let why = "";
  const name = await Promise.race([
    tg<{ username?: string }>(envOf(env, plat), "getMe").then((r) => String(r.username ?? "")),
    new Promise<string>((res) => setTimeout(() => { timedOut = true; res(""); }, 3000)),
  ]).catch((e) => { why = String(e).slice(0, 160); return ""; });
  // TEMP-DIAG: لاگ موقت برای داشبورد Cloudflare (Workers → persian-ppt-bot → Observability/Logs؛ جستجوی «[getMe]»). بعد از پیدا شدن پیام‌رسان مشکل‌دار می‌شود حذفش کرد.
  console.warn(`[getMe] ${plat} ${name ? "OK" : timedOut ? "TIMEOUT>3s" : "FAILED"} ${Date.now() - t0}ms ${why}`.trim());
  if (name) botNames.set(plat, name);
  await env.KV.put(key, name || "-", { expirationTtl: name ? 7 * 86400 : 600 }).catch(() => {});
  return name;
}

/** لینک صفحه‌ی ربات/برنامک هر پیام‌رسان (بدون پارامتر دعوت) برای بخش «اتصال پلتفرم‌ها»؛ "" = ساخته نشد */
export async function channelOpenLink(env: Env, ch: "tg" | "bale" | "eitaa" | "rubika" | "splus" | "gap"): Promise<string> {
  if (ch === "eitaa") return eitaaLink(env);
  const name = await botUsername(env, ch).catch(() => "");
  if (!name) return "";
  return ch === "gap" ? `https://gap.im/${name}` : ch === "splus" ? `https://splus.ir/${name}` : ch === "rubika" ? `https://rubika.ir/${name}` : ch === "bale" ? `https://ble.ir/${name}` : `https://t.me/${name}`;
}

/** لینک دعوت اختصاصی همین حساب در پلتفرم خودش؛ "" = ساخته نشد (ربات/برنامک تنظیم نیست یا getMe خطا داد).
 *  botName اگر از بیرون داده شود (مثلاً پیام همگانی که نام را یک‌بار می‌گیرد) getMe صدا زده نمی‌شود. */
export async function inviteLinkFor(env: Env, id: RefId, botName?: string): Promise<string> {
  const plat = invitePlatform(id);
  if (plat === "web") return webInviteLink(env, id);
  if (plat === "eitaa") return eitaaInviteLink(env, id);
  if (plat === "gap") return webInviteLink(env, id); // لینک ربات گپ پارامتر start (ref_) مستند ندارد؛ لینک دعوت سایت همان ?ref= را ثبت می‌کند
  const name = botName || (await botUsername(env, plat));
  if (!name) return "";
  return plat === "splus" ? `https://splus.ir/${name}?start=ref_${id}` : plat === "rubika" ? `https://rubika.ir/${name}?start=ref_${id}` : plat === "bale" ? `https://ble.ir/${name}?start=ref_${id}` : telegramInviteLink(name, Number(id));
}

/** متن HTML پیام دعوت؛ done = دعوت‌های موفق این کاربر تا الان */
export function inviteBody(link: string, doneRaw: number): string {
  const done = Math.min(REF_MAX, Math.max(0, Number(doneRaw) || 0));
  return `🎁 <b>دعوت دوستان</b>\nبه ازای هر <b>دوستی</b> که با لینک تو وارد پاورپوینت‌ساز شود و اولین ارائه‌اش را بسازد، <b>${toFa(String(REF_CREDITS))} اعتبار</b> (یک ارائه‌ی رایگان) می‌گیری (تا سقف ${toFa(String(REF_MAX))} دعوت = ${toFa(String(Math.floor(REF_MAX / REF_EVERY) * REF_CREDITS))} اعتبار).\n👑 به ازای هر <b>${toFa(String(REF_PLUS_EVERY))} دعوت</b> هم <b>${toFa(String(REF_PLUS_CREDITS))} اعتبار پلن پلاس</b> هدیه می‌گیری (تا ${toFa(String(Math.floor(REF_MAX / REF_PLUS_EVERY) * REF_PLUS_CREDITS))} اعتبار پلاس).\n\n` +
    `📊 دعوت‌های موفق تو تا الان: <b>${toFa(String(done))}</b> از ${toFa(String(REF_MAX))}\n\n🔗 لینک اختصاصی تو:\n${link}`;
}

/** پیوند اشتراک‌گذاری رسمی بله (مستندات «پیوندهای بله») */
const baleShareUrl = (link: string) =>
  `https://ble.ir/share?url=${encodeURIComponent(link)}&text=${encodeURIComponent("ساخت پاورپوینت فارسی با هوش مصنوعی، مستقیم توی بله 👇")}`;

/** لینک اشتراک‌گذاری t.me برای دکمه‌ی «ارسال به دوستان» (فقط تلگرام؛ بقیه‌ی پلتفرم‌ها لینک اشتراک‌گذاری مشابهی ندارند) */
export const inviteShareUrl = (link: string) =>
  `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("ساخت پاورپوینت فارسی با هوش مصنوعی، مستقیم توی تلگرام 👇")}`;

/** دکمه‌ها: تلگرام «ارسال به دوستان»؛ بله «ارسال به دوستان» (ble.ir/share) و «کپی لینک»؛ بقیه فقط لینک داخل متن */
export const inviteMarkup = (id: RefId, link: string): Record<string, unknown> => {
  const plat = invitePlatform(id);
  if (plat === "tg") return { reply_markup: { inline_keyboard: [[{ text: "📤 ارسال به دوستان", url: inviteShareUrl(link) }]] } };
  if (plat === "bale") return { reply_markup: { inline_keyboard: [
    [{ text: "📤 ارسال به دوستان", url: baleShareUrl(link) }],
    [{ text: "📋 کپی لینک دعوت", copy_text: { text: link } }],
  ] } };
  return {};
};
