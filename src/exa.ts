/**
 * Exa (exa.ai) با چند کلید و چرخش خودکار — موتور جستجوی معنایی کنار Tavily در research.ts.
 *
 * متغیر EXA_API_KEY در داشبورد کلودفلر می‌تواند یک یا چند کلید باشد (جداشده با خط جدید / «;» / «,» / فاصله؛ خط‌های شروع‌شده با # نادیده گرفته می‌شوند).
 * ترتیب: کلیدها به‌ترتیب فهرست استفاده می‌شوند (تا وقتی کلید اول سالم است همان)؛ وقتی اعتبار یک کلید تمام شد (۴۰۲)، محدودیت نرخ خورد (۴۲۹)
 * یا کلید نامعتبر بود (۴۰۱/۴۰۳)، همان درخواست با کلید بعدی تکرار می‌شود و کلیدِ ناموفق برای مدتی «کولدان» می‌شود تا درخواست‌های بعدی وقت را روی آن هدر ندهند.
 * کلیدهای کولدان آخرین فرصت‌اند (اگر همه کولدان باشند باز امتحان می‌شوند، چون ممکن است اعتبارشان تمدید شده باشد).
 * خطای شبکه/زمان‌بر شدن بالا می‌رود (کلید بعدی هم همان‌قدر طول می‌کشد).
 */
import type { Env } from "./env";

const CD_PREFIX = "exacd:";
const MAX_KEYS = 20;
/** وضعیت‌هایی که یعنی «این کلید کار نمی‌کند»؛ با کلید بعدی تکرار می‌شود */
const FAILOVER = new Set([401, 402, 403, 429]);

/** کولدان به ثانیه: ۴۲۹ فقط یک دقیقه؛ تمام شدن اعتبار (۴۰۲) ۶ ساعت؛ کلید نامعتبر یک ساعت (حداقل TTL در KV ۶۰ ثانیه است) */
const cooldownFor = (status: number) => (status === 429 ? 60 : status === 402 ? 6 * 3600 : status === 403 ? 300 : 3600); // ۴۰۳ ممکن است فقط «این قابلیت برای این حساب مجاز نیست» باشد، پس کولدان کوتاه

const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";

/** خلاصه‌ی کوتاه و قابل‌خواندن از بدنه‌ی خطا: اگر صفحه‌ی HTML کلودفلر بود (بلاک WAF) فقط کد و عنوان خطا؛ وگرنه ۳۰۰ کاراکتر اول */
export function exaErrBrief(text: string): string {
  if (/<html|<!doctype/i.test(text)) {
    const code = /Error code[^0-9]{0,40}(\d{3,4})/i.exec(text)?.[1] ?? /cf-error-code[^0-9]{0,40}(\d{3,4})/i.exec(text)?.[1] ?? "?";
    const title = (/<title>([^<]*)/i.exec(text)?.[1] ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
    return `[html-block] cf-code:${code} title:${title}`;
  }
  return text.replace(/\s+/g, " ").slice(0, 300);
}

export function exaKeys(env: Env): string[] {
  const raw = String(env.EXA_API_KEY ?? "").replace(/#[^\n]*/g, " ");
  const out: string[] = [];
  for (const k of raw.split(/[\s;,]+/)) if (k && !out.includes(k)) out.push(k);
  return out.slice(0, MAX_KEYS);
}
export const exaEnabled = (env: Env): boolean => exaKeys(env).length > 0;

async function fingerprint(key: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return [...d.subarray(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * درخواست POST به https://api.exa.ai/<path> با کلید چرخشی (هدر x-api-key). Response آخرین تلاش را برمی‌گرداند
 * (اگر همه‌ی کلیدها خراب بودند همان خطای آخر: ۴۰۱/۴۰۲/۴۰۳/۴۲۹ تا فراخوان مثل قبل مدیریتش کند).
 */
export async function exaFetch(env: Env, path: "search" | "contents", payload: unknown, timeoutMs: number): Promise<Response> {
  const keys = exaKeys(env);
  if (!keys.length) throw new Error("exa: کلیدی تنظیم نشده است");
  const prints = await Promise.all(keys.map(fingerprint));
  const cooled = await Promise.all(prints.map(async (p) => (await env.KV.get(CD_PREFIX + p).catch(() => null)) !== null));
  const idx = keys.map((_, i) => i);
  const order = [...idx.filter((i) => !cooled[i]), ...idx.filter((i) => cooled[i])]; // کولدان‌ها آخرین فرصت
  const body = JSON.stringify(payload);
  const base = String(env.EXA_BASE_URL ?? "").trim().replace(/\/+$/, "") || "https://api.exa.ai"; // اختیاری: آدرس رله اگر فایروال Exa مستقیم را بلاک کند
  const relay = String(env.EXA_RELAY_TOKEN ?? "").trim();

  let last: Response | null = null;
  for (const i of order) {
    const r = await fetch(`${base}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": UA, "x-api-key": keys[i], ...(relay ? { "x-relay-token": relay } : {}) }, // user-agent صریح: بدون آن فایروال Exa (کلودفلر) درخواست Worker را گاهی با ۴۰۳ HTML رد می‌کند
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!FAILOVER.has(r.status)) {
      if (cooled[i] && r.ok) await env.KV.delete(CD_PREFIX + prints[i]).catch(() => {}); // دوباره سالم شد
      return r;
    }
    const why = exaErrBrief(await r.clone().text().catch(() => "")); // متن خطای Exa برای عیب‌یابی (کلید در آن نیست)
    console.error("exa key skipped", path, `#${i + 1}/${keys.length}`, r.status, why, "ray:", r.headers.get("cf-ray") ?? "-");
    if (r.status === 403 && why.startsWith("[html-block]")) { // بلاک شبکه/فایروال (نه خرابی کلید): کلید را کولدان نکن
      if (last) await last.body?.cancel().catch(() => {});
      last = r;
      continue;
    }
    await env.KV.put(CD_PREFIX + prints[i], String(r.status), { expirationTtl: cooldownFor(r.status) }).catch(() => {});
    if (last) await last.body?.cancel().catch(() => {});
    last = r;
  }
  return last as Response;
}
