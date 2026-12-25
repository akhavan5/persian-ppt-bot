/**
 * API ابزارهای پولی برای سایت، Mini Appها و اپ‌های اندروید/iOS (همان نشست Bearer/کوکی بقیه‌ی API؛ web.ts مسیرها را وصل می‌کند).
 *   GET  /api/tools                     کاتالوگ ابزارها + اعتبار + پردازش‌های رایگانِ باقی‌مانده تا پردازش پولی بعدی
 *   POST /api/tools/stt?kind=&lang=     بدنه = بایت‌های خام فایل صوتی (Content-Type = نوع صدا) ← { jobId }
 *   POST /api/tools/search              بدنه‌ی JSON: { q, follow? } ← { jobId }  (موتور جستجو)
 *   POST /api/tools/gamma-image         بدنه‌ی JSON: { prompt, kind?, style?, size? } ← { jobId }  (تصویرساز گاما)
 *   POST /api/tools/gamma               بدنه‌ی JSON: { topic, pages, lang? } ← { jobId }  (پاورپوینت گاما)
 *   GET  /api/tools/job/<jobId>         وضعیت ← { state: running|done|error, ... }
 */
import type { Env } from "./env";
import { alertToolError } from "./admin-alert";
import { hitLimit, randomToken, type WebUser } from "./auth";
import { isAllowed, isBanned, type Platform } from "./settings";
import { linkedFor } from "./link";
import { isEitaaId } from "./eitaa-format";
import { SEARCH_Q_MAX, normSearchQuery, searchEndSession, searchToolEnabled, type SearchImage, type SearchSource } from "./search";
import { esc, sendAudio, sendDocument } from "./telegram";
import { deepgramEnabled } from "./deepgram";
import { normGammaImg, GAMMA_IMG_KINDS, GAMMA_IMG_STYLES, GAMMA_IMG_SIZES, GAMMA_IMG_PROMPT_MAX, normEngine, listGammaThemes, normThemeId, GAMMA_FREE_PAGES, GAMMA_MAX_PAGES, GAMMA_PROMPT_MAX, PPTX_MIME, gammaEnabled } from "./gamma";
import { BLOCKED_MSG, checkPlatformPolicy, notifyBlockedTopic } from "./platform-policy";
import { ttsEnabled } from "./gemini-tts";
import { POSTERS, POSTER_TEXT_MAX, isPosterTpl, posterCatalog } from "./poster";
import {
  TOOL_MAX_BYTES, TOOL_PRICE_NOTE, TOOL_RUNS_PER_CREDIT, STT_LANGS, TTS_MAX_CHARS, TTS_PACES, TTS_STYLES, TTS_VOICES, audioExtOf, chargeToolRun, isSttKind,
  normTtsOpts, runTts, toolAudioKey,
  OCR_IMAGE_MAX, OCR_MIMES, OCR_MODES, XLSX_MIME, isOcrMode, ocrEnabled, parseOcrOpts, runOcr, toolFileKey,
  PDF_DEFAULT_Q, PDF_MAX_BYTES, PDF_MAX_PAGES, PDF_PRESETS, PDF_Q_MAX, normPdfQuestion, normPdfUrl, pdfEnabled, pdfEndSession, pdfHasSession,
  EDIT_PRESETS, IMG_ASPECTS, IMG_PROMPT_MAX, IMG_STYLES, imgEditEnabled, imgEnabled, imgPosterEnabled, isEditPreset, normImgOpts, runImg,
  GAMMA_PRICE_NOTE, GAMMA_IMG_PRICE_NOTE, chargeGammaImage, chargeGammaRun, normGammaPages,
  normSttLang, parseToolOpts, refundToolRun, runStt, runsNote, toolBlobKey, toolStatus,
} from "./tools";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const err = (message: string, status = 400, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);

const GENERIC = "تبدیل صدا به متن ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.";

/** user=null: مهمان. کاتالوگ عمومی است (صفحه‌ی هر ابزار پولی آن را قبل از ورود نشان می‌دهد؛ ورود فقط هنگام زدن دکمه‌ی اجرا خواسته می‌شود). */
export async function toolsInfo(env: Env, user: WebUser | null): Promise<Response> {
  const st = user ? await toolStatus(env, user.id) : { runsLeft: 1, unlimited: false, credits: 0, hasPlan: false };
  return json({
    guest: !user,
    perCredit: TOOL_RUNS_PER_CREDIT,
    priceNote: TOOL_PRICE_NOTE,
    maxBytes: TOOL_MAX_BYTES,
    runsLeft: st.runsLeft,
    unlimited: st.unlimited,
    credits: st.credits,
    tools: [
      {
        id: "search",
        title: "موتور جستجوی هوشمند",
        desc: "بپرس؛ وب را می‌گردد و پاسخ فارسیِ جمع‌بندی‌شده را همراه منابع می‌دهد. پرسش بعدی را هم می‌توانی بپرسی.",
        enabled: searchToolEnabled(env),
        maxChars: SEARCH_Q_MAX,
      },
      {
        id: "stt",
        title: "صدا به متن",
        desc: "ویس، فایل صوتی و جلسه را به متن فارسی (یا انگلیسی) تبدیل کن.",
        enabled: deepgramEnabled(env),
        kinds: [
          { id: "stt", title: "ویس و فایل صوتی به متن", record: true },
          { id: "meeting", title: "پیاده‌سازی جلسه (با تفکیک گوینده)", record: true },
        ],
        langs: Object.entries(STT_LANGS).map(([id, title]) => ({ id, title })),
        options: ["timestamps", "speakers", "summary", "terms"],
      },
      {
        id: "tts",
        title: "متن به صدا",
        desc: "هر متن فارسی (یا انگلیسی) را با صدای طبیعی به فایل صوتی تبدیل کن؛ انتخاب صدا، سبک و سرعت.",
        enabled: ttsEnabled(env),
        maxChars: TTS_MAX_CHARS,
        voices: TTS_VOICES,
        styles: Object.entries(TTS_STYLES).map(([id, v]) => ({ id, title: v.label })),
        paces: Object.entries(TTS_PACES).map(([id, v]) => ({ id, title: v.label })),
        langs: [{ id: "fa", title: "فارسی" }, { id: "en", title: "English" }],
      },
      {
        id: "ocr",
        title: "عکس و PDF اسکن به متن (OCR)",
        desc: "عکس، جزوه، دست‌نوشته و PDF اسکن را به متن فارسی تبدیل کن و عکس جدول را به فایل اکسل بگیر.",
        enabled: ocrEnabled(env),
        maxImageBytes: OCR_IMAGE_MAX,
        maxBytes: TOOL_MAX_BYTES,
        modes: Object.entries(OCR_MODES).map(([id, title]) => ({ id, title })),
        options: ["digits", "reflow", "numbers"],
      },
      {
        id: "pdf",
        title: "چت با PDF",
        desc: "یک PDF (جزوه، مقاله، کتاب، قرارداد) را بفرست و درباره‌اش بپرس؛ پاسخ با ارجاع به شماره‌ی صفحه‌ها برمی‌گردد.",
        enabled: pdfEnabled(env),
        maxBytes: PDF_MAX_BYTES,
        maxChars: PDF_Q_MAX,
        defaultQuestion: PDF_DEFAULT_Q,
        maxPages: PDF_MAX_PAGES,
        presets: PDF_PRESETS,
      },
      {
        id: "img",
        title: "تولید عکس با هوش مصنوعی",
        desc: "هر تصویری را فارسی یا انگلیسی توصیف کن و عکسش را بگیر؛ انتخاب سبک و نسبت تصویر.",
        enabled: imgEnabled(env),
        maxChars: IMG_PROMPT_MAX,
        styles: Object.entries(IMG_STYLES).map(([id, v]) => ({ id, title: v.label })),
        aspects: Object.entries(IMG_ASPECTS).map(([id, title]) => ({ id, title })),
        /** ویرایش عکس (فقط FLUX.2 روی Workers AI) */
        editEnabled: imgEditEnabled(env),
        editPresets: Object.entries(EDIT_PRESETS).map(([id, v]) => ({ id, title: v.label })),
        editMaxBytes: OCR_IMAGE_MAX,
        /** پوستر با متن فارسی (نیازمند Browser Rendering) */
        posterEnabled: imgPosterEnabled(env),
        posterTextMax: POSTER_TEXT_MAX,
        posters: posterCatalog(),
      },
      {
        id: "gamma",
        title: "پاورپوینت گاما",
        desc: "موضوع را بنویس تا با Gamma یک ارائه‌ی طراحی‌شده (فایل PPTX) بسازد.",
        enabled: gammaEnabled(env),
        maxChars: GAMMA_PROMPT_MAX,
        freePages: GAMMA_FREE_PAGES,
        maxPages: GAMMA_MAX_PAGES,
        priceNote: GAMMA_PRICE_NOTE,
        hasPlan: st.hasPlan,
        langs: [{ id: "fa", title: "فارسی" }, { id: "en", title: "English" }],
      },
      {
        id: "gammaimg",
        title: "تصویرساز گاما",
        desc: "بنویس چه می‌خواهی؛ Gamma تصویر، اینفوگرافیک، پوستر یا لوگو می‌سازد.",
        enabled: gammaEnabled(env),
        maxChars: GAMMA_IMG_PROMPT_MAX,
        priceNote: GAMMA_IMG_PRICE_NOTE,
        kinds: Object.entries(GAMMA_IMG_KINDS).map(([id, x]) => ({ id, title: x.title })),
        styles: Object.entries(GAMMA_IMG_STYLES).map(([id, x]) => ({ id, title: x.title })),
        sizes: Object.entries(GAMMA_IMG_SIZES).map(([id, x]) => ({ id, title: x.title })),
      },
    ],
  });
}

export async function toolsStart(req: Request, env: Env, user: WebUser, url: URL, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!deepgramEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  const kind = url.searchParams.get("kind") ?? "stt";
  if (!isSttKind(kind)) return err("نوع ابزار معتبر نیست.", 400);
  const lang = normSttLang(url.searchParams.get("lang"));
  const opts = parseToolOpts(url.searchParams);

  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = audioExtOf("", mime);
  if (!ext) return err("فقط فایل صوتی (mp3، m4a، wav، ogg، opus، flac، aac، webm) پشتیبانی می‌شود.", 415);
  if (Number(req.headers.get("content-length") ?? 0) > TOOL_MAX_BYTES) return err("حجم فایل حداکثر ۲۴ مگابایت می‌تواند باشد.", 413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > TOOL_MAX_BYTES) return err("حجم فایل حداکثر ۲۴ مگابایت می‌تواند باشد.", 413);
  if (bytes.byteLength < 100) return err("فایل صوتی معتبر نیست؛ فایل دیگری را امتحان کن.", 415);

  // کسر ۱ پردازش (هر ۲ پردازش = ۱ اعتبار). از اینجا به بعد هر شکستی باید refund کند.
  const c = await chargeToolRun(env, user.id);
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.FILES.put(toolBlobKey(String(user.id), jobId), bytes, { expirationTtl: 3600 });
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, kind, lang, opts, ext, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) {
      console.error("tools workflow create", e instanceof Error ? e.message : e); // ناموفق ⇒ مسیر درون‌خطی
      await alertToolError(env, "stt", { user: user.id, detail: "workflow create", reason: e });
      await env.FILES.delete(toolBlobKey(String(user.id), jobId)).catch(() => {});
    }
  }
  // مسیر درون‌خطی (بدون Workflow): همین درخواست منتظر می‌ماند
  const r = await runStt(env, bytes, ext, kind, lang, opts);
  if (!r.ok) {
    await alertToolError(env, "stt", { user: user.id, detail: `inline ${kind} ${ext}`, reason: r.error });
    await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e));
    return err(`${r.error} پردازشی از اعتبارت کم نشد.`, 422);
  }
  return json({ done: true, text: r.text, summary: r.summary, segments: r.segments, seconds: r.seconds, speakers: r.speakers, runsLeft: c.runsLeft, unlimited: c.unlimited, note: runsNote(c) });
}

export async function toolsJob(env: Env, user: WebUser, id: string): Promise<Response> {
  if (!/^[\w-]{1,100}$/.test(id) || !id.startsWith(`${user.id}-tool-`) || !env.TOOLS_WORKFLOW) return err("پیدا نشد", 404);
  const inst = await env.TOOLS_WORKFLOW.get(id).catch(() => null);
  if (!inst) return err("پیدا نشد", 404);
  const st = await inst.status();
  if (st.status === "complete") {
    const o = st.output as { ok?: boolean; tool?: string; audio?: { name: string; mime: string; bytes: number; seconds: number }; text?: string; summary?: string; segments?: unknown[]; seconds?: number; speakers?: number; runsLeft?: number; unlimited?: boolean; error?: string } | undefined;
    if (o?.ok && o.tool === "img") {
      const cur = await toolStatus(env, user.id);
      const f = (o as { file?: { name: string; mime: string; bytes: number }; prompt?: string }).file;
      return json({ state: "done", tool: "img", prompt: (o as { prompt?: string }).prompt ?? "", fileUrl: `/api/tools/file/${id}`, name: f?.name ?? "image.png", mime: f?.mime ?? "image/png", bytes: f?.bytes ?? 0, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok && o.tool === "pdf") {
      const cur = await toolStatus(env, user.id);
      const x = o as { question?: string; answer?: string; pages?: number[]; turn?: number };
      return json({ state: "done", tool: "pdf", question: x.question ?? "", answer: x.answer ?? "", pages: x.pages ?? [], turn: x.turn ?? 1, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok && o.tool === "search") {
      const cur = await toolStatus(env, user.id);
      const x = o as { question?: string; answer?: string; sources?: SearchSource[]; images?: SearchImage[]; turn?: number };
      return json({ state: "done", tool: "search", question: x.question ?? "", answer: x.answer ?? "", sources: x.sources ?? [], images: x.images ?? [], turn: x.turn ?? 1, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok && o.tool === "gamma") {
      const cur = await toolStatus(env, user.id);
      const x = o as { title?: string; pages?: number; file?: { name: string; mime: string; bytes: number } };
      return json({ state: "done", tool: "gamma", title: x.title ?? "", pages: x.pages ?? 0, fileUrl: `/api/tools/file/${id}`, name: x.file?.name ?? "presentation.pptx", mime: x.file?.mime ?? PPTX_MIME, bytes: x.file?.bytes ?? 0, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok && o.tool === "ocr") {
      const cur = await toolStatus(env, user.id);
      const tb = (o as { table?: { headers: string[]; rows: string[][]; count: number; name: string; mime: string; bytes: number } }).table;
      return json({ state: "done", tool: "ocr", mode: (o as { mode?: string }).mode, text: o.text ?? "", pages: (o as { pages?: number }).pages ?? 1,
        ...(tb ? { table: { headers: tb.headers, rows: tb.rows, count: tb.count }, fileUrl: `/api/tools/file/${id}`, name: tb.name, mime: tb.mime, bytes: tb.bytes } : {}),
        runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok && o.tool === "tts" && o.audio) {
      const cur = await toolStatus(env, user.id);
      return json({ state: "done", tool: "tts", audioUrl: `/api/tools/audio/${id}`, ...o.audio, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    if (o?.ok) {
      const cur = await toolStatus(env, user.id); // موجودی لحظه‌ای (ممکن است هم‌زمان کار دیگری هم رفته باشد)
      return json({ state: "done", tool: "stt", text: o.text ?? "", summary: o.summary ?? "", segments: o.segments ?? [], seconds: o.seconds ?? 0, speakers: o.speakers ?? 0, runsLeft: cur.runsLeft, unlimited: cur.unlimited, note: runsNote(cur) });
    }
    return json({ state: "error", message: o?.error ?? GENERIC });
  }
  if (st.status === "errored" || st.status === "terminated") return json({ state: "error", message: GENERIC });
  return json({ state: "running" });
}

// ---------- موتور جستجو ----------
/** POST /api/tools/search  بدنه‌ی JSON: { q, follow? } ← { jobId }. follow=true: پرسش بعدی همان گفتگو */
export async function toolsSearchStart(req: Request, env: Env, user: WebUser, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!searchToolEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  let b: { q?: unknown; follow?: unknown };
  try { b = (await req.json()) as typeof b; } catch { return err("درخواست نامعتبر است.", 400); }
  const q = normSearchQuery(typeof b?.q === "string" ? b.q.slice(0, 1500) : "");
  if (q.length < 2) return err("پرسشت را بنویس.", 400);
  const follow = b.follow === true;
  if (!follow) await searchEndSession(env, user.id);
  // Mini App ایتا: سیاست محتوایی همان پلتفرم (مثل ساخت ارائه)
  const policy: Platform | undefined = req.headers.get("x-plat") === "eitaa" || isEitaaId(user.id) ? "eitaa" : undefined;

  const c = await chargeToolRun(env, user.id, "search");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "search", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, search: { q, ...(follow ? { follow: true } : {}), ...(policy ? { policy } : {}) } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) {
      console.error("tools search workflow create", e instanceof Error ? e.message : e);
      await alertToolError(env, "search", { user: user.id, detail: "workflow create", reason: e });
    }
  } else await alertToolError(env, "search", { user: user.id, detail: "search", reason: "TOOLS_WORKFLOW binding missing" });
  await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e));
  return err("این ابزار فعلاً در دسترس نیست؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.", 503);
}

// ---------- پاورپوینت گاما ----------
/** GET /api/tools/gamma/themes ← { themes: [{ id, name }] }  (انتخاب دستی تمپلیت) */
export async function toolsGammaThemes(env: Env, user: WebUser): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  return json({ themes: gammaEnabled(env) ? await listGammaThemes(env) : [] });
}
/** POST /api/tools/gamma  بدنه‌ی JSON: { topic, pages, lang? } ← { jobId }. تا ۳ صفحه مثل بقیه‌ی ابزارها (پردازشی)، ۴ تا ۱۰ صفحه با پلن (۱ اعتبار). */
export async function toolsGammaStart(req: Request, env: Env, user: WebUser, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!gammaEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  let b: { topic?: unknown; pages?: unknown; lang?: unknown; themeId?: unknown; engine?: unknown };
  try { b = (await req.json()) as typeof b; } catch { return err("درخواست نامعتبر است.", 400); }
  const text = typeof b?.topic === "string" ? b.topic.trim() : "";
  if (text.length < 3) return err("موضوع ارائه را بنویس.", 400);
  if (text.length > GAMMA_PROMPT_MAX) return err(`متن حداکثر ${GAMMA_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد.`, 413);
  const pages = normGammaPages(b.pages);
  const lang = b.lang === "en" ? "en" : "fa";
  // Mini App ایتا: سیاست محتوایی همان پلتفرم (مثل ساخت ارائه)
  if (req.headers.get("x-plat") === "eitaa" || isEitaaId(user.id)) {
    const pol = await checkPlatformPolicy(env, "eitaa", text);
    if (pol.blocked) { await notifyBlockedTopic(env, "eitaa", { id: String(user.id) }, text, pol); return err(BLOCKED_MSG, 422); }
  }
  if (!env.TOOLS_WORKFLOW) { await alertToolError(env, "gamma", { user: user.id, reason: "TOOLS_WORKFLOW binding missing" }); return err("این ابزار فعلاً در دسترس نیست.", 503); }

  const c = await chargeGammaRun(env, user.id, pages, normEngine(b.engine));
  if (!c.ok) return err(c.error, c.status, { ...(c.noCredit ? { noCredit: true } : {}), ...(c.needPlan ? { needPlan: true } : {}) });
  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "gamma", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, credit: c.credit, gamma: { text, pages, lang, themeId: normThemeId(b.themeId), engine: normEngine(b.engine) } } });
  } catch (e) {
    console.error("tools gamma workflow create", e instanceof Error ? e.message : e);
    await alertToolError(env, "gamma", { user: user.id, detail: "workflow create", reason: e });
    await refundToolRun(env, user.id, c).catch((er) => console.error("refund tool", er));
    return err("شروع ساخت ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. اعتبارت برگشت.", 503);
  }
  return json({ jobId, creditSpent: c.creditSpent });
}

/** POST /api/tools/gamma-image  بدنه‌ی JSON: { prompt, kind?, style?, size? } ← { jobId }. هر تصویر ۱ اعتبار. */
export async function toolsGammaImageStart(req: Request, env: Env, user: WebUser, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!gammaEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  let b: { prompt?: unknown; kind?: unknown; style?: unknown; size?: unknown };
  try { b = (await req.json()) as typeof b; } catch { return err("درخواست نامعتبر است.", 400); }
  const text = typeof b?.prompt === "string" ? b.prompt.trim() : "";
  if (text.length < 3) return err("بنویس چه تصویری می‌خواهی.", 400);
  if (text.length > GAMMA_IMG_PROMPT_MAX) return err(`متن حداکثر ${GAMMA_IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد.`, 413);
  if (req.headers.get("x-plat") === "eitaa" || isEitaaId(user.id)) {
    const pol = await checkPlatformPolicy(env, "eitaa", text);
    if (pol.blocked) { await notifyBlockedTopic(env, "eitaa", { id: String(user.id) }, text, pol); return err(BLOCKED_MSG, 422); }
  }
  if (!env.TOOLS_WORKFLOW) { await alertToolError(env, "gammaimg", { user: user.id, reason: "TOOLS_WORKFLOW binding missing" }); return err("این ابزار فعلاً در دسترس نیست.", 503); }
  const c = await chargeGammaImage(env, user.id);
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});
  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  try {
    await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "gammaimg", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, credit: c.credit, gimg: { text, o: normGammaImg(b) } } });
  } catch (e) {
    console.error("tools gamma image workflow create", e instanceof Error ? e.message : e);
    await alertToolError(env, "gammaimg", { user: user.id, detail: "workflow create", reason: e });
    await refundToolRun(env, user.id, c).catch((er) => console.error("refund tool", er));
    return err("شروع ساخت ناموفق بود؛ چند لحظه بعد دوباره امتحان کن. اعتبارت برگشت.", 503);
  }
  return json({ jobId, creditSpent: c.creditSpent });
}

// ---------- متن به صدا ----------
/** POST /api/tools/tts  بدنه‌ی JSON: { text, voice?, style?, pace?, lang? } ← { jobId } */
export async function toolsTtsStart(req: Request, env: Env, user: WebUser, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!ttsEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  let b: { text?: unknown; voice?: unknown; style?: unknown; pace?: unknown; lang?: unknown };
  try { b = (await req.json()) as typeof b; } catch { return err("درخواست نامعتبر است.", 400); }
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (text.length < 2) return err("متنی برای تبدیل به صدا وارد کن.", 400);
  if (text.length > TTS_MAX_CHARS) return err(`متن حداکثر ${TTS_MAX_CHARS.toLocaleString("fa-IR")} نویسه می‌تواند باشد.`, 413);
  const o = normTtsOpts(b);

  const c = await chargeToolRun(env, user.id, "tts");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "tts", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, tts: { text, o } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) { console.error("tools tts workflow create", e instanceof Error ? e.message : e); await alertToolError(env, "tts", { user: user.id, detail: "workflow create", reason: e }); } // ناموفق ⇒ مسیر درون‌خطی
  }
  const r = await runTts(env, text, o);
  if (!r.ok) {
    await alertToolError(env, "tts", { user: user.id, detail: "inline", reason: r.error });
    await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e));
    return err(`${r.error} پردازشی از اعتبارت کم نشد.`, 422);
  }
  await env.FILES.put(toolAudioKey(String(user.id), jobId), r.bytes, { expirationTtl: 3600 });
  return json({ done: true, tool: "tts", audioUrl: `/api/tools/audio/${jobId}`, name: `speech.${r.ext}`, mime: r.mime, seconds: r.seconds, bytes: r.bytes.length, runsLeft: c.runsLeft, unlimited: c.unlimited, note: runsNote(c) });
}

/** GET /api/tools/audio/<jobId>[?dl=1]  فایل صدای ساخته‌شده (فقط صاحب کار؛ ۱ ساعت می‌ماند) */
export async function toolsAudio(env: Env, user: WebUser, id: string, url: URL): Promise<Response> {
  if (!/^[\w-]{1,100}$/.test(id) || !id.startsWith(`${user.id}-tool-`)) return err("پیدا نشد", 404);
  const buf = (await env.FILES.get(toolAudioKey(String(user.id), id), "arrayBuffer")) as ArrayBuffer | null;
  if (!buf) return err("فایل منقضی شد؛ دوباره بساز.", 404);
  const head = new Uint8Array(buf, 0, 4);
  const wav = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46; // «RIFF»
  const name = wav ? "speech.wav" : "speech.mp3";
  return new Response(buf, { headers: {
    "content-type": wav ? "audio/wav" : "audio/mpeg",
    "content-disposition": `${url.searchParams.get("dl") === "1" ? "attachment" : "inline"}; filename="${name}"`,
    "cache-control": "no-store", "x-content-type-options": "nosniff",
  } });
}

// ---------- دانلود مستقیم در Mini Appها (همان الگوی /api/miniapp/dl در تب «فایل‌ها») ----------
// کلاینت‌های تلگرام/ایتا آدرس را بدون هدر Authorization و بدون کوکی می‌گیرند و blob: را نمی‌توانند دانلود کنند؛
// پس مالکیت فایل همین‌جا بررسی و در توکن تصادفی ۵ دقیقه‌ای ذخیره می‌شود.
const TDL_TEXT_MAX = 1_000_000; // سقف نویسه‌ی متنِ txt/SRT/VTT
const TDL_TEXT_MIMES: Record<string, string> = { txt: "text/plain", srt: "application/x-subrip", vtt: "text/vtt", csv: "text/csv" };
/** xlsx و pptx هر دو zip‌اند؛ pptx از نام فایل داخلی‌اش شناخته می‌شود */
const isPptx = (buf: ArrayBuffer): boolean => Buffer.from(buf).includes("ppt/presentation.xml");

const safeDlName = (n: unknown, fallback: string) => {
  const s = String(typeof n === "string" ? n : "").replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_").trim().slice(0, 100);
  return s || fallback;
};

/** POST /api/tools/dl  بدنه‌ی JSON: { kind: "file"|"audio", id, name? }  یا  { kind: "text", name, text } ← { path, name }
 *  برای web_app_request_file_download (تلگرام ۸.۰+) و downloadFile ایتا. */
export async function toolsDlLink(env: Env, user: WebUser, body: Record<string, unknown> | null): Promise<Response> {
  const kind = typeof body?.kind === "string" ? body.kind : "";
  if (kind !== "file" && kind !== "audio" && kind !== "text") return err("درخواست نامعتبر است.", 400);
  if (await hitLimit(env, `tdl:${user.id}`, 60, 3600)) return err("تعداد درخواست دانلود زیاد بود؛ کمی بعد دوباره امتحان کن.", 429);

  let name: string;
  let payload: Record<string, unknown>;
  if (kind === "text") {
    const text = typeof body?.text === "string" ? body.text : "";
    if (!text || text.length > TDL_TEXT_MAX) return err("متن خالی است یا بیش از حد بلند است.", 400);
    name = safeDlName(body?.name, "text.txt");
    if (!TDL_TEXT_MIMES[(name.split(".").pop() ?? "").toLowerCase()]) name = name.replace(/\.[^.]*$/, "") + ".txt";
    payload = { u: String(user.id), k: "text", n: name, t: text };
  } else {
    const id = typeof body?.id === "string" ? body.id : "";
    if (!/^[\w-]{1,100}$/.test(id) || !id.startsWith(`${user.id}-tool-`)) return err("فایل پیدا نشد.", 404);
    const key = kind === "audio" ? toolAudioKey(String(user.id), id) : toolFileKey(String(user.id), id);
    // FILES = BlobStore (نه KV خالص): فقط "text" و "arrayBuffer" را می‌شناسد؛ "stream" رشته برمی‌گرداند و s.cancel خطا می‌داد
    const s = (await env.FILES.get(key, "arrayBuffer")) as ArrayBuffer | null;
    if (!s) return err("فایل منقضی شد؛ دوباره بساز.", 404);
    name = safeDlName(body?.name, kind === "audio" ? "speech.mp3" : "file");
    payload = { u: String(user.id), k: kind, i: id, n: name };
  }
  const token = randomToken(24);
  await env.KV.put(`tdl:${token}`, JSON.stringify(payload), { expirationTtl: 300 });
  // ایتا (downloadFile): پسوند آدرس باید با پسوند file_name یکی باشد؛ سرور پسوند را نادیده می‌گیرد
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  return json({ path: `/api/tools/dl/${token}${/^[a-z0-9]{1,5}$/.test(ext) ? "." + ext : ""}`, name });
}

/** بایت و نوع فایلِ نتیجه‌ی ابزار (صدا/عکس/اکسل) از روی ۱ ساعت نگهداری در FILES؛ نوع از سرآیند فایل تشخیص داده می‌شود */
async function loadToolBytes(env: Env, uid: string, kind: "file" | "audio", id: string): Promise<{ data: ArrayBuffer; mime: string } | null> {
  if (!uid || !/^[\w-]{1,100}$/.test(id) || !id.startsWith(`${uid}-tool-`)) return null;
  const buf = (await env.FILES.get(kind === "audio" ? toolAudioKey(uid, id) : toolFileKey(uid, id), "arrayBuffer")) as ArrayBuffer | null;
  if (!buf) return null;
  const h = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
  const mime = kind === "audio"
    ? (h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46 ? "audio/wav" : "audio/mpeg")
    : h[0] === 0x89 && h[1] === 0x50 ? "image/png" : h[0] === 0xff && h[1] === 0xd8 ? "image/jpeg" : h[0] === 0x52 && h[1] === 0x49 && h[8] === 0x57 ? "image/webp" : isPptx(buf) ? PPTX_MIME : XLSX_MIME;
  return { data: buf, mime };
}

/** GET /api/tools/dl/<توکن>[.پسوند] — بدون ورود؛ فقط با توکن کوتاه‌مدتِ ساخته‌شده در toolsDlLink */
export async function toolsDlGet(env: Env, rawToken: string): Promise<Response> {
  const token = /^([\w-]{20,64})(?:\.[a-z0-9]{1,5})?$/i.exec(rawToken)?.[1] ?? "";
  if (!token) return err("پیدا نشد", 404);
  const v = await env.KV.get(`tdl:${token}`);
  if (!v) return err("لینک دانلود منقضی شده است.", 404);
  let p: { u?: string; k?: string; i?: string; n?: string; t?: string };
  try { p = JSON.parse(v); } catch { return err("پیدا نشد", 404); }
  const uid = String(p.u ?? ""), name = safeDlName(p.n, "file");
  let data: ArrayBuffer | string;
  let mime: string;
  if (p.k === "text") {
    data = "\ufeff" + String(p.t ?? "");
    mime = `${TDL_TEXT_MIMES[(name.split(".").pop() ?? "").toLowerCase()] ?? "text/plain"}; charset=utf-8`;
  } else if (p.k === "audio" || p.k === "file") {
    const f = await loadToolBytes(env, uid, p.k, String(p.i ?? ""));
    if (!f) return err("فایل منقضی شد؛ دوباره بساز.", 404);
    data = f.data; mime = f.mime;
  } else return err("پیدا نشد", 404);
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  return new Response(data, { headers: {
    "content-type": mime,
    "content-disposition": `attachment; filename="file.${/^[a-z0-9]{1,5}$/.test(ext) ? ext : "bin"}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    "cache-control": "no-store", "x-content-type-options": "nosniff",
  } });
}

/** POST /api/tools/send  بدنه‌ی JSON مثل /api/tools/dl ← { ok }  — ربات نتیجه را به چت خودِ کاربر می‌فرستد
 *  (برای تلگرام قدیمی‌تر از ۸.۰، بله و سروش‌پلاس که دانلود مستقیم ندارند؛ همان الگوی «ارسال به چت» تب «فایل‌ها»، /api/miniapp/send). */
export async function toolsSend(env: Env, user: WebUser, body: Record<string, unknown> | null, ip: string, plat?: unknown): Promise<Response> {
  const kind = typeof body?.kind === "string" ? body.kind : "";
  if (kind !== "file" && kind !== "audio" && kind !== "text") return err("درخواست نامعتبر است.", 400);
  const tgId = await linkedFor(env, String(user.id), plat);
  if (!tgId) return err("حساب پیام‌رسان شما پیدا نشد؛ برنامک را از داخل ربات باز کن.", 409);
  if (isEitaaId(tgId)) return err("در ایتا ارسال فایل به چت ممکن نیست؛ دکمه‌ی «دانلود» را بزن.", 409);
  if (await hitLimit(env, `tsd:${user.id}`, 30, 3600) || await hitLimit(env, `tsd:ip:${ip}`, 90, 3600)) return err("تعداد ارسال‌ها زیاد بود؛ کمی بعد دوباره امتحان کن.", 429);

  let name: string, data: Uint8Array, mime: string;
  if (kind === "text") {
    const text = typeof body?.text === "string" ? body.text : "";
    if (!text || text.length > TDL_TEXT_MAX) return err("متن خالی است یا بیش از حد بلند است.", 400);
    name = safeDlName(body?.name, "text.txt");
    if (!TDL_TEXT_MIMES[(name.split(".").pop() ?? "").toLowerCase()]) name = name.replace(/\.[^.]*$/, "") + ".txt";
    data = new TextEncoder().encode("\ufeff" + text);
    mime = `${TDL_TEXT_MIMES[(name.split(".").pop() ?? "").toLowerCase()]}; charset=utf-8`;
  } else {
    const f = await loadToolBytes(env, String(user.id), kind, typeof body?.id === "string" ? body.id : "");
    if (!f) return err("فایل منقضی شد؛ دوباره بساز.", 404);
    data = new Uint8Array(f.data); mime = f.mime;
    const ext = f.mime === "audio/wav" ? "wav" : f.mime === "audio/mpeg" ? "mp3" : f.mime === "image/png" ? "png" : f.mime === "image/jpeg" ? "jpg" : f.mime === "image/webp" ? "webp" : f.mime === PPTX_MIME ? "pptx" : "xlsx";
    name = safeDlName(body?.name, `file.${ext}`).replace(/\.[^.]*$/, "") + "." + ext; // پسوند همان نوعِ واقعیِ فایل
  }
  try {
    if (kind === "audio") await sendAudio(env, tgId, data, name, "🗣 صدای متن به صدا", { title: name.replace(/\.[^.]*$/, "") });
    else await sendDocument(env, tgId, data, name, `📥 ${esc(name.slice(0, 120))}`, { mime });
  } catch (e) {
    console.error("tools send", String(e).slice(0, 200));
    await alertToolError(env, "send", { user: user.id, detail: `${kind} ${name}`, reason: e });
    return err("ارسال فایل به چت ناموفق بود؛ مطمئن شو ربات را مسدود نکرده‌ای و دوباره امتحان کن.", 502);
  }
  return json({ ok: true });
}

// ---------- OCR (عکس/PDF ← متن یا جدول اکسل) ----------
/** POST /api/tools/ocr?mode=text|notes|handwriting|table&digits=keep|fa|en&reflow=0|1&numbers=0|1  بدنه = بایت‌های خام عکس/PDF ← { jobId } */
export async function toolsOcrStart(req: Request, env: Env, user: WebUser, url: URL, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!ocrEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  const mode = url.searchParams.get("mode") ?? "text";
  if (!isOcrMode(mode)) return err("نوع کار معتبر نیست.", 400);
  const o = parseOcrOpts(url.searchParams);
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase().replace("image/jpg", "image/jpeg");
  if (!OCR_MIMES.has(mime)) return err("فقط عکس (jpg، png، webp) یا PDF پشتیبانی می‌شود.", 415);
  const limit = mime === "application/pdf" ? TOOL_MAX_BYTES : OCR_IMAGE_MAX;
  if (Number(req.headers.get("content-length") ?? 0) > limit) return err(mime === "application/pdf" ? "حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد." : "حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن.", 413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > limit) return err(mime === "application/pdf" ? "حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد." : "حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن.", 413);
  if (bytes.byteLength < 200) return err("فایل معتبر نیست؛ فایل دیگری را امتحان کن.", 415);

  const c = await chargeToolRun(env, user.id, "ocr");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.FILES.put(toolBlobKey(String(user.id), jobId), bytes, { expirationTtl: 3600 });
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "ocr", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, ocr: { mode, mime, o } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) {
      console.error("tools ocr workflow create", e instanceof Error ? e.message : e);
      await alertToolError(env, "ocr", { user: user.id, detail: `workflow create ${mode}`, reason: e });
      await env.FILES.delete(toolBlobKey(String(user.id), jobId)).catch(() => {});
    }
  }
  if (!env.TOOLS_WORKFLOW) await alertToolError(env, "ocr", { user: user.id, detail: mode, reason: "TOOLS_WORKFLOW binding missing" });
  await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e)); // بدون Workflow، کار طولانی OCR در همین درخواست انجام نمی‌شود
  return err("این ابزار فعلاً در دسترس نیست؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.", 503);
}

// ---------- چت با PDF (سرویس PDF) ----------
/** POST /api/tools/pdf?q=<پرسش، URL-encoded؛ خالی = خلاصه‌ی سند>  بدنه = بایت‌های خام PDF (Content-Type: application/pdf) ← { jobId }
 *  POST /api/tools/pdf?q=…&follow=1  (بدون بدنه) = پرسش بعدی روی PDFِ نشست؛ PDF دوباره آپلود نمی‌شود و فقط یک پیام از سهمیه‌ی سرویس می‌گیرد */
export async function toolsPdfStart(req: Request, env: Env, user: WebUser, url: URL, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!pdfEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  const follow = url.searchParams.get("follow") === "1";
  const link = follow ? null : normPdfUrl(url.searchParams.get("url") ?? "");
  if (!follow && url.searchParams.get("url") && !link) return err("لینک PDF معتبر نیست؛ آدرس مستقیم و عمومی (http یا https) یک فایل PDF را بفرست.", 400);
  const q = normPdfQuestion((url.searchParams.get("q") ?? "").slice(0, 1500));
  let bytes: ArrayBuffer | null = null;
  if (follow) {
    if (!(await pdfHasSession(env, user.id))) return err("نشست PDF منقضی شد؛ PDF را دوباره بفرست.", 409, { sessionGone: true });
  } else if (!link) {
    const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (mime !== "application/pdf") return err("فقط فایل PDF پشتیبانی می‌شود.", 415);
    if (Number(req.headers.get("content-length") ?? 0) > PDF_MAX_BYTES) return err("حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد.", 413);
    bytes = await req.arrayBuffer();
    if (bytes.byteLength > PDF_MAX_BYTES) return err("حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد.", 413);
    if (bytes.byteLength < 200) return err("فایل PDF معتبر نیست؛ فایل دیگری را امتحان کن.", 415);
  }

  const c = await chargeToolRun(env, user.id, "pdf");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      if (bytes) await env.FILES.put(toolBlobKey(String(user.id), jobId), bytes, { expirationTtl: 3600 });
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "pdf", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, pdf: { q, ...(follow ? { follow: true } : {}), ...(link ? { url: link } : {}) } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) {
      console.error("tools pdf workflow create", e instanceof Error ? e.message : e);
      await alertToolError(env, "pdf", { user: user.id, detail: "workflow create", reason: e });
      if (bytes) await env.FILES.delete(toolBlobKey(String(user.id), jobId)).catch(() => {});
    }
  }
  if (!env.TOOLS_WORKFLOW) await alertToolError(env, "pdf", { user: user.id, detail: "pdf", reason: "TOOLS_WORKFLOW binding missing" });
  await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e)); // بدون Workflow، کار طولانی سرویس PDF در همین درخواست انجام نمی‌شود
  return err("این ابزار فعلاً در دسترس نیست؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.", 503);
}

/** POST /api/tools/pdf-end — پایان نشست: PDF از سرویس پاک می‌شود (رایگان) */
export async function toolsPdfEnd(env: Env, user: WebUser): Promise<Response> {
  await pdfEndSession(env, user.id);
  return json({ ok: true });
}

/** GET /api/tools/file/<jobId>[?dl=1]  فایل اکسل جدول (فقط صاحب کار؛ ۱ ساعت می‌ماند) */
export async function toolsFile(env: Env, user: WebUser, id: string, url: URL): Promise<Response> {
  if (!/^[\w-]{1,100}$/.test(id) || !id.startsWith(`${user.id}-tool-`)) return err("پیدا نشد", 404);
  const buf = (await env.FILES.get(toolFileKey(String(user.id), id), "arrayBuffer")) as ArrayBuffer | null;
  if (!buf) return err("فایل منقضی شد؛ دوباره بساز.", 404);
  const h = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
  const [mime, name] = h[0] === 0x89 && h[1] === 0x50 ? ["image/png", "image.png"]
    : h[0] === 0xff && h[1] === 0xd8 ? ["image/jpeg", "image.jpg"]
    : h[0] === 0x52 && h[1] === 0x49 && h[8] === 0x57 ? ["image/webp", "image.webp"]
    : isPptx(buf) ? [PPTX_MIME, "presentation.pptx"]
    : [XLSX_MIME, "table.xlsx"];
  return new Response(buf, { headers: {
    "content-type": mime,
    "content-disposition": `${url.searchParams.get("dl") === "0" ? "inline" : "attachment"}; filename="${name}"`,
    "cache-control": "no-store", "x-content-type-options": "nosniff",
  } });
}

// ---------- تولید عکس ----------
/** POST /api/tools/img  بدنه‌ی JSON: { prompt, style?, aspect?, enhance? } ← { jobId } */
export async function toolsImgStart(req: Request, env: Env, user: WebUser, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!imgEnabled(env)) return err("این ابزار فعلاً فعال نیست.", 404);
  let b: { kind?: unknown; prompt?: unknown; style?: unknown; aspect?: unknown; enhance?: unknown; template?: unknown; values?: unknown; extra?: unknown };
  try { b = (await req.json()) as typeof b; } catch { return err("درخواست نامعتبر است.", 400); }
  const poster = b.kind === "poster";
  const text = typeof b.prompt === "string" ? b.prompt.trim() : "";
  if (poster) {
    if (!imgPosterEnabled(env)) return err("ساخت پوستر روی این سرویس فعال نیست.", 404);
    if (!isPosterTpl(b.template)) return err("قالب پوستر معتبر نیست.", 400);
  } else {
    if (text.length < 3) return err("توضیح عکس را بنویس (حداقل چند کلمه).", 400);
    if (text.length > IMG_PROMPT_MAX) return err(`توضیح عکس حداکثر ${IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد.`, 413);
  }
  const o = normImgOpts(b);

  const c = await chargeToolRun(env, user.id, "img");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "img", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft,
        img: poster
          ? { kind: "poster", poster: { tpl: b.template as string, values: (b.values && typeof b.values === "object" ? b.values : {}) as Record<string, string>, extra: typeof b.extra === "string" ? b.extra.slice(0, 200) : "" } }
          : { kind: "gen", text, o } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) { console.error("tools img workflow create", e instanceof Error ? e.message : e); await alertToolError(env, "img", { user: user.id, detail: "workflow create", reason: e }); }
  } else {
    await alertToolError(env, "img", { user: user.id, detail: "workflow create", reason: "TOOLS_WORKFLOW binding missing" });
  }
  await refundToolRun(env, user.id, c).catch((e) => console.error("refund tool", e)); // ساخت عکس طولانی است؛ بدون Workflow در همین درخواست انجام نمی‌شود
  return err("این ابزار فعلاً در دسترس نیست؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.", 503);
}

/** POST /api/tools/img-edit?preset=bg_studio|bg_white|bg_lifestyle|stage_room|custom&prompt=…  بدنه = بایت‌های خام عکس (jpg/png/webp، ≤ ۴ مگابایت) ← { jobId } */
export async function toolsImgEditStart(req: Request, env: Env, user: WebUser, url: URL, plat?: Platform): Promise<Response> {
  if (!isAllowed(env, user.id)) return err("این سرویس خصوصی است و دسترسی نداری.", 403);
  if (await isBanned(env, user.id)) return err("دسترسی شما مسدود شده است.", 403);
  if (!imgEditEnabled(env)) return err("ویرایش عکس روی این سرویس فعال نیست.", 404);
  const presetQ = url.searchParams.get("preset") ?? "custom";
  if (!isEditPreset(presetQ)) return err("نوع ویرایش معتبر نیست.", 400);
  const text = (url.searchParams.get("prompt") ?? "").trim().slice(0, IMG_PROMPT_MAX);
  if (presetQ === "custom" && text.length < 3) return err("بنویس چه تغییری روی عکس بدهم (حداقل چند کلمه).", 400);
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase().replace("image/jpg", "image/jpeg");
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return err("فقط عکس jpg، png یا webp پشتیبانی می‌شود.", 415);
  if (Number(req.headers.get("content-length") ?? 0) > OCR_IMAGE_MAX) return err("حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن.", 413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > OCR_IMAGE_MAX) return err("حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن.", 413);
  if (bytes.byteLength < 200) return err("فایل عکس معتبر نیست؛ عکس دیگری را امتحان کن.", 415);

  const c = await chargeToolRun(env, user.id, "img");
  if (!c.ok) return err(c.error, c.status, c.noCredit ? { noCredit: true } : {});

  const jobId = `${user.id}-tool-${randomToken(8).replace(/[^A-Za-z0-9]/g, "x")}`;
  if (env.TOOLS_WORKFLOW) {
    try {
      await env.FILES.put(toolBlobKey(String(user.id), jobId), bytes, { expirationTtl: 3600 });
      await env.TOOLS_WORKFLOW.create({ id: jobId, params: { tool: "img", src: "web", ...(plat ? { plat } : {}), uid: user.id, jobId, unlimited: c.unlimited, creditSpent: c.creditSpent, runsLeft: c.runsLeft, img: { kind: "edit", text, edit: { preset: presetQ, mime } } } });
      return json({ jobId, runsLeft: c.runsLeft, creditSpent: c.creditSpent });
    } catch (e) {
      console.error("tools img-edit workflow create", e instanceof Error ? e.message : e);
      await alertToolError(env, "img", { user: user.id, detail: "edit workflow create", reason: e });
      await env.FILES.delete(toolBlobKey(String(user.id), jobId)).catch(() => {});
    }
  }
  if (!env.TOOLS_WORKFLOW) await alertToolError(env, "img", { user: user.id, detail: "edit", reason: "TOOLS_WORKFLOW binding missing" });
  await refundToolRun(env, user.id, c).catch((er) => console.error("refund tool", er));
  return err("این ابزار فعلاً در دسترس نیست؛ چند لحظه بعد دوباره امتحان کن. پردازشی از اعتبارت کم نشد.", 503);
}
