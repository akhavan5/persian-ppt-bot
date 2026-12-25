/**
 * اجرای ابزارهای «ابزارها» در Workflow (فایل‌های بلند چند دقیقه طول می‌کشند و waitUntil فقط ~۳۰ ثانیه فرصت دارد):
 *   tool="stt": صدا به متن (Deepgram)  — ورودی: فایل صوتی
 *   tool="tts": متن به صدا (Gemini)    — ورودی: متن؛ خروجی: فایل MP3/WAV در FILES
 *   tool="pdf": چت با PDF (با کلید چرخشی) — ورودی: PDF + پرسش؛ خروجی: پاسخ متنی با ارجاع به صفحه‌ها
 *   tool="search": موتور جستجو (Exa) — ورودی: پرسش؛ خروجی: پاسخ متنی با منابع
 *   tool="gamma": پاورپوینت گاما — ورودی: موضوع و تعداد صفحه؛ خروجی: فایل PPTX (گام‌های جدا با sleep؛ چند دقیقه)
 * هم سایت/اپ/Mini App (src="web": نتیجه با GET /api/tools/job/<id> خوانده می‌شود)
 * و هم ربات‌ها (src="bot": نتیجه در همان چت فرستاده می‌شود) از همین کلاس استفاده می‌کنند.
 *
 * اعتبار قبل از ساخت Workflow کم شده (chargeToolRun)؛ اینجا اگر کار شکست بخورد یک پردازش برمی‌گردد.
 * گام «run» عمداً retries=0 دارد: تلاش دوباره‌ی خودکار می‌توانست دوبار هزینه‌ی سرویس بدهد.
 */
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { Env } from "./env";
import { alertToolError } from "./admin-alert";
import { editMessage, envFor, esc, sendAudio, sendDocument, sendMessage, sendPhoto } from "./telegram";
import { NonRetryableError } from "cloudflare:workflows";
import { type GammaEngine, GammaError, PPTX_MIME, createGammaDeck, createGammaImage, getGammaImage, type GammaImgOpts, downloadExport, exportGamma, getExport, getGeneration } from "./gamma";
import { notifyPlanCreditsOut } from "./plan-notify";
import { downloadWithRetry, type TgFileRef } from "./tg-file";
import { withStore } from "./store";
import { saveFile } from "./files";
import { fileNameWithSite } from "./deck-service";
import { OCR_MODES, XLSX_MIME, refundToolRun, runEdit, runImg, PDF_PRESETS, runOcr, runPdfChat, runPoster, runStt, runTts, runsNote, toolAudioKey, toolBlobKey, toolFileKey, type ImgOpts, type OcrMode, type OcrOpts, type Segment, type SttKind, type ToolOpts, type TtsOpts } from "./tools";
import type { CreditSource } from "./settings";
import { botPlatform, type Platform, type Uid } from "./settings";
import { runSearch, searchAsText, type SearchImage, type SearchSource } from "./search";
import { sendWebPush } from "./webpush";
import { notifyOtherChannels } from "./notify-done";

export interface ToolsParams {
  /** پیش‌فرض stt (برای کارهای قدیمی) */
  tool?: "stt" | "tts" | "ocr" | "img" | "pdf" | "search" | "gamma" | "gammaimg";
  src: "web" | "bot";
  uid: Uid;
  jobId: string;
  /** وضعیت کسر برای برگشت و متن «پردازش باقی‌مانده» */
  unlimited: boolean;
  /** این پردازش پولی بود (برای برگشت درست بعد از شکست) */
  creditSpent: boolean;
  runsLeft: number;
  // gamma
  gamma?: { text: string; pages: number; lang: "fa" | "en"; themeId?: string; engine?: GammaEngine };
  // gammaimg (خروجی مثل «عکس»: tool="img")
  gimg?: { text: string; o: GammaImgOpts };
  /** فقط gamma و gammaimg: اعتباری که کم شده تا در شکست برگردد */
  credit?: { source: CreditSource; day: string };
  // stt
  kind?: SttKind;
  lang?: string;
  /** گزینه‌های کاربر: زمان‌بندی، گوینده، خلاصه، واژگان */
  opts?: ToolOpts;
  /** پسوند صوتی (وب: از نوع محتوا؛ ربات: از نام/نوع فایل) */
  ext?: string;
  // tts
  tts?: { text: string; o: TtsOpts };
  // ocr
  ocr?: { mode: OcrMode; mime: string; o: OcrOpts };
  // pdf
  /** follow=true: پرسش بعدیِ نشست (PDF دوباره آپلود نمی‌شود) */
  pdf?: { q: string; follow?: boolean; url?: string };
  // search
  /** policy: پلتفرم دارای سیاست محتوایی برای درخواست‌های وب/Mini App (ربات از روی chatId تشخیص داده می‌شود) */
  search?: { q: string; follow?: boolean; policy?: Platform };
  // img
  img?: {
    /** پیش‌فرض gen: توضیح ← عکس؛ poster: قالب + متن فارسی؛ edit: ویرایش عکس ورودی */
    kind?: "gen" | "poster" | "edit";
    text?: string; o?: ImgOpts;
    poster?: { tpl: string; values: Record<string, string>; extra?: string };
    edit?: { preset: string; mime: string };
  };
  /** پلتفرم مبدأ (فقط وب/اپ): برای اعلان «آماده شد» به بقیه‌ی کانال‌ها؛ خالی = وب */
  plat?: Platform;
  // فقط ربات
  chatId?: number;
  waitId?: number;
  ref?: TgFileRef;
}

export type ToolsOut =
  | { ok: true; tool: "stt"; text: string; summary: string; segments: Segment[]; seconds: number; speakers: number; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "tts"; audio: { name: string; mime: string; bytes: number; seconds: number }; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "ocr"; mode: OcrMode; text: string; pages: number; table?: { headers: string[]; rows: string[][]; count: number; name: string; mime: string; bytes: number }; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "pdf"; question: string; answer: string; pages: number[]; turn: number; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "img"; prompt: string; file: { name: string; mime: string; bytes: number }; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "search"; question: string; answer: string; sources: SearchSource[]; images: SearchImage[]; turn: number; runsLeft: number; unlimited: boolean }
  | { ok: true; tool: "gamma"; title: string; pages: number; file: { name: string; mime: string; bytes: number }; runsLeft: number; unlimited: boolean }
  | { ok: false; error: string; blocked?: boolean };

/** متنی که در یک پیام جا می‌شود (سقف پیام تلگرام ۴۰۹۶ نویسه؛ HTML-escape هم کمی بزرگ‌ترش می‌کند) */
const INLINE_MAX = 3000;
const GENERIC = "پردازش ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.";
const NOT_CHARGED = "پردازشی از اعتبارت کم نشد";

const fa = (n: number) => n.toLocaleString("fa-IR");
const srtTime = (x: number) => {
  const ms = Math.round(x * 1000), h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(ms % 1000, 3)}`;
};
const toSrt = (segs: Segment[]) => segs.map((g, i) => `${i + 1}\n${srtTime(g.s)} --> ${srtTime(Math.max(g.e, g.s + 0.5))}\n${g.t}\n`).join("\n");
function durationFa(sec: number): string {
  if (sec < 1) return "";
  const m = Math.floor(sec / 60), s = sec % 60;
  return m ? `${fa(m)} دقیقه${s ? ` و ${fa(s)} ثانیه` : ""}` : `${fa(s)} ثانیه`;
}

const gammaTitle = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 60) || "پاورپوینت گاما";
const gammaErr = (e: unknown): string => {
  if (e instanceof GammaError) {
    if (e.status === 401) return "کلید Gamma نامعتبر است (۴۰۱).";
    if (e.noCredits) return "کردیت Gamma کافی نیست.";
    if (e.status === 429) return "سقف هم‌زمانی Gamma (۴۲۹).";
    return e.message;
  }
  return String(e instanceof Error ? e.message : e);
};

/** تا ۳ عکس مرتبط با جستجو در چت (بهترین تلاش: عکس خراب/بزرگ رد می‌شود و پاسخ متنی سر جایش است) */
async function sendSearchImages(env: Env, chatId: number, images: SearchImage[]): Promise<void> {
  let sent = 0;
  for (const im of images) {
    if (sent >= 3) break;
    try {
      const r = await fetch(im.thumb, { headers: { "user-agent": "persian-ppt-bot/1.0 (+https://pptsaz.ir)" }, signal: AbortSignal.timeout(10_000) });
      const mime = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      const len = Number(r.headers.get("content-length") ?? 0);
      if (!r.ok || !/^image\/(jpeg|png)$/.test(mime) || len > 5 * 1024 * 1024) { await r.body?.cancel().catch(() => {}); continue; }
      const data = new Uint8Array(await r.arrayBuffer());
      if (!data.length || data.length > 5 * 1024 * 1024) continue;
      await sendPhoto(env, chatId, data, `search-${sent + 1}.${mime === "image/png" ? "png" : "jpg"}`, `🖼 ${im.title}`.slice(0, 200), mime);
      sent++;
    } catch (e) { console.error("search image send", e instanceof Error ? e.message.slice(0, 160) : e); }
  }
}

export class ToolsWorkflow extends WorkflowEntrypoint<Env, ToolsParams> {
  constructor(ctx: ExecutionContext, env: Env) { super(ctx, withStore(env)); }

  async run(event: WorkflowEvent<ToolsParams>, step: WorkflowStep): Promise<ToolsOut> {
    const p = event.payload;
    const tool = p.tool ?? "stt";
    const env = p.src === "bot" && p.chatId ? envFor(this.env, p.chatId) : this.env; // پلتفرم بله/سروش/… از روی چت

    let out: ToolsOut;
    let alerted = false; // خطای پرتاب‌شده همان‌جا اعلام شده؛ شکستِ برگشتی ({ok:false}) در بلوک بعد
    try {
      out = tool === "gamma" ? await this.runGammaJob(p, step) : tool === "gammaimg" ? await this.runGammaImageJob(p, step) : await step.do("run", { retries: { limit: 0, delay: "1 second" }, timeout: "12 minutes" }, async (): Promise<ToolsOut> => {
        if (tool === "tts") return await this.runTtsJob(p);
        if (tool === "search") return await this.runSearchJob(p);
        if (tool === "img" && p.img?.kind !== "edit") return await this.runImgJob(p);
        if (tool === "pdf" && (p.pdf?.follow || p.pdf?.url)) return await this.runPdfJob(p, null); // پرسش بعدی یا لینک: فایلی لازم نیست
        let bytes: ArrayBuffer | null = null;
        if (p.src === "web") {
          bytes = (await this.env.FILES.get(toolBlobKey(String(p.uid), p.jobId), "arrayBuffer")) as ArrayBuffer | null;
          if (!bytes) return { ok: false, error: "فایل منقضی شد؛ دوباره آپلودش کن." };
        } else {
          if (!p.ref) return { ok: false, error: GENERIC };
          const dl = await downloadWithRetry(env, p.ref);
          if (!dl.ok) return { ok: false, error: dl.error };
          bytes = dl.bytes;
        }
        if (tool === "pdf") return await this.runPdfJob(p, bytes);
        if (tool === "ocr") return await this.runOcrJob(p, bytes);
        if (tool === "img") return await this.runEditJob(p, bytes);
        const r = await runStt(this.env, bytes, p.ext ?? "", p.kind ?? "stt", p.lang ?? "fa", p.opts ?? {});
        return r.ok ? { ok: true, tool: "stt", text: r.text, summary: r.summary, segments: r.segments, seconds: r.seconds, speakers: r.speakers, runsLeft: p.runsLeft, unlimited: p.unlimited } : r;
      });
    } catch (e) {
      console.error("tools workflow", e instanceof Error ? e.message.slice(0, 300) : e);
      out = { ok: false, error: tool === "gamma" ? "ساخت پاورپوینت ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." : tool === "gammaimg" ? "ساخت تصویر ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." : GENERIC };
      alerted = true;
      await step.do("alert-admin", () => alertToolError(this.env, tool, { user: String(p.uid), detail: `${tool} ${p.kind ?? p.ocr?.mode ?? p.img?.kind ?? ""} ${p.ext ?? p.ocr?.mime ?? ""}`, reason: e })).catch(() => {});
    }

    if (!out.ok) {
      if (!alerted && !out.blocked) { const failed = out; await step.do("alert-fail", () => alertToolError(this.env, tool, { user: String(p.uid), detail: `${tool} ${p.kind ?? p.ocr?.mode ?? p.img?.kind ?? ""} ${p.ext ?? p.ocr?.mime ?? ""}`, reason: failed.error })).catch(() => {}); }
      // پردازش برمی‌گردد (گام جدا ⇒ در بازپخش Workflow دوباره اجرا نمی‌شود)
      await step.do("refund", async () => { await refundToolRun(this.env, p.uid, { unlimited: p.unlimited, creditSpent: p.creditSpent, tool, ...(p.credit ? { credit: p.credit } : {}) }); return true; }).catch((e) => { console.error("refund tool", e); return alertToolError(this.env, tool, { user: String(p.uid), detail: "refund", reason: e }); });
      const back = p.credit ? "اعتبارت برگشت" : NOT_CHARGED; // گامای ۴+ صفحه اعتبار مستقیم دارد؛ بقیه پردازشی
      if (!out.error.includes(back)) out = { ok: false, error: `${out.error} ${back}.` };
    }

    // خروجی همه‌ی ابزارهای پولی (متن، صدا، عکس، جدول) در «فایل‌ها» هم ذخیره می‌شود (۲۴ ساعت)؛ قبل از تحویل چون تحویل ربات فایل موقت را پاک می‌کند
    let savedId: string | null = null;
    if (out.ok) {
      const done = out;
      savedId = await step.do("save-file", { retries: { limit: 1, delay: "2 seconds" }, timeout: "2 minutes" }, async () => await this.saveOutput(p, done))
        .catch((e) => { console.error("tool save file", e instanceof Error ? e.message.slice(0, 200) : e); return alertToolError(this.env, tool, { user: String(p.uid), detail: "save-file", reason: e }).then(() => null); });
    }

    if (p.src === "bot" && p.chatId) await step.do("deliver", { retries: { limit: 1, delay: "3 seconds" }, timeout: "3 minutes" }, async () => { await this.deliver(env, p, out); return true; }).catch((e) => { console.error("tool deliver", e); return alertToolError(this.env, tool, { user: String(p.uid), detail: "deliver", reason: e }); });
    if (out.ok && p.credit?.source === "plan") await step.do("plan-credits-out", () => notifyPlanCreditsOut(this.env, p.uid)).catch((e) => console.error("plan-credits-out", String(e).slice(0, 200)));
    // اعلان «آماده شد» به همه‌ی کانال‌های کاربر (مثل ارائه و همراه‌ها)؛ بعد از تحویل، بدون تلاش مجدد و بی‌اثر روی اعتبار و نتیجه
    if (out.ok) {
      const done = out;
      const label = this.doneLabel(p, done);
      const saved = !!savedId;
      const note = saved ? "نتیجه در تب «فایل‌ها» ذخیره شد؛ ۲۴ ساعت نگه داشته می‌شود." : "نتیجه آماده است؛ برای دیدنش اپ را باز کن.";
      const plat = p.plat ?? "web";
      const appOrigin = plat === "bazaar" || plat === "myket" || plat === "app" || plat === "ios";
      // اعلان مرورگر (PWA): کاربر وب که تب را بسته خبردار می‌شود؛ اگر تب باز و دیده‌شدنی باشد سرویس‌ورکر نشانش نمی‌دهد (sw.js)
      if (p.src === "web" && !appOrigin && typeof p.uid === "string") {
        await step.do("notify-webpush", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => {
          await sendWebPush(this.env, p.uid as string, { title: `${label} آماده شد ✅`, body: note, url: "/", tag: "tool-done" });
        }).catch((e) => console.error("notify-webpush", String(e).slice(0, 200)));
      }
      await step.do("notify-others", { retries: { limit: 0, delay: "1 second" }, timeout: "60 seconds" }, async () => {
        await notifyOtherChannels(this.env, p.uid, {
          title: `${label} آماده شد ✅`,
          body: note,
          html: `✅ ${esc(label)} آماده شد.\n${esc(note)}`,
          tag: "tool-done", fileId: savedId ?? undefined,
          web: p.src === "web", viaMiniApp: false, plat,
          originChat: p.src === "bot" ? p.chatId ?? null : null,
          keepApp: true, // اپ اندروید خودش در تب ابزارها منتظر نتیجه نیست؛ اگر بسته یا در پس‌زمینه باشد اعلان FCM لازم دارد (اپِ جلوی‌چشم آن را نشان نمی‌دهد)
        });
      }).catch((e) => console.error("notify-others", String(e).slice(0, 200)));
    }
    if (p.src === "web" && (tool === "stt" || tool === "ocr" || (tool === "pdf" && !p.pdf?.follow && !p.pdf?.url) || (tool === "img" && p.img?.kind === "edit"))) await step.do("cleanup", async () => { await this.env.FILES.delete(toolBlobKey(String(p.uid), p.jobId)).catch(() => {}); return true; });
    return out;
  }

  /** ذخیره‌ی خروجی در فهرست «فایل‌ها»؛ شناسه ثابت است (شناسه‌ی کار + پسوند نوع) پس تکرار گام فایل دوباره نمی‌سازد.
   *  صدا با پسوند -audio (اپ‌ها آن را فایل صوتی می‌شناسند و پخش می‌کنند)، عکس با پسوند تصویر (مثل پوستر)، متن و جدول با txt/xlsx. */
  private async saveOutput(p: ToolsParams, out: Extract<ToolsOut, { ok: true }>): Promise<string | null> {
    const base = p.jobId.replace(/[^\w-]/g, "x");
    const short = (s: string, n = 60) => s.replace(/\s+/g, " ").trim().slice(0, n);
    const put = async (suffix: string, bytes: Uint8Array, ext: string, part: string, title: string): Promise<string | null> => {
      const id = `${base}-${suffix}`;
      const ok = await saveFile(this.env, p.uid, id, bytes, fileNameWithSite(this.env, title, ext, part), title, 0);
      if (!ok) console.error("tool output not saved (too large?)", out.tool);
      return ok ? id : null;
    };
    const txt = (s: string) => new TextEncoder().encode("\uFEFF" + s); // BOM: ویندوز/نوت‌پد فارسی را درست بخواند

    if (out.tool === "gamma") {
      const bytes = (await this.env.FILES.get(toolFileKey(String(p.uid), p.jobId), "arrayBuffer")) as ArrayBuffer | null;
      // پسوند شناسه «-gamma»: ارائه‌ی اصلی نیست، ولی .pptx است و در «فایل‌ها» مثل بقیه دانلود می‌شود
      return bytes ? await put("gamma", new Uint8Array(bytes), "pptx", "گاما", out.title) : null;
    }
    if (out.tool === "tts") {
      const bytes = (await this.env.FILES.get(toolAudioKey(String(p.uid), p.jobId), "arrayBuffer")) as ArrayBuffer | null;
      if (!bytes) return null;
      return await put("audio", new Uint8Array(bytes), out.audio.name.endsWith(".wav") ? "wav" : "mp3", "صدا", short(p.tts?.text ?? "") || "متن به صدا");
    } else if (out.tool === "img") {
      const bytes = (await this.env.FILES.get(toolFileKey(String(p.uid), p.jobId), "arrayBuffer")) as ArrayBuffer | null;
      if (!bytes) return null;
      const ext = /\.(png|jpe?g|webp)$/i.exec(out.file.name)?.[1]?.toLowerCase().replace("jpeg", "jpg") ?? "png";
      const title = p.img?.kind === "poster" ? short(Object.values(p.img.poster?.values ?? {}).find((v) => v?.trim()) ?? "") || "پوستر" : short(p.gimg?.text ?? p.img?.text ?? "") || (p.img?.kind === "edit" ? "ویرایش عکس" : "عکس هوش مصنوعی");
      return await put("image", new Uint8Array(bytes), ext, "عکس", title);
    } else if (out.tool === "pdf") {
      const refs = out.pages.length ? `\n\nصفحه‌های مرتبط: ${out.pages.map((n) => n.toLocaleString("fa-IR")).join("، ")}` : "";
      return out.answer.trim() ? await put("pdf", txt(`پرسش: ${out.question}\n\n${out.answer}${refs}`), "txt", "پاسخ PDF", short(out.question, 50) || "چت با PDF") : null;
    } else if (out.tool === "search") {
      return await put("search", txt(searchAsText(out)), "txt", "جستجو", short(out.question, 50) || "جستجو");
    } else if (out.tool === "ocr") {
      if (out.table) {
        const bytes = (await this.env.FILES.get(toolFileKey(String(p.uid), p.jobId), "arrayBuffer")) as ArrayBuffer | null;
        return bytes ? await put("table", new Uint8Array(bytes), "xlsx", "جدول", short(out.table.headers.join(" ")) || "جدول از عکس") : null;
      }
      return out.text.trim() ? await put("ocr", txt(out.text), "txt", "متن", short(out.text, 50) || "متن OCR") : null;
    } else if (out.tool === "stt") {
      if (!out.text.trim()) return null;
      const body = out.summary ? `${out.text}\n\n— خلاصه‌ی هوشمند —\n${out.summary}` : out.text;
      return await put("stt", txt(body), "txt", p.kind === "meeting" ? "جلسه" : "متن صدا", short(out.text, 50) || "متن صدا");
    }
    return null;
  }

  /** برچسب خروجی برای اعلان «آماده شد» */
  private doneLabel(p: ToolsParams, out: Extract<ToolsOut, { ok: true }>): string {
    if (out.tool === "gamma") return "📊 پاورپوینت گاما";
    if (out.tool === "tts") return "🗣 صدا";
    if (out.tool === "img" && p.gimg) return "🖌 تصویر گاما";
    if (out.tool === "img") return p.img?.kind === "poster" ? "🖼 پوستر" : p.img?.kind === "edit" ? "✏️ ویرایش عکس" : "🎨 عکس";
    if (out.tool === "pdf") return "📄 پاسخ PDF";
    if (out.tool === "search") return "🔎 نتیجه‌ی جستجو";
    if (out.tool === "ocr") return out.table ? "📊 جدول اکسل" : "📷 متن عکس";
    return p.kind === "meeting" ? "👥 پیاده‌سازی جلسه" : "🎙 متن صدا";
  }

  /** متن ← تصویر با Gamma. ساخت در گام بدون تکرار؛ انتظار با step.sleep. */
  private async runGammaImageJob(p: ToolsParams, step: WorkflowStep): Promise<ToolsOut> {
    if (!p.gimg) return { ok: false, error: GENERIC };
    const g = p.gimg;
    const once = { retries: { limit: 0, delay: "1 second" }, timeout: "2 minutes" } as const;
    try {
      const made = await step.do("gimg-create", once, async () => await createGammaImage(this.env, g.text, g.o));
      let url = "";
      for (let i = 0; i < 120 && !url; i++) {
        await step.sleep(`gimg-wait-${i}`, "5 seconds");
        const s = await step.do(`gimg-status-${i}`, { retries: { limit: 2, delay: "5 seconds" }, timeout: "1 minute" }, async () => await getGammaImage(this.env, made.key, made.generationId));
        if (s.state === "failed") throw new NonRetryableError(s.error ?? "ساخت ناموفق بود");
        if (s.state === "completed") {
          if (!s.url) throw new NonRetryableError("Gamma آدرس تصویر را نداد");
          url = s.url;
        }
      }
      if (!url) throw new Error("مهلت ساخت تصویر Gamma تمام شد");
      return await step.do("gimg-download", { retries: { limit: 2, delay: "5 seconds" }, timeout: "3 minutes" }, async (): Promise<ToolsOut> => {
        const bytes = await downloadExport(this.env, url, 10 * 1024 * 1024);
        const kind = bytes[0] === 0xff && bytes[1] === 0xd8 ? { ext: "jpg", mime: "image/jpeg" } : bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 ? { ext: "webp", mime: "image/webp" } : bytes[0] === 0x89 && bytes[1] === 0x50 ? { ext: "png", mime: "image/png" } : null;
        if (!kind) throw new NonRetryableError("فایل دریافتی از Gamma تصویر نیست");
        await this.env.FILES.put(toolFileKey(String(p.uid), p.jobId), bytes, { expirationTtl: 3600 });
        return { ok: true, tool: "img", prompt: g.text, file: { name: `image.${kind.ext}`, mime: kind.mime, bytes: bytes.length }, runsLeft: p.runsLeft, unlimited: p.unlimited };
      });
    } catch (e) {
      console.error("gamma image", e instanceof Error ? e.message.slice(0, 300) : e);
      await step.do("gimg-alert", () => alertToolError(this.env, "gammaimg", { user: String(p.uid), detail: `${g.o.kind} ${g.o.style} ${g.o.size}`, reason: gammaErr(e) })).catch(() => {});
      return { ok: false, error: "ساخت تصویر ناموفق بود؛ چند لحظه بعد دوباره امتحان کن.", blocked: true }; // هشدار مدیر همین‌جا رفت
    }
  }

  /** موضوع ← PPTX با Gamma. ساخت در گام بدون تکرار است (تکرار = کردیت Gamma دوباره)؛ انتظار با step.sleep. */
  private async runGammaJob(p: ToolsParams, step: WorkflowStep): Promise<ToolsOut> {
    if (!p.gamma) return { ok: false, error: GENERIC };
    const g = p.gamma;
    const once = { retries: { limit: 0, delay: "1 second" }, timeout: "1 minute" } as const;
    const poll = { retries: { limit: 2, delay: "5 seconds" }, timeout: "30 seconds" } as const;
    const fatal = (e: unknown): never => { if (e instanceof GammaError && e.retryable) throw e; throw new NonRetryableError(gammaErr(e)); };
    const gen = await step.do("gamma-create", once, async () => {
      try { const c = await createGammaDeck(this.env, g); return { id: c.generationId, key: c.key }; }
      catch (e) { throw new NonRetryableError(gammaErr(e)); }
    });
    let gammaId: string | undefined, exportUrl: string | undefined, done = false;
    const rounds = g.engine === "g5" ? 160 : 80; // ≈ ۱۱ دقیقه؛ Gamma 5 تا ۲۰ دقیقه طول می‌کشد (≈ ۲۲)
    for (let i = 0; i < rounds && !done; i++) {
      await step.sleep(`gamma-wait-${i}`, "8 seconds");
      const st = await step.do(`gamma-poll-${i}`, poll, async () => {
        try { const s = await getGeneration(this.env, gen.key, gen.id, g.engine); return { state: s.state, gammaId: s.gammaId ?? "", exportUrl: s.exportUrl ?? "", error: s.error ?? "" }; }
        catch (e) { return fatal(e); }
      });
      if (st.state === "failed") throw new NonRetryableError(`Gamma: ${st.error}`);
      done = st.state === "completed";
      gammaId = st.gammaId || undefined;
      exportUrl = st.exportUrl || undefined;
    }
    if (!done) return { ok: false, error: "ساخت بیش از حد طول کشید؛ دوباره امتحان کن." };
    if (!exportUrl && gammaId) {
      const ex = await step.do("gamma-export", once, async () => {
        try { const r = await exportGamma(this.env, gen.key, gammaId!, "pptx"); return { id: r.exportId ?? "", url: r.exportUrl ?? "" }; }
        catch (e) { throw new NonRetryableError(gammaErr(e)); }
      });
      exportUrl = ex.url || undefined;
      for (let i = 0; i < 15 && !exportUrl && ex.id; i++) {
        await step.sleep(`gamma-ex-wait-${i}`, "5 seconds");
        const r = await step.do(`gamma-ex-poll-${i}`, poll, async () => { const x = await getExport(this.env, gen.key, ex.id); return { state: x.state, url: x.exportUrl ?? "" }; });
        if (r.state === "failed") break;
        exportUrl = r.url || undefined;
      }
    }
    if (!exportUrl) return { ok: false, error: "فایل PowerPoint آماده نشد؛ دوباره امتحان کن." };
    const url = exportUrl;
    const bytes = await step.do("gamma-download", { retries: { limit: 1, delay: "5 seconds" }, timeout: "3 minutes" }, async () => {
      const data = await downloadExport(this.env, url);
      if (!(data[0] === 0x50 && data[1] === 0x4b)) throw new NonRetryableError("قالب فایل خروجی Gamma ناشناخته است");
      await this.env.FILES.put(toolFileKey(String(p.uid), p.jobId), data, { expirationTtl: 3600 });
      return data.byteLength;
    });
    return { ok: true, tool: "gamma", title: gammaTitle(g.text), pages: g.pages, file: { name: "presentation.pptx", mime: PPTX_MIME, bytes }, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** متن ← صدا؛ فایل در FILES می‌ماند (وب: GET /api/tools/audio/<id>؛ ربات: در گام تحویل خوانده و فرستاده می‌شود) */
  private async runTtsJob(p: ToolsParams): Promise<ToolsOut> {
    if (!p.tts) return { ok: false, error: GENERIC };
    const r = await runTts(this.env, p.tts.text, p.tts.o);
    if (!r.ok) return r;
    await this.env.FILES.put(toolAudioKey(String(p.uid), p.jobId), r.bytes, { expirationTtl: 3600 });
    return { ok: true, tool: "tts", audio: { name: `speech.${r.ext}`, mime: r.mime, bytes: r.bytes.length, seconds: r.seconds }, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** توضیح ← عکس؛ فایل در FILES می‌ماند (وب: GET /api/tools/file/<id>؛ ربات: در گام تحویل خوانده و فرستاده می‌شود) */
  private async runImgJob(p: ToolsParams): Promise<ToolsOut> {
    if (!p.img) return { ok: false, error: GENERIC };
    const r = p.img.kind === "poster" && p.img.poster
      ? await runPoster(this.env, p.img.poster.tpl, p.img.poster.values, p.img.poster.extra ?? "")
      : await runImg(this.env, p.img.text ?? "", p.img.o ?? { style: "auto", aspect: "1:1", enhance: true });
    if (!r.ok) return r;
    await this.env.FILES.put(toolFileKey(String(p.uid), p.jobId), r.bytes, { expirationTtl: 3600 });
    return { ok: true, tool: "img", prompt: r.prompt, file: { name: `image.${r.ext}`, mime: r.mime, bytes: r.bytes.length }, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** ویرایش عکس: بایت‌های ورودی از KV (وب) یا دانلود پیام‌رسان (ربات) */
  private async runEditJob(p: ToolsParams, bytes: ArrayBuffer): Promise<ToolsOut> {
    if (!p.img?.edit) return { ok: false, error: GENERIC };
    const r = await runEdit(this.env, bytes, p.img.edit.mime, p.img.edit.preset, p.img.text ?? "");
    if (!r.ok) return r;
    await this.env.FILES.put(toolFileKey(String(p.uid), p.jobId), r.bytes, { expirationTtl: 3600 });
    return { ok: true, tool: "img", prompt: r.prompt, file: { name: `image.${r.ext}`, mime: r.mime, bytes: r.bytes.length }, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** PDF + پرسش ← پاسخ (سرویس PDF)؛ فقط متن است و فایل موقتی ندارد */
  private async runPdfJob(p: ToolsParams, bytes: ArrayBuffer | null): Promise<ToolsOut> {
    if (!p.pdf) return { ok: false, error: GENERIC };
    const r = await runPdfChat(this.env, p.uid, bytes, p.pdf.q, p.pdf.url);
    if (!r.ok) return r;
    return { ok: true, tool: "pdf", question: r.question, answer: r.answer, pages: r.pages, turn: r.turn, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** پرسش ← پاسخ و منابع (search.ts) */
  private async runSearchJob(p: ToolsParams): Promise<ToolsOut> {
    if (!p.search) return { ok: false, error: GENERIC };
    const policyPlat = p.src === "bot" && p.chatId ? botPlatform(p.chatId) : p.search.policy;
    const r = await runSearch(this.env, p.uid, p.search.q, { follow: p.search.follow, policyPlat });
    if (!r.ok) return r;
    return { ok: true, tool: "search", question: r.question, answer: r.answer, sources: r.sources, images: r.images, turn: r.turn, runsLeft: p.runsLeft, unlimited: p.unlimited };
  }

  /** عکس/PDF ← متن یا جدول؛ xlsx جدول در FILES می‌ماند (وب: GET /api/tools/file/<id>؛ ربات: در گام تحویل خوانده و فرستاده می‌شود) */
  private async runOcrJob(p: ToolsParams, bytes: ArrayBuffer): Promise<ToolsOut> {
    if (!p.ocr) return { ok: false, error: GENERIC };
    const r = await runOcr(this.env, bytes, p.ocr.mime, p.ocr.mode, p.ocr.o);
    if (!r.ok) return r;
    if (!r.table) return { ok: true, tool: "ocr", mode: r.mode, text: r.text, pages: r.pages, runsLeft: p.runsLeft, unlimited: p.unlimited };
    await this.env.FILES.put(toolFileKey(String(p.uid), p.jobId), r.table.xlsx, { expirationTtl: 3600 });
    return { ok: true, tool: "ocr", mode: r.mode, text: r.text, pages: r.pages, runsLeft: p.runsLeft, unlimited: p.unlimited,
      table: { headers: r.table.headers, rows: r.table.rows, count: r.table.count, name: "table.xlsx", mime: XLSX_MIME, bytes: r.table.xlsx.length } };
  }

  /** تحویل در چت ربات */
  private async deliver(env: Env, p: ToolsParams, out: ToolsOut): Promise<void> {
    const chatId = p.chatId!;
    const markup = { reply_markup: { inline_keyboard: [[{ text: "🛠 ابزارها", callback_data: "h:tools" }, { text: "🏠 منوی اصلی", callback_data: "h:menu" }]] } };
    const edit = (text: string) => p.waitId ? editMessage(env, chatId, p.waitId, text, markup).catch(() => sendMessage(env, chatId, text, markup)) : sendMessage(env, chatId, text, markup);
    if (!out.ok) { await edit(`⚠️ ${esc(out.error)}`); return; }
    const note = runsNote(out);

    if (out.tool === "gamma") {
      const key = toolFileKey(String(p.uid), p.jobId);
      const bytes = (await this.env.FILES.get(key, "arrayBuffer")) as ArrayBuffer | null;
      if (!bytes) { await edit("⚠️ فایل ارائه پیدا نشد؛ از تب «فایل‌ها» در اپ یا سایت بردار."); return; }
      try {
        await sendDocument(env, chatId, new Uint8Array(bytes), out.file.name, `📊 <b>${esc(out.title)}</b>\nپاورپوینت گاما${p.credit ? "" : `\n${note}`}`, { mime: out.file.mime, reply_markup: markup.reply_markup });
        await edit("✅ پاورپوینت آماده شد و بالا فرستاده شد.");
      } catch (e) {
        console.error("gamma send", e instanceof Error ? e.message.slice(0, 200) : e);
        await edit("⚠️ ارسال فایل در این پیام‌رسان ممکن نشد؛ آن را از تب «فایل‌ها» در اپ یا سایت دانلود کن.");
      }
      await this.env.FILES.delete(key).catch(() => {});
      return;
    }

    if (out.tool === "tts") {
      const key = toolAudioKey(String(p.uid), p.jobId);
      const bytes = (await this.env.FILES.get(key, "arrayBuffer")) as ArrayBuffer | null;
      if (!bytes) { await edit("⚠️ فایل صدا پیدا نشد؛ دوباره امتحان کن."); return; }
      const dur = durationFa(out.audio.seconds);
      try {
        await sendAudio(env, chatId, new Uint8Array(bytes), out.audio.name, `🗣 صدای ساخته‌شده${dur ? ` (${dur})` : ""}`, { mime: out.audio.mime, title: "متن به صدا", duration: out.audio.seconds || undefined, reply_markup: markup.reply_markup });
        await edit(`✅ صدا آماده شد و بالا فرستاده شد.${note ? `\n\n${note}` : ""}`);
      } catch (e) {
        console.error("tts send", e instanceof Error ? e.message.slice(0, 200) : e);
        await edit("⚠️ ارسال فایل صدا در این پیام‌رسان ممکن نشد؛ از «اپ» یا سایت استفاده کن. پردازش حساب شد؛ برای برگشت با پشتیبانی تماس بگیر.");
      }
      await this.env.FILES.delete(key).catch(() => {});
      return;
    }

    if (out.tool === "img") {
      const key = toolFileKey(String(p.uid), p.jobId);
      const bytes = (await this.env.FILES.get(key, "arrayBuffer")) as ArrayBuffer | null;
      if (!bytes) { await edit("⚠️ فایل عکس پیدا نشد؛ دوباره امتحان کن."); return; }
      try {
        await sendPhoto(env, chatId, new Uint8Array(bytes), out.file.name, p.gimg ? "🖌 تصویر گاما" : "🎨 عکس ساخته‌شده", out.file.mime);
        await edit(p.gimg ? "✅ تصویر آماده شد و بالا فرستاده شد." : `✅ عکس آماده شد و بالا فرستاده شد.\n\n🧠 پرامپت نهایی: <i>${esc(out.prompt.slice(0, 500))}</i>${note ? `\n\n${note}` : ""}`.slice(0, 4000));
      } catch (e) {
        console.error("img send", e instanceof Error ? e.message.slice(0, 200) : e);
        await edit("⚠️ ارسال عکس در این پیام‌رسان ممکن نشد؛ از «اپ» یا سایت استفاده کن.");
      }
      await this.env.FILES.delete(key).catch(() => {});
      return;
    }

    if (out.tool === "pdf") {
      // زیر هر پاسخ: دکمه‌های آماده‌ی پرسش (۲ تا در هر ردیف) + پایان و پاک‌کردن PDF
      const pdfRows: { text: string; callback_data: string }[][] = [];
      for (let i = 0; i < PDF_PRESETS.length; i += 2) pdfRows.push(PDF_PRESETS.slice(i, i + 2).map((x) => ({ text: x.title, callback_data: `tl:pq:${x.id}` })));
      pdfRows.push([{ text: "🗑 پایان و پاک‌کردن PDF", callback_data: "tl:pdfend" }], [{ text: "🛠 ابزارها", callback_data: "h:tools" }, { text: "🏠 منوی اصلی", callback_data: "h:menu" }]);
      const pdfMarkup = { reply_markup: { inline_keyboard: pdfRows } };
      const editK = (text: string) => p.waitId ? editMessage(env, chatId, p.waitId, text, pdfMarkup).catch(() => sendMessage(env, chatId, text, pdfMarkup)) : sendMessage(env, chatId, text, pdfMarkup);
      const refs = out.pages.length ? `\n\n📑 صفحه‌های مرتبط: ${out.pages.slice(0, 12).map(fa).join("، ")}` : "";
      const head = `📄 <b>چت با PDF</b>${out.turn > 1 ? ` · پرسش ${fa(out.turn)}` : ""}\n❓ <i>${esc(out.question.slice(0, 200))}</i>`;
      const hint = "\n\n💬 پرسش بعدی را بنویس یا یکی از دکمه‌های زیر را بزن (بدون آپلود دوباره؛ تا ۱ ساعت).";
      if (out.answer.length <= INLINE_MAX) { await editK(`${head}\n\n${esc(out.answer)}${refs}${hint}${note ? `\n\n${note}` : ""}`.slice(0, 4000)); return; }
      await editK(`✅ ${head}\nپاسخ بلند است؛ فایلش را پایین فرستادم.${refs}${hint}${note ? `\n\n${note}` : ""}`.slice(0, 4000));
      try { await sendDocument(env, chatId, new TextEncoder().encode("\uFEFF" + out.answer), "answer.txt", "📝 پاسخ کامل", pdfMarkup); }
      catch (e) { console.error("pdf doc send", e instanceof Error ? e.message.slice(0, 200) : e); await sendMessage(env, chatId, esc(out.answer.slice(0, 3800)) + "\n\n… (برای پاسخ کامل از «اپ» یا سایت استفاده کن)"); }
      return;
    }

    if (out.tool === "search") {
      const searchMarkup = { reply_markup: { inline_keyboard: [[{ text: "⏹ خروج از جستجو", callback_data: "tl:off" }], [{ text: "🛠 ابزارها", callback_data: "h:tools" }, { text: "🏠 منوی اصلی", callback_data: "h:menu" }]] } };
      const editS = (text: string) => p.waitId ? editMessage(env, chatId, p.waitId, text, searchMarkup).catch(() => sendMessage(env, chatId, text, searchMarkup)) : sendMessage(env, chatId, text, searchMarkup);
      const head = `🔎 <b>موتور جستجو</b>\n❓ <i>${esc(out.question.slice(0, 200))}</i>`;
      const hint = "\n\n💬 پرسش بعدی را بنویس (تا ۱۰ دقیقه).";
      // منابع تا جایی که در سقف پیام جا شود (تگ HTML نباید وسط بریده شود)
      let refs = "";
      const short = out.answer.length <= INLINE_MAX;
      const body = short ? esc(out.answer) : esc(out.answer.slice(0, 2500)) + "…";
      for (const [i, s] of out.sources.slice(0, 6).entries()) {
        const line = `\n${fa(i + 1)}. <a href="${esc(s.url).replace(/"/g, "&quot;")}">${esc(s.title.slice(0, 70))}</a>`;
        if (head.length + body.length + refs.length + line.length + hint.length > 3900) break;
        refs += line;
      }
      await editS(`${head}\n\n${body}${refs ? `\n\n📚 <b>منابع</b>${refs}` : ""}${hint}`);
      if (!short) {
        try { await sendDocument(env, chatId, new TextEncoder().encode("\uFEFF" + searchAsText(out)), "search.txt", "📝 پاسخ کامل", searchMarkup); }
        catch (e) { console.error("search doc send", e instanceof Error ? e.message.slice(0, 200) : e); await sendMessage(env, chatId, "… " + esc(out.answer.slice(2500, 6000))); }
      }
      await sendSearchImages(env, chatId, out.images ?? []);
      return;
    }

    if (out.tool === "ocr") {
      const pages = out.pages > 1 ? ` (${fa(out.pages)} صفحه)` : "";
      if (out.table) {
        const head = `📊 <b>جدول → اکسل</b>${pages}\n${fa(out.table.count)} سطر، ${fa(out.table.headers.length)} ستون`;
        const prev = [out.table.headers, ...out.table.rows.slice(0, 8)].map((r) => esc(r.join(" | "))).join("\n");
        try {
          const key = toolFileKey(String(p.uid), p.jobId);
          const bytes = (await this.env.FILES.get(key, "arrayBuffer")) as ArrayBuffer | null;
          if (!bytes) throw new Error("xlsx missing");
          await edit(`✅ ${head}\n\n${prev}${out.table.count > 8 ? "\n…" : ""}${note ? `\n\n${note}` : ""}`.slice(0, 4000));
          await sendDocument(env, chatId, new Uint8Array(bytes), "table.xlsx", "📊 فایل اکسل (راست‌به‌چپ)", { mime: XLSX_MIME });
          await this.env.FILES.delete(key).catch(() => {});
        } catch (e) { // ایتا: ارسال فایل ممکن نیست؛ پیش‌نمایش جدول می‌ماند
          console.error("ocr xlsx send", e instanceof Error ? e.message.slice(0, 200) : e);
          await sendMessage(env, chatId, "⚠️ ارسال فایل اکسل در این پیام‌رسان ممکن نشد؛ از «اپ» یا سایت استفاده کن (جدول بالا پیش‌نمایش است).");
        }
        return;
      }
      const head = `📷 <b>${esc(OCR_MODES[out.mode])}</b>${pages}`;
      if (out.text.length <= INLINE_MAX) { await edit(`${head}\n\n${esc(out.text)}${note ? `\n\n${note}` : ""}`.slice(0, 4000)); return; }
      await edit(`✅ ${head}\nمتن بلند است؛ فایلش را پایین فرستادم.${note ? `\n\n${note}` : ""}`);
      try { await sendDocument(env, chatId, new TextEncoder().encode("\uFEFF" + out.text), "ocr.txt", "📝 متن کامل", markup); }
      catch (e) { console.error("ocr doc send", e instanceof Error ? e.message.slice(0, 200) : e); await sendMessage(env, chatId, esc(out.text.slice(0, 3800)) + "\n\n… (برای متن کامل از «اپ» یا سایت استفاده کن)"); }
      return;
    }

    const title = p.kind === "meeting" ? "👥 <b>پیاده‌سازی جلسه</b>" : "🎙 <b>متن صدا</b>";
    const dur = durationFa(out.seconds);
    const meta = [dur, p.kind === "meeting" && out.speakers > 0 ? `${fa(out.speakers)} گوینده` : ""].filter(Boolean).join(" · ");
    const head = `${title}${meta ? ` (${meta})` : ""}`;
    const sum = out.summary ? `🧠 <b>خلاصه‌ی هوشمند</b>\n\n${esc(out.summary)}` : "";
    if (out.text.length <= INLINE_MAX) {
      await edit(`${head}\n\n${esc(out.text)}${sum ? `\n\n${sum}` : ""}${note ? `\n\n${note}` : ""}`.slice(0, 4000));
      return;
    }
    await edit(`✅ ${head}\nمتن بلند است؛ فایلش را پایین فرستادم.${note ? `\n\n${note}` : ""}`);
    if (sum) await sendMessage(env, chatId, sum.slice(0, 4000));
    try {
      await sendDocument(env, chatId, new TextEncoder().encode("\uFEFF" + out.text), p.kind === "meeting" ? "meeting.txt" : "transcript.txt", "📝 متن کامل", markup); // BOM: ویندوز/نوت‌پد فارسی را درست بخواند
      if (out.segments.length) await sendDocument(env, chatId, new TextEncoder().encode("\uFEFF" + toSrt(out.segments)), "subtitles.srt", "🎬 زیرنویس SRT");
    } catch (e) { // ایتا: ارسال فایل به چت ممکن نیست؛ ابتدای متن را به‌صورت پیام می‌فرستیم
      console.error("tool doc send", e instanceof Error ? e.message.slice(0, 200) : e);
      await sendMessage(env, chatId, esc(out.text.slice(0, 3800)) + "\n\n… (برای متن کامل از «اپ» یا سایت استفاده کن)");
    }
  }
}
