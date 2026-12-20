/**
 * سرویس PDF با چند کلید و چرخش خودکار — ابزار پولی «چت با PDF» (tools.ts → runPdfChat).
 *
 * متغیر CHATPDF_API_KEY در داشبورد کلودفلر (Secret) می‌تواند یک یا چند کلید باشد (sec_…؛ جداشده با خط جدید / «;» / «,» / فاصله؛
 * خط‌های شروع‌شده با # نادیده گرفته می‌شوند). هر کلید ماهانه ۵۰۰۰ صفحه‌ی PDF و ۵۰۰ پیام هوش مصنوعی دارد.
 *
 * نکته‌ی مهم: sourceId متعلق به همان حساب/کلیدی است که PDF را گرفته؛ پس «آپلود ← پرسش ← حذف» همیشه با یک کلید انجام می‌شود
 * و فقط وقتی آن کلید کار نکرد (نامعتبر، سهمیه‌ی پر، محدودیت نرخ، خطای سرور) کل چرخه از اول با کلید بعدی تکرار می‌شود.
 * کلیدِ ناموفق برای مدتی «کولدان» می‌شود (KV) تا درخواست‌های بعدی وقت را روی آن هدر ندهند؛ کولدان‌ها آخرین فرصت‌اند
 * (اگر همه کولدان باشند باز امتحان می‌شوند، چون ممکن است سهمیه‌شان تمدید شده باشد).
 * PDF فقط یک‌بار آپلود می‌شود (سهمیه‌ی صفحه فقط یک‌بار مصرف می‌شود)؛ نشست کاربر (sourceId + اثرانگشت کلید + چند پیام آخر) در KV می‌ماند و
 * پرسش‌های بعدی فقط یک پیام از سهمیه‌ی پیام می‌گیرند (مستندات: چت stateless است؛ پیام‌های قبلی را همراه همان sourceId بفرست، حداکثر ۶ پیام).
 * PDF با پایان/تعویض نشست یا از cron ساعتی (sweepPdfSources) از سرویس پاک می‌شود.
 */
import type { Env } from "./env";

const API = "https://api.chatpdf.com/v1";
const CD_PREFIX = "pdfchatcd:";
const MAX_KEYS = 20;
/** وضعیت‌هایی که یعنی «این کلید کار نمی‌کند»؛ با کلید بعدی تکرار می‌شود */
const FAILOVER = new Set([401, 402, 403, 429]);
/** مهلت هر تماس؛ آپلود PDF بزرگ و خواندن آن چند ده ثانیه می‌گیرد */
const UPLOAD_TIMEOUT_MS = 120_000;
const CHAT_TIMEOUT_MS = 90_000;

/** کولدان به ثانیه: ۴۲۹ پنج دقیقه؛ کلید نامعتبر یک ساعت؛ سهمیه‌ی پر/پرداخت (۴۰۲/۴۰۳) ۶ ساعت (حداقل TTL در KV ۶۰ ثانیه است) */
const cooldownFor = (status: number) => (status === 429 ? 300 : status === 401 ? 3600 : 6 * 3600);

export function pdfchatKeys(env: Env): string[] {
  const raw = String(env.CHATPDF_API_KEY ?? "").replace(/#[^\n]*/g, " ");
  const out: string[] = [];
  for (const k of raw.split(/[\s;,]+/)) if (k && !out.includes(k)) out.push(k);
  return out.slice(0, MAX_KEYS);
}
export const pdfchatEnabled = (env: Env): boolean => pdfchatKeys(env).length > 0;

async function fingerprint(key: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return [...d.subarray(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type PdfChatMsg = { role: "user" | "assistant"; content: string };
/** نشست یک کاربر: sourceId، اثرانگشت کلیدی که PDF را گرفته، و چند پیام آخر */
export interface PdfSession { s: string; f: string; h: PdfChatMsg[]; n: number; /** زمان ساخت نشست (ms) */ t: number }
export type PdfChatResult =
  | { ok: true; answer: string; pages: number[]; sourceId: string; fp: string }
  | { ok: false; error: string; /** خطای خود فایل/پرسش است؛ با کلید دیگر هم همین می‌شود */ fatal?: boolean; /** نشست دیگر روی سرویس PDF نیست؛ PDF باید دوباره آپلود شود */ gone?: boolean };

const SRC_PREFIX = "pdfsrc:"; // pdfsrc:<fp>:<sourceId> = زمان ساخت (ms)؛ برای پاک‌سازی ساعتیِ PDFهای رهاشده
const short = async (r: Response) => (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);

/** حذف PDF از حساب سرویس PDF؛ هر خطایی نادیده گرفته می‌شود (بهترین تلاش). ردیف ثبت هم پاک می‌شود. */
async function deleteSource(env: Env, key: string, fp: string, sourceId: string): Promise<void> {
  try {
    const r = await fetch(`${API}/sources/delete`, {
      method: "POST",
      headers: { "x-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ sources: [sourceId] }),
      signal: AbortSignal.timeout(20_000),
    });
    await r.body?.cancel().catch(() => {});
    if (r.ok || r.status === 404) await env.KV.delete(`${SRC_PREFIX}${fp}:${sourceId}`).catch(() => {});
  } catch (e) { console.error("pdfchat delete", e instanceof Error ? e.message.slice(0, 120) : e); }
}

/** حذف PDFِ یک نشست (با کلیدی که آن را گرفته) */
export async function pdfchatEnd(env: Env, sess: { s: string; f: string }): Promise<void> {
  for (const k of pdfchatKeys(env)) if ((await fingerprint(k)) === sess.f) return await deleteSource(env, k, sess.f, sess.s);
  await env.KV.delete(`${SRC_PREFIX}${sess.f}:${sess.s}`).catch(() => {}); // کلید دیگر در تنظیمات نیست
}

/** «[P3]» ← «[ص۳]»؛ شماره‌ی صفحه‌ها (بدون تکرار، مرتب) جدا برمی‌گردد */
const FA = "۰۱۲۳۴۵۶۷۸۹";
const faNum = (n: number) => String(n).replace(/\d/g, (d) => FA[Number(d)]);
function localizeRefs(text: string, refs: unknown): { text: string; pages: number[] } {
  const set = new Set<number>();
  if (Array.isArray(refs)) for (const r of refs) { const n = Number((r as { pageNumber?: unknown })?.pageNumber); if (Number.isInteger(n) && n > 0) set.add(n); }
  const out = text.replace(/\[P(\d{1,5})\]/g, (_m, n: string) => { set.add(Number(n)); return `[ص${faNum(Number(n))}]`; });
  return { text: out.trim(), pages: [...set].sort((a, b) => a - b).slice(0, 50) };
}

/** پیام‌هایی که به سرویس PDF می‌رود: حداکثر ۶ پیام (مستندات)؛ از تاریخچه فقط ۲ دور آخر (۴ پیام) + پرسش جدید */
const toMessages = (h: PdfChatMsg[], q: string): PdfChatMsg[] => [...h.slice(-4), { role: "user", content: q }];

type ChatOut = { ok: true; answer: string; pages: number[] } | { ok: false; status: number; text: string };
async function callChat(key: string, sourceId: string, messages: PdfChatMsg[]): Promise<ChatOut> {
  const ch = await fetch(`${API}/chats/message`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ sourceId, referenceSources: true, messages }),
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  });
  if (!ch.ok) return { ok: false, status: ch.status, text: await short(ch) };
  const j = (await ch.json().catch(() => ({}))) as { content?: unknown; references?: unknown };
  const content = typeof j.content === "string" ? j.content.trim() : "";
  if (!content) return { ok: false, status: 0, text: "پاسخ خالی" };
  const loc = localizeRefs(content, j.references);
  return { ok: true, answer: loc.text, pages: loc.pages };
}

/**
 * پرسش اول: آپلود PDF ← پرسش. در موفقیت PDF روی سرویس PDF می‌ماند (sourceId + اثرانگشت کلید برگردانده می‌شود)؛
 * در هر شکستی PDF همان‌جا پاک می‌شود و کلید بعدی کل چرخه را از اول انجام می‌دهد.
 * خطای شبکه/زمان‌بر شدن بالا نمی‌رود؛ TimeoutError حلقه را می‌شکند (کلید بعدی هم همان‌قدر طول می‌کشد).
 */
export async function pdfchatStart(env: Env, src: ArrayBuffer | { url: string }, question: string): Promise<PdfChatResult> {
  const keys = pdfchatKeys(env);
  if (!keys.length) return { ok: false, error: "این ابزار فعلاً فعال نیست.", fatal: true };
  const prints = await Promise.all(keys.map(fingerprint));
  const cooled = await Promise.all(prints.map(async (p) => (await env.KV.get(CD_PREFIX + p).catch(() => null)) !== null));
  const idx = keys.map((_, i) => i);
  // کولدان‌ها آخرین فرصت؛ بین کلیدهای سالم از یک نقطه‌ی تصادفی شروع می‌شود تا بار (و سهمیه‌ی ماهانه) بین کلیدها پخش شود
  const healthy = idx.filter((i) => !cooled[i]);
  const rot = healthy.length ? Math.floor(Math.random() * healthy.length) : 0;
  const order = [...healthy.slice(rot), ...healthy.slice(0, rot), ...idx.filter((i) => cooled[i])];

  let last = "";
  for (const i of order) {
    const key = keys[i];
    let sourceId = "";
    let keep = false;
    const fail = async (status: number) => {
      console.error("pdfchat key skipped", `#${i + 1}/${keys.length}`, status, last);
      if (FAILOVER.has(status)) await env.KV.put(CD_PREFIX + prints[i], String(status), { expirationTtl: cooldownFor(status) }).catch(() => {});
    };
    try {
      let up: Response;
      if (src instanceof ArrayBuffer) {
        const fd = new FormData();
        fd.append("file", new Blob([src], { type: "application/pdf" }), "document.pdf");
        up = await fetch(`${API}/sources/add-file`, { method: "POST", headers: { "x-api-key": key }, body: fd, signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) });
      } else { // لینک مستقیم PDF: خود سرویس فایل را از آدرس می‌گیرد
        up = await fetch(`${API}/sources/add-url`, { method: "POST", headers: { "x-api-key": key, "content-type": "application/json" }, body: JSON.stringify({ url: src.url }), signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) });
      }
      if (!up.ok) {
        last = `upload HTTP ${up.status} ${await short(up)}`;
        if (up.status === 400 || up.status === 413 || up.status === 422) return { ok: false, fatal: true, error: src instanceof ArrayBuffer ? "این PDF قابل‌خواندن نبود (شاید رمز دارد، خراب است یا بیش از ۲۰۰۰ صفحه است)؛ فایل دیگری را امتحان کن." : "PDF از این لینک دریافت نشد؛ لینک باید مستقیم و عمومی باشد (بدون ورود یا رمز) و به یک فایل PDF برسد." };
        await fail(up.status);
        continue;
      }
      sourceId = String(((await up.json().catch(() => ({}))) as { sourceId?: unknown }).sourceId ?? "");
      if (!sourceId) { last = "upload: sourceId نیامد"; continue; }
      // قبل از پرسش ثبت می‌شود تا اگر Worker وسط کار مرد، cron ساعتی PDF را پاک کند
      await env.KV.put(`${SRC_PREFIX}${prints[i]}:${sourceId}`, String(Date.now())).catch(() => {});

      const c = await callChat(key, sourceId, [{ role: "user", content: question }]);
      if (!c.ok) {
        last = `chat HTTP ${c.status} ${c.text}`;
        if (c.status === 400 || c.status === 422) return { ok: false, fatal: true, error: "پرسش پذیرفته نشد؛ آن را کوتاه‌تر یا واضح‌تر بنویس." }; // خطای خود پرسش است؛ با کلید دیگر هم همین می‌شود
        await fail(c.status); // سهمیه‌ی پیام این کلید پر شده ولی صفحه‌ها نه؛ کلید بعدی همه‌چیز را از اول انجام می‌دهد
        continue;
      }
      if (cooled[i]) await env.KV.delete(CD_PREFIX + prints[i]).catch(() => {}); // دوباره سالم شد
      keep = true;
      return { ok: true, answer: c.answer, pages: c.pages, sourceId, fp: prints[i] };
    } catch (e) {
      last = e instanceof Error ? `${e.name}: ${e.message.slice(0, 160)}` : String(e);
      if (e instanceof Error && e.name === "TimeoutError") break;
    } finally {
      if (sourceId && !keep) await deleteSource(env, key, prints[i], sourceId);
    }
  }
  console.error("pdfchat", last);
  return { ok: false, error: "چت با PDF ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
}

/** پرسش بعدی روی PDFِ نشست (بدون آپلود دوباره: فقط یک پیام از سهمیه‌ی پیام). فقط با همان کلیدی که PDF را گرفته انجام می‌شود. */
export async function pdfchatFollow(env: Env, sess: PdfSession, question: string): Promise<PdfChatResult> {
  const keys = pdfchatKeys(env);
  let key = "";
  for (const k of keys) if ((await fingerprint(k)) === sess.f) { key = k; break; }
  if (!key) return { ok: false, gone: true, error: "نشست PDF منقضی شد؛ PDF را دوباره بفرست." };
  try {
    const c = await callChat(key, sess.s, toMessages(sess.h, question));
    if (c.ok) return { ok: true, answer: c.answer, pages: c.pages, sourceId: sess.s, fp: sess.f };
    console.error("pdfchat follow", c.status, c.text);
    if (c.status === 404 || c.status === 400 || c.status === 422) return { ok: false, gone: true, error: "نشست PDF منقضی شد؛ PDF را دوباره بفرست." };
    if (FAILOVER.has(c.status)) await env.KV.put(CD_PREFIX + sess.f, String(c.status), { expirationTtl: cooldownFor(c.status) }).catch(() => {});
    return { ok: false, error: "چت با PDF ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
  } catch (e) {
    console.error("pdfchat follow", e instanceof Error ? e.message.slice(0, 160) : e);
    return { ok: false, error: "چت با PDF ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
  }
}

/** cron ساعتی: PDFهای رهاشده (نشست‌شان منقضی شده) را از سرویس پاک می‌کند. نشست‌ها ۱ ساعت زنده‌اند؛ ردیف‌های قدیمی‌تر از ۲ ساعت پاک می‌شوند. */
export async function sweepPdfSources(env: Env, maxAgeMs = 2 * 3600_000, limit = 40): Promise<number> {
  const keys = pdfchatKeys(env);
  if (!keys.length) return 0;
  const byFp = new Map<string, string>();
  for (const k of keys) byFp.set(await fingerprint(k), k);
  const list = await env.KV.list({ prefix: SRC_PREFIX, limit: 200 });
  let n = 0;
  for (const { name } of list.keys) {
    if (n >= limit) break;
    const [, fp, sourceId] = name.split(":");
    const created = Number(await env.KV.get(name)) || 0;
    if (!fp || !sourceId || Date.now() - created < maxAgeMs) continue;
    const key = byFp.get(fp);
    if (key) await deleteSource(env, key, fp, sourceId); else await env.KV.delete(name).catch(() => {});
    n++;
  }
  return n;
}
