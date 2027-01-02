/**
 * حالت موقت «سایت در دسترس نیست» فقط برای بله: با BALE_SITE_OFF=1 دکمه‌های سایت و مینی‌اپ و متن‌های ارجاع به آن‌ها
 * پیش از ارسال حذف می‌شوند. خود مینی‌اپ و مسیر /bale-app دست‌نخورده‌اند؛ برای برگشت BALE_SITE_OFF را 0 کنید.
 */
import type { Env } from "./env";

export const baleSiteOff = (env: Env): boolean => (env.BALE_SITE_OFF ?? "").trim() === "1";

export const BALE_OFF_NOTICE = "⏳ سایت و اپ موقتاً در دسترس نیستند. همه‌چیز را از همین ربات انجام بده؛ موضوع ارائه را بنویس و بفرست.";

const hostOf = (u?: string): string => { try { return new URL(u ?? "").hostname.replace(/^www\./, ""); } catch { return ""; } };
const ownHosts = (env: Env): string[] =>
  [...new Set(["pptsaz.ir", "persian-ppt-bot.umz1.workers.dev", hostOf(env.SITE_URL), hostOf(env.MINIAPP_URL)].filter(Boolean))];

/** دکمه‌هایی که با callback به سایت می‌رسند: منوی «سایت»، «مشاهده در سایت» و Google Slides */
const SITE_CALLBACK = /^(h:site$|vs:|gs:)/;
export const isSiteCallback = (data: string): boolean => SITE_CALLBACK.test(data);

/** undefined یعنی بعد از حذف، هیچ دکمه‌ای نماند */
export function offMarkup(env: Env, markup: unknown): unknown {
  const rows = (markup as { inline_keyboard?: any[][] } | undefined)?.inline_keyboard;
  if (!rows) return markup;
  const hosts = ownHosts(env);
  const keep = rows
    .map((row) => row.filter((b) => !b.web_app && !(b.url && hosts.includes(hostOf(b.url))) && !isSiteCallback(String(b.callback_data ?? ""))))
    .filter((row) => row.length);
  return keep.length ? { inline_keyboard: keep } : undefined;
}

/** فقط عبارت‌های ثابت خود ربات؛ واژه‌ی «سایت» در موضوع یا متن کاربر دست نمی‌خورد */
const PHRASES: [RegExp, string][] = [
  [/💰 پلن‌های پلاس و پرو[^\n]*در سایت خریداری می‌شوند[^\n]*/g, "💰 خرید پلن موقتاً از سایت ممکن نیست."],
  [/ و ورود خودکار به سایت/g, ""],
  [/ \(تا ۲۴ مگابایت در اپ و سایت\)/g, ""],
  [/؛ آن را از «اپ» یا سایت \(تا ۲۴ مگابایت\) بفرست/g, "؛ فایل کوچک‌تری بفرست"],
  [/، یا از «اپ» استفاده کن/g, ""],
  [/؛ از تب «فایل‌ها» در اپ یا سایت بردار/g, "؛ کمی بعد دوباره امتحان کن"],
  [/؛ آن را از تب «فایل‌ها» در اپ یا سایت دانلود کن/g, "؛ کمی بعد دوباره امتحان کن"],
  [/؛ از «اپ» یا سایت استفاده کن/g, ""],
  [/ \(برای (پاسخ|متن) کامل از «اپ» یا سایت استفاده کن\)/g, ""],
  [/حساب سایتِ دارنده‌ی آن/g, "حساب دارنده‌ی آن"],
  [/در سایت، اپ، تلگرام،/g, "در تلگرام،"],
  [/ اپ iOS هم موجود است؛ لینکش در سایت است\./g, ""],
];

export function offText(env: Env, html: string): string {
  let s = html;
  for (const [re, to] of PHRASES) s = s.replace(re, to);
  // هر سطری که آدرس یا لینک خود سایت را دارد حذف می‌شود
  const hosts = ownHosts(env);
  return s.split("\n").filter((line) => !hosts.some((h) => line.includes(h))).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
