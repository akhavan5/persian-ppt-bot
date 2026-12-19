/**
 * لایه‌ی ارسال به گپ: متدهای «شبیه تلگرام» که بقیه‌ی کد صدا می‌زند (tg() در telegram.ts) به API گپ (https://api.gap.im/<method>) ترجمه می‌شوند.
 * فقط از env و gap-format.ts استفاده می‌کند (بدون import از bot.ts/telegram.ts) تا وابستگی دایره‌ای ساخته نشود.
 *
 * قواعد API گپ (مستندات: https://my.gap.im/doc/botplatform):
 *  - همه‌ی متدها POST هستند و توکن ربات در هدر «token» می‌رود؛ پارامترها فرم‌کدشده‌اند (آبجکت‌ها = رشته‌ی JSON).
 *  - sendMessage: chat_id، type (text | image | audio | video | voice | file | contact | location)، data، و اختیاری reply_keyboard / inline_keyboard؛ پاسخ {"id": <message_id>}.
 *  - فایل: ابتدا upload (multipart) ← خروجی JSON ← همان رشته در data با type مناسب.
 *  - کد 403 یعنی توکن یا chat_id نامعتبر؛ 400 یعنی پارامتر نامعتبر (متن خطا در بدنه‌ی {"error": ...}).
 *  - گپ متد getMe/getFile/ویرایش دکمه‌ها ندارد: getMe از GAP_BOT_USERNAME (env) و getFile از آدرسی که خود گپ در data فایل ورودی می‌فرستد پر می‌شود.
 */
import type { Env } from "./env";
import { GAP_API_DEFAULT, gapInlineKeyboard, gapReplyKeyboard, gapText, rawGapChat } from "./gap-format";

export const gapEnabled = (env: Env): boolean => !!env.GAP_BOT_TOKEN;
const siteOf = (env: Env) => (env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
const base = (env: Env) => (env.GAP_API_BASE || GAP_API_DEFAULT).replace(/\/+$/, "");

export class GapError extends Error {
  constructor(msg: string, public status: number) { super(msg); }
}

/** یک فراخوانی API گپ؛ پاسخ موفق JSON (مثل {"id": 1333}) یا خالی است */
export async function gapCall<T = any>(env: Env, method: string, params: Record<string, unknown> = {}, timeoutMs = 30_000): Promise<T> {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    body.set(k, typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  const res = await fetch(`${base(env)}/${method}`, {
    method: "POST",
    headers: { token: env.GAP_BOT_TOKEN ?? "", "content-type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const txt = await res.text().catch(() => "");
  let j: any = {};
  try { j = txt.trim() ? JSON.parse(txt) : {}; } catch { j = { raw: txt.slice(0, 200) }; }
  if (!res.ok) {
    // نه متن پیام و نه توکن؛ فقط نام متد، کد وضعیت و خطای سرور
    console.error("gap api error", method, res.status, JSON.stringify(j).slice(0, 300));
    throw new GapError(`Gap ${method}: ${res.status}${j?.error ? ` ${String(j.error).slice(0, 160)}` : ""}`, res.status);
  }
  return j as T;
}

/** کد 400 = پارامتر (مثلاً کیبورد) نامعتبر؛ ارزش دوباره تلاش بدون کیبورد را دارد */
const isBadParam = (e: unknown) => e instanceof GapError && e.status === 400;

// ---------- ارسال ----------
const askKey = (chatId: number) => `gp:ask:${chatId}`;

/** پیام متنی با دکمه‌ها؛ اگر گپ کیبورد را نپذیرفت، همان متن بدون کیبورد می‌رود تا کاربر بی‌پاسخ نماند */
async function sendText(env: Env, chatRaw: number, text: string, inline: unknown, reply: unknown): Promise<number> {
  const withKb = { chat_id: chatRaw, type: "text", data: text || "—", ...(inline ? { inline_keyboard: inline } : {}), ...(reply ? { reply_keyboard: { keyboard: reply } } : {}) };
  try {
    const d = await gapCall<{ id?: number | string }>(env, "sendMessage", withKb);
    return Number(d?.id) || 0;
  } catch (e) {
    if (!(inline || reply) || !isBadParam(e)) throw e;
    console.error("gap: keyboard rejected, retrying as plain text");
    const d = await gapCall<{ id?: number | string }>(env, "sendMessage", { chat_id: chatRaw, type: "text", data: text || "—" });
    return Number(d?.id) || 0;
  }
}

export type GapFileKind = "image" | "audio" | "video" | "voice" | "file";

/** فایل را آپلود و با sendMessage می‌فرستد؛ اگر نوع تخصصی (image/audio) رد شد، یک بار به‌صورت file. برمی‌گرداند: شناسه‌ی پیام */
export async function gapSendFile(
  env: Env, chatId: number, data: Uint8Array, filename: string, caption: string, kind: GapFileKind, markup?: unknown,
): Promise<number> {
  const raw = rawGapChat(chatId);
  const inline = gapInlineKeyboard(markup, siteOf(env));
  const attempt = async (k: GapFileKind): Promise<number> => {
    const form = new FormData();
    form.append("chat_id", String(raw));
    form.append(k, new Blob([data]), filename);
    const desc = gapText(caption, 1000);
    if (desc) form.append("desc", desc);
    const up = await fetch(`${base(env)}/upload`, { method: "POST", headers: { token: env.GAP_BOT_TOKEN ?? "" }, body: form, signal: AbortSignal.timeout(120_000) });
    const out = (await up.text().catch(() => "")).trim();
    if (!up.ok || !out) { console.error("gap upload error", up.status, out.slice(0, 200)); throw new GapError(`Gap upload: ${up.status}`, up.status); }
    const d = await gapCall<{ id?: number | string }>(env, "sendMessage", { chat_id: raw, type: k, data: out, ...(inline ? { inline_keyboard: inline } : {}) }, 60_000);
    return Number(d?.id) || 0;
  };
  try { return await attempt(kind); } catch (e) {
    if (kind === "file" || (e instanceof GapError && (e.status === 403 || e.status >= 500))) throw e;
    console.error(`gap: ${kind} rejected, retrying as file`);
    return await attempt("file");
  }
}

// ---------- ترجمه‌ی متدهای تلگرام ----------
/** نشانی دانلود از data فایل ورودی (گپ ساختار آن را در مستندات نیاورده؛ چند نام رایج امتحان می‌شود) */
function fileUrlFrom(fileId: string): string {
  const t = fileId.trim();
  if (/^https?:\/\//i.test(t)) return t;
  try {
    const d = JSON.parse(t) as Record<string, unknown>;
    for (const k of ["url", "link", "file_url", "download_url", "src", "path"]) {
      const v = d?.[k];
      if (typeof v === "string" && /^https?:\/\//i.test(v)) return v;
    }
  } catch { /* JSON نبود */ }
  return "";
}

/** tg(env, method, body) برای گیرنده‌ی گپ؛ خروجی هم‌شکل تلگرام است (مثلاً { message_id } عددی) */
export async function gapTg(env: Env, method: string, body: Record<string, unknown>): Promise<any> {
  switch (method) {
    // گپ معادل ندارد یا برای تجربه‌ی کاربر ضروری نیست
    case "setChatMenuButton": case "deleteMyCommands": case "setMyCommands": case "setWebhook": case "editMessageCaption": case "editMessageReplyMarkup":
      return true;

    case "getMe": {
      const u = (env.GAP_BOT_USERNAME || "").replace(/^@/, "").trim();
      if (!u) throw new Error("Gap: GAP_BOT_USERNAME تنظیم نشده است");
      return { username: u };
    }
    case "getFile": {
      const url = fileUrlFrom(String(body.file_id ?? ""));
      if (!url) throw new Error("Gap getFile: آدرس دانلود در داده‌ی فایل نیست");
      return { file_path: url };
    }
    case "sendChatAction": {
      const raw = rawGapChat(body.chat_id);
      if (raw > 0) await gapCall(env, "sendAction", { chat_id: raw, type: "typing" }, 10_000).catch(() => {});
      return true;
    }
    case "answerCallbackQuery": {
      // گپ برای پاسخ، chat_id و متن لازم دارد؛ بدون متن، نیازی به پاسخ نیست
      const text = typeof body.text === "string" ? body.text.trim() : "";
      const chat = rawGapChat(body.chat_id ?? env.GAP_CQ_CHAT);
      if (!text || !(chat > 0) || !body.callback_query_id) return true;
      await gapCall(env, "answerCallback", { chat_id: chat, callback_id: String(body.callback_query_id), text: gapText(text, 200), show_alert: body.show_alert ? "true" : "false" }, 10_000).catch(() => {});
      return true;
    }
    case "sendMessage": {
      const raw = rawGapChat(body.chat_id);
      const inline = gapInlineKeyboard(body.reply_markup, siteOf(env));
      const rk = gapReplyKeyboard(body.reply_markup);
      const id = await sendText(env, raw, gapText(String(body.text ?? "")), inline, rk.keyboard);
      // درخواست شماره: فقط تا یک ساعت بعد از نمایش دکمه، پیام «مخاطب» پذیرفته می‌شود (gap-update.ts)؛ با برداشتن کیبورد پاک می‌شود
      const internal = Number(body.chat_id);
      if (rk.askPhone) await env.KV.put(askKey(internal), "1", { expirationTtl: 3600 }).catch(() => {});
      else if (rk.remove) await env.KV.delete(askKey(internal)).catch(() => {});
      return { message_id: id };
    }
    case "editMessageText": {
      const params = { chat_id: rawGapChat(body.chat_id), message_id: Number(body.message_id), data: gapText(String(body.text ?? "")) || "—" };
      const inline = gapInlineKeyboard(body.reply_markup, siteOf(env));
      try {
        await gapCall(env, "editMessage", { ...params, ...(inline ? { inline_keyboard: inline } : {}) });
      } catch (e) {
        if (!inline || !isBadParam(e)) throw e;
        await gapCall(env, "editMessage", params);
      }
      return true;
    }
    case "deleteMessage":
      await gapCall(env, "deleteMessage", { chat_id: rawGapChat(body.chat_id), message_id: Number(body.message_id) });
      return true;

    default:
      throw new Error(`Gap: ${method} is not supported`);
  }
}

// ---------- وبهوک ورودی و ثبت ----------
/** راز آدرس وبهوک: همان TELEGRAM_WEBHOOK_SECRET */
export function gapSecret(env: Env): string {
  return (env.TELEGRAM_WEBHOOK_SECRET || "").trim();
}

/** آدرس کامل وبهوک که باید در فیلد callback ربات در پرتال گپ ثبت شود (دامنه‌ی سایت؛ گپ از ایران به آن می‌زند) */
export function gapWebhookUrl(env: Env): string {
  const base = (env.GAP_WEBHOOK_BASE || env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
  return `${base}/gap/${gapSecret(env)}`;
}

/** بدنه‌ی وبهوک گپ: JSON، فرم‌کدشده (application/x-www-form-urlencoded) یا multipart؛ هر سه به یک آبجکت ساده تبدیل می‌شوند */
export async function readGapBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const ct = (req.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      const o: Record<string, unknown> = {};
      for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
      return Object.keys(o).length ? o : null;
    }
    const raw = (await req.text()).trim();
    if (!raw) return null;
    try {
      const j = JSON.parse(raw);
      return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
    } catch { /* فرم‌کدشده */ }
    const o = Object.fromEntries(new URLSearchParams(raw));
    return Object.keys(o).length ? o : null;
  } catch {
    return null;
  }
}

/** بررسی تنظیمات و آدرس آماده‌ی ثبت در پرتال (از /gap-setup صدا زده می‌شود) */
export function setupGap(env: Env): { ok: boolean; error?: string; webhook?: string; note?: string; bot?: string } {
  if (!gapEnabled(env)) return { ok: false, error: "GAP_BOT_TOKEN تنظیم نشده است." };
  if (!gapSecret(env)) return { ok: false, error: "TELEGRAM_WEBHOOK_SECRET تنظیم نشده است." };
  return {
    ok: true,
    bot: env.GAP_BOT_USERNAME ? `@${env.GAP_BOT_USERNAME.replace(/^@/, "")}` : undefined,
    webhook: gapWebhookUrl(env),
    note: "گپ API ثبت وبهوک ندارد: این آدرس را در پرتال (my.gap.im ← بات پلتفرم ← ربات‌ها) در فیلد callback ربات «تعاملی» وارد کن.",
  };
}
