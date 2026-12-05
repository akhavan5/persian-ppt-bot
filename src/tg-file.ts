/**
 * دریافت فایل از تلگرام و تبدیل آن به متن (منبع محتوای ارائه)، هم‌ارز آپلود فایل در نسخه‌ی وب.
 * - txt/md/csv/json/html: مستقیم
 * - docx / pptx / xlsx: با JSZip (بدون هزینه‌ی هوش مصنوعی)
 * - PDF: Workers AI toMarkdown (رایگان برای PDF)؛ اگر متنِ قابل‌قبولی داشت، مثل بقیه‌ی فایل‌های متنی همان متن برگردانده می‌شود و اصلاً OCR نمی‌شود
 *   (حتی اگر تصویر هم داخلش باشد). فقط PDFِ بدون لایه‌ی متن (اسکن) ← OCR با مدل vision کلودفلر (vision-ocr.ts)
 * - تصویر (عکس یا فایل png/jpg): OCR با مدل vision کلودفلر
 * سقف دانلود ربات‌های تلگرام (Bot API رسمی) ۲۰ مگابایت است؛ در وب سقف PDF ۲۴ مگابایت است (WEB_MAX_FILE).
 */
import JSZip from "jszip";
import type { Env } from "./env";
import { ocrPdfRendered, ocrSmart, VISION_MAX_IMAGE_BYTES } from "./vision-ocr";
import { OCR_CAP_NOTE, ocrLimitHit } from "./ocr-limit";
import { fileUrl, tg } from "./telegram";
import { AUDIO_EXT, deepgramEnabled, transcribeAudio } from "./deepgram";

export const TG_MAX_FILE = 20 * 1024 * 1024; // سقف دانلود Bot API رسمی تلگرام
export const WEB_MAX_FILE = 24 * 1024 * 1024; // سقف آپلود وب؛ زیر سقف ۲۵ MiB مقدار KV (فایل برای Workflow در KV می‌ماند)
const TEXT_EXT = new Set(["txt", "md", "csv", "json", "html", "htm"]);
const IMG_EXT = new Set(["png", "jpg", "jpeg"]);
export const SUPPORTED_NOTE = "Word (docx)، PDF، PowerPoint (pptx)، Excel (xlsx)، متن (txt/md/csv/html) یا تصویر (png/jpg)";

export type Extracted = { ok: true; text: string } | { ok: false; error: string };
const fail = (error: string): Extracted => ({ ok: false, error });

const decodeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");
const tidy = (t: string) => t.replace(/\u0000/g, "").replace(/[ \t ]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const numSort = (a: string, b: string) => parseInt(a.match(/\d+/)![0]) - parseInt(b.match(/\d+/)![0]);
const textsOf = (xml: string, tag: string) => Array.from(xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`, "g")), (m) => decodeXml(m[1])).join("");
const blocksOf = (xml: string, tag: string) => Array.from(xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g")), (m) => m[1]);

async function readDocx(zip: JSZip): Promise<string> {
  const f = zip.file("word/document.xml");
  if (!f) throw new Error("ساختار فایل Word معتبر نیست.");
  return blocksOf(await f.async("string"), "w:p").map((p) => {
    const text = textsOf(p, "w:t");
    const style = p.match(/<w:pStyle\s[^>]*w:val="([^"]*)"/)?.[1] ?? "";
    return text && /^(Heading|Title|عنوان)/i.test(style) ? "# " + text : text;
  }).filter(Boolean).join("\n");
}

async function readPptx(zip: JSZip): Promise<string> {
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(numSort);
  if (!names.length) throw new Error("ساختار فایل PowerPoint معتبر نیست.");
  const out: string[] = [];
  for (const [i, n] of names.slice(0, 80).entries()) {
    const paras = blocksOf(await zip.file(n)!.async("string"), "a:p").map((p) => textsOf(p, "a:t")).filter(Boolean);
    if (paras.length) out.push(`# اسلاید ${i + 1}\n` + paras.join("\n"));
  }
  return out.join("\n\n");
}

async function readXlsx(zip: JSZip): Promise<string> {
  const sst = zip.file("xl/sharedStrings.xml");
  const shared = sst ? blocksOf(await sst.async("string"), "si").map((si) => textsOf(si, "t")) : [];
  const names = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(numSort);
  if (!names.length) throw new Error("ساختار فایل Excel معتبر نیست.");
  const out: string[] = [];
  for (const [i, n] of names.slice(0, 10).entries()) {
    const xml = await zip.file(n)!.async("string");
    const rows = blocksOf(xml, "row").slice(0, 200).map((r) =>
      Array.from(r.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g), (m) => {
        const t = m[1].match(/\bt="([^"]*)"/)?.[1];
        const v = m[2]?.match(/<v>([^<]*)<\/v>/)?.[1];
        if (t === "s") return shared[Number(v)] ?? "";
        if (t === "inlineStr") return textsOf(m[2] ?? "", "t");
        return v !== undefined ? decodeXml(v) : "";
      }).join("\t")).filter((r) => r.replace(/\t/g, "").trim());
    if (rows.length) out.push(`# برگه ${i + 1}\n` + rows.join("\n"));
  }
  return out.join("\n\n");
}

/**
 * حداقل نویسه‌ی متنی (بدون فاصله) در کل فایل تا PDF «متنی» حساب شود و اصلاً OCR نشود.
 * فقط مجموع متن کل فایل ملاک است (نه میانگین هر صفحه)؛ PDFِ ترکیبی (متن + تصویر) هم متنِ خودش را دارد و مثل فایل متنی خوانده می‌شود.
 */
const MIN_TEXT_CHARS = 60;
/** خروجی toMarkdown را به صفحه‌ها می‌شکند و عنوان فایل، بخش Metadata و سرتیترهای ساختاری را حذف می‌کند */
function splitPages(md: string): { page: number; text: string }[] {
  const body = md
    .replace(/^#\s.*$/m, "")                                         // عنوان فایل
    .replace(/^##\s*Metadata[\s\S]*?(?=^##\s*Contents|(?![\s\S]))/im, "") // بخش Metadata (نام نویسنده، uuid و …)
    .replace(/^##\s*Contents\s*$/im, "");
  const marks = Array.from(body.matchAll(/^#{1,6}\s*Page\s*(\d+)\s*$/gim));
  if (!marks.length) return [{ page: 0, text: tidy(body) }];
  return marks.map((m, i) => ({ page: Number(m[1]), text: tidy(body.slice(m.index! + m[0].length, marks[i + 1]?.index ?? body.length)) }));
}

/** واترمارک اسکنرها (CamScanner، Adobe Scan، …) لایه‌ی متنِ واقعی نیست؛ اگر نماند، اسکن به‌اشتباه «PDF متنی» حساب می‌شود و OCR نمی‌شود */
const SCANNER_MARK = /cam\s*scanner|adobe\s*scan|scanned\s*(?:with|by)|microsoft\s*lens|office\s*lens|tap\s*scanner|clear\s*scan|genius\s*scan|اسکن\s*شده\s*با/i;
/** از هر صفحه، خط‌های واترمارک اسکنر و خط‌های کوتاهِ تکراری در بیشتر صفحه‌ها (سرصفحه/پاصفحه/واترمارک) حذف می‌شود */
function stripWatermarks(pages: { page: number; text: string }[]): { page: number; text: string }[] {
  const norm = (l: string) => l.replace(/\s+/g, " ").trim().toLowerCase();
  const seen = new Map<string, number>(); // خط ← تعداد صفحه‌هایی که دارندش
  for (const p of pages) for (const l of new Set(p.text.split("\n").map(norm))) if (l && l.length <= 60) seen.set(l, (seen.get(l) ?? 0) + 1);
  const need = Math.max(3, Math.ceil(pages.length * 0.6));
  const repeated = new Set(pages.length >= 3 ? [...seen].filter(([, n]) => n >= need).map(([l]) => l) : []);
  return pages.map((p) => ({ page: p.page, text: p.text.split("\n").filter((l) => !SCANNER_MARK.test(l) && !repeated.has(norm(l))).join("\n").trim() }));
}

/**
 * لایه‌ی متن PDF خراب است؟ بعضی PDFها (فونت‌های فارسی قدیمی/ناسازگار در Word) نگاشت یونیکد ندارند و استخراج،
 * به‌جای حروف، کاراکتر کنترلی (\u0001، \u0002 …) برمی‌گرداند؛ طول متن کافی است ولی بی‌معنی است و باید OCR شود.
 */
function textLayerBroken(s: string): boolean {
  const t = s.replace(/\s+/g, "");
  if (t.length < 40) return false;
  const ctrl = (t.match(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\ufffd]/g) ?? []).length;
  // PDF سالم گاهی چند کاراکتر کنترلی پراکنده دارد (بولت، فونت Symbol)؛ فقط وقتی هم تعداد و هم نسبتشان زیاد باشد خراب حساب می‌شود
  return ctrl >= 20 && ctrl / t.length > 0.08;
}

async function readPdf(env: Env, bytes: ArrayBuffer, name: string, userId: string | number): Promise<Extracted> {
  let text = "";
  try {
    const ai = env.AI as any;
    const res = await ai.toMarkdown([{ name: name || "file.pdf", blob: new Blob([bytes], { type: "application/pdf" }) }]);
    const r = Array.isArray(res) ? res[0] : res;
    if (r && r.format !== "error") text = String(r.data ?? "");
    else console.error("toMarkdown", String(r?.error ?? "").slice(0, 200));
  } catch (e) {
    console.error("toMarkdown failed", e instanceof Error ? e.message : e);
  }
  // toMarkdown برای هر تصویرِ PDF یک نشانگر ![Image of Fig. 1]() می‌گذارد؛ اینها متن نیستند و اگر نماند، PDFِ بدون لایه‌ی متن «متنی» حساب می‌شود و OCR نمی‌شود
  text = tidy(text.replace(/!\[[^\]]*\]\([^)]*\)/g, " "));
  const pages = stripWatermarks(splitPages(text));
  // طول متن واقعی (بدون عنوان/Metadata/سرتیتر صفحه)؛ وگرنه اسکن به‌اشتباه «متنی» تشخیص داده می‌شود.
  const realLen = pages.reduce((n, p) => n + p.text.replace(/\s+/g, "").length, 0);
  const plain = pages.map((p) => p.text).filter(Boolean).join("\n\n");

  // لایه‌ی متن هست ولی خراب است (فونت بدون نگاشت یونیکد) ⇒ مثل اسکن، صفحه‌ها رندر و OCR می‌شوند
  if (textLayerBroken(plain)) {
    if (await ocrLimitHit(env, userId)) return fail(`سقف روزانه‌ی تبدیل تصویر/اسکن به متن تمام شد؛ فردا دوباره امتحان کن. ${OCR_CAP_NOTE}`);
    return ocrPdfRendered(env, bytes);
  }

  // متنِ قابل‌قبول در کل فایل ⇒ مثل هر فایل متنی دیگر؛ هیچ OCRی (و هیچ مصرف سقف OCRی) در کار نیست
  if (realLen >= MIN_TEXT_CHARS) return { ok: true, text: plain };

  // لایه‌ی متن ندارد ⇒ اسکن ⇒ OCR با مدل vision (صفحه‌به‌صفحه)
  if (await ocrLimitHit(env, userId)) return fail(`سقف روزانه‌ی تبدیل تصویر/اسکن به متن تمام شد؛ فردا دوباره امتحان کن. ${OCR_CAP_NOTE}`);
  return ocrSmart(env, bytes, "application/pdf");
}

/** عکس/تصویر ← متن با OCR (سقف روزانه: اعتبار ساخت ارائه + ۲، مثل وب) */
async function readImage(env: Env, bytes: ArrayBuffer, mime: string, userId: string | number): Promise<Extracted> {
  if (bytes.byteLength > VISION_MAX_IMAGE_BYTES) return fail("تصویر برای تبدیل به متن حداکثر ۴ مگابایت می‌تواند باشد؛ آن را به‌صورت «عکس» (نه «فایل») بفرست تا تلگرام کوچکش کند.");
  if (await ocrLimitHit(env, userId)) return fail(`سقف روزانه‌ی تبدیل تصویر به متن تمام شد؛ فردا دوباره امتحان کن. ${OCR_CAP_NOTE}`);
  return ocrSmart(env, bytes, mime);
}

export interface TgFileRef { fileId: string; name: string; mime: string; size?: number; isPhoto?: boolean; /** ویس یا فایل صوتی ← متن با Deepgram */ isAudio?: boolean }

/** از پیام تلگرام، فایل قابل‌پردازش (سند یا عکس) را برمی‌گرداند؛ عکس: بزرگ‌ترین اندازه‌ی ≤۴ مگابایت (سقف OCR) */
export function fileRefOf(msg: any): TgFileRef | null {
  if (msg.voice?.file_id) { // ویس تلگرام (ogg/opus)
    const v = msg.voice;
    return { fileId: v.file_id, name: "voice.ogg", mime: String(v.mime_type ?? "audio/ogg"), size: v.file_size, isAudio: true };
  }
  if (msg.audio?.file_id) { // فایل صوتی (mp3/m4a/…) که با دکمه‌ی «موسیقی» فرستاده شده
    const a = msg.audio;
    return { fileId: a.file_id, name: String(a.file_name ?? "audio.mp3"), mime: String(a.mime_type ?? ""), size: a.file_size, isAudio: true };
  }
  if (msg.document?.file_id) {
    const d = msg.document;
    const name = String(d.file_name ?? "file"), mime = String(d.mime_type ?? "");
    const isAudio = mime.startsWith("audio/") || AUDIO_EXT.has((name.split(".").pop() || "").toLowerCase());
    return { fileId: d.file_id, name, mime, size: d.file_size, ...(isAudio ? { isAudio: true } : {}) };
  }
  if (Array.isArray(msg.photo) && msg.photo.length) {
    const sizes = [...msg.photo].sort((a: any, b: any) => (a.file_size ?? 0) - (b.file_size ?? 0));
    const pick = [...sizes].reverse().find((p: any) => (p.file_size ?? 0) <= VISION_MAX_IMAGE_BYTES) ?? sizes[0];
    return { fileId: pick.file_id, name: "photo.jpg", mime: "image/jpeg", size: pick.file_size, isPhoto: true };
  }
  return null;
}

const extOf = (name: string, mime: string) => {
  const e = (name.split(".").pop() || "").toLowerCase();
  if (e && e !== name.toLowerCase()) return e;
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime.startsWith("image/jpeg")) return "jpg";
  if (mime.startsWith("text/")) return "txt";
  if (mime.startsWith("audio/")) return /mpeg|mp3/.test(mime) ? "mp3" : /mp4|m4a|aac/.test(mime) ? "m4a" : /wav/.test(mime) ? "wav" : /flac/.test(mime) ? "flac" : "ogg";
  return "";
};

const isSupportedExt = (ext: string) => TEXT_EXT.has(ext) || IMG_EXT.has(ext) || AUDIO_EXT.has(ext) || ["docx", "pptx", "xlsx", "pdf"].includes(ext);
const unsupportedFile = (): Extracted =>
  fail(`این نوع فایل پشتیبانی نمی‌شود. ${SUPPORTED_NOTE} بفرست (فایل‌های قدیمی doc/ppt/xls را ابتدا به docx/pptx/xlsx تبدیل کن).`);

/** فایل ۲۰ تا ۲۴ مگابایتی را تلگرام به ربات نمی‌دهد ولی وب می‌پذیرد ⇒ کاربر به نسخه‌ی وب هدایت می‌شود (آدرس مثل siteUrl در deck-service.ts) */
const tooBigForTelegram = (env: Env, size: number): Extracted => {
  const site = (env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");
  return size <= WEB_MAX_FILE
    ? fail(`حجم این فایل بیشتر از ۲۰ مگابایت است و تلگرام اجازه‌ی دریافتش را به ربات نمی‌دهد.\nفایل را در نسخه‌ی وب آپلود کن (تا ۲۴ مگابایت):\n${site}`)
    : fail(`حجم فایل حداکثر ۲۰ مگابایت در تلگرام (و ۲۴ مگابایت در نسخه‌ی وب ${site}) می‌تواند باشد.`);
};

/** خطای موقت (timeout، قطعی شبکه، 429 و 5xx) ← ارزش تلاش دوباره دارد؛ بقیه (مثل 400/404) دائمی‌اند */
const isTransient = (status?: number) => (status === undefined ? true : status === 429 || status >= 500);

/** مهلت هر تلاش بر اساس حجم فایل: حداقل ۳۰ ثانیه، حداکثر ۸۰ ثانیه */
const attemptTimeoutMs = (size?: number) => Math.min(80_000, 30_000 + Math.ceil((size ?? 0) / (1024 * 1024)) * 4_000);

const DOWNLOAD_ATTEMPTS = 3;

/**
 * getFile + دانلود فایل با تلاش مجدد؛ timeout یا قطعی گذرای تلگرام دیگر مستقیم به کاربر خطا نمی‌دهد.
 * (extractTelegramFile خطا را برمی‌گرداند، نه پرتاب می‌کند؛ پس retry خودِ step.do در Workflow هیچ‌وقت فعال نمی‌شد.)
 */
export async function downloadWithRetry(env: Env, ref: TgFileRef): Promise<{ ok: true; bytes: ArrayBuffer } | { ok: false; error: string }> {
  const generic = "دریافت فایل از تلگرام ممکن نشد؛ دوباره بفرست.";
  let lastMsg = "";
  for (let attempt = 1; attempt <= DOWNLOAD_ATTEMPTS; attempt++) {
    let status: number | undefined;
    try {
      const info = await tg<{ file_path?: string; file_size?: number }>(env, "getFile", { file_id: ref.fileId });
      if (!info.file_path) return { ok: false, error: generic };
      if ((info.file_size ?? 0) > TG_MAX_FILE) return tooBigForTelegram(env, info.file_size ?? 0) as { ok: false; error: string };
      const r = await fetch(fileUrl(env, info.file_path), { signal: AbortSignal.timeout(attemptTimeoutMs(info.file_size ?? ref.size)) }); // تلگرام یا بله (از پرچم env.PLATFORM)
      if (!r.ok) { status = r.status; throw new Error(`HTTP ${r.status}`); }
      return { ok: true, bytes: await r.arrayBuffer() };
    } catch (e) {
      lastMsg = e instanceof Error ? e.message : String(e);
      console.error(`telegram file download (attempt ${attempt}/${DOWNLOAD_ATTEMPTS})`, lastMsg);
      if (!isTransient(status) || attempt === DOWNLOAD_ATTEMPTS) break;
      await new Promise((res) => setTimeout(res, 1_500 * attempt)); // ۱٫۵ و ۳ ثانیه
    }
  }
  return { ok: false, error: generic };
}

/** دانلود از تلگرام و استخراج متن؛ خطاها پیام فارسی آماده برای کاربر هستند */
export async function extractTelegramFile(env: Env, ref: TgFileRef, userId: string | number): Promise<Extracted> {
  const ext = extOf(ref.name, ref.mime);
  if (!isSupportedExt(ext)) return unsupportedFile();
  if (AUDIO_EXT.has(ext) && !deepgramEnabled(env)) return fail("ورودی صوتی فعال نیست؛ موضوع را به‌صورت متن بفرست.");
  if ((ref.size ?? 0) > TG_MAX_FILE) return tooBigForTelegram(env, ref.size ?? 0);

  const dl = await downloadWithRetry(env, ref);
  if (!dl.ok) return dl;
  const bytes = dl.bytes;
  return extractFileBytes(env, bytes, ref.name, ref.mime, userId);
}

/**
 * از بایت‌های فایل به متن؛ هسته‌ی مشترک ربات تلگرام و نسخه‌ی وب (web-ocr-workflow.ts)،
 * پس هر دو دقیقاً یک مسیر را می‌روند: toMarkdown ← (فقط اگر متنِ قابل‌قبولی نداشت = اسکن) OCR با مدل vision.
 */
export async function extractFileBytes(env: Env, bytes: ArrayBuffer, name: string, mime: string, userId: string | number): Promise<Extracted> {
  const ext = extOf(name, mime);
  if (!isSupportedExt(ext)) return unsupportedFile();
  if (bytes.byteLength > WEB_MAX_FILE) return fail("حجم فایل حداکثر ۲۴ مگابایت می‌تواند باشد.");

  // ویس/فایل صوتی ← متن (Deepgram). موضوعِ گفته‌شده ممکن است کوتاه باشد (مثل «ده اسلاید درباره‌ی …»)، پس حداقل ۳۰ نویسه‌ی فایل‌های متنی اینجا اعمال نمی‌شود
  if (AUDIO_EXT.has(ext)) {
    const r = await transcribeAudio(env, bytes, ext, userId);
    if (!r.ok) return fail(r.error);
    const text = tidy(r.text);
    return text.length < 3 ? fail("صدایی که قابل‌تشخیص باشد در فایل پیدا نشد؛ واضح‌تر بگو یا دوباره بفرست.") : { ok: true, text };
  }

  try {
    let text: string;
    if (TEXT_EXT.has(ext)) {
      const raw = new TextDecoder("utf-8").decode(bytes);
      text = ext.startsWith("htm") ? decodeXml(raw.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")) : raw;
    } else if (ext === "pdf") {
      const r = await readPdf(env, bytes, name, userId);
      if (!r.ok) return r;
      text = r.text;
    } else if (IMG_EXT.has(ext)) {
      const r = await readImage(env, bytes, ext === "png" ? "image/png" : "image/jpeg", userId);
      if (!r.ok) return r;
      text = r.text;
    } else {
      const zip = await JSZip.loadAsync(bytes);
      text = ext === "docx" ? await readDocx(zip) : ext === "pptx" ? await readPptx(zip) : await readXlsx(zip);
    }
    text = tidy(text);
    return text.length < 30 ? fail("متن قابل‌خواندنی در فایل پیدا نشد؛ فایل دیگری را امتحان کن.") : { ok: true, text };
  } catch (e) {
    console.error("extract file", ext, e instanceof Error ? e.message : e);
    return fail(e instanceof Error && /معتبر نیست/.test(e.message) ? e.message : "خواندن فایل ممکن نشد؛ فایل سالم‌تری را امتحان کن.");
  }
}
