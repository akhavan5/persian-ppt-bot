import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import type { Env } from "./env";
import type { DeckParams, Deck } from "./types";
import { LlmError, canSingleCall, makeDeck, makeDeckSingle, makeOutline, type ContentOpts } from "./llm";
import { fetchImages } from "./images";
import { researchTopic, type Research } from "./research";
import { fetchReviewData, wantPapers } from "./openalex";
import { buildPptx } from "./pptx";
import { editMessage, esc, sendDocument, sendMessage, sendPhoto, tg } from "./telegram";
import { getUserById } from "./auth";
import { toFa } from "./util";
import { adminIds, botPlatform, bumpStat, getCredit, getUserSeen, noteDeckDone, refundCredit, releaseLock } from "./settings";
import { BUY_SITE_NOTE, appReadyMarkup, buyKbFor, fileNameWithSite, siteMarkup, siteOnChat, slidesOnChat } from "./deck-service";
import { linkedFor } from "./link";
import { deckKeyboard, extraButtons, extrasHint, markExtra, type ExtraKind } from "./extras";
import { loadFileDirect, logDeck, saveFile, savePreview } from "./files";
import { fontCaption } from "./themes";
import { generateImage } from "./images";
import { IG_WIDTH, renderInfographicHtml } from "./infographic-html";
import { makeInfographic, renderInfographicImage } from "./infographic";
import { buildDocx, deckDigest, imageInfo, makeHandout, type DocImage } from "./handout";
import { makeReview } from "./review";
import { fetchTheoryData } from "./theory-data";
import { makeTheory } from "./theory";
import { withStore } from "./store";
import { applyAiConfig } from "./ai-config";
import { notifyPlanCreditsOut } from "./plan-notify";
import { completeReferral } from "./referral";
import { sendWebPush } from "./webpush";
import { notifyOtherChannels } from "./notify-done";
import { autoSendToBale } from "./bale-autosend";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_RERUN = 1;           // حداکثر یک‌بار شروع دوباره‌ی کامل در نمونه‌ی تازه (بعد از شکست build و build-2)
const RERUN_MAX_POLLS = 150;   // ۱۵۰ × ۱۰ ثانیه ≈ ۲۵ دقیقه انتظار برای نمونه‌ی تازه
const LLM_STEP = { retries: { limit: 2, delay: "10 seconds", backoff: "exponential" }, timeout: "4 minutes" } as const;

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    // کلید نادرست/مدل ناموجود با تلاش مجدد درست نمی‌شود
    if (e instanceof LlmError && e.fatal) throw new NonRetryableError(e.message);
    throw e;
  }
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export class DeckWorkflow extends WorkflowEntrypoint<Env, DeckParams> {
  constructor(ctx: ExecutionContext, env: Env) { super(ctx, withStore(env)); }

  async run(event: WorkflowEvent<DeckParams>, step: WorkflowStep) {
    await applyAiConfig(this.env); // this.env نسخه‌ی مخصوص همین نمونه است (withStore)
    const { chatId, statusMessageId: mid, userId, topic, settings, credit, day } = event.payload;
    // شناسه‌ی کار برای کاربر: نمونه‌ی «شروع دوباره» (rerun) با شناسه‌ی خودش اجرا می‌شود ولی همه‌ی فایل‌ها/وضعیت/اعلان‌ها با شناسه‌ی نمونه‌ی اصلی ثبت می‌شوند
    const root = event.payload.rootId ?? event.instanceId;
    const rerunNo = event.payload.rerun ?? 0;
    let handedOff = false; // true ⇒ کار به نمونه‌ی تازه سپرده شده؛ اعتبار را همان نمونه مدیریت می‌کند (اینجا برگشت اعتبار نداریم)
    const maxImages = Math.max(1, event.payload.maxImages ?? 1); // تلگرام: ۱ تصویر؛ وب: طبق پلن
    // یادداشت سخنرانی: انتخاب کاربر؛ اگر انتخابی نکرده، طبق پیش‌فرض، و همراه اسلاید صوتی/پادکست روشن
    const contentOpts: ContentOpts = { lang: settings.lang, model: settings.model, mode: settings.mode, sources: settings.sources, questions: settings.questions, notes: settings.notesChoice ?? (settings.notes !== false || !!event.payload.audio || !!event.payload.podcast), maxImages: settings.images ? maxImages : 0, source: event.payload.source || undefined };
    const web = event.payload.channel === "web";
    const deckPlat = event.payload.plat ?? (web ? "web" : botPlatform(event.payload.tgId ?? userId)); // پلتفرم مبدأ برای آمار هفتگی (کارهای قدیمیِ در جریان plat ندارند)
    // کاربر دارای پلن (اعتبار این ارائه از پلن کم شده) ⇒ فایل‌ها بدون واترمارک؛ رایگان/هدیه ⇒ با نام سایت. نام فایل‌ها برای همه آدرس سایت دارد.
    const mark = event.payload.credit !== "plan";
    const handout = event.payload.handout; // جزوه‌ی Word همراه ارائه (اختیاری، ۱ اعتبار جدا)
    const theory = event.payload.theory; // ادبیات تحقیق (مبانی نظری، Word) همراه ارائه (اختیاری، ۱ اعتبار جدا)
    const review = event.payload.review; // پیشینه‌ی پژوهش (Word، از مقالات واقعی OpenAlex) همراه ارائه (اختیاری، ۱ اعتبار جدا)
    const poster = event.payload.poster; // پوستر همراه ارائه (اختیاری): در همین Workflow و با همان ۱ اعتبار
    const audio = event.payload.audio; // اسلاید صوتی همراه ارائه (اختیاری، ۱ اعتبار جدا): بعد از تحویل ارائه در AudioWorkflow جدا ساخته می‌شود
    const podcast = event.payload.podcast; // پادکست همراه ارائه (اختیاری، ۱ اعتبار جدا): مثل اسلاید صوتی
    const started = { audio: false, podcast: false }; // کدام کار صوتی واقعاً شروع شده (برای برگشت اعتبار در خطا)
    // تلگرام: ویرایش پیام وضعیت؛ وب: متن پیشرفت در KV (صفحه‌ی وب هر چند ثانیه می‌خواند)
    const status = (t: string) => (web
      ? this.env.KV.put(`job:${root}`, t, { expirationTtl: 3600 })
      : editMessage(this.env, chatId, mid, t)).catch(() => {});

    const notes: string[] = []; // هشدارهای همراهان ناموفق برای پیام پایانی
    let built: { title: string; slides: number; name: string; poster?: "ok" | "failed"; handout?: "ok" | "failed"; review?: "ok" | "failed"; theory?: "ok" | "failed"; /** pending ⇒ در AudioWorkflow جدا (شناسه‌ی <کار>-audio) در حال ساخت است */ audio?: "pending" | "failed"; podcast?: "pending" | "failed" };
    /** پیام پایانی تلگرام؛ اعتبار کم ⇒ دکمه‌های خرید. با پوستر، بعد از آن نمایش داده می‌شود (posterNote: نتیجه‌ی پوستر) */
    const finalStatus = async (posterNote: string) => {
      const done = `✅ آماده شد! فایل${poster || handout || review || theory || audio || podcast ? "‌ها" : ""} بالا را ببین.${posterNote} برای ساخت ارائه‌ی بعدی، موضوع جدید را بفرست.`;
      const c = await getCredit(this.env, userId).catch(() => null);
      if (c && !c.unlimited && c.total <= 1) {
        const warn = c.total === 0 ? "⚠️ اعتبارت تمام شد." : "⚠️ فقط ۱ ارائه‌ی دیگر اعتبار داری.";
        const buyKb = await buyKbFor(this.env, userId, event.payload.tgId).catch(() => undefined);
        await editMessage(this.env, chatId, mid,
          `${done}\n\n${warn}\n${BUY_SITE_NOTE}\n🎁 یا با /invite دوستانت را دعوت کن؛ هر دوستی که اولین ارائه‌اش را بسازد = ۱ اعتبار رایگان.`, buyKb).catch(() => {});
      } else {
        await status(done);
      }
    };
    try {
      // جستجوی آنلاین پشت‌صحنه (بدون هیچ پیام یا تغییری در UI)؛ هر خطا ⇒ "" و ساخت ارائه عادی ادامه می‌یابد
      // اگر کاربر فایل آپلود کرده باشد، خودِ فایل منبع اصلی است و جستجوی وب (که به موضوع/نام فایل وابسته است) رد می‌شود
      const found: Research = event.payload.source
        ? { notes: "", images: [] }
        : await step.do("research", { retries: { limit: 0, delay: "1 second" }, timeout: "45 seconds" },
          () => researchTopic(this.env, topic, settings.model, { papers: wantPapers(settings), paid: event.payload.credit === "plan" })).catch((): Research => ({ notes: "", images: [] }));
      contentOpts.research = found.notes;
      contentOpts.papers = found.papers;

      const writing = "✍️ ۲/۳ — نوشتن محتوای اسلایدها…";
      // رایگان/هدیه: سرفصل و محتوا با یک درخواست (صرفه‌جویی توکن). نام گام «content» می‌ماند تا کارهای در جریانِ قبل از دیپلوی به‌هم نریزند.
      const single = event.payload.credit !== "plan" && canSingleCall(settings.slides, contentOpts);
      let ready: Deck | null = null;
      if (single) {
        ready = await step.do("content", LLM_STEP, () =>
          guard(async () => {
            await status(writing);
            return makeDeckSingle(this.env, topic, settings.slides, settings.tone, contentOpts);
          }));
      }
      if (!ready) {
        const outline = await step.do("outline", LLM_STEP, () =>
          guard(async () => {
            await status("⏳ ۱/۳ — طراحی سرفصل‌ها…");
            return makeOutline(this.env, topic, settings.slides, settings.tone, contentOpts);
          }));

        ready = await step.do(single ? "content-fallback" : "content", LLM_STEP, () =>
          guard(async () => {
            await status(writing);
            return makeDeck(this.env, topic, outline.title, outline.slides, settings.tone, contentOpts);
          }));
      }
      const deck: Deck = ready;

      // دریافت/ساخت عکس‌ها در گام جدا: سقف CPU هر گام جدا حساب می‌شود، و با تلاش مجدد ساخت فایل، عکس‌ها دوباره ساخته نمی‌شوند.
      // بایت‌ها در KV می‌مانند (خروجی گام فقط فهرست شماره‌ی اسلایدهاست)
      const imgKey = (i: number) => `dimg:${root}:${i}`;
      const imageIdx: number[] = settings.images
        ? await step.do("images", { retries: { limit: 1, delay: "5 seconds" }, timeout: "3 minutes" }, async () => {
            await status("🎨 ۳/۳ — تصویر اسلایدها…");
            const m = await fetchImages(this.env, deck.slides, maxImages, web, found.images);
            for (const [i, b] of m) { console.log("image-bytes", i, b.length); await this.env.FILES.put(imgKey(i), b, { expirationTtl: 3600 }); } // FILES = BlobStore (باینری)؛ env.KV فقط رشته می‌پذیرد
            return [...m.keys()];
          }).catch((err): number[] => { console.error("images step", err); return []; }) // عکس شکست خورد ⇒ ارائه بدون عکس
        : [];

      // ساخت فایل و ارسال در چند گام جدا: سقف CPU هر گام جدا حساب می‌شود، پس ساخت pptx (سنگین‌ترین بخش) تنها در گام خودش می‌ماند
      // و ذخیره/ارسال/ثبت گزارش از بودجه‌ی CPU آن کم نمی‌کنند. خروجی باینری از گام برگردانده نمی‌شود (سقف ۱ مگابایت)؛ بایت‌ها در FILES ذخیره می‌شوند.
      type BuildMeta = { title: string; slides: number; name: string; imgs: number[] };
      const buildCfg = { retries: { limit: 3, delay: "10 seconds", backoff: "exponential" }, timeout: "3 minutes" } as const;
      const buildFn = async (): Promise<BuildMeta> => {
        await status("🎨 ۳/۳ — ساخت فایل پاورپوینت…");
        const images = new Map<number, Uint8Array>();
        for (const i of imageIdx) {
          const buf = await this.env.FILES.get(imgKey(i), "arrayBuffer");
          if (buf) images.set(i, new Uint8Array(buf));
        }
        const bytes = await buildPptx(deck, {
          theme: settings.theme, template: settings.template, font: settings.font, persianDigits: settings.digits, lang: settings.lang, images, site: this.env.SITE_URL || "https://pptsaz.ir", mark,
        });
        const filename = fileNameWithSite(this.env, deck.title, "pptx");
        // ذخیره‌ی ۲۴ ساعته (برای دانلود وب، /files و خواندن در گام ارسال)؛ id ثابت است پس تکرار گام بی‌خطر است. اگر ذخیره نشد گام باید شکست بخورد.
        if (!(await saveFile(this.env, userId, root, bytes, filename, deck.title, deck.slides.length))) {
          throw new Error("generated file is too large to store");
        }
        return { title: deck.title.slice(0, 120), slides: deck.slides.length, name: filename, imgs: [...images.keys()] };
      };
      let meta: BuildMeta;
      try {
        meta = await step.do("build", buildCfg, buildFn);
      } catch (err) {
        // همه‌ی تلاش‌های ساخت کامل شکست خورد (معمولاً سقف CPU): یک گام تازه با نام جدید، isolate و بودجه‌ی تلاش مجدد خودش (با همان تصاویر)
        console.error("build step failed, retrying in a fresh step", String(err).slice(0, 200));
        if (err instanceof NonRetryableError) throw err;
        // بعد از هر بیدار شدن از step.sleep کد run از اول بازپخش می‌شود؛ هر status() بیرون از step.do دوباره یک زیردرخواست (نوشتن D1) می‌زد. داخل گام می‌رود تا فقط یک‌بار اجرا شود
        await step.do("status-build-2", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => { await status("🎨 ۳/۳ — تلاش دوباره برای ساخت فایل…"); }).catch(() => {});
        try {
          meta = await step.do("build-2", buildCfg, buildFn);
        } catch (err2) {
          // build-2 هم شکست خورد (معمولاً «سقف CPU»، نادر و شانسی): یک‌بار کل کار از اول در نمونه‌ی تازه (isolate و بودجه‌ی CPU تازه) شروع می‌شود.
          // اگر این نمونه‌ی تازه هم شکست بخورد (rerun ≥ ۱) دیگر ساخته نمی‌شود: خطا + برگشت اعتبار.
          console.error("build-2 failed", rerunNo, String(err2).slice(0, 200));
          if (err2 instanceof NonRetryableError || rerunNo >= MAX_RERUN) throw err2;
          const rid = `${root}-r${rerunNo + 1}`;
          await step.do("rerun-start", { retries: { limit: 3, delay: "5 seconds" }, timeout: "1 minute" }, async () => {
            await status("🔄 ساخت فایل با مشکل روبه‌رو شد؛ کار از ابتدا دوباره شروع می‌شود…");
            try { await this.env.DECK_WORKFLOW.create({ id: rid, params: { ...event.payload, rootId: root, rerun: rerunNo + 1 } }); }
            catch (e) { if (!/already|exist|duplicate/i.test(String(e))) throw e; } // شناسه‌ی ثابت ⇒ تلاش مجدد نمونه‌ی تکراری نمی‌سازد
          }); // شکست ساخت نمونه ⇒ همان مسیر عادی خطا (برگشت اعتبار)
          handedOff = true;
          // این نمونه تا پایان نمونه‌ی تازه می‌ماند و خروجی‌اش را برمی‌گرداند؛ پس وب، تلگرام و قفل کاربر همان شناسه‌ی اصلی را بدون هیچ تغییری دنبال می‌کنند
          for (let i = 0; i < RERUN_MAX_POLLS; i++) {
            await step.sleep(`rerun-sleep-${i}`, "10 seconds");
            const st = await step.do(`rerun-poll-${i}`, { retries: { limit: 2, delay: "3 seconds" }, timeout: "30 seconds" }, async () => {
              const s = await (await this.env.DECK_WORKFLOW.get(rid)).status();
              return { status: String(s.status), out: JSON.stringify(s.output ?? null) }; // رشته: خروجی گام باید Serializable باشد
            });
            if (st.status === "complete") return JSON.parse(st.out) as typeof built;
            if (st.status === "errored" || st.status === "terminated") throw new NonRetryableError("rerun failed"); // نمونه‌ی تازه خودش اعتبار را برگردانده و به کاربر خبر داده
          }
          throw new NonRetryableError("rerun timed out");
        }
      }

      // تلگرام/بله/…: فایل از ذخیره‌گاه خوانده و فرستاده می‌شود (وب: کاربر از صفحه دانلود می‌کند و این گام لازم نیست)
      if (!web) {
        await step.do("send", { retries: { limit: 2, delay: "5 seconds", backoff: "exponential" }, timeout: "3 minutes" }, async () => {
          const f = await loadFileDirect(this.env, userId, root);
          if (!f) throw new Error("built file not found in storage");
          // دکمه‌های زیر ارائه: PDF + همراه‌هایی که همراه ارائه خواسته نشده‌اند (پوستر، جزوه، اسلاید صوتی، پادکست؛ هرکدام ۱ اعتبار جدا) + ارسال نظر
          const hide = new Set<ExtraKind>([poster ? "poster" : null, handout ? "handout" : null, audio ? "audio" : null, podcast ? "podcast" : null].filter((k): k is ExtraKind => !!k));
          await sendDocument(this.env, chatId, new Uint8Array(f.data), meta.name,
            `✅ <b>${esc(deck.title)}</b>\n${toFa(String(deck.slides.length))} اسلاید${fontCaption(settings.font)}${extrasHint(extraButtons(this.env, root, hide))}`,
            { reply_markup: deckKeyboard(this.env, root, hide, { slides: slidesOnChat(this.env, chatId), site: siteOnChat(chatId), bale: botPlatform(chatId) === "bale" }) });
        });
      }

      // کارهای جانبی: پیش‌نمایش، گزارش مدیر و پیام پایانی؛ بدون تلاش مجدد و هر خطا فقط لاگ می‌شود (فایل قبلاً ساخته/فرستاده شده و نباید به «برگشت اعتبار» برسد)
      await step.do("post", { retries: { limit: 0, delay: "1 second" }, timeout: "1 minute" }, async () => {
        await savePreview(this.env, userId, root, {
          deck, theme: settings.theme, template: settings.template, font: settings.font, digits: settings.digits, lang: settings.lang, images: meta.imgs,
        }).catch((err) => console.error("savePreview", err));
        const seen = web
          ? await getUserById(this.env, String(userId)).then((w) => (w ? { n: w.name || w.email || w.mobile || "", u: null } : null)).catch(() => null)
          : await getUserSeen(this.env, (event.payload.tgId ?? userId) as number).catch(() => null);
        await logDeck(this.env, { id: root, userId, n: seen?.n ?? "", u: seen?.u ?? null, title: deck.title, slides: deck.slides.length, t: Date.now(), p: deckPlat, ...(event.payload.appv ? { av: event.payload.appv } : {}), ...(event.payload.andv ? { an: event.payload.andv } : {}), ...(event.payload.orig ? { o: event.payload.orig } : {}) })
          .catch((err) => console.error("logDeck", err));
        if (!web && !poster && !handout && !review && !theory && !audio && !podcast) await finalStatus("");
      }).catch((err) => console.error("post step", String(err).slice(0, 200)));
      built = { title: meta.title, slides: meta.slides, name: meta.name };

      // پوستر (اینفوگرافیک) همراه ارائه: ارائه تا اینجا تحویل شده؛ هر خطای پوستر فقط پیام هشدار می‌دهد و نه اعتبار برمی‌گردد نه کار شکست می‌خورد
      if (poster) {
        let posterOk = false;
        try {
          const psource = event.payload.source || "";
          const pnotes = psource ? "" : found.notes;
          const ig = await step.do("poster-content", { retries: { limit: 1, delay: "10 seconds" }, timeout: "3 minutes" }, () =>
            guard(async () => {
              await status("🖼 طراحی پوستر (اینفوگرافیک)…");
              return makeInfographic(this.env, psource ? deck.title : topic, { lang: settings.lang, layout: poster.layout, tone: settings.tone, model: settings.model, research: pnotes, source: psource || undefined });
            }));
          await step.do("poster-render", { retries: { limit: 1, delay: "5 seconds" }, timeout: "5 minutes" }, async () => {
            await status("🎨 ساخت تصویر پوستر…");
            let image: string | undefined;
            if (ig.image_query) { // تصویر تزئینی ثابت است
              const bytes = await generateImage(this.env, ig.image_query).catch(() => null); // تزئینی است؛ نشد ⇒ بدون تصویر
              if (bytes) image = `data:${bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : "image/jpeg"};base64,${toBase64(bytes)}`;
            }
            const html = renderInfographicHtml(ig, { lang: settings.lang, theme: settings.theme, digits: settings.digits, layout: poster.layout, image, site: this.env.SITE_URL || "https://pptsaz.ir", mark });
            const img = await renderInfographicImage(this.env, html, IG_WIDTH[poster.layout]);
            const pname = fileNameWithSite(this.env, ig.title, img.ext, "پوستر");
            const pid = `${root}-poster`;
            if (web) {
              if (!(await saveFile(this.env, userId, pid, img.data, pname, ig.title, 0))) throw new Error("poster too large to store");
              return;
            }
            const caption = `🖼 <b>${esc(ig.title)}</b>\nپوستر (اینفوگرافیک)`;
            // عکس برای پیش‌نمایش داخل چت؛ اگر تلگرام نپذیرفت، فقط فایل کامل فرستاده می‌شود
            const photoOk = await sendPhoto(this.env, chatId, img.data, pname, caption, img.mime).then(() => true, (e) => { console.error("poster sendPhoto", String(e).slice(0, 200)); return false; });
            await sendDocument(this.env, chatId, img.data, pname, photoOk ? "📎 پوستر با کیفیت کامل" : caption, { mime: img.mime, reply_markup: siteMarkup(pid) });
            await saveFile(this.env, userId, pid, img.data, pname, ig.title, 0).catch((err) => console.error("saveFile poster", err));
          });
          posterOk = true;
          await markExtra(this.env, userId, root, "poster").catch(() => {}); // دکمه‌ی پوستر زیر همین ارائه دیگر نشان داده نمی‌شود
        } catch (pe) {
          console.error("poster failed", pe);
          // پوستر ۱ اعتبار جدا دارد؛ شکست پوستر فقط همان را برمی‌گرداند (ارائه‌ی تحویل‌شده سر جایش می‌ماند)
          await step.do("refund-poster-fail", () => refundCredit(this.env, userId, poster.credit, poster.day)).catch((re) => console.error("refund poster", re));
        }
        built.poster = posterOk ? "ok" : "failed";
        if (!posterOk) notes.push("⚠️ ساخت پوستر ناموفق بود؛ اعتبار پوستر برگردانده شد.");
      }

      // جزوه‌ی Word (حدود ۳ صفحه با یک تصویر) همراه ارائه؛ مثل پوستر: خطایش فقط اعتبار خودش را برمی‌گرداند
      if (handout) {
        let handoutOk = false;
        try {
          const hsource = event.payload.source || "";
          const hnotes = hsource ? "" : found.notes;
          const hd = await step.do("handout-content", { retries: { limit: 1, delay: "10 seconds" }, timeout: "5 minutes" }, () =>
            guard(async () => {
              await status("📝 نوشتن جزوه‌ی Word…");
              return makeHandout(this.env, hsource ? deck.title : topic, deck, { lang: settings.lang, tone: settings.tone, model: settings.model, research: hnotes, source: hsource || undefined });
            }));
          await step.do("handout-build", { retries: { limit: 1, delay: "5 seconds" }, timeout: "4 minutes" }, async () => {
            await status("📝 ساخت فایل جزوه…");
            let image: DocImage | undefined;
            if (hd.image_query) {
              const bytes = await generateImage(this.env, hd.image_query).catch(() => null); // تصویر ثابت است؛ نشد ⇒ جزوه بدون تصویر
              const info = bytes ? imageInfo(bytes) : null;
              if (bytes && info) image = { data: bytes, ...info };
            }
            const data = await buildDocx(hd, { lang: settings.lang, theme: settings.theme, font: settings.font, digits: settings.digits, image, site: this.env.SITE_URL || "https://pptsaz.ir", mark });
            const hname = fileNameWithSite(this.env, hd.title, "docx", "جزوه");
            const hid = `${root}-handout`;
            if (web) {
              if (!(await saveFile(this.env, userId, hid, data, hname, hd.title, 0))) throw new Error("handout too large to store");
              return;
            }
            await sendDocument(this.env, chatId, data, hname, `📝 <b>${esc(hd.title)}</b>\nجزوه‌ی Word${fontCaption(settings.font)}`, { mime: DOCX_MIME, reply_markup: siteMarkup(hid) });
            await saveFile(this.env, userId, hid, data, hname, hd.title, 0).catch((err) => console.error("saveFile handout", err));
          });
          handoutOk = true;
          await markExtra(this.env, userId, root, "handout").catch(() => {});
        } catch (he) {
          console.error("handout failed", he);
          await step.do("refund-handout-fail", () => refundCredit(this.env, userId, handout.credit, handout.day)).catch((re) => console.error("refund handout", re));
        }
        built.handout = handoutOk ? "ok" : "failed";
        if (!handoutOk) notes.push("⚠️ ساخت جزوه ناموفق بود؛ اعتبار جزوه برگردانده شد.");
      }

      // پیشینه‌ی پژوهش (Word) همراه ارائه: مقاله‌های واقعی OpenAlex + محتوای همین ارائه؛ مثل جزوه خطایش فقط اعتبار خودش را برمی‌گرداند.
      // بدون مقاله‌ی واقعی پیشینه نمی‌نویسیم (ساختن مرجع جعلی ممنوع است) ⇒ ناموفق و برگشت اعتبار
      if (review) {
        let reviewOk = false;
        try {
          const rv = await step.do("review-content", { retries: { limit: 1, delay: "10 seconds" }, timeout: "5 minutes" }, () =>
            guard(async () => {
              await status("🔬 جستجوی مقالات علمی (OpenAlex)…");
              const data = await fetchReviewData(this.env, deck.title, settings.model, 10);
              const papers = data?.papers;
              if (!data || !papers || papers.length < 2) throw new NonRetryableError("مقاله‌ی علمی کافی برای این موضوع پیدا نشد");
              await status("🔬 نوشتن پیشینه‌ی پژوهش بر پایه‌ی مقاله‌ها…");
              return makeReview(this.env, deck.title, deck, papers, { lang: settings.lang, tone: settings.tone, model: settings.model, landscape: data.landscape });
            }));
          await step.do("review-build", { retries: { limit: 1, delay: "5 seconds" }, timeout: "4 minutes" }, async () => {
            await status("🔬 ساخت فایل پیشینه‌ی پژوهش…");
            const rtl = settings.lang !== "en";
            const data = await buildDocx(rv, { lang: settings.lang, theme: settings.theme, font: settings.font, digits: settings.digits, site: this.env.SITE_URL || "https://pptsaz.ir", mark });
            const rname = fileNameWithSite(this.env, rv.title, "docx", rtl ? "پیشینه پژوهش" : "Literature review");
            const rid = `${root}-review`;
            const fileTitle = `${rtl ? "پیشینه پژوهش" : "Literature review"}: ${rv.title}`.slice(0, 160); // همان عنوانی که ExtraWorkflow می‌گذارد (پیشوند در فهرست فایل‌ها)
            if (web) {
              if (!(await saveFile(this.env, userId, rid, data, rname, fileTitle, 0))) throw new Error("review too large to store");
              return;
            }
            await sendDocument(this.env, chatId, data, rname, `🔬 <b>${esc(rv.title)}</b>\nپیشینه پژوهش – فصل ۳ پایان‌نامه (Word) · بر پایه‌ی مقالات علمی OpenAlex${fontCaption(settings.font)}`, { mime: DOCX_MIME, reply_markup: siteMarkup(rid) });
            await saveFile(this.env, userId, rid, data, rname, fileTitle, 0).catch((err) => console.error("saveFile review", err));
          });
          reviewOk = true;
          await markExtra(this.env, userId, root, "review").catch(() => {});
        } catch (re) {
          console.error("review failed", re);
          await step.do("refund-review-fail", () => refundCredit(this.env, userId, review.credit, review.day)).catch((rf) => console.error("refund review", rf));
        }
        built.review = reviewOk ? "ok" : "failed";
        if (!reviewOk) notes.push("⚠️ ساخت پیشینه‌ی پژوهش ناموفق بود (مقاله‌ی علمی کافی پیدا نشد یا خطایی رخ داد)؛ اعتبارش برگردانده شد.");
      }

      // ادبیات تحقیق (مبانی نظری، Word) همراه ارائه: مقاله‌های واقعی OpenAlex با گزیده‌ی متن کامل (تعریف‌ها/نظریه‌ها) + محتوای همین ارائه؛
      // فایل جدا از پیشینه. بدون حداقل دو منبع واقعی نمی‌نویسیم ⇒ ناموفق و برگشت اعتبار
      if (theory) {
        let theoryOk = false;
        try {
          const tv = await step.do("theory-content", { retries: { limit: 1, delay: "10 seconds" }, timeout: "7 minutes" }, () =>
            guard(async () => {
              await status("📚 جستجوی منابع نظری و دریافت متن مقاله‌ها (OpenAlex)…");
              const td = await fetchTheoryData(this.env, deck.title, deckDigest(deck), settings.model, settings.lang);
              if (!td || td.sources.length < 2) throw new NonRetryableError("منبع علمی کافی برای مبانی نظری این موضوع پیدا نشد");
              await status("📚 نوشتن ادبیات تحقیق بر پایه‌ی منابع…");
              return makeTheory(this.env, deck.title, deck, td, { lang: settings.lang, tone: settings.tone, model: settings.model });
            }));
          await step.do("theory-build", { retries: { limit: 1, delay: "5 seconds" }, timeout: "4 minutes" }, async () => {
            await status("📚 ساخت فایل ادبیات تحقیق…");
            const rtl = settings.lang !== "en";
            const data = await buildDocx(tv, { lang: settings.lang, theme: settings.theme, font: settings.font, digits: settings.digits, site: this.env.SITE_URL || "https://pptsaz.ir", mark });
            const tname = fileNameWithSite(this.env, tv.title, "docx", rtl ? "ادبیات تحقیق" : "Theoretical foundations");
            const tid = `${root}-theory`;
            const fileTitle = `${rtl ? "ادبیات تحقیق" : "Theoretical foundations"}: ${tv.title}`.slice(0, 160);
            if (web) {
              if (!(await saveFile(this.env, userId, tid, data, tname, fileTitle, 0))) throw new Error("theory too large to store");
              return;
            }
            await sendDocument(this.env, chatId, data, tname, `📚 <b>${esc(tv.title)}</b>\nادبیات تحقیق – فصل ۲ پایان‌نامه (Word) · بر پایه‌ی مقالات علمی OpenAlex${fontCaption(settings.font)}`, { mime: DOCX_MIME, reply_markup: siteMarkup(tid) });
            await saveFile(this.env, userId, tid, data, tname, fileTitle, 0).catch((err) => console.error("saveFile theory", err));
          });
          theoryOk = true;
          await markExtra(this.env, userId, root, "theory").catch(() => {});
        } catch (te) {
          console.error("theory failed", te);
          await step.do("refund-theory-fail", () => refundCredit(this.env, userId, theory.credit, theory.day)).catch((rf) => console.error("refund theory", rf));
        }
        built.theory = theoryOk ? "ok" : "failed";
        if (!theoryOk) notes.push("⚠️ ساخت ادبیات تحقیق ناموفق بود (منبع علمی کافی برای مبانی نظری پیدا نشد یا خطایی رخ داد)؛ اعتبارش برگردانده شد.");
      }
      // اسلاید صوتی و پادکست همراه ارائه: ارائه تا اینجا تحویل شده؛ هرکدام در AudioWorkflow جدا ساخته می‌شود (چند دقیقه، با تلاش مجدد برای کلیدهای TTS).
      // اگر شروعشان ممکن نشد فقط اعتبار همان برمی‌گردد؛ بعد از شروع، برگشت اعتبار با خودِ AudioWorkflow است.
      for (const [kind, extra] of [["slides", audio], ["podcast", podcast]] as const) {
        if (!extra) continue;
        const key = kind === "podcast" ? "podcast" : "audio";
        try {
          await step.do(`start-${key}`, { retries: { limit: 0, delay: "1 second" }, timeout: "1 minute" }, async () => {
            if (!this.env.AUDIO_WORKFLOW) throw new Error("AUDIO_WORKFLOW is not bound");
            const queued = kind === "podcast" ? "🎙 پادکست در صف است… (چند دقیقه طول می‌کشد)" : "🔊 اسلاید صوتی در صف است… (صدای هر اسلاید داخل خود فایل پاورپوینت گذاشته می‌شود)";
            const st = web ? 0 : (await sendMessage(this.env, chatId, queued)).message_id;
            await this.env.AUDIO_WORKFLOW.create({
              id: `${root}-${key}`,
              params: {
                kind, chatId: web ? 0 : chatId, statusMessageId: st, uid: userId, deckId: root, channel: web ? "web" : "telegram", mark, plat: deckPlat, ...(web && event.payload.notify ? { notify: true } : {}),
                ...(settings.model ? { model: settings.model } : {}), credit: { source: extra.credit, day: extra.day },
              },
            });
          });
          started[key] = true;
          built[key] = "pending";
          await markExtra(this.env, userId, root, key).catch(() => {}); // خطای AudioWorkflow همراه برگشت اعتبار، نشانگر را هم برمی‌دارد
        } catch (ae) {
          console.error(`${key} start failed`, ae);
          await step.do(`refund-${key}-start`, () => refundCredit(this.env, userId, extra.credit, extra.day)).catch((re) => console.error(`refund ${key}`, re));
          built[key] = "failed";
          notes.push(`⚠️ شروع ساخت ${kind === "podcast" ? "پادکست" : "اسلاید صوتی"} ناموفق بود؛ اعتبارش برگردانده شد.`);
        }
      }
      if (!web && (started.audio || started.podcast)) notes.push(`${[started.audio ? "🔊 اسلاید صوتی" : "", started.podcast ? "🎙 پادکست" : ""].filter(Boolean).join(" و ")} چند دقیقه‌ی دیگر در پیام‌های جدا می‌رسد.`);
      if ((poster || handout || review || theory || audio || podcast) && !web) await step.do("final-status", () => finalStatus(notes.length ? "\n" + notes.join("\n") : "")).catch(() => {}); // خطای پیام پایانی نباید به «برگشت اعتبار» برسد
    } catch (e) {
      if (handedOff) throw e; // نمونه‌ی تازه مسئول برگشت اعتبار/اطلاع‌رسانی است؛ اینجا دوباره برنگردانیم
      console.error("deck workflow failed", e);
      // هر کار در گام جدا تا اگر یکی تکرار شد، بقیه دوباره اجرا نشوند (مثلاً اعتبار دو بار برنگردد)
      await step.do("refund", () => refundCredit(this.env, userId, credit ?? "none", day));
      if (handout) await step.do("refund-handout", () => refundCredit(this.env, userId, handout.credit, handout.day));
      if (review) await step.do("refund-review", () => refundCredit(this.env, userId, review.credit, review.day));
      if (theory) await step.do("refund-theory", () => refundCredit(this.env, userId, theory.credit, theory.day));
      if (poster) await step.do("refund-poster", () => refundCredit(this.env, userId, poster.credit, poster.day));
      // اسلاید صوتی/پادکستی که شروع نشده برمی‌گردد؛ شروع‌شده‌ها اعتبارشان را AudioWorkflow خودش برمی‌گرداند
      if (audio && !started.audio) await step.do("refund-audio", () => refundCredit(this.env, userId, audio.credit, audio.day));
      if (podcast && !started.podcast) await step.do("refund-podcast", () => refundCredit(this.env, userId, podcast.credit, podcast.day));
      await step.do("notify-failure", async () => {
        await status("❌ ساخت ارائه با خطا مواجه شد" + (credit && credit !== "none" ? "؛ اعتبارت برگردانده شد" : "") +
          ". چند دقیقه بعد دوباره امتحان کن؛ اگر تکرار شد، تنظیمات سرویس هوش مصنوعی را بررسی کن.");
      });
      // خبر به مدیر؛ برای جلوگیری از سیل پیام (مثلاً کلید نادرست)، هر ۵ دقیقه حداکثر یک بار
      await step.do("alert-admin", async () => {
        const ids = adminIds(this.env);
        if (!ids.length || (await this.env.KV.get("alert:fail")) !== null) return;
        await this.env.KV.put("alert:fail", "1", { expirationTtl: 300 });
        const reason = String(e instanceof Error ? e.message : e).slice(0, 300);
        const msg = `🚨 <b>خطا در ساخت ارائه</b>\n👤 <code>${userId}</code>\n📝 ${esc(topic.slice(0, 80))}\n⚠️ <code>${esc(reason)}</code>\n\n<i>خطاهای بعدی تا ۵ دقیقه اعلام نمی‌شوند.</i>`;
        for (const id of ids) await sendMessage(this.env, Number(id), msg).catch(() => {});
      }).catch(() => {});
      await step.do("fail-cleanup", async () => {
        await releaseLock(this.env, userId);
        await bumpStat(this.env, "fail", deckPlat).catch(() => {});
      });
      throw e;
    }

    // خارج از try: خطا در این گام نباید باعث «برگشت اعتبار» بعد از ارسال موفق فایل شود
    await step.do("finish", async () => {
      await releaseLock(this.env, userId);
      await bumpStat(this.env, "ok", deckPlat).catch(() => {});
      const decks = await noteDeckDone(this.env, userId, root).catch((e) => { console.error("noteDeckDone", e); return 0; }); // قیف کاربران پنل مدیر
      // دعوت دوستان: پاداش دعوت‌کننده با اولین ارائه‌ی دوستِ دعوت‌شده ثبت می‌شود (تا ارائه‌ی دوم: اگر این گام تکرار شد یا تکمیل بار قبل شکست خورد، دوباره تلاش می‌شود؛ تکمیل idempotent است)
      if (decks > 0 && decks <= 2) await completeReferral(this.env, userId).catch((e) => console.error("completeReferral", e));
    });
    // اعلام تمام شدن اعتبار پلن (فقط ایمیل): اگر اعتبار این ارائه (یا پوستر/جزوه‌اش) از پلن کم شده و اکنون اعتبار پلن صفر است. بعد از «finish»، بدون تلاش مجدد؛ خطایش به اعتبار یا کار نمی‌رسد.
    if (credit === "plan" || poster?.credit === "plan" || handout?.credit === "plan" || review?.credit === "plan" || theory?.credit === "plan" || audio?.credit === "plan" || podcast?.credit === "plan") {
      await step.do("plan-credits-out", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, () => notifyPlanCreditsOut(this.env, userId))
        .catch((e) => console.error("plan-credits-out", String(e).slice(0, 200)));
    }
    // Mini App: اگر کاربر اپ را بسته باشد از آماده شدن خبردار نمی‌شود؛ یک پیام کوتاه با دکمه‌ی باز کردن اپ (فایل‌ها داخل اپ‌اند).
    // بعد از «finish» (قفل قبلاً آزاد شده) و بدون تلاش مجدد: شکست یا کندی این پیام نباید به «برگشت اعتبار» یا شکست کار برسد.
    let miniAppChat: number | null = null; // چتی که پیام «آماده شد» مینی‌اپ را گرفته (برای جلوگیری از پیام تکراری در notify-others)
    if (web && event.payload.notify) {
      await step.do("notify-app", { retries: { limit: 0, delay: "1 second" }, timeout: "120 seconds" }, async () => {
        const tgChat = await linkedFor(this.env, String(userId), event.payload.plat);
        if (!tgChat) return;
        miniAppChat = tgChat;
        // مینی‌اپ بله دانلود مستقیم ندارد؛ هر چه ساخته شده (ارائه + پوستر + جزوه) خودکار به چت بله فرستاده می‌شود (bale-autosend.ts).
        // شکست ارسال فقط لاگ می‌شود و پیام «آماده شد» پایین باز هم می‌رود؛ کاربر می‌تواند از داخل اپ «ارسال به چت» بزند.
        const autoSent = botPlatform(tgChat) === "bale"
          ? await autoSendToBale(this.env, userId, tgChat, [root, ...(built.poster === "ok" ? [`${root}-poster`] : []), ...(built.handout === "ok" ? [`${root}-handout`] : []), ...(built.review === "ok" ? [`${root}-review`] : []), ...(built.theory === "ok" ? [`${root}-theory`] : [])]) > 0
          : false;
        const extras = [built.poster === "ok" ? "🖼 پوستر" : "", built.handout === "ok" ? "📝 جزوه" : "", built.review === "ok" ? "🔬 پیشینه پژوهش" : "", built.theory === "ok" ? "📚 ادبیات تحقیق" : "", built.audio === "pending" ? "🔊 اسلاید صوتی (چند دقیقه‌ی دیگر)" : "", built.podcast === "pending" ? "🎙 پادکست (چند دقیقه‌ی دیگر)" : ""].filter(Boolean);
        const text = `✅ <b>${esc(built.title)}</b> آماده شد (${toFa(String(built.slides))} اسلاید${extras.length ? " + " + extras.join(" + ") : ""}).\n${autoSent ? "فایل‌ها همین‌جا برایت فرستاده شد؛ بعداً هم می‌توانی از داخل اپ دوباره بگیری." : "برای گرفتن فایل، اپ را باز کن؛ فایل‌ها ۲۴ ساعت نگه داشته می‌شوند."}`;
        await sendMessage(this.env, tgChat, text, await appReadyMarkup(this.env, tgChat, root, true)); // true = پیام ارائه: دکمه‌ی Google Slides هم
      }).catch((e) => console.error("notify-app", String(e).slice(0, 200)));
    }

    // اعلان وب (PWA): کاربر وب که تب را بسته از آماده شدن ارائه خبردار می‌شود. اگر تب باز و دیده‌شدنی باشد، سرویس‌ورکر اعلان را نشان نمی‌دهد (sw.js).
    // Mini App پیام تلگرام خودش را دارد؛ بدون اشتراک ثبت‌شده یا بدون VAPID هیچ کاری نمی‌کند و خطایش به نتیجه‌ی کار اثر ندارد.
    if (web && !event.payload.notify && typeof userId === "string") {
      await step.do("notify-webpush", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => {
        await sendWebPush(this.env, userId, { title: "ارائه‌ات آماده شد ✅", body: `${built.title} (${toFa(String(built.slides))} اسلاید)؛ برای گرفتن فایل بزن.`, url: "/", tag: "deck-done" });
      }).catch((e) => console.error("notify-webpush", String(e).slice(0, 200)));
    }

    // اعلان به «بقیه‌ی» کانال‌های کاربر: پیام آماده‌شدن تا اینجا فقط به کانال مبدأ رسیده؛ اینجا به باقی پیام‌رسان‌های وصل‌شده،
    // اپ اندروید (FCM) و مرورگر هم خبر می‌دهیم. کانالی که همین حالا خبر گرفته حذف می‌شود تا پیام دوبار نرسد. ایمیل فقط برای ارائه می‌رود (با پیوست PPTX؛ notify-done.ts).
    // بعد از «finish» و بدون تلاش مجدد؛ هر خطایش فقط لاگ می‌شود و به اعتبار یا نتیجه‌ی کار اثر ندارد.
    await step.do("notify-others", { retries: { limit: 0, delay: "1 second" }, timeout: "60 seconds" }, async () => {
      const n = toFa(String(built.slides));
      const extras = [built.poster === "ok" ? "🖼 پوستر" : "", built.handout === "ok" ? "📝 جزوه" : "", built.review === "ok" ? "🔬 پیشینه پژوهش" : "", built.theory === "ok" ? "📚 ادبیات تحقیق" : "", built.audio === "pending" ? "🔊 اسلاید صوتی (چند دقیقه‌ی دیگر)" : "", built.podcast === "pending" ? "🎙 پادکست (چند دقیقه‌ی دیگر)" : ""].filter(Boolean);
      const more = extras.length ? " + " + extras.join(" + ") : "";
      await notifyOtherChannels(this.env, userId, {
        title: "ارائه‌ات آماده شد ✅",
        body: `${built.title} (${n} اسلاید${more})؛ برای گرفتن فایل، اپ را باز کن.`,
        html: `✅ <b>${esc(built.title)}</b> آماده شد (${n} اسلاید${more}).\nبرای گرفتن فایل، اپ را باز کن؛ فایل‌ها ۲۴ ساعت نگه داشته می‌شوند.`,
        tag: "deck-done", fileId: root, slides: true,
        web, viaMiniApp: !!event.payload.notify, plat: deckPlat, originChat: web ? miniAppChat : chatId,
      });
    }).catch((e) => console.error("notify-others", String(e).slice(0, 200)));

    // بله: درخواست امتیاز (askReview) بعد از تحویل ارائه؛ حداکثر هر ۶۰ روز یک بار برای هر کاربر. خطایش اثری ندارد
    const reviewChat = web ? miniAppChat : chatId;
    if (reviewChat && botPlatform(reviewChat) === "bale") {
      await step.do("bale-ask-review", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => {
        const key = `askrev:${reviewChat}`;
        if (await this.env.KV.get(key)) return;
        await this.env.KV.put(key, "1", { expirationTtl: 60 * 86400 });
        await tg(this.env, "askReview", { user_id: reviewChat, delay_seconds: 30 });
      }).catch((e) => console.error("bale-ask-review", String(e).slice(0, 200)));
    }

    // خروجی نمونه‌ی Workflow؛ وضعیت وب از همین‌جا خوانده می‌شود
    return built;
  }
}
