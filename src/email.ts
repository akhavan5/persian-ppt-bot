/** ارسال ایمیل با Brevo (اولویت اول) و Resend (پشتیبان؛ https://resend.com/docs/api-reference/emails/send-email).
 *  همیشه اول Brevo؛ اگر خطا داد یا سهمیه‌اش تمام شد، همان ایمیل با Resend می‌رود و در حالت سهمیه/دسترسی ۱۵ دقیقه مستقیم Resend استفاده می‌شود.
 *  با یک کلید فقط همان سرویس استفاده می‌شود. بدون هیچ‌کدام از کلیدها ایمیلی فرستاده نمی‌شود.
 *  ارسال هرگز نباید ثبت‌نام یا پرداخت را خراب کند؛ پس خطاها فقط لاگ می‌شوند و false برمی‌گردد. */
import type { Env } from "./env";
import { b64encode } from "./b64";

export const BRAND = "پاورپوینت‌ساز فارسی";

export interface EmailMsg {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** برچسب برای آمار در داشبورد Resend (مثلاً welcome) */
  tag?: string;
  /** کلید یکتا: اگر همان ایمیل دوباره (مثلاً با تلاش مجدد) درخواست شود، Resend فقط یک‌بار می‌فرستد */
  idempotencyKey?: string;
  /** پیوست‌ها؛ content = base64 (سقف کل ایمیل در Resend ۴۰ مگابایت است) */
  attachments?: { filename: string; content: string }[];
}

export const siteOf = (env: Env) => (env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
export const emailEnabled = (env: Env) => !!env.RESEND_API_KEY?.trim() || !!env.BREVO_API_KEY?.trim();

/** نشانی پیش‌فرض فرستنده و دریافت پاسخ؛ متغیرهای EMAIL_FROM / EMAIL_REPLY_TO فقط اگر تنظیم شوند جایگزین می‌شوند */
export const DEFAULT_EMAIL = "info@pptsaz.ir";
const replyTo = (env: Env) => env.EMAIL_REPLY_TO?.trim() || DEFAULT_EMAIL;

/** فرستنده: EMAIL_FROM (مثل «پاورپوینت‌ساز فارسی <info@pptsaz.ir>»)؛ پیش‌فرض DEFAULT_EMAIL */
function fromAddress(env: Env): string {
  const f = env.EMAIL_FROM?.trim() || DEFAULT_EMAIL;
  // فقط نشانی خالی (مثل info@pptsaz.ir) ⇒ در صندوق کاربر «info» نشان داده می‌شود؛ نام برند را جلویش می‌گذاریم
  return /^[^<>\s@]+@[^<>\s@]+$/.test(f) ? `${BRAND} <${f}>` : f;
}

const BREVO_BLOCK_KEY = "mail:brevo-block";
const BREVO_BLOCK_TTL = 900; // ثانیه؛ وقتی سهمیه/دسترسی Brevo مشکل دارد تا این مدت همه‌ی ایمیل‌ها مستقیم با Resend می‌روند، بعد دوباره اول Brevo

interface Sent { ok: boolean; /** سهمیه‌ی روزانه/ماهانه تمام شده */ quota?: boolean; /** خطای درخواست (بدنه‌ی ناقص/آدرس نامعتبر): سرویس دوم هم رد می‌کند */ bad?: boolean }

async function viaResend(env: Env, m: EmailMsg): Promise<Sent> {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY!.trim()}`,
        "content-type": "application/json",
        ...(m.idempotencyKey ? { "idempotency-key": m.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: fromAddress(env),
        to: [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        reply_to: replyTo(env),
        ...(m.tag ? { tags: [{ name: "type", value: m.tag }] } : {}),
        ...(m.attachments?.length ? { attachments: m.attachments } : {}),
      }),
      signal: AbortSignal.timeout(m.attachments?.length ? 25000 : 6000), // ثبت‌نام منتظر ایمیل نمی‌ماند؛ آپلود پیوست زمان بیشتری می‌خواهد
    });
    if (r.ok) { console.log("email sent via resend", m.tag ?? ""); return { ok: true }; }
    const body = (await r.text().catch(() => "")).slice(0, 300);
    console.error("resend", r.status, body);
    return { ok: false, quota: r.status === 429 && /quota/i.test(body), bad: r.status === 400 || r.status === 422 };
  } catch (e) {
    console.error("resend", e);
    return { ok: false };
  }
}

/** «نام <نشانی>» یا فقط «نشانی» ← { name, email } برای فرستنده‌ی Brevo */
function parseFrom(from: string): { name?: string; email: string } {
  const mt = from.match(/^\s*(.*?)\s*<([^<>\s]+)>\s*$/);
  return mt ? { ...(mt[1] ? { name: mt[1].replace(/^"|"$/g, "") } : {}), email: mt[2] } : { email: from.trim() };
}

async function viaBrevo(env: Env, m: EmailMsg): Promise<Sent> {
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY!.trim(), "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: parseFrom(fromAddress(env)),
        to: [{ email: m.to }],
        subject: m.subject,
        htmlContent: m.html,
        textContent: m.text,
        replyTo: { email: replyTo(env) },
        ...(m.tag ? { tags: [m.tag] } : {}),
        ...(m.attachments?.length ? { attachment: m.attachments.map((a) => ({ name: a.filename, content: a.content })) } : {}),
      }),
      signal: AbortSignal.timeout(m.attachments?.length ? 25000 : 6000),
    });
    if (r.ok) { console.log("email sent via brevo", m.tag ?? ""); return { ok: true }; }
    const body = (await r.text().catch(() => "")).slice(0, 300);
    console.error("brevo", r.status, body);
    // سهمیه‌ی روزانه تمام شد (۴۰۲/۴۲۹) یا کلید/دسترسی مشکل دارد (۴۰۱/۴۰۳): چند دقیقه کنار می‌ماند تا هر ایمیل بی‌دلیل منتظر خطای Brevo نشود
    return { ok: false, quota: r.status === 402 || r.status === 429 || r.status === 401 || r.status === 403 };
  } catch (e) {
    console.error("brevo", e);
    return { ok: false };
  }
}


/** Brevo ایمیل را با ۲۰۱ «می‌پذیرد» و کمبود اعتبار را بعداً فقط در لاگ خودش می‌نویسد («insufficient credits»)؛ پس از خطای API قابل تشخیص نیست.
 *  اعتبار ارسال را از GET /v3/account می‌خوانیم (نتیجه ۵ دقیقه در KV می‌ماند)؛ اگر صفر بود ۱۰ دقیقه همه‌ی ایمیل‌ها با Resend می‌روند.
 *  اگر پاسخ خوانده نشد یا ساختارش فرق داشت، مثل قبل فرض می‌کنیم اعتبار هست (هیچ‌وقت ارسال را متوقف نمی‌کند). */
const BREVO_NOCREDIT_KEY = "mail:brevo-nocredit", BREVO_CREDIT_OK_KEY = "mail:brevo-credit-ok";
async function brevoHasCredits(env: Env): Promise<boolean> {
  try {
    if (await env.KV.get(BREVO_NOCREDIT_KEY)) return false;
    if (await env.KV.get(BREVO_CREDIT_OK_KEY)) return true;
    const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": env.BREVO_API_KEY!.trim(), accept: "application/json" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return true;
    const j = (await r.json()) as { plan?: { type?: string; creditsType?: string; credits?: number }[] };
    const sends = (j.plan ?? []).filter((x) => /send/i.test(x.creditsType ?? "") && typeof x.credits === "number");
    if (sends.length && sends.every((x) => (x.credits as number) <= 0)) {
      console.error("brevo no credits", JSON.stringify(sends));
      await env.KV.put(BREVO_NOCREDIT_KEY, "1", { expirationTtl: 600 }).catch(() => {});
      return false;
    }
    await env.KV.put(BREVO_CREDIT_OK_KEY, "1", { expirationTtl: 300 }).catch(() => {});
  } catch (e) {
    console.error("brevo credits check", String(e).slice(0, 150));
  }
  return true;
}

export async function sendEmail(env: Env, m: EmailMsg): Promise<boolean> {
  if (!emailEnabled(env)) return false;
  const hasResend = !!env.RESEND_API_KEY?.trim(), hasBrevo = !!env.BREVO_API_KEY?.trim();
  if (!hasBrevo) return (await viaResend(env, m)).ok;
  if (!hasResend) return (await viaBrevo(env, m)).ok; // فقط Brevo: بدون جایگزین، پس بررسی اعتبار لازم نیست

  // اول همیشه Brevo؛ اگر خطا داد یا سهمیه‌اش تمام شد همان ایمیل با Resend می‌رود
  const blocked = !!(await env.KV.get(BREVO_BLOCK_KEY).catch(() => null));
  if (!blocked && await brevoHasCredits(env)) {
    const r = await viaBrevo(env, m);
    if (r.ok) return true;
    if (r.quota) await env.KV.put(BREVO_BLOCK_KEY, "1", { expirationTtl: BREVO_BLOCK_TTL }).catch(() => {});
  }
  return (await viaResend(env, m)).ok;
}

/** بایت‌ها → base64 (تکه‌تکه تا حافظه‌ی رشته‌ی میانی بزرگ نشود) */
export function toBase64(buf: ArrayBuffer): string {
  return b64encode(new Uint8Array(buf));
}
