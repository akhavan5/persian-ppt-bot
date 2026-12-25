/**
 * «ابزارها»: ابزارهای پولی که با همان اعتبار ساخت ارائه کار می‌کنند و در همه‌ی پلتفرم‌ها یکی‌اند
 * (ربات تلگرام/بله/روبیکا/ایتا/سروش‌پلاس، Mini Appها، سایت، اپ اندروید و iOS).
 *
 * قانون قیمت: هر ۲ پردازش = ۱ اعتبار؛ پردازشِ «آخرِ» هر دوتایی (یعنی دومی) اعتبار می‌گیرد.
 *   - دورِ جاری برای هر کاربر شمارنده‌ی toolruns:<uid> دارد (۰..۱ = تعداد پردازش‌های رایگانِ انجام‌شده).
 *   - پردازش اولِ دور: رایگان (شمارنده اتمی +۱).
 *   - پردازش دوم: ۱ اعتبار واقعی کم می‌شود (spendCredit؛ همان کسر اتمی ساخت ارائه) و دور از نو شروع می‌شود (شمارنده ۰).
 *     اعتبار نداشته باشد پردازش دوم انجام نمی‌شود (noCredit) و شمارنده روی ۱ می‌ماند.
 *   - پردازش ناموفق: رایگان ⇒ شمارنده ۱ واحد برمی‌گردد؛ پولی ⇒ یک «پردازش پولیِ برگشتی» (toolpaid:<uid>) می‌ماند که پردازش بعدی بدون کسر دوباره‌ی اعتبار از آن مصرف می‌شود.
 *   مدیرها نامحدودند (مثل ساخت ارائه).
 *
 * ابزار پنجم: چت با PDF (pdfchat.ts با کلید چرخشی) — PDF + یک پرسش ← پاسخ با ارجاع به شماره‌ی صفحه‌ها. هر «پرسش» یک پردازش است (همان شمارنده‌ی مشترک).
 *
 * ابزار ششم: موتور جستجوی هوشمند (search.ts با Exa) — پرسش ← پاسخ فارسی با منابع. هر «پرسش» یک پردازش است (همان شمارنده‌ی مشترک).
 *
 * ابزار هفتم: پاورپوینت گاما (gamma.ts) — موضوع ← فایل PPTX. قیمت جدا از شمارنده‌ی مشترک: هر ساخت ۱ اعتبار؛ تا ۳ صفحه برای همه، ۴ تا ۱۰ صفحه فقط با پلن فعال.
 *
 * ابزار چهارم: تولید عکس با هوش مصنوعی (images.ts؛ همان API و چرخش حساب تصویر اسلایدها). پرامپت فارسی با LLM به پرامپت انگلیسی بهتر تبدیل و هم‌زمان غربال می‌شود.
 *
 * ابزار سوم: OCR با مدل‌های vision (vision-ocr.ts) — عکس/جزوه/دست‌نوشته/PDF اسکن به متن و عکس جدول به Excel (xlsx.ts). همان شمارنده‌ی مشترک.
 *
 * ابزار دوم: متن به صدا با Gemini TTS (gemini-tts.ts؛ همان کلیدها و چرخش کلید اسلاید صوتی/پادکست). هر پردازش = یک متن تا ۳۰۰۰ نویسه؛ شمارنده‌ی «هر ۲ پردازش = ۱ اعتبار» بین دو ابزار مشترک است.
 *
 * ابزار اول: صدا به متن با Deepgram (deepgram.ts):
 *   stt     = ویس / فایل صوتی ← متن
 *   meeting = پیاده‌سازی جلسه (تشخیص گوینده‌ها + زمان‌بندی)
 */
import type { Env } from "./env";
import { hitLimit } from "./auth";
import { AUDIO_EXT, deepgramEnabled, deepgramListen, type Utterance } from "./deepgram";
import { WEB_MAX_FILE } from "./tg-file";
import { askQuick, hasKey } from "./llm";
import { GeminiError, ttsEnabled, ttsSpeak } from "./gemini-tts";
import { mp3Enabled, wavsToMp3 } from "./mp3";
import { prepareSpeech, splitSpeech } from "./tts-text";
import { audioSeconds } from "./wav";
import { parseAccounts } from "./accounts";
import { SEARCH_DAILY_MAX, searchToolEnabled } from "./search";
import { GAMMA_DAILY_MAX, GAMMA_FREE_PAGES, GAMMA_IMG_DAILY_MAX, GAMMA_MAX_PAGES, gammaEnabled } from "./gamma";
import { pdfchatEnabled, pdfchatEnd, pdfchatFollow, pdfchatStart, type PdfSession } from "./pdfchat";
import { editSupported, generateArt, nearestAspect, type Aspect } from "./images";
import { POSTERS, isPosterTpl, posterBgPrompt, posterEnabled, posterValues, renderPoster } from "./poster";
import { OCR_PAGE_SEP, ocrSmart } from "./vision-ocr";
import { XLSX_MIME, buildXlsx, type XCell } from "./xlsx";
import { bumpToolStat, getCredit, refundCredit, spendCredit, today, type CreditSource, type ToolStatTool, type Uid } from "./settings";

export const TOOL_RUNS_PER_CREDIT = 2;
/** سقف پردازش روزانه‌ی هر کاربر (ضدسوءاستفاده؛ هزینه‌ی Deepgram به ازای دقیقه است نه به ازای پردازش) */
export const TOOL_DAILY_MAX = 60;
/** سقف روزانه‌ی تولید عکس برای هر کاربر */
export const IMG_DAILY_MAX = 20;
export const TOOL_MAX_BYTES = WEB_MAX_FILE;

export type SttKind = "stt" | "meeting";
export const isSttKind = (x: unknown): x is SttKind => x === "stt" || x === "meeting";
export const STT_LANGS: Record<string, string> = { fa: "فارسی", en: "English", auto: "تشخیص خودکار" };
export const normSttLang = (x: unknown): string => (typeof x === "string" && x in STT_LANGS ? x : "fa");

export const TOOL_PRICE_NOTE = `هر ${TOOL_RUNS_PER_CREDIT.toLocaleString("fa-IR")} پردازش = ۱ اعتبار`;

/** پسوند مجاز صوتی از نام فایل یا نوع محتوا؛ خالی = نامعتبر */
export function audioExtOf(name: string, mime: string): string {
  const e = (name.split(".").pop() || "").toLowerCase();
  if (AUDIO_EXT.has(e)) return e;
  const m = mime.split(";")[0].trim().toLowerCase();
  if (/mpeg|mp3/.test(m)) return "mp3";
  if (/mp4|m4a|aac/.test(m)) return m.includes("aac") ? "aac" : "m4a";
  if (/wav/.test(m)) return "wav";
  if (/flac/.test(m)) return "flac";
  if (/webm/.test(m)) return "webm";
  if (/ogg|opus/.test(m)) return "ogg";
  if (/amr/.test(m)) return "amr";
  return "";
}

// ---------- شمارنده‌ی دور (اتمی روی D1، مثل اعتبار هدیه در settings.ts) ----------
const runsKey = (uid: Uid) => `toolruns:${uid}`; // پردازش‌های رایگانِ انجام‌شده در دور جاری (۰..FREE_PER_CYCLE)
const paidKey = (uid: Uid) => `toolpaid:${uid}`; // پردازش پولی‌ای که شکست خورد و دوباره قابل‌استفاده است
const FREE_PER_CYCLE = TOOL_RUNS_PER_CREDIT - 1;
const changed = (r: D1Result) => (r.meta?.changes ?? 0) > 0;
const rawDb = async (env: Env): Promise<D1Database> => { await env.KV.ready(); return env.DB; };
const isUnlimited = async (env: Env, uid: Uid) => (await getCredit(env, uid)).unlimited;

/** چند پردازش رایگان تا پردازش پولیِ بعدی مانده است (۰ ⇒ پردازش بعدی ۱ اعتبار می‌گیرد) */
export async function toolRunsLeft(env: Env, uid: Uid): Promise<number> {
  const used = Math.min(FREE_PER_CYCLE, Math.max(0, Number.parseInt((await env.KV.get(runsKey(uid))) ?? "0", 10) || 0));
  return FREE_PER_CYCLE - used;
}

export interface ToolStatus { enabled: boolean; ttsEnabled: boolean; ocrEnabled: boolean; imgEnabled: boolean; pdfEnabled: boolean; searchEnabled: boolean; gammaEnabled: boolean; hasPlan: boolean; perCredit: number; runsLeft: number; unlimited: boolean; credits: number }

export async function toolStatus(env: Env, uid: Uid): Promise<ToolStatus> {
  const [c, runs] = await Promise.all([getCredit(env, uid), toolRunsLeft(env, uid)]);
  return { enabled: deepgramEnabled(env), ttsEnabled: ttsEnabled(env), ocrEnabled: ocrEnabled(env), imgEnabled: imgEnabled(env), pdfEnabled: pdfEnabled(env), searchEnabled: searchToolEnabled(env), gammaEnabled: gammaEnabled(env), hasPlan: c.unlimited || c.plan > 0, perCredit: TOOL_RUNS_PER_CREDIT, runsLeft: c.unlimited ? 0 : runs, unlimited: c.unlimited, credits: c.unlimited ? 0 : c.total };
}

export type Charge =
  | { ok: true; unlimited: boolean; /** این پردازش پولی بود (۱ اعتبار کم شد یا پردازش پولیِ برگشتی مصرف شد) */ creditSpent: boolean; /** پردازش رایگان تا پردازش پولیِ بعدی */ runsLeft: number; /** ابزاری که شارژ شد (برای آمار شکست در refundToolRun) */ tool: ToolStatTool; /** پاورپوینت گاما: اعتبار مستقیم کم شده (نه شمارنده‌ی مشترک) */ credit?: { source: CreditSource; day: string } }
  | { ok: false; error: string; status: number; noCredit?: boolean; needPlan?: boolean };

/** پیش‌شرط‌ها + کسر یک پردازش. بعد از موفقیت، اگر کار شکست خورد حتماً refundToolRun صدا زده شود. */
export const ocrEnabled = (env: Env): boolean => parseAccounts(env).length > 0;
export const imgEnabled = (env: Env): boolean => parseAccounts(env).length > 0;
export const pdfEnabled = (env: Env): boolean => pdfchatEnabled(env);
export const toolEnabled = (env: Env, tool: ToolStatTool): boolean => tool === "gamma" || tool === "gammaimg" ? gammaEnabled(env) : tool === "search" ? searchToolEnabled(env) : tool === "tts" ? ttsEnabled(env) : tool === "ocr" ? ocrEnabled(env) : tool === "img" ? imgEnabled(env) : tool === "pdf" ? pdfEnabled(env) : deepgramEnabled(env);

export async function chargeToolRun(env: Env, uid: Uid, tool: ToolStatTool = "stt"): Promise<Charge> {
  const c = await chargeToolCore(env, uid, tool);
  if (!c.ok) return c;
  await bumpToolStat(env, tool, "started").catch((e) => console.error("tool stat", e)); // گزارش هفتگی پنل مدیر
  return { ...c, tool };
}

async function chargeToolCore(env: Env, uid: Uid, tool: ToolStatTool): Promise<Omit<Extract<Charge, { ok: true }>, "tool"> | Extract<Charge, { ok: false }>> {
  if (!toolEnabled(env, tool)) return { ok: false, error: "این ابزار فعلاً فعال نیست.", status: 404 };
  if (await hitLimit(env, `toolday:${uid}:${today()}`, TOOL_DAILY_MAX, 172_800)) {
    return { ok: false, error: "سقف پردازش امروزت برای ابزارها تمام شد؛ فردا دوباره امتحان کن.", status: 429 };
  }
  // تولید عکس گران‌ترین ابزار است: سقف روزانه‌ی جدا (شامل مدیرها هم می‌شود تا کلید API هدر نرود)
  if (tool === "img" && (await hitLimit(env, `toolimg:${uid}:${today()}`, IMG_DAILY_MAX, 172_800))) {
    return { ok: false, error: `سقف ساخت عکس امروزت (${IMG_DAILY_MAX.toLocaleString("fa-IR")} عکس) تمام شد؛ فردا دوباره امتحان کن.`, status: 429 };
  }
  // چت با PDF هم از سهمیه‌ی ماهانه‌ی کلیدهای سرویس مصرف می‌کند: سقف روزانه‌ی جدا (شامل مدیرها)
  if (tool === "pdf" && (await hitLimit(env, `toolpdf:${uid}:${today()}`, PDF_DAILY_MAX, 172_800))) {
    return { ok: false, error: `سقف پرسش از PDF امروزت (${PDF_DAILY_MAX.toLocaleString("fa-IR")} پرسش) تمام شد؛ فردا دوباره امتحان کن.`, status: 429 };
  }
  if (tool === "search" && (await hitLimit(env, `toolsearch:${uid}:${today()}`, SEARCH_DAILY_MAX, 172_800))) {
    return { ok: false, error: `سقف جستجوی امروزت (${SEARCH_DAILY_MAX.toLocaleString("fa-IR")} جستجو) تمام شد؛ فردا دوباره امتحان کن.`, status: 429 };
  }
  if (await isUnlimited(env, uid)) return { ok: true, unlimited: true, creditSpent: false, runsLeft: 0 };
  const db = await rawDb(env);

  // ۰) پردازش پولیِ برگشتی (دفعه‌ی قبل شکست خورد؛ پولش را داده‌ای)
  const back = await db.prepare("UPDATE kv SET v = CAST(CAST(v AS INTEGER) - 1 AS TEXT) WHERE k = ?1 AND CAST(v AS INTEGER) > 0").bind(paidKey(uid)).run();
  if (changed(back)) return { ok: true, unlimited: false, creditSpent: true, runsLeft: await toolRunsLeft(env, uid) };

  // ۱) پردازشِ اولِ دور: رایگان
  await db.prepare("INSERT OR IGNORE INTO kv (k, v, exp) VALUES (?1, '0', NULL)").bind(runsKey(uid)).run();
  const up = await db.prepare("UPDATE kv SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT) WHERE k = ?1 AND CAST(v AS INTEGER) < ?2").bind(runsKey(uid), FREE_PER_CYCLE).run();
  if (changed(up)) return { ok: true, unlimited: false, creditSpent: false, runsLeft: await toolRunsLeft(env, uid) };

  // ۲) پردازش آخرِ دور: ۱ اعتبار واقعی؛ بعدش دور از نو شروع می‌شود
  const q = await spendCredit(env, uid);
  if (!q.ok) return { ok: false, error: "اعتبارت تمام شده است.", status: 402, noCredit: true };
  await db.prepare("UPDATE kv SET v = '0' WHERE k = ?1").bind(runsKey(uid)).run();
  return { ok: true, unlimited: false, creditSpent: true, runsLeft: FREE_PER_CYCLE };
}

export const GAMMA_PLAN_MSG = `ساخت بیش از ${GAMMA_FREE_PAGES.toLocaleString("fa-IR")} صفحه (تا ${GAMMA_MAX_PAGES.toLocaleString("fa-IR")} صفحه) مخصوص کاربران دارای پلن است.`;
export const GAMMA_PRICE_NOTE = `تا ${GAMMA_FREE_PAGES.toLocaleString("fa-IR")} صفحه مثل بقیه‌ی ابزارها (${TOOL_PRICE_NOTE})؛ ${(GAMMA_FREE_PAGES + 1).toLocaleString("fa-IR")} تا ${GAMMA_MAX_PAGES.toLocaleString("fa-IR")} صفحه فقط با پلن، هر ساخت ۱ اعتبار. موتور Gamma 5 تا ${GAMMA_FREE_PAGES.toLocaleString("fa-IR")} صفحه هم هر ساخت ۱ اعتبار است`;

/** تعداد صفحه‌ی معتبر (۱ تا ۱۰) */
export const normGammaPages = (x: unknown): number => {
  const n = Math.floor(Number(x));
  return Number.isFinite(n) ? Math.min(GAMMA_MAX_PAGES, Math.max(1, n)) : GAMMA_FREE_PAGES;
};

/** کسر هزینه‌ی «پاورپوینت گاما». Classic تا ۳ صفحه: یک «پردازش» از شمارنده‌ی مشترک. Gamma 5 تا ۳ صفحه: ۱ اعتبار کامل. بیش از ۳ صفحه (هر دو موتور): فقط با پلن، ۱ اعتبار پلن. */
export async function chargeGammaRun(env: Env, uid: Uid, pages: number, engine: "classic" | "g5" = "classic"): Promise<Charge> {
  if (!gammaEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست.", status: 404 };
  const c = await getCredit(env, uid);
  const big = pages > GAMMA_FREE_PAGES; // تا ۳ صفحه پایین‌تر از همان مسیر بقیه‌ی ابزارها می‌رود
  if (big && !c.unlimited && c.plan <= 0) return { ok: false, error: GAMMA_PLAN_MSG, status: 402, noCredit: true, needPlan: true };
  if (await hitLimit(env, `toolgamma:${uid}:${today()}`, GAMMA_DAILY_MAX, 172_800)) {
    return { ok: false, error: `سقف ساخت امروزت با گاما (${GAMMA_DAILY_MAX.toLocaleString("fa-IR")} ارائه) تمام شد؛ فردا دوباره امتحان کن.`, status: 429 };
  }
  if (!big && engine !== "g5") return await chargeToolRun(env, uid, "gamma");
  const q = await spendCredit(env, uid);
  if (!q.ok) return { ok: false, error: "اعتبارت تمام شده است.", status: 402, noCredit: true };
  // اعتبار پلن هم‌زمان تمام شده باشد و از اعتبار هدیه کم شده باشد ⇒ برگردان
  if (big && !q.unlimited && q.source !== "plan") {
    await refundCredit(env, uid, q.source, q.day);
    return { ok: false, error: GAMMA_PLAN_MSG, status: 402, noCredit: true, needPlan: true };
  }
  await bumpToolStat(env, "gamma", "started").catch((e) => console.error("tool stat", e));
  return { ok: true, unlimited: q.unlimited, creditSpent: !q.unlimited, runsLeft: 0, tool: "gamma", credit: { source: q.source, day: q.day } };
}

export const GAMMA_IMG_PRICE_NOTE = "هر تصویر ۱ اعتبار";
/** کسر هزینه‌ی «تصویرساز گاما»: هر تصویر ۱ اعتبار کامل (هر منبع اعتبار). */
export async function chargeGammaImage(env: Env, uid: Uid): Promise<Charge> {
  if (!gammaEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست.", status: 404 };
  if (await hitLimit(env, `toolgammaimg:${uid}:${today()}`, GAMMA_IMG_DAILY_MAX, 172_800)) {
    return { ok: false, error: `سقف امروزت در تصویرساز گاما (${GAMMA_IMG_DAILY_MAX.toLocaleString("fa-IR")} تصویر) تمام شد؛ فردا دوباره امتحان کن.`, status: 429 };
  }
  const q = await spendCredit(env, uid);
  if (!q.ok) return { ok: false, error: "اعتبارت تمام شده است.", status: 402, noCredit: true };
  await bumpToolStat(env, "gammaimg", "started").catch((e) => console.error("tool stat", e));
  return { ok: true, unlimited: q.unlimited, creditSpent: !q.unlimited, runsLeft: 0, tool: "gammaimg", credit: { source: q.source, day: q.day } };
}

/** برگرداندن یک پردازش بعد از شکست (اتمی). برای مدیر (نامحدود) بی‌اثر است. */
export async function refundToolRun(env: Env, uid: Uid, charge: { unlimited: boolean; creditSpent?: boolean; tool?: ToolStatTool; credit?: { source: CreditSource; day: string } }): Promise<void> {
  if (charge.tool) await bumpToolStat(env, charge.tool, "fail").catch((e) => console.error("tool stat", e)); // هر شکست = یک refund (مدیر نامحدود هم شمرده می‌شود)
  if (charge.unlimited) return;
  if (charge.credit) return await refundCredit(env, uid, charge.credit.source, charge.credit.day);
  const db = await rawDb(env);
  if (charge.creditSpent) {
    await db.prepare("INSERT INTO kv (k, v, exp) VALUES (?1, '1', NULL) ON CONFLICT(k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + 1 AS TEXT), exp = NULL").bind(paidKey(uid)).run();
  } else {
    await db.prepare("UPDATE kv SET v = CAST(CAST(v AS INTEGER) - 1 AS TEXT) WHERE k = ?1 AND CAST(v AS INTEGER) > 0").bind(runsKey(uid)).run();
  }
}

/** یادداشتِ انتهای پاسخ: جزئیات دور و پردازش‌های رایگان به کاربر نشان داده نمی‌شود (فقط «هر ۲ پردازش = ۱ اعتبار» در رابط‌ها آمده است) */
export function runsNote(_c: { unlimited: boolean; runsLeft: number }): string {
  return "";
}

// ---------- گزینه‌های کاربر ----------
/** گزینه‌های پردازش (همه اختیاری)؛ همه‌ی کلاینت‌ها (وب، مینی‌اپ، اپ‌ها، ربات) همین‌ها را می‌فرستند */
export interface ToolOpts {
  /** شروع هر بند با زمان [mm:ss]؛ پیش‌فرض: جلسه روشن، ویس خاموش */
  timestamps?: boolean;
  /** تفکیک گوینده‌ها (در «جلسه» همیشه روشن است) */
  speakers?: boolean;
  /** خلاصه‌ی هوشمند (خلاصه، نکات کلیدی، تصمیم‌ها و اقدام‌ها) با هوش مصنوعی؛ هزینه‌ی جدا ندارد */
  summary?: boolean;
  /** واژگان تخصصی و نام‌ها برای دقت بیشتر (حداکثر ۲۰ مورد) */
  terms?: string[];
}

const bool = (x: string | null | undefined): boolean | undefined => x === "1" || x === "true" ? true : x === "0" || x === "false" ? false : undefined;

/** نرمال‌سازی واژگان: جداکننده‌ی کاما/خط/«،» و «؛»؛ هر مورد حداکثر ۴۰ نویسه، حداکثر ۲۰ مورد، بدون تکرار */
export function normTerms(raw: string | string[] | null | undefined): string[] {
  const parts = Array.isArray(raw) ? raw : String(raw ?? "").split(/[\n,،;؛]+/);
  const out: string[] = [];
  for (const t of parts) {
    const v = t.replace(/\s+/g, " ").trim().slice(0, 40);
    if (v && !out.includes(v)) out.push(v);
    if (out.length >= 20) break;
  }
  return out;
}

/** گزینه‌ها از query (وب/اپ): timestamps=1&speakers=1&summary=1&terms=… */
export function parseToolOpts(q: URLSearchParams): ToolOpts {
  return { timestamps: bool(q.get("timestamps")), speakers: bool(q.get("speakers")), summary: bool(q.get("summary")), terms: normTerms((q.get("terms") ?? "").slice(0, 900)) };
}

// ---------- صدا به متن ----------
const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, "0"), ss = String(r).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

/** بندهای پشت‌سرهم یک گوینده را یکی می‌کند: «[۰۰:۱۲] گوینده ۱: …» (شماره‌ی گوینده‌ها از ۱) */
export function formatMeeting(utts: Utterance[], o: { speakers?: boolean; timestamps?: boolean } = { speakers: true, timestamps: true }): string {
  const out: string[] = [];
  let cur: { speaker: number; start: number; parts: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const t = o.timestamps ? `[${fmtTime(cur.start)}] ` : "";
    const sp = o.speakers ? `گوینده ${(cur.speaker + 1).toLocaleString("fa-IR")}: ` : "";
    out.push(`${t}${sp}${cur.parts.join(" ")}`);
  };
  for (const u of utts) {
    if (o.speakers && cur && cur.speaker === u.speaker) cur.parts.push(u.text);
    else { flush(); cur = { speaker: u.speaker, start: u.start, parts: [u.text] }; }
  }
  flush();
  return out.join("\n\n");
}

/** خروجی Workflow حداکثر ۱ مگابایت است (فارسی ≈ ۲–۳ بایت برای هر نویسه) */
export const TOOL_MAX_OUT_CHARS = 120_000;
const MAX_SEGMENTS = 2500;

/** بند زمان‌بندی‌شده برای خروجی SRT/VTT در کلاینت */
export interface Segment { s: number; e: number; sp: number; t: string }

export type SttOut =
  | { ok: true; text: string; summary: string; segments: Segment[]; seconds: number; speakers: number }
  | { ok: false; error: string };

const SUMMARY_SYSTEM =
  "تو دستیار تهیه‌ی صورت‌جلسه و خلاصه‌ی گفتار هستی. فقط بر اساس متن پیاده‌شده بنویس و چیزی از خودت اضافه نکن؛ " +
  "اگر مطلبی در متن نیست، همان بخش را بنویس «ذکر نشد» یا حذفش کن. خروجی فارسی روان، کوتاه (حداکثر ۲۵۰ کلمه)، بدون مقدمه و بدون ستاره‌ی مارک‌داون، " +
  "با این بخش‌ها و هر مورد در یک خط با «• »: «خلاصه:» (۲ تا ۴ جمله)، «نکات کلیدی:»، «تصمیم‌ها:»، «اقدام‌ها:» (هر اقدام با مسئول و مهلت، اگر گفته شده). " +
  "متن ممکن است خطای تشخیص گفتار داشته باشد؛ نام‌ها و عددهای مبهم را حدسی کامل نکن.";

/** خلاصه‌ی هوشمند؛ هر خطا/نبودن کلید ⇒ رشته‌ی خالی (خلاصه اختیاری است و نباید پردازش را خراب کند) */
async function summarize(env: Env, text: string, meeting: boolean): Promise<string> {
  if (!hasKey(env) || text.length < 200) return "";
  try {
    const out = await askQuick(env, SUMMARY_SYSTEM, `${meeting ? "متن یک جلسه" : "متن یک صدا"} (ممکن است گوینده و زمان داشته باشد):\n\n${text.slice(0, 60_000)}`, { maxTokens: 700, timeoutMs: 60_000 });
    return out.replace(/\*\*/g, "").trim().slice(0, 4000);
  } catch (e) {
    console.error("tool summary", e instanceof Error ? e.message.slice(0, 200) : e);
    return "";
  }
}

/** صدا ← متن (بدون هیچ کسر اعتباری؛ کسر/برگشت با فراخواننده است) */
export async function runStt(env: Env, bytes: ArrayBuffer, ext: string, kind: SttKind, lang: string, o: ToolOpts = {}): Promise<SttOut> {
  if (!AUDIO_EXT.has(ext)) return { ok: false, error: "فرمت صوتی پشتیبانی نمی‌شود (mp3، m4a، wav، ogg، opus، flac، aac، webm)." };
  if (bytes.byteLength > TOOL_MAX_BYTES) return { ok: false, error: "حجم فایل حداکثر ۲۴ مگابایت می‌تواند باشد." };
  if (bytes.byteLength < 100) return { ok: false, error: "فایل صوتی معتبر نیست؛ فایل دیگری را امتحان کن." };
  const meeting = kind === "meeting";
  const speakers = meeting || !!o.speakers;
  const timestamps = o.timestamps ?? meeting; // جلسه: زمان‌بندی پیش‌فرض روشن؛ ویس: خاموش
  const r = await deepgramListen(env, bytes, ext, { diarize: speakers, lang, terms: o.terms });
  if (!r.ok) return r;
  const nSpeakers = new Set(r.utterances.map((u) => u.speaker)).size;
  // اگر Deepgram بند نداد (مثلاً صدای بسیار کوتاه)، همان متن ساده برگردانده می‌شود
  let text = r.utterances.length && (speakers || timestamps) ? formatMeeting(r.utterances, { speakers, timestamps }) : r.paragraphs;
  text = text.slice(0, TOOL_MAX_OUT_CHARS);
  const segments: Segment[] = r.utterances.slice(0, MAX_SEGMENTS).map((u) => ({ s: Math.round(u.start * 100) / 100, e: Math.round(u.end * 100) / 100, sp: u.speaker, t: u.text }));
  const summary = o.summary ? await summarize(env, text, meeting) : "";
  return { ok: true, text, summary, segments, seconds: Math.round(r.duration), speakers: speakers ? nSpeakers : 0 };
}

// ---------- متن به صدا (Gemini TTS) ----------
export const TTS_MAX_CHARS = 3000;

/** صداهای آماده‌ی Gemini (نام فنی ⇒ برچسب فارسی)؛ جنسیت و حال‌وهوا طبق دسته‌بندی خود Gemini */
export const TTS_VOICES: { id: string; label: string }[] = [
  { id: "Kore", label: "کُره — زن، شفاف و قاطع" },
  { id: "Aoede", label: "آئود — زن، سبک و روان" },
  { id: "Zephyr", label: "زفیر — زن، روشن و پرانرژی" },
  { id: "Sulafat", label: "سولافات — زن، گرم" },
  { id: "Puck", label: "پاک — مرد، شاداب" },
  { id: "Charon", label: "کارون — مرد، آموزنده" },
  { id: "Orus", label: "اوروس — مرد، محکم" },
  { id: "Achird", label: "آخرد — مرد، صمیمی" },
];
/** سبک گفتار (توضیح انگلیسی برای مدل؛ برچسب فارسی برای کاربر) */
export const TTS_STYLES: Record<string, { label: string; en: string }> = {
  natural: { label: "طبیعی و گفتاری", en: "natural, relaxed conversational speech, like a person talking to a friend" },
  formal: { label: "رسمی و خبری", en: "clear, formal and professional tone, like a news presenter" },
  warm: { label: "گرم و دوستانه", en: "warm, friendly and smiling tone" },
  story: { label: "آرام و روایی (کتاب صوتی)", en: "calm, expressive storytelling voice, like an audiobook narrator" },
  energetic: { label: "پرانرژی (تبلیغ)", en: "energetic, upbeat and enthusiastic, like a radio ad" },
};
export const TTS_PACES: Record<string, { label: string; en: string }> = {
  slow: { label: "آهسته", en: "Speak a little slower than normal, with clear pauses." },
  normal: { label: "معمولی", en: "" },
  fast: { label: "تند", en: "Speak at a brisk, faster-than-normal pace." },
};
export const isTtsVoice = (x: unknown): x is string => typeof x === "string" && TTS_VOICES.some((v) => v.id === x);

/** گزینه‌های ساخت صدا (همه‌ی کلاینت‌ها همین‌ها را می‌فرستند) */
export interface TtsOpts { voice: string; style: string; pace: string; lang: "fa" | "en" }
export const normTtsOpts = (o: { voice?: unknown; style?: unknown; pace?: unknown; lang?: unknown }): TtsOpts => ({
  voice: isTtsVoice(o.voice) ? o.voice : "Kore",
  style: typeof o.style === "string" && o.style in TTS_STYLES ? o.style : "natural",
  pace: typeof o.pace === "string" && o.pace in TTS_PACES ? o.pace : "normal",
  lang: o.lang === "en" ? "en" : "fa",
});

export type TtsOut = { ok: true; bytes: Uint8Array; mime: string; ext: "mp3" | "wav"; seconds: number } | { ok: false; error: string };

/** متن ← صدا (بدون هیچ کسر اعتباری؛ کسر/برگشت با فراخواننده است). خروجی MP3 (اگر فشرده‌ساز در دسترس باشد) وگرنه WAV. */
export async function runTts(env: Env, text: string, o: TtsOpts): Promise<TtsOut> {
  if (!ttsEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست." };
  const raw = String(text ?? "").trim();
  if (raw.length < 2) return { ok: false, error: "متنی برای تبدیل به صدا وارد کن." };
  if (raw.length > TTS_MAX_CHARS) return { ok: false, error: `متن حداکثر ${TTS_MAX_CHARS.toLocaleString("fa-IR")} نویسه می‌تواند باشد؛ آن را در چند بار بفرست.` };
  const speech = prepareSpeech(raw, o.lang); // عدد به حروف، حذف لینک و نشانه‌ها: TTS اعداد و نشانه‌ها را بد می‌خواند
  const chunks = splitSpeech(speech, 1000);
  if (!chunks.length) return { ok: false, error: "متن قابل‌خواندن پیدا نشد؛ متن واضح‌تری بنویس." };
  const style = [TTS_STYLES[o.style].en, TTS_PACES[o.pace].en].filter(Boolean).join(". ");
  try {
    const wav = await ttsSpeak(env, chunks, { voice: o.voice, style });
    const seconds = Math.round(audioSeconds(wav));
    if (mp3Enabled(env)) {
      try {
        const [mp3] = await wavsToMp3(env, 1, async () => wav);
        if (mp3 && mp3.length > 0) return { ok: true, bytes: mp3, mime: "audio/mpeg", ext: "mp3", seconds };
      } catch (e) { console.error("tts mp3", e instanceof Error ? e.message.slice(0, 200) : e); } // فشرده‌سازی نشد ⇒ WAV
    }
    return { ok: true, bytes: wav, mime: "audio/wav", ext: "wav", seconds };
  } catch (e) {
    console.error("tool tts", e instanceof Error ? e.message.slice(0, 300) : e);
    return { ok: false, error: e instanceof GeminiError && e.fatal ? "ساخت صدا برای این متن ممکن نشد؛ متن را کمی تغییر بده." : "ساخت صدا ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
  }
}

// ---------- OCR: عکس / جزوه / دست‌نوشته / PDF اسکن به متن و عکس جدول به Excel ----------
export type OcrMode = "text" | "notes" | "handwriting" | "table";
export const OCR_MODES: Record<OcrMode, string> = { text: "عکس یا PDF اسکن به متن", notes: "عکس جزوه و کتاب", handwriting: "دست‌نوشته", table: "عکس جدول به اکسل" };
export const isOcrMode = (x: unknown): x is OcrMode => typeof x === "string" && x in OCR_MODES;
export const OCR_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
/** حجم ورودی: تصویر ≤ ۴ مگابایت (سقف مدل vision؛ کلاینت‌ها پیش از ارسال کوچکش می‌کنند)، PDF ≤ ۲۴ مگابایت */
export const OCR_IMAGE_MAX = 4_000_000;

/** گزینه‌های OCR: اعداد (digits: keep|fa|en)، یکپارچه‌سازی خط‌ها (reflow) و تبدیل سلول‌های عددی جدول به عدد اکسل (numbers) */
export interface OcrOpts { digits: "keep" | "fa" | "en"; reflow: boolean; numbers: boolean }
export const normOcrOpts = (o: { digits?: unknown; reflow?: unknown; numbers?: unknown }): OcrOpts => ({
  digits: o.digits === "fa" || o.digits === "en" ? o.digits : "keep",
  reflow: o.reflow === true || o.reflow === "1" || o.reflow === "true",
  numbers: !(o.numbers === false || o.numbers === "0" || o.numbers === "false"), // پیش‌فرض روشن
});
export function parseOcrOpts(q: URLSearchParams): OcrOpts { return normOcrOpts({ digits: q.get("digits"), reflow: q.get("reflow"), numbers: q.get("numbers") }); }

const OCR_TAIL = "Output ONLY the result, with no explanation, no translation and no markdown fences. If the image has no readable content, output exactly: EMPTY";
const OCR_PROMPTS: Record<Exclude<OcrMode, "text">, string> = {
  notes:
    "This is a photo or scan of class notes or a textbook page (usually Persian/Farsi, right-to-left, sometimes with English terms and formulas). " +
    "Transcribe ALL text in reading order. Keep the structure: each heading on its own line, each list item on its own line (keep the original numbers or start with '- '), formulas, units and English terms exactly as written. " +
    "Write tables row by row with ' | ' between cells. Do not summarize. Ignore shadows, page edges and decorations. If a word is unreadable write [؟]. " + OCR_TAIL,
  handwriting:
    "This image shows HANDWRITTEN text (usually Persian/Farsi, right-to-left; may include English and digits). Read it carefully and transcribe exactly what is written, line by line, in reading order. " +
    "Do not correct spelling, do not complete or guess missing words, never invent names or numbers. If a word is unreadable or uncertain write [؟] instead of guessing. " + OCR_TAIL,
  table:
    "This image shows a table (often Persian/Farsi, right-to-left; may contain digits, dates, amounts and names). Extract it as ONE JSON object: {\"headers\":[...],\"rows\":[[...],...]}. " +
    "Rules: the first visual row is the header unless there is clearly no header (then use headers [\"ستون ۱\",\"ستون ۲\",...]); every row has exactly as many cells as headers; " +
    "list the cells of each row in the table's natural reading order (right-to-left for Persian tables, left-to-right for English tables); keep each cell's text exactly as written (do not translate, fix or calculate anything; keep digits as they appear); " +
    "for merged cells repeat the value in every covered cell; use \"\" for an empty cell; skip decorative rows. " + OCR_TAIL,
};

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toEnDigits = (s: string) => s.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
const toFaDigits = (s: string) => toEnDigits(s).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
const applyDigits = (s: string, m: OcrOpts["digits"]) => (m === "en" ? toEnDigits(s) : m === "fa" ? toFaDigits(s) : s);

/** خطوط شکسته‌ی یک پاراگراف را به هم می‌چسباند؛ سرفصل/فهرست/جدول و پایان جمله جدا می‌ماند */
export function reflowText(t: string): string {
  const out: string[] = [];
  let cur = "";
  for (const line of t.split("\n")) {
    const l = line.trim();
    if (!l) { if (cur) { out.push(cur); cur = ""; } out.push(""); continue; }
    if (/^([-•*✔]|\d+[.)\-]|#)/.test(l) || l.includes(" | ")) { if (cur) out.push(cur); cur = ""; out.push(l); continue; }
    if (!cur) cur = l;
    else if (/[.!؟?:؛…]$/.test(cur)) { out.push(cur); cur = l; }
    else cur += " " + l;
  }
  if (cur) out.push(cur);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** عدد خالص (فارسی/لاتین، جداکننده‌ی هزارگان و ممیز فارسی) ← عدد؛ کد و شماره‌ی با صفر اول و عددهای خیلی بلند متن می‌مانند */
export function cellValue(raw: string, asNumber: boolean): XCell {
  const s = raw.trim();
  if (!asNumber || !s) return s;
  const t = toEnDigits(s).replace(/[٬,،\s]/g, "").replace(/٫/g, ".");
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return s;
  const digits = t.replace(/^[+-]/, "").split(".")[0];
  if ((digits.length > 1 && digits.startsWith("0") && !t.includes(".")) || digits.length > 15) return s;
  const n = Number(t);
  return Number.isFinite(n) ? n : s;
}

export interface OcrTable { headers: string[]; rows: string[][] }

/** خروجی مدل (JSON یا، اگر خراب بود، سطرهای با «|» یا تب) ← جدول؛ چند صفحه به هم می‌چسبند */
export function parseTable(raw: string): OcrTable | null {
  const parts = raw.split(OCR_PAGE_SEP).map((x) => x.trim()).filter(Boolean);
  let headers: string[] | null = null;
  const rows: string[][] = [];
  for (const part of parts) {
    let h: string[] | null = null, r: string[][] = [];
    const a = part.indexOf("{"), b = part.lastIndexOf("}");
    if (a >= 0 && b > a) {
      try {
        const j = JSON.parse(part.slice(a, b + 1).replace(/,\s*([\]}])/g, "$1")) as { headers?: unknown; rows?: unknown };
        if (Array.isArray(j.headers) && Array.isArray(j.rows)) {
          h = j.headers.map((c) => String(c ?? "").trim());
          r = (j.rows as unknown[]).filter(Array.isArray).map((row) => (row as unknown[]).map((c) => String(c ?? "").trim()));
        }
      } catch { /* به تجزیه‌ی خطی می‌رویم */ }
    }
    if (!h) { // fallback: هر خط یک سطر، سلول‌ها با | یا تب
      const lines = part.replace(/```\w*/g, "").split("\n").map((l) => l.trim()).filter((l) => l && !/^[|\s:+-]+$/.test(l));
      const cells = lines.map((l) => (l.includes("|") ? l.replace(/^\||\|$/g, "").split("|") : l.split("\t")).map((c) => c.trim()));
      if (cells.length >= 1 && cells.some((c) => c.length > 1)) { h = cells[0]; r = cells.slice(1); }
    }
    if (!h) continue;
    if (!headers) headers = h;
    else if (h.join("\u0000") !== headers.join("\u0000")) r = [h, ...r]; // صفحه‌ی بعد سرتیتر تکراری نداشت؛ سطر اول داده است
    rows.push(...r);
  }
  if (!headers || (!rows.length && headers.length < 2)) return null;
  const nCols = Math.min(40, Math.max(headers.length, ...rows.map((r) => r.length), 1));
  const fix = (r: string[]) => Array.from({ length: nCols }, (_, i) => r[i] ?? "");
  const hs = fix(headers).map((x, i) => x || `ستون ${(i + 1).toLocaleString("fa-IR")}`);
  return { headers: hs, rows: rows.slice(0, 2000).map(fix) };
}

export interface OcrDone {
  ok: true; mode: OcrMode; text: string; pages: number;
  /** فقط حالت جدول */
  table?: { headers: string[]; rows: string[][]; count: number; xlsx: Uint8Array };
}
export type OcrOut = OcrDone | { ok: false; error: string };

export async function runOcr(env: Env, bytes: ArrayBuffer, mime: string, mode: OcrMode, o: OcrOpts): Promise<OcrOut> {
  if (!ocrEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست." };
  if (!OCR_MIMES.has(mime)) return { ok: false, error: "فقط عکس (jpg، png، webp) یا PDF پشتیبانی می‌شود." };
  if (mime !== "application/pdf" && bytes.byteLength > OCR_IMAGE_MAX) return { ok: false, error: "حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن." };
  if (bytes.byteLength > TOOL_MAX_BYTES) return { ok: false, error: "حجم فایل حداکثر ۲۴ مگابایت می‌تواند باشد." };
  if (bytes.byteLength < 200) return { ok: false, error: "فایل معتبر نیست؛ فایل دیگری را امتحان کن." };
  const r = await ocrSmart(env, bytes, mime, mode === "text" ? {} : { prompt: OCR_PROMPTS[mode], plain: mode === "table" });
  if (!r.ok) return r;
  const pages = r.text.split(OCR_PAGE_SEP).length;

  if (mode === "table") {
    const t = parseTable(r.text);
    if (!t) return { ok: false, error: "جدولی در تصویر تشخیص داده نشد؛ عکس را صاف و نزدیک‌تر بگیر (بدون سایه و کج‌شدگی) یا حالت «عکس به متن» را امتحان کن." };
    const asNum = o.numbers && o.digits !== "fa"; // ارقام فارسی را فقط وقتی «عدد» می‌کنیم که کاربر ارقام فارسی نخواسته باشد
    const headers = t.headers.map((h) => applyDigits(h, o.digits));
    const rows: XCell[][] = t.rows.map((row) => row.map((c) => cellValue(applyDigits(c, o.digits), asNum)));
    const widths = headers.map((h, i) => Math.min(50, Math.max(10, Math.ceil(Math.max(h.length, ...rows.slice(0, 200).map((rw) => String(rw[i] ?? "").length)) * 1.3) + 3)));
    const xlsx = await buildXlsx("جدول", headers, rows, widths);
    const text = [headers.join(" | "), ...t.rows.map((rw) => rw.map((c) => applyDigits(c, o.digits)).join(" | "))].join("\n");
    return { ok: true, mode, text: text.slice(0, TOOL_MAX_OUT_CHARS), pages, table: { headers, rows: t.rows.slice(0, 30).map((rw) => rw.map((c) => applyDigits(c, o.digits))), count: t.rows.length, xlsx } };
  }
  let text = applyDigits(r.text.replace(/\[؟\]/g, "[؟]"), o.digits);
  if (o.reflow) text = reflowText(text);
  return { ok: true, mode, text: text.slice(0, TOOL_MAX_OUT_CHARS), pages };
}

export { XLSX_MIME };
/** فایل خروجی ابزارها (xlsx جدول؛ حداکثر ۱ ساعت) */
export const toolFileKey = (userId: string, jobId: string) => `toolfile:${userId}:${jobId}`;

// ---------- تولید عکس ----------
export const IMG_PROMPT_MAX = 600;
export const IMG_STYLES: Record<string, { label: string; en: string }> = {
  auto: { label: "بدون سبک (خودکار)", en: "" },
  photo: { label: "عکس واقع‌گرایانه", en: ", ultra realistic photograph, natural lighting, sharp focus, high detail" },
  illustration: { label: "تصویرسازی دیجیتال", en: ", detailed digital illustration, vibrant colors, clean lines" },
  anime: { label: "انیمه و کارتونی", en: ", anime style illustration, expressive, clean cel shading" },
  watercolor: { label: "آبرنگ و نقاشی", en: ", watercolor painting, soft brush strokes, textured paper" },
  render3d: { label: "سه‌بعدی", en: ", 3D render, soft studio lighting, smooth materials, high detail" },
  flat: { label: "مینیمال و فلت", en: ", minimal flat vector illustration, simple shapes, limited color palette, clean background" },
  slide: { label: "تصویر ارائه (پس‌زمینه‌ی اسلاید)", en: ", professional presentation slide image, subject large and centered filling the frame, detailed, vivid colors, no text, no letters, no watermark" },
};
export const IMG_ASPECTS: Record<Aspect, string> = {
  "1:1": "مربع (پست و پروفایل)", "16:9": "افقی ۱۶:۹ (ارائه، یوتیوب)", "9:16": "عمودی ۹:۱۶ (استوری، ریلز)", "4:3": "افقی ۴:۳", "3:4": "عمودی ۳:۴",
};
export const isAspect = (x: unknown): x is Aspect => typeof x === "string" && x in IMG_ASPECTS;

export interface ImgOpts { style: string; aspect: Aspect; enhance: boolean }
export const normImgOpts = (o: { style?: unknown; aspect?: unknown; enhance?: unknown }): ImgOpts => ({
  style: typeof o.style === "string" && o.style in IMG_STYLES ? o.style : "auto",
  aspect: isAspect(o.aspect) ? o.aspect : "1:1",
  enhance: !(o.enhance === false || o.enhance === "0" || o.enhance === "false"), // پیش‌فرض روشن
});

const IMG_SYSTEM =
  "You prepare prompts for a text-to-image model and screen requests. The user's description may be Persian or English. " +
  "Reply with ONE English image prompt (max 80 words) describing subject, setting, composition, lighting, colors and mood; keep the user's intent and every concrete detail (counts, colors, objects, clothing). " +
  "Do not add text, letters, logos or watermarks unless the user explicitly asks for them. " +
  "If the request is sexual content, anything sexual or violent involving minors, graphic gore, hateful content, or a realistic depiction of a real, named person (celebrity, politician) in a misleading, sexual or harmful way, reply with exactly: REFUSE. Output only the prompt.";

export type ImgOut = { ok: true; bytes: Uint8Array; mime: string; ext: "png" | "jpg" | "webp"; prompt: string } | { ok: false; error: string };

/** توضیح فارسی/انگلیسی ← عکس (بدون هیچ کسر اعتباری؛ کسر/برگشت با فراخواننده است) */
export async function runImg(env: Env, text: string, o: ImgOpts): Promise<ImgOut> {
  if (!imgEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست." };
  const raw = String(text ?? "").trim();
  if (raw.length < 3) return { ok: false, error: "توضیح عکس را بنویس (حداقل چند کلمه)." };
  if (raw.length > IMG_PROMPT_MAX) return { ok: false, error: `توضیح عکس حداکثر ${IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد.` };
  let base = raw;
  if (hasKey(env)) { // همیشه یک‌بار LLM: غربال محتوا (REFUSE) و، اگر کاربر خواسته، تبدیل به پرامپت انگلیسی غنی
    try {
      const out = (await askQuick(env, IMG_SYSTEM, raw, { maxTokens: 300, timeoutMs: 30_000 })).trim().replace(/^["'`]+|["'`]+$/g, "");
      if (/^REFUSE\b/i.test(out)) return { ok: false, error: "این درخواست با قوانین استفاده از سرویس سازگار نیست؛ توضیح دیگری بنویس." };
      if (o.enhance && out.length >= 10) base = out.slice(0, 900);
    } catch (e) { console.error("img prompt", e instanceof Error ? e.message.slice(0, 160) : e); } // LLM در دسترس نبود ⇒ همان متن کاربر
  }
  const prompt = (base + IMG_STYLES[o.style].en).trim();
  const r = await generateArt(env, prompt, { aspect: o.aspect });
  if (!r) return { ok: false, error: "ساخت عکس ناموفق بود؛ ممکن است سرویس شلوغ باشد یا توضیح با سیاست محتوایی سرویس نخواند. کمی تغییرش بده و دوباره امتحان کن." };
  return { ok: true, bytes: r.bytes, mime: r.mime, ext: r.mime === "image/jpeg" ? "jpg" : r.mime === "image/webp" ? "webp" : "png", prompt };
}

// ---------- ویرایش عکس (FLUX.2 با تصویر ورودی) و پوستر با متن فارسی ----------
export const imgEditEnabled = (env: Env): boolean => imgEnabled(env) && editSupported(env);
export const imgPosterEnabled = (env: Env): boolean => imgEnabled(env) && posterEnabled(env);

/** حالت‌های ویرایش آماده (متن انگلیسی از آزمایش‌های flux2_commercial_test.py)؛ custom = دستور خود کاربر */
export const EDIT_PRESETS: Record<string, { label: string; en: string }> = {
  bg_studio: { label: "پس‌زمینه‌ی استودیویی (عکس محصول)", en: "Keep the product from the input image exactly as it is, unchanged shape, color and logo. Replace the background with a clean studio scene: soft pastel gradient backdrop, gentle shadow under the product, professional e-commerce lighting" },
  bg_white: { label: "پس‌زمینه‌ی سفید (فروشگاه و دیوار)", en: "Keep the product from the input image exactly as it is. Place it on a pure white background with a soft natural shadow, marketplace listing style, evenly lit" },
  bg_lifestyle: { label: "پس‌زمینه‌ی خانه و آشپزخانه (لایف‌استایل)", en: "Keep the product from the input image exactly as it is. Place it on a wooden kitchen counter in a bright modern home, warm morning window light, blurred background, lifestyle product photography" },
  stage_room: { label: "مبله‌کردن مجازی اتاق خالی", en: "Virtually stage the empty room from the input image: keep walls, windows, floor and camera angle unchanged, add a modern beige sofa, coffee table, rug, floor lamp and plants, natural daylight, real estate listing photo" },
  custom: { label: "دستور دلخواه", en: "" },
};
export const isEditPreset = (x: unknown): x is string => typeof x === "string" && x in EDIT_PRESETS;

const EDIT_SYSTEM =
  "You convert a user's image-editing request (Persian or English) into ONE short English instruction for an image editing model (max 60 words). Keep everything the user wants unchanged explicit (say 'keep ... exactly as it is'). " +
  "If the request is to sexualize, undress or alter the body of a person, swap or alter a person's face or identity, make a real person appear to do or say something they did not, remove a watermark or copyright mark, or create hateful, graphic or otherwise harmful content, reply with exactly: REFUSE. Output only the instruction.";

/** ابعاد عکس (PNG، JPEG، WebP) بدون رمزگشایی کامل؛ null = نامعلوم */
export function imgDims(b: Uint8Array): [number, number] | null {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return [((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0, ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [(b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]];
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return null;
  }
  if (b.length > 30 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) {
    const t = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (t === "VP8X") return [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    if (t === "VP8 ") return [((b[26] | (b[27] << 8)) & 0x3fff), ((b[28] | (b[29] << 8)) & 0x3fff)];
    if (t === "VP8L") return [1 + (((b[22] & 0x3f) << 8) | b[21]), 1 + (((b[24] & 0xf) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6))];
  }
  return null;
}

/** اندازه‌ی خروجی ویرایش: نسبت عکس ورودی، ضلع بزرگ ≤ ۱۳۴۴، مضرب ۱۶ */
export function editSize(dims: [number, number] | null): [number, number] {
  if (!dims || dims[0] < 16 || dims[1] < 16) return [1024, 1024];
  const k = Math.min(1, 1344 / Math.max(dims[0], dims[1]));
  const r = (x: number) => Math.min(1344, Math.max(256, Math.round((x * k) / 16) * 16));
  return [r(dims[0]), r(dims[1])];
}

/** تبدیل و غربال یک توضیح کاربر با LLM؛ REFUSE ⇒ null، نبودن LLM یا خطا ⇒ همان متن */
async function screenText(env: Env, system: string, raw: string, tokens: number): Promise<{ refuse: boolean; text: string }> {
  if (!hasKey(env)) return { refuse: false, text: raw };
  try {
    const out = (await askQuick(env, system, raw, { maxTokens: tokens, timeoutMs: 30_000 })).trim().replace(/^["'`]+|["'`]+$/g, "");
    if (/^REFUSE\b/i.test(out)) return { refuse: true, text: raw };
    return { refuse: false, text: out.length >= 6 ? out : raw };
  } catch (e) { console.error("img screen", e instanceof Error ? e.message.slice(0, 160) : e); return { refuse: false, text: raw }; }
}
const REFUSED = "این درخواست با قوانین استفاده از سرویس سازگار نیست؛ توضیح دیگری بنویس.";
const extOf = (mime: string): "png" | "jpg" | "webp" => (mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png");

/** ویرایش یک عکس با دستور آماده یا دلخواه (بدون کسر اعتبار؛ کسر/برگشت با فراخواننده است) */
export async function runEdit(env: Env, bytes: ArrayBuffer, mime: string, preset: string, text: string): Promise<ImgOut> {
  if (!imgEditEnabled(env)) return { ok: false, error: "ویرایش عکس فعلاً فعال نیست." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return { ok: false, error: "فقط عکس jpg، png یا webp پشتیبانی می‌شود." };
  if (bytes.byteLength > OCR_IMAGE_MAX) return { ok: false, error: "حجم عکس حداکثر ۴ مگابایت است؛ با کیفیت کمتر بگیرش یا کوچک‌ترش کن." };
  if (bytes.byteLength < 200) return { ok: false, error: "فایل عکس معتبر نیست؛ عکس دیگری را امتحان کن." };
  const p = isEditPreset(preset) ? preset : "custom";
  let prompt = EDIT_PRESETS[p].en;
  if (p === "custom") {
    const raw = String(text ?? "").trim();
    if (raw.length < 3) return { ok: false, error: "بنویس چه تغییری روی عکس بدهم (حداقل چند کلمه)." };
    if (raw.length > IMG_PROMPT_MAX) return { ok: false, error: `دستور ویرایش حداکثر ${IMG_PROMPT_MAX.toLocaleString("fa-IR")} نویسه می‌تواند باشد.` };
    const s = await screenText(env, EDIT_SYSTEM, raw, 250);
    if (s.refuse) return { ok: false, error: REFUSED };
    prompt = s.text;
  }
  const u8 = new Uint8Array(bytes);
  const r = await generateArt(env, prompt, { style: "", size: editSize(imgDims(u8)), inputs: [{ bytes: u8, mime }] });
  if (!r) return { ok: false, error: "ویرایش عکس ناموفق بود؛ ممکن است سرویس شلوغ باشد یا عکس و دستور با سیاست محتوایی سرویس نخواند. دوباره امتحان کن." };
  return { ok: true, bytes: r.bytes, mime: r.mime, ext: extOf(r.mime), prompt };
}

/** پوستر: پس‌زمینه‌ی بدون متن با مدل تصویر + متن فارسی با وزیرمتن (بدون کسر اعتبار؛ کسر/برگشت با فراخواننده است) */
export async function runPoster(env: Env, tplId: string, valuesRaw: unknown, extraRaw: string): Promise<ImgOut> {
  if (!imgPosterEnabled(env)) return { ok: false, error: "ساخت پوستر روی این سرویس فعال نیست." };
  if (!isPosterTpl(tplId)) return { ok: false, error: "قالب پوستر معتبر نیست." };
  const tpl = POSTERS[tplId];
  const values = posterValues(tpl, valuesRaw);
  let extra = "";
  const rawExtra = String(extraRaw ?? "").trim().slice(0, 200);
  if (rawExtra && hasKey(env)) { // توضیح اضافه‌ی پس‌زمینه (مثلاً «رنگ‌ها آبی و طلایی»): غربال + ترجمه به انگلیسی
    const s = await screenText(env, IMG_SYSTEM.replace("ONE English image prompt (max 80 words)", "ONE short English phrase (max 25 words) describing additional background details"), rawExtra, 150);
    if (s.refuse) return { ok: false, error: REFUSED };
    extra = s.text.slice(0, 250);
  }
  const bgPrompt = posterBgPrompt(tpl, extra);
  const bg = await generateArt(env, bgPrompt, { style: "", aspect: nearestAspect(tpl.w, tpl.h), size: [tpl.w, tpl.h] });
  if (!bg) return { ok: false, error: "ساخت پس‌زمینه ناموفق بود؛ ممکن است سرویس شلوغ باشد. دوباره امتحان کن." };
  try {
    const img = await renderPoster(env, bg, tpl, values);
    return { ok: true, bytes: img.data, mime: img.mime, ext: img.ext, prompt: bgPrompt };
  } catch (e) {
    console.error("poster render", e instanceof Error ? e.message.slice(0, 300) : e);
    return { ok: false, error: "نوشتن متن فارسی روی تصویر ناموفق بود؛ چند لحظه بعد دوباره امتحان کن." };
  }
}

// ---------- چت با PDF (سرویس PDF) ----------
/** حداکثر طول پرسش (نویسه) */
export const PDF_Q_MAX = 500;
/** سقف روزانه‌ی «پرسش از PDF» برای هر کاربر (هر پرسش یک آپلود + یک پیام از سهمیه‌ی ماهانه‌ی کلیدهاست؛ شامل مدیرها هم می‌شود تا کلیدها هدر نروند) */
export const PDF_DAILY_MAX = 15;
/** پرسش پیش‌فرض وقتی کاربر چیزی ننوشته */
export const PDF_DEFAULT_Q = "این سند درباره‌ی چیست؟ خلاصه‌ی کوتاه و نکات کلیدی آن را فهرست کن.";
export const PDF_MAX_BYTES = TOOL_MAX_BYTES;
/** سقف تعداد صفحه (تخمین از ساختار فایل)؛ هر آپلود از سهمیه‌ی ماهانه‌ی صفحه‌ی کلیدها مصرف می‌کند */
export const PDF_MAX_PAGES = 400;
export const PDF_URL_MAX = 2000;

/** دکمه‌های آماده‌ی پرسش (برای همه‌ی پلتفرم‌ها از کاتالوگ /api/tools می‌آید): با یک لمس پرسیده می‌شود؛ پاسخ‌ها فارسی‌اند */
export const PDF_PRESETS: { id: string; title: string; prompt: string }[] = [
  { id: "summary", title: "📝 خلاصه", prompt: "این سند را در یک خلاصه‌ی منسجم فارسی (حدود ۱۵۰ تا ۲۵۰ کلمه) بنویس و در پایان موضوع اصلی را در یک جمله بگو." },
  { id: "points", title: "🔑 نکات کلیدی", prompt: "مهم‌ترین نکات این سند را در قالب فهرست شماره‌دار فارسی بنویس و کنار هر نکته شماره‌ی صفحه را بیاور." },
  { id: "outline", title: "🗂 ساختار سند", prompt: "ساختار این سند را به‌صورت فهرست سرفصل‌ها و زیرفصل‌ها با شماره‌ی صفحه و یک جمله توضیح برای هر بخش بنویس." },
  { id: "quiz", title: "❓ آزمون", prompt: "از روی این سند یک آزمون ۵ سؤالی چهارگزینه‌ای فارسی بساز؛ بعد از سؤال‌ها پاسخ صحیح و توضیح کوتاه هر کدام را بنویس." },
  { id: "cards", title: "🃏 فلش‌کارت", prompt: "از مهم‌ترین مفهوم‌ها و اصطلاح‌های این سند ۸ فلش‌کارت فارسی بساز؛ هر کارت با «پرسش» و «پاسخ» کوتاه." },
  { id: "ask", title: "💡 سؤال‌های پیشنهادی", prompt: "۷ سؤال مفید و جالب که می‌شود از این سند پرسید را فارسی پیشنهاد کن." },
  { id: "simple", title: "🧒 ساده‌سازی", prompt: "محتوای اصلی این سند را با زبان بسیار ساده و مثال‌های روزمره‌ی فارسی توضیح بده، طوری که یک دانش‌آموز بفهمد." },
  { id: "numbers", title: "🔢 عدد و تاریخ", prompt: "همه‌ی عددها، آمارها، تاریخ‌ها و مبلغ‌های مهم این سند را در یک فهرست فارسی با شماره‌ی صفحه بنویس." },
  { id: "translate", title: "🌐 ترجمه‌ی خلاصه", prompt: "خلاصه‌ی این سند را به فارسی روان ترجمه و بازنویسی کن، با حفظ اصطلاحات تخصصی (معادل انگلیسی داخل پرانتز)." },
];

/** آدرس PDF ← آدرس تمیز (فقط http/https، بدون اطلاعات ورود، بدون IP/localhost)؛ نامعتبر = null */
export function normPdfUrl(raw: unknown): string | null {
  const t = String(raw ?? "").trim().slice(0, PDF_URL_MAX);
  if (!/^https?:\/\//i.test(t)) return null;
  let u: URL;
  try { u = new URL(t); } catch { return null; }
  const h = u.hostname.toLowerCase();
  if (u.username || u.password || !h.includes(".") || h === "localhost" || /^[\d.]+$/.test(h) || h.startsWith("[") || h.endsWith(".local") || h.endsWith(".internal")) return null;
  return u.toString();
}

/** تخمین تعداد صفحه از ساختار فایل (شمارش /Type /Page)؛ PDFهایی که شیءهایشان فشرده است ۰ برمی‌گردانند و رد نمی‌شوند */
export function estimatePdfPages(bytes: ArrayBuffer): number {
  const txt = new TextDecoder("latin1").decode(bytes);
  return (txt.match(/\/Type\s*\/Page(?![A-Za-z])/g) ?? []).length;
}

/** پرسش کاربر ← پرسش نرمال‌شده (فاصله‌ها یکی، حداکثر PDF_Q_MAX)؛ خالی = پرسش پیش‌فرض */
export const normPdfQuestion = (raw: unknown): string => {
  const q = String(raw ?? "").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/\s+/g, " ").trim().slice(0, PDF_Q_MAX);
  return q.length >= 2 ? q : PDF_DEFAULT_Q;
};

export type PdfOut = { ok: true; answer: string; pages: number[]; question: string; /** شماره‌ی این پرسش در نشست (۱ = اولین) */ turn: number } | { ok: false; error: string };

// نشست: PDF یک‌بار آپلود می‌شود و ۱ ساعت (حداکثر ۹۰ دقیقه از ساخت) برای پرسش‌های بعدی می‌ماند؛ پرسش بعدی فقط یک پیام از سهمیه‌ی سرویس می‌گیرد
const PDF_SESS_TTL = 3600;
const PDF_SESS_MAX_AGE_MS = 90 * 60_000;
const pdfSessKey = (uid: Uid) => `pdfsess:${uid}`;
const getPdfSess = async (env: Env, uid: Uid): Promise<PdfSession | null> => {
  const s = (await env.KV.get(pdfSessKey(uid), "json")) as PdfSession | null;
  return s && s.s && s.f && Date.now() - (s.t || 0) < PDF_SESS_MAX_AGE_MS ? s : null;
};
/** کاربر نشست زنده‌ی PDF دارد؟ (پرسش بعدی بدون آپلود ممکن است) */
export const pdfHasSession = async (env: Env, uid: Uid): Promise<boolean> => (await getPdfSess(env, uid)) !== null;
/** پایان نشست: PDF از سرویس و نشست از KV پاک می‌شود */
export async function pdfEndSession(env: Env, uid: Uid): Promise<void> {
  const s = (await env.KV.get(pdfSessKey(uid), "json")) as PdfSession | null;
  await env.KV.delete(pdfSessKey(uid)).catch(() => {});
  if (s?.s && s.f) await pdfchatEnd(env, s).catch((e) => console.error("pdf end", e));
}
const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n) : t);

/** PDF + پرسش ← پاسخ (بدون هیچ کسر اعتباری؛ کسر/برگشت با فراخواننده است). bytes=null ⇒ پرسش بعدیِ نشست (بدون آپلود).
 *  url: PDF از لینک مستقیم (به‌جای بایت‌ها). هر خطا پیام فارسی آماده برای کاربر است. */
export async function runPdfChat(env: Env, uid: Uid, bytes: ArrayBuffer | null, question: unknown, url?: string): Promise<PdfOut> {
  if (!pdfEnabled(env)) return { ok: false, error: "این ابزار فعلاً فعال نیست." };
  const q = normPdfQuestion(question);
  let sess: PdfSession | null = null;
  let r;
  if (bytes || url) {
    if (bytes && bytes.byteLength > PDF_MAX_BYTES) return { ok: false, error: "حجم PDF حداکثر ۲۴ مگابایت می‌تواند باشد." };
    if (bytes) {
      if (bytes.byteLength < 200) return { ok: false, error: "فایل PDF معتبر نیست؛ فایل دیگری را امتحان کن." };
      const head = new Uint8Array(bytes, 0, Math.min(1024, bytes.byteLength)); // امضای %PDF- (طبق استاندارد تا ۱۰۲۴ بایت اول)
      if (!new TextDecoder("latin1").decode(head).includes("%PDF-")) return { ok: false, error: "این فایل PDF نیست؛ یک PDF بفرست." };
      const pages = estimatePdfPages(bytes);
      if (pages > PDF_MAX_PAGES) return { ok: false, error: `این PDF حدود ${pages.toLocaleString("fa-IR")} صفحه دارد؛ سقف ${PDF_MAX_PAGES.toLocaleString("fa-IR")} صفحه است. بخش موردنظر را جدا کن (ابزار «تقسیم PDF» رایگان است) و دوباره بفرست.` };
    } else if (!normPdfUrl(url)) return { ok: false, error: "لینک PDF معتبر نیست؛ آدرس مستقیم و عمومی (http یا https) یک فایل PDF را بفرست." };
    await pdfEndSession(env, uid); // PDF جدید جای قبلی را می‌گیرد
    r = await pdfchatStart(env, bytes ?? { url: normPdfUrl(url) as string }, q);
  } else {
    sess = await getPdfSess(env, uid);
    if (!sess) { await pdfEndSession(env, uid); return { ok: false, error: "نشست PDF منقضی شد؛ PDF را دوباره بفرست." }; }
    r = await pdfchatFollow(env, sess, q);
    if (!r.ok && r.gone) await pdfEndSession(env, uid);
  }
  if (!r.ok) return { ok: false, error: r.error };
  const answer = r.answer.slice(0, TOOL_MAX_OUT_CHARS);
  const turn = (sess?.n ?? 0) + 1;
  const next: PdfSession = {
    s: r.sourceId, f: r.fp, n: turn, t: sess?.t ?? Date.now(),
    h: [...(sess?.h ?? []), { role: "user" as const, content: clip(q, PDF_Q_MAX) }, { role: "assistant" as const, content: clip(answer, 1200) }].slice(-4),
  };
  await env.KV.put(pdfSessKey(uid), JSON.stringify(next), { expirationTtl: PDF_SESS_TTL }).catch((e) => console.error("pdf sess", e));
  return { ok: true, answer, pages: r.pages, question: q, turn };
}

// ---------- کلیدهای KV مشترک ربات و وب ----------
/** بایت‌های فایل آپلودی وب برای Workflow (حداکثر ۱ ساعت) */
export const toolBlobKey = (userId: string, jobId: string) => `toolblob:${userId}:${jobId}`;
/** حالت «ابزار فعال» در ربات: پیام صوتیِ بعدیِ کاربر به‌جای ساخت ارائه، به ابزار می‌رود (۱۰ دقیقه) */
export const toolStateKey = (userId: number | string) => `toolst:${userId}`;
/** صدای ساخته‌شده‌ی ابزار «متن به صدا» (حداکثر ۱ ساعت) */
export const toolAudioKey = (userId: string, jobId: string) => `toolaudio:${userId}:${jobId}`;
