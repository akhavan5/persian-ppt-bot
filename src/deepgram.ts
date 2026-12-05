/**
 * ورودی صوتی: تبدیل ویس و فایل صوتی تلگرام به متن با Deepgram (https://deepgram.com).
 * - DEEPGRAM_API_KEY: کلید API (می‌تواند چند کلید باشد، هر خط یا «;» یا «,» یکی؛ با خطای اعتبار/سقف/سرور کلید بعدی امتحان می‌شود). بدون آن ورودی صوتی خاموش است.
 * - DEEPGRAM_MODEL: اختیاری، پیش‌فرض nova-3 (فارسی «fa» روی Nova-3 پشتیبانی می‌شود)
 * - DEEPGRAM_LANGUAGE: اختیاری، پیش‌فرض fa؛ «auto» = تشخیص خودکار زبان، «multi» = چندزبانه
 * سقف روزانه‌ی هر کاربر مثل خواندن فایل (اعتبار ساخت ارائه + ۱۵) است، ولی شمارنده‌اش جدا از OCR است.
 */
import type { Env } from "./env";
import { hitLimit } from "./auth";
import { OCR_CAP_NOTE, ocrCap } from "./ocr-limit";
import { today, type Uid } from "./settings";

/** سقف انتظار برای Deepgram؛ خودِ Deepgram بعد از ۱۰ دقیقه 504 می‌دهد، پس کمی کمتر (فایل‌های بلند تا ۲۴ مگابایت ≈ ۲۰–۲۵ دقیقه صدا) */
const STT_TIMEOUT_MS = 9 * 60_000;

export const AUDIO_EXT = new Set(["mp3", "m4a", "wav", "ogg", "oga", "opus", "flac", "aac", "amr", "wma", "webm"]);
const MIME_BY_EXT: Record<string, string> = {
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg",
  flac: "audio/flac", aac: "audio/aac", amr: "audio/amr", wma: "audio/x-ms-wma", webm: "audio/webm",
};

/** نوع محتوای فایل صوتی آپلودی وب ← پسوند (مرورگرها برای فایل صوتی نوع‌های گوناگونی می‌فرستند) */
export const AUDIO_TYPES = new Map<string, string>([
  ["audio/mpeg", "mp3"], ["audio/mp3", "mp3"], ["audio/mp4", "m4a"], ["audio/x-m4a", "m4a"], ["audio/m4a", "m4a"],
  ["audio/wav", "wav"], ["audio/x-wav", "wav"], ["audio/wave", "wav"], ["audio/ogg", "ogg"], ["audio/opus", "ogg"],
  ["audio/flac", "flac"], ["audio/x-flac", "flac"], ["audio/aac", "aac"], ["audio/amr", "amr"], ["audio/webm", "webm"], ["video/webm", "webm"],
]);

const keysOf = (env: Env) => String(env.DEEPGRAM_API_KEY ?? "").split(/[\n;,]+/).map((k) => k.trim()).filter(Boolean);
export const deepgramEnabled = (env: Env) => keysOf(env).length > 0;

export type SttResult = { ok: true; text: string } | { ok: false; error: string };

/** یک بند گفتار با برچسب گوینده (فقط وقتی diarize روشن است) */
export interface Utterance { speaker: number; start: number; end: number; text: string }
export type ListenResult = { ok: true; text: string; /** متن بندبندی‌شده (پاراگراف‌ها با خط خالی) */ paragraphs: string; utterances: Utterance[]; duration: number } | { ok: false; error: string };
export interface ListenOpts {
  /** تشخیص گوینده‌ها + زمان‌بندی (پیاده‌سازی جلسه) */
  diarize?: boolean;
  /** fa | en | auto؛ خالی = DEEPGRAM_LANGUAGE (پیش‌فرض fa) */
  lang?: string;
  /** واژگان تخصصی/نام‌ها برای دقت بیشتر (Deepgram keyterm؛ اگر پشتیبانی نشود بدون آن دوباره تلاش می‌شود) */
  terms?: string[];
}

/**
 * هسته‌ی تماس با Deepgram، بدون هیچ سقف/شمارنده‌ای (سقف‌ها با فراخواننده است):
 * - ورودی صوتی ارائه (transcribeAudio پایین): سقف روزانه‌ی خواندن فایل
 * - ابزار پولی «صدا به متن» (tools.ts): هر ۲ پردازش ۱ اعتبار
 * خطاها پیام فارسی آماده برای کاربرند.
 */
export async function deepgramListen(env: Env, bytes: ArrayBuffer, ext: string, opts: ListenOpts = {}): Promise<ListenResult> {
  const keys = keysOf(env);
  if (!keys.length) return { ok: false, error: "ورودی صوتی فعال نیست." };
  const lang = (opts.lang || env.DEEPGRAM_LANGUAGE || "fa").trim();
  const q = new URLSearchParams({ model: (env.DEEPGRAM_MODEL || "nova-3").trim(), smart_format: "true", punctuate: "true" });
  if (lang.toLowerCase() === "auto") q.set("detect_language", "true"); else q.set("language", lang);
  q.set("utterances", "true");  // زمان‌بندی بندها برای SRT/VTT (بدون هزینه‌ی اضافه)
  q.set("paragraphs", "true");  // متن بندبندی‌شده
  if (opts.diarize) q.set("diarize", "true");
  const terms = (opts.terms ?? []).slice(0, 20);
  const withTerms = () => { const x = new URLSearchParams(q); for (const t of terms) x.append((env.DEEPGRAM_MODEL || "nova-3").startsWith("nova-3") ? "keyterm" : "keywords", t); return x; };
  const start = Math.floor(Math.random() * keys.length);
  let last = "";
  for (let i = 0; i < keys.length; i++) {
    const key = keys[(start + i) % keys.length];
    try {
      const call = (qs: URLSearchParams) => fetch(`https://api.deepgram.com/v1/listen?${qs}`, {
        method: "POST",
        headers: { Authorization: `Token ${key}`, "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream" },
        body: bytes,
        signal: AbortSignal.timeout(STT_TIMEOUT_MS),
      });
      let r = await call(terms.length ? withTerms() : q);
      if (r.status === 400 && terms.length) r = await call(q); // keyterm برای این مدل/زبان پشتیبانی نشده؛ بدون واژگان ادامه بده
      if (r.status === 400) return { ok: false, error: "فایل صوتی قابل‌خواندن نبود؛ ویس یا فایل صوتی دیگری را امتحان کن." };
      if (!r.ok) { last = `HTTP ${r.status} ${(await r.text().catch(() => "")).slice(0, 200)}`; continue; } // ۴۰۱/۴۰۲/۴۲۹/۵xx ⇒ کلید بعدی
      const j = (await r.json()) as {
        metadata?: { duration?: number };
        results?: { channels?: { alternatives?: { transcript?: string; paragraphs?: { transcript?: string } }[] }[]; utterances?: { start?: number; end?: number; transcript?: string; speaker?: number }[] };
      };
      const text = (j.results?.channels ?? []).map((c) => c.alternatives?.[0]?.transcript ?? "").filter(Boolean).join("\n").trim();
      const utterances: Utterance[] = (j.results?.utterances ?? [])
        .map((u) => ({ speaker: Number(u.speaker ?? 0), start: Number(u.start ?? 0), end: Number(u.end ?? 0), text: String(u.transcript ?? "").trim() }))
        .filter((u) => u.text);
      const paragraphs = (j.results?.channels ?? []).map((c) => c.alternatives?.[0]?.paragraphs?.transcript ?? "").filter(Boolean).join("\n\n").trim().replace(/\n{3,}/g, "\n\n");
      return text ? { ok: true, text, paragraphs: paragraphs || text, utterances, duration: Number(j.metadata?.duration ?? 0) } : { ok: false, error: "صدایی که قابل‌تشخیص باشد در فایل پیدا نشد؛ واضح‌تر بگو یا دوباره بفرست." };
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
      if (e instanceof Error && e.name === "TimeoutError") break; // کلید بعدی هم همین‌قدر طول می‌کشد؛ ۹ دقیقه‌ی دیگر منتظر نمان
    }
  }
  console.error("deepgram", last);
  return { ok: false, error: "تبدیل صدا به متن ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
}

/** ویس/فایل صوتی ← متن برای ورودی ارائه (با سقف روزانه‌ی خواندن فایل). خطاها پیام فارسی آماده برای کاربرند. */
export async function transcribeAudio(env: Env, bytes: ArrayBuffer, ext: string, userId: Uid): Promise<SttResult> {
  if (!keysOf(env).length) return { ok: false, error: "ورودی صوتی فعال نیست؛ موضوع را به‌صورت متن بفرست." };
  if (await hitLimit(env, `stt:${userId}:${today()}`, await ocrCap(env, userId), 172_800)) {
    return { ok: false, error: `سقف روزانه‌ی تبدیل صدا به متن تمام شد؛ فردا دوباره امتحان کن. ${OCR_CAP_NOTE}` };
  }
  const r = await deepgramListen(env, bytes, ext);
  return r.ok ? { ok: true, text: r.text } : r;
}
