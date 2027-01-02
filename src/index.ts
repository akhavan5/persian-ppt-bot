import type { Env } from "./env";
import { handleUpdate } from "./bot";
import { baleEnabled, baleSecret, handleBaleUpdate, setupBale } from "./bale";
import { splusEnabled, splusSecret, handleSplusUpdate, setupSplus } from "./splus";
import { gapEnabled, gapSecret, handleGapUpdate, readGapBody, setupGap } from "./gap";
import { handleRubikaUpdate, rubikaEnabled, rubikaSecret, setupRubika } from "./rubika";
import { ADMIN_COMMANDS, BOT_COMMANDS, tg } from "./telegram";
import { isBaleId } from "./bale-format";
import { DAILY_FREE_CREDITS, adminIds, today } from "./settings";
import { purgeBlobs, purgeExpired, withStore } from "./store";
import { sweepPdfSources } from "./pdfchat";
import { remindExpiringPlans } from "./plan-notify";
import { ACTIVATION_CRON, remindInactiveSignups } from "./activation-reminder";
import { LIFECYCLE_CRON, runLifecycle } from "./lifecycle";
import { FEEDBACK_CRON, sendPlanFeedbackSurveys } from "./plan-feedback";
import { reconcileSnapp } from "./payment";
import { handleWeb } from "./web";
import { applyAiConfig } from "./ai-config";
import { renderReviewsSection } from "./reviews";
import { miniappUrl } from "./deck-service";
import { findLanding, HTML_HEADERS, landingSitemapEntries, renderLanding } from "./landing";
import { HOME_IMAGES, imageTags } from "./seo-images";
import { blogFeed, blogSitemapEntries, findBlog, renderBlogIndex, renderPost } from "./blog";

/** ویجت تبلیغات ادلی برای برنامک ایتا (barnamk: pptsaz_app). فقط در پاسخ /eitaa تزریق می‌شود؛ المنت #adly-container داخل #app و به‌صورت ثابت (fixed) بالای نوار تب‌ها قرار می‌گیرد. */
const ADLY_WIDGET_STYLE = `<style>
/* تبلیغ ثابت پایین صفحه، بالای نوار تب‌ها (مثل اپ اندروید)؛ ارتفاع نوار تب‌ها (--adly-nav) از اسکریپت می‌آید */
/* !important: ویجت ادلی روی کانتینر استایل inline می‌گذارد (position:relative و width/max-width:100% در init) */
#adly-container{position:fixed!important;left:0!important;right:0!important;top:auto!important;bottom:calc(var(--adly-nav,64px) + var(--sab))!important;z-index:4;width:auto!important;max-width:560px!important;margin:0 auto!important;padding:6px 12px;box-sizing:border-box;border-radius:0!important;background:var(--card,#fff)!important;border-top:1px solid var(--line,#e5e5e5)}
#adly-container:empty{display:none}
body{padding-bottom:calc(176px + var(--sab))}
</style>`;
const ADLY_WIDGET_SCRIPT = `<script src="https://myadino.ir/widget/adly-widget.js"></script>
<script>
// ادلی فقط در اپ موبایل ایتا کار می‌کند (platform==='web' را رد می‌کند و به‌جایش متن خطا می‌نویسد)؛ در وب ایتا/مرورگر بنر را اصلاً اجرا نکن
(function(){
  var ok=false;
  try{
    var w=window.Eitaa&&window.Eitaa.WebApp;
    ok=!!(w&&String(w.platform||'').toLowerCase()!=='web'&&String(w.version||'')!=='0.0'&&(String(w.initData||'').length>20||(w.initDataUnsafe&&w.initDataUnsafe.user)));
  }catch(e){}
  var c=document.getElementById('adly-container');
  if(!ok){
    if(c)c.remove();document.body.style.paddingBottom='';
    // وب ایتا: تبلیغ بومی یکتانت (کد رسمی یکتانت، بدون تغییر در منطق)
    var wb=window.Eitaa&&window.Eitaa.WebApp;
    if(wb&&String(wb.platform||'').toLowerCase()==='web'){
      !function(e,t,n){
        e.yektanetAnalyticsObject=n,
        e[n]=e[n]||function(){e[n].q.push(arguments)},
        e[n].q=e[n].q||[];
        var a=t.getElementsByTagName("head")[0],
            r=new Date,
            c="https://cdn.yektanet.ir/superscript-v2/Pq312DDt/native-49323/yn_pub.js?v="
                +r.getFullYear().toString()+"0"+r.getMonth()+"0"+r.getDate()+"0"+r.getHours(),
            s=t.createElement("link");
        s.rel="preload",
        s.as="script",
        s.href=c,
        a.appendChild(s);
        var l=t.createElement("script");
        l.async=!0,
        l.src=c,
        a.appendChild(l);
      }(window,document,"yektanet");
    }
    return;
  }
  var nv=document.getElementById('nav');
  function sync(){if(nv&&nv.offsetHeight)document.documentElement.style.setProperty('--adly-nav',nv.offsetHeight+'px')}
  sync();addEventListener('resize',sync);
  if(nv&&window.ResizeObserver)new ResizeObserver(sync).observe(nv);
  AdlyWidget.init({
    apiKey: '66bb7b1f66c2483097487ddee8de4628',
    containerId: 'adly-container',
    barnamk: 'pptsaz_app',
    appRef: 186
  });
})();
</script>`;

export { DeckWorkflow } from "./workflow";
export { BroadcastWorkflow } from "./broadcast";
export { OcrWorkflow } from "./ocr-workflow";
export { WebOcrWorkflow } from "./web-ocr-workflow";
export { AudioWorkflow } from "./audio-workflow";
export { ToolsWorkflow } from "./tools-workflow";
export { ExtraWorkflow } from "./extra-workflow";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// سئو: پاسخ‌های API و مسیرهای مدیریتی هرگز نباید ایندکس شوند.
// نکته‌ی مهم: این مسیرها عمداً در robots.txt مسدود نیستند؛ اگر مسدود باشند گوگل هدر noindex را نمی‌بیند
// و آدرس را «Indexed, though blocked by robots.txt» ایندکس می‌کند. گوگل باید بتواند بخزد تا noindex را ببیند.
function noindex(res: Response): Response {
  const r = new Response(res.body, res);
  r.headers.set("x-robots-tag", "noindex, nofollow");
  return r;
}

// درخواست‌هایی که از nginx سرور ایرانی می‌رسند: nginx با Host=workers.dev به Worker وصل می‌شود، پس url.origin اشتباه می‌شد
// (بررسی CSRF، بازگشت از درگاه و ورود گوگل می‌شکست) و IP همه‌ی کاربران IP سرور بود (سقف‌ها مشترک می‌شد).
// فقط اگر هدر X-Proxy-Secret با PROXY_SECRET برابر باشد، دامنه‌ی سایت و IP کاربر از هدرهای nginx گرفته می‌شود.
function fromProxy(req: Request, env: Env): Request {
  const secret = env.PROXY_SECRET;
  const got = req.headers.get("x-proxy-secret") ?? "";
  const trusted = !!secret && !!got && safeEqual(got, secret);
  if (!trusted && !req.headers.has("x-trusted-ip") && !got) return req;
  const h = new Headers(req.headers);
  h.delete("x-trusted-ip"); // کاربر نباید بتواند IP جعلی بفرستد
  h.delete("x-proxy-secret");
  if (!trusted) return new Request(req, { headers: h });
  const ip = req.headers.get("x-client-ip") ?? req.headers.get("x-real-ip") ?? ""; // nginx فعلی X-Real-IP می‌فرستد
  if (/^[0-9a-fA-F:.]{3,45}$/.test(ip)) h.set("x-trusted-ip", ip);
  h.delete("x-client-ip"); h.delete("x-forwarded-host"); h.delete("x-original-host");
  const u = new URL(req.url);
  const site = new URL((env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "")).hostname;
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("x-original-host") ?? "").toLowerCase(); // nginx فعلی X-Original-Host می‌فرستد
  if (host === site || host === `www.${site}`) { u.protocol = "https:"; u.host = host; }
  return new Request(u.toString(), { method: req.method, headers: h, body: req.body, redirect: "manual" });
}

// رندر صفحه‌های سئو/وبلاگ و sitemap/feed هر بار از داده‌های چند صد کیلوبایتی HTML می‌سازد (پلن رایگان: ۱۰ms پردازنده برای هر درخواست).
// خروجی فقط به SITE و محتوای ثابت کد بستگی دارد، پس در حافظه‌ی همان isolate نگه داشته می‌شود؛ با هر دیپلوی خودبه‌خود پاک می‌شود.
const pageMemo = new Map<string, string>();
function memo(key: string, build: () => string): string {
  let v = pageMemo.get(key);
  if (v === undefined) {
    if (pageMemo.size > 300) pageMemo.clear();
    v = build();
    pageMemo.set(key, v);
  }
  return v;
}

// ابزارهای رایگان (public/tools/*.html، public/tools/media/*.html، public/tools/dev/*.html، public/tools/seo/*.html، public/tools/calendar/*.html، public/tools/validation/*.html، public/tools/finance/*.html، public/tools/pdf/*.html، public/tools/image/*.html و public/tools/office/*.html و public/tools/persian/*.html و public/tools/presenter/*.html و public/tools/audio/*.html و public/tools/thesis/*.html و public/tools/proposal/*.html و public/tools/research/*.html و public/tools/stats/*.html و public/tools/charts/*.html و public/tools/files/*.html و public/tools/teacher/*.html و public/tools/business/*.html) استاتیک‌اند و Worker آن‌ها را سرو نمی‌کند؛ فقط در sitemap لازم‌اند
const TOOL_SLUGS = ["persian-text-fixer", "persian-digits-converter", "slide-count-calculator", "speech-time-calculator", "powerpoint-topic-generator", "pdf", "pdf/merge-pdf", "pdf/split-pdf", "pdf/extract-pdf-pages", "pdf/rotate-sort-pdf-pages", "pdf/image-to-pdf", "pdf/pdf-to-image", "pdf/extract-pdf-text", "pdf/add-pdf-page-numbers", "pdf/pdf-watermark", "pdf/compress-scanned-pdf", "image", "image/compress-image", "image/resize-image", "image/convert-image", "image/crop-image", "image/round-image-corners", "image/remove-image-metadata", "image/qr-code-generator", "image/image-color-palette", "image/favicon-generator", "image/photo-collage-maker", "office", "office/extract-pptx-text", "office/extract-office-images", "office/pptx-word-count", "office/remove-pptx-metadata", "office/compress-pptx", "office/xlsx-csv-to-text-table", "persian", "persian/shamsi-miladi-date-converter", "persian/number-to-persian-words", "persian/word-character-counter", "persian/find-and-replace-text", "persian/remove-duplicate-lines", "persian/sort-lines", "persian/markdown-to-plain-text", "persian/csv-to-markdown-table", "presenter", "presenter/presentation-timer", "presenter/text-background-contrast-checker", "presenter/color-palette-gradient-generator", "presenter/slide-size-calculator", "presenter/apa-reference-generator", "presenter/timeline-text-generator", "audio", "audio/voice-recorder", "audio/wav-to-mp3", "audio/audio-trimmer", "audio/audio-speed-changer", "audio/merge-audio-files", "thesis", "thesis/thesis-title-page", "thesis/thesis-page-numbering", "thesis/thesis-toc-generator", "thesis/thesis-writing-planner", "thesis/thesis-word-progress", "thesis/thesis-format-checklist", "thesis/thesis-defense-timer", "proposal", "proposal/proposal-form", "proposal/proposal-alignment-matrix", "proposal/proposal-gantt-chart", "proposal/proposal-budget-table", "proposal/proposal-variables-table", "proposal/proposal-checklist", "research", "research/citation-generator", "research/reference-sorter", "research/bibtex-ris-converter", "research/abstract-word-counter", "research/keyword-extractor", "research/persian-punctuation-fixer", "stats", "stats/sample-size-calculator", "stats/cronbach-alpha", "stats/cvr-cvi-calculator", "stats/descriptive-statistics", "stats/correlation-calculator", "stats/t-test-chi-square", "stats/likert-scale-converter", "stats/frequency-table", "charts", "charts/chart-maker", "charts/three-line-table", "charts/csv-to-table", "charts/bw-print-palette", "files", "files/merge-chapters", "files/compress-for-upload", "files/anonymize-for-review", "files/docx-rtl-fixer", "files/remove-docx-comments", "teacher", "teacher/gpa-calculator", "teacher/math-worksheet", "teacher/random-groups", "teacher/lucky-wheel", "teacher/attendance-sheet", "teacher/weekly-schedule", "teacher/certificate-maker", "business", "business/meeting-minutes", "business/official-letter", "business/invoice-maker", "business/work-hours-calculator", "business/business-card-maker", "finance", "finance/loan-calculator", "finance/deposit-interest-calculator", "finance/break-even-calculator", "finance/pricing-margin-calculator", "finance/vat-calculator", "finance/cheque-amount-words", "finance/rial-toman-converter", "validation", "validation/national-code-validator", "validation/bank-card-checker", "validation/sheba-validator", "calendar", "calendar/date-difference", "calendar/age-calculator", "calendar/deadline-calculator", "calendar/date-converter", "calendar/countdown", "calendar/abjad-calculator", "calendar/prayer-times", "calendar/hafez-fal", "seo", "seo/serp-preview", "seo/robots-sitemap-generator", "seo/meta-og-generator", "seo/faq-schema-generator", "seo/slug-converter", "seo/keyword-density", "dev", "dev/json-formatter", "dev/base64-url-encoder", "dev/regex-tester", "dev/text-diff", "dev/uuid-hash-generator", "dev/password-generator", "dev/persian-lorem-ipsum", "dev/csv-json-xml-converter", "media", "media/transparent-signature", "media/device-mockup", "media/story-text-card", "media/gradient-background", "media/color-picker", "media/screen-recorder", "media/video-to-audio", "media/persian-teleprompter", "media/keyboard-layout-converter"];
// محصولات پولی (ابزارهای هوشمند): هرکدام یک صفحه‌ی کار دارد که خودِ ابزار داخلش اجرا می‌شود (public/speech-to-text.html و ...؛ تولید با scripts/gen-paid-products.py)
// و نباید دوباره زیر /tools (ابزارهای رایگان) برگردند
const PRODUCT_SLUGS = ["smart-search", "speech-to-text", "text-to-speech", "image-to-text", "chat-with-pdf", "ai-image-generator", "gamma-powerpoint"];
// صفحه‌های سئوی همان چهار ابزار (ابزار را اجرا نمی‌کنند و به صفحه‌ی ابزار لینک می‌دهند)
const PRODUCT_SEO_SLUGS = ["telegram-voice-to-text", "meeting-transcription", "handwriting-to-text", "table-image-to-excel", "ai-photo-editor", "persian-poster-maker", "iranian-search-engine"];
function toolsSitemapEntries(site: string): string {
  const u = (loc: string, pr: string) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${SITEMAP_LASTMOD}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${pr}</priority>\n  </url>\n`;
  return u(`${site}/tools`, "0.6") + TOOL_SLUGS.map((t) => u(`${site}/tools/${t}`, "0.6")).join("") + PRODUCT_SLUGS.map((t) => u(`${site}/${t}`, "0.8")).join("") + PRODUCT_SEO_SLUGS.map((t) => u(`${site}/${t}`, "0.7")).join("");
}

// تاریخ آخرین تغییر محتوای صفحه‌ی اصلی؛ با هر تغییر مهم محتوا به‌روز شود (YYYY-MM-DD)
const SITEMAP_LASTMOD = "2027-01-01";

export default {
  // پاکسازی روزانه‌ی ردیف‌های منقضی‌شده‌ی D1 (cron در wrangler.jsonc)
  async scheduled(c: ScheduledController, rawEnv: Env, ctx: ExecutionContext): Promise<void> {
    const env = await applyAiConfig(withStore(rawEnv)); // مقدارهای هوش مصنوعیِ پنل مدیریت
    // cron ساعتی: یادآوری فعال‌سازی (ثبت‌نام کرده ولی ظرف ۲۴ ساعت ارائه نساخته) با ایمیل + ربات؛ جدا از کارهای سنگین روزانه تا سقف زیردرخواست هر اجرا رعایت شود
    if (c.cron === ACTIVATION_CRON) {
      // اسنپ‌پی: سفارش‌هایی که بیش از ۳۰ دقیقه وسط verify/settle مانده‌اند با Get Payment Status سرانجام می‌گیرند (بدون هزینه‌ی اضافه وقتی اسنپ‌پی فعال نیست)
      ctx.waitUntil(reconcileSnapp(env).then((r) => { if (r.checked) console.log("snapppay reconcile", JSON.stringify(r)); }).catch((e) => console.error("snapppay reconcile", String(e).slice(0, 200))));
      ctx.waitUntil(remindInactiveSignups(env).then((r) => { if (r.sent) console.log("activation reminders", JSON.stringify(r)); }).catch((e) => console.error("activation reminders", String(e).slice(0, 200))));
      return;
    }
    // cron ساعتی: اعلان‌های چرخه‌ی عمر (پرداخت نیمه‌کاره، کم‌شدن اعتبار پلن، پوستر/جزوه، ارائه‌ی بعدی، بازگشت، دعوت دوستان) با بودجه‌ی زیردرخواست مشترک؛ lifecycle.ts
    if (c.cron === LIFECYCLE_CRON) {
      ctx.waitUntil(runLifecycle(env).then((r) => { if (Object.keys(r).length) console.log("lifecycle", JSON.stringify(r)); }).catch((e) => console.error("lifecycle", String(e).slice(0, 200))));
      return;
    }
    // cron ساعتی: نظرسنجی پایان پلن (ایمیل + ربات) برای کاربرانی که پلنشان تمام شده و تمدید نکرده‌اند؛ باید قبل از کارهای روزانه برگردد وگرنه هر ساعت اجرا می‌شوند
    if (c.cron === FEEDBACK_CRON) {
      // پاکسازی ساعتیِ فایل‌های منقضی‌شده‌ی D1 (WAV موقت، فایل‌های ۲۴ ساعته): فقط روزانه نمی‌شود چون تا ۲۴ ساعت جای دیتابیس‌ها را می‌گیرند
      ctx.waitUntil(purgeBlobs(rawEnv).catch((e) => console.error("hourly blob purge", String(e).slice(0, 200))));
      ctx.waitUntil(sweepPdfSources(env).then((n) => { if (n) console.log("pdfchat sweep", n); }).catch((e) => console.error("pdfchat sweep", String(e).slice(0, 200)))); // PDFهای رهاشده‌ی «چت با PDF» از سرویس پاک می‌شوند
      ctx.waitUntil(sendPlanFeedbackSurveys(env).then((r) => { if (r.sent) console.log("plan feedback surveys", JSON.stringify(r)); }).catch((e) => console.error("plan feedback surveys", String(e).slice(0, 200))));
      return;
    }
    ctx.waitUntil(purgeExpired(rawEnv).catch((e) => console.error("purge", e)));
    // یادآوری ۷ روز مانده به پایان پلن (ایمیل + ربات تلگرام)؛ برای هر دوره‌ی پلن فقط یک‌بار (نشانگر در KV)
    ctx.waitUntil(remindExpiringPlans(env).then((r) => { if (r.sent) console.log("plan expiry reminders", JSON.stringify(r)); }).catch((e) => console.error("plan reminders", String(e).slice(0, 200))));
    // اعتبار رایگان روزانه + پیام ربات برای کاربران تلگرامِ بدون اعتبار (شناسه‌ی روزانه: اگر cron دوباره اجرا شود کار تکراری ساخته نمی‌شود)
    if (DAILY_FREE_CREDITS > 0) {
      ctx.waitUntil(rawEnv.BROADCAST_WORKFLOW.create({ id: `df-${today()}`, params: { adminChatId: 0, text: "", daily: true } })
        .catch((e) => console.error("daily free workflow", String(e).slice(0, 200))));
    }
  },

  async fetch(rawReq: Request, rawEnv: Env, ctx: ExecutionContext): Promise<Response> {
    const env = withStore(rawEnv);
    const req = fromProxy(rawReq, rawEnv);
    const url = new URL(req.url);
    const SITE = (env.SITE_URL || "https://pptsaz.ir").replace(/\/+$/, "");

    // ⚠️ موقت (دیباگ رله): بدون احراز هویت؛ بعد از تست حتماً حذف شود.
    if (url.pathname === "/api/dbg-relay") {
      const base = (env.SNAPPPAY_BASE_URL ?? "").trim().replace(/\/+$/, "");
      const origin = new URL(base || SITE).origin;
      const out: Record<string, unknown> = { base, entryHost: req.headers.get("host"), entryUrl: req.url, runs: [] as unknown[] };
      for (let i = 0; i < 6; i++) {
        const run: Record<string, unknown> = {};
        for (const [path, method] of [["/__ip", "GET"], ["/snapp/api/online/v1/oauth/token", "POST"]] as const) {
          try {
            const r = await fetch(origin + path, { method, signal: AbortSignal.timeout(10_000) });
            run[path] = {
              status: r.status, pod: r.headers.get("x-pod"), loc: r.headers.get("x-loc"), snappRelay: r.headers.get("x-snapp-relay"),
              server: r.headers.get("server"), body: (await r.text()).replace(/\s+/g, " ").slice(0, 120),
            };
          } catch (e) { run[path] = { error: String(e).slice(0, 200) }; }
        }
        (out.runs as unknown[]).push(run);
      }
      return Response.json(out, { headers: { "cache-control": "no-store" } });
    }

    // سئو: www به دامنه‌ی اصلی هدایت دائمی می‌شود (جلوگیری از محتوای تکراری)
    if (url.hostname === `www.${new URL(SITE).hostname}`) {
      return Response.redirect(`${SITE}${url.pathname}${url.search}`, req.method === "GET" || req.method === "HEAD" ? 301 : 308);
    }

    // مقدارهای هوش مصنوعیِ پنل مدیریت روی متغیرهای داشبورد می‌نشینند (فقط مسیرهای API و وبهوک‌ها؛ صفحه‌های سئو خواندن اضافه از D1 ندارند)
    if (/^\/(api\/|telegram$|bale\/|splus\/|gap\/|rubika\/)/.test(url.pathname)) await applyAiConfig(env);

    // API نسخه‌ی وب (ثبت‌نام، ورود، ساخت ارائه، دانلود)
    if (url.pathname.startsWith("/api/")) return noindex(await handleWeb(req, env, url));

    // وبهوک تلگرام — تلگرام هدر محرمانه را روی هر درخواست می‌فرستد
    if (url.pathname === "/telegram" && req.method !== "POST") {
      return noindex(new Response("method not allowed", { status: 405, headers: { allow: "POST" } }));
    }
    if (url.pathname === "/telegram" && req.method === "POST") {
      const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(got, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      const update = await req.json();
      // فوراً ۲۰۰ برمی‌گردانیم تا تلگرام درخواست را تکرار نکند؛ کار اصلی در Workflow انجام می‌شود
      ctx.waitUntil(handleUpdate(env, update).catch(async (e) => {
        console.error("handleUpdate", e);
        // ربات بی‌صدا نماند؛ جزئیات خطا فقط در لاگ ثبت می‌شود
        const chatId = (update as any)?.message?.chat?.id ?? (update as any)?.callback_query?.message?.chat?.id;
        if (chatId) await tg(env, "sendMessage", { chat_id: chatId, text: "⚠️ مشکلی پیش آمد. چند لحظه بعد دوباره امتحان کن." }).catch(() => {});
      }));
      return noindex(new Response("ok"));
    }

    // وبهوک بله: بله هدر محرمانه نمی‌فرستد، پس راز بخشی از آدرس است (/bale/<TELEGRAM_WEBHOOK_SECRET>). بدون BALE_BOT_TOKEN همه‌چیز 403 است و تلگرام بی‌تأثیر می‌ماند
    const baleHook = url.pathname.match(/^\/bale\/([A-Za-z0-9_-]{1,128})$/);
    if (baleHook) {
      if (req.method !== "POST") return noindex(new Response("method not allowed", { status: 405, headers: { allow: "POST" } }));
      const secret = baleSecret(env);
      if (!baleEnabled(env) || !secret || !safeEqual(baleHook[1], secret)) return noindex(new Response("forbidden", { status: 403 }));
      const update = await req.json().catch(() => null);
      if (update) ctx.waitUntil(handleBaleUpdate(env, update)); // فوراً 200؛ کار اصلی بعد از پاسخ انجام می‌شود
      return noindex(new Response("ok"));
    }

    // ثبت وبهوک بله: یک بار در مرورگر باز کن → /bale-setup?secret=<TELEGRAM_WEBHOOK_SECRET> (همان رمز /setup؛ نه رازِ آدرس وبهوک بله)
    if (url.pathname === "/bale-setup") {
      const secret = url.searchParams.get("secret") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      return noindex(Response.json(await setupBale(env)));
    }

    // وبهوک سروش‌پلاس: راز بخشی از آدرس است (/splus/<TELEGRAM_WEBHOOK_SECRET>)؛ بدون SPLUS_BOT_TOKEN همه‌چیز 403 است و بقیه‌ی پلتفرم‌ها بی‌تأثیر می‌مانند
    const splusHook = url.pathname.match(/^\/splus\/([A-Za-z0-9_-]{1,128})$/);
    if (splusHook) {
      if (req.method !== "POST") return noindex(new Response("method not allowed", { status: 405, headers: { allow: "POST" } }));
      const secret = splusSecret(env);
      if (!splusEnabled(env) || !secret || !safeEqual(splusHook[1], secret)) return noindex(new Response("forbidden", { status: 403 }));
      const update = await req.json().catch(() => null);
      if (update) ctx.waitUntil(handleSplusUpdate(env, update)); // فوراً 200؛ کار اصلی بعد از پاسخ انجام می‌شود
      return noindex(new Response("ok"));
    }

    // ثبت وبهوک سروش‌پلاس: یک بار در مرورگر باز کن → /splus-setup?secret=<TELEGRAM_WEBHOOK_SECRET>
    if (url.pathname === "/splus-setup") {
      const secret = url.searchParams.get("secret") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      return noindex(Response.json(await setupSplus(env)));
    }

    // وبهوک گپ: راز بخشی از آدرس است (/gap/<TELEGRAM_WEBHOOK_SECRET>)؛ بدون GAP_BOT_TOKEN همه‌چیز 403 است و بقیه‌ی پلتفرم‌ها بی‌تأثیر می‌مانند
    const gapHook = url.pathname.match(/^\/gap\/([A-Za-z0-9_-]{1,128})$/);
    if (gapHook) {
      if (req.method !== "POST") return noindex(new Response("method not allowed", { status: 405, headers: { allow: "POST" } }));
      const secret = gapSecret(env);
      if (!gapEnabled(env) || !secret || !safeEqual(gapHook[1], secret)) return noindex(new Response("forbidden", { status: 403 }));
      const update = await readGapBody(req);
      if (update) ctx.waitUntil(handleGapUpdate(env, update)); // فوراً 200؛ کار اصلی بعد از پاسخ انجام می‌شود
      return noindex(new Response("ok"));
    }

    // راهنمای ثبت وبهوک گپ (گپ API ثبت وبهوک ندارد): یک بار در مرورگر باز کن → /gap-setup?secret=<TELEGRAM_WEBHOOK_SECRET> و آدرس برگشتی را در پرتال گپ بگذار
    if (url.pathname === "/gap-setup") {
      const secret = url.searchParams.get("secret") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      return noindex(Response.json(setupGap(env)));
    }

    // وبهوک روبیکا: راز بخشی از آدرس است (/rubika/<TELEGRAM_WEBHOOK_SECRET>)؛ بدون RUBIKA_BOT_TOKEN همه‌چیز 403 است و تلگرام و بله بی‌تأثیر می‌مانند
    const rubikaHook = url.pathname.match(/^\/rubika\/([A-Za-z0-9_-]{1,128})$/);
    if (rubikaHook) {
      if (req.method !== "POST") return noindex(new Response("method not allowed", { status: 405, headers: { allow: "POST" } }));
      const secret = rubikaSecret(env);
      if (!rubikaEnabled(env) || !secret || !safeEqual(rubikaHook[1], secret)) return noindex(new Response("forbidden", { status: 403 }));
      const update = await req.json().catch(() => null);
      if (update) ctx.waitUntil(handleRubikaUpdate(env, update)); // فوراً 200؛ کار اصلی بعد از پاسخ انجام می‌شود
      return noindex(new Response("ok"));
    }

    // ثبت وبهوک روبیکا: یک بار در مرورگر باز کن → /rubika-setup?secret=<TELEGRAM_WEBHOOK_SECRET> (همان رمز /setup)
    if (url.pathname === "/rubika-setup") {
      const secret = url.searchParams.get("secret") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      return noindex(Response.json(await setupRubika(env)));
    }

    // ثبت وبهوک: یک بار در مرورگر باز کن → /setup?secret=<TELEGRAM_WEBHOOK_SECRET>
    if (url.pathname === "/setup") {
      const secret = url.searchParams.get("secret") ?? "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
        return noindex(new Response("forbidden", { status: 403 }));
      }
      await tg(env, "setWebhook", {
        url: `${url.origin}/telegram`,
        secret_token: env.TELEGRAM_WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"],
        drop_pending_updates: true,
      });
      await tg(env, "setMyCommands", { commands: BOT_COMMANDS });
      // دکمه‌ی منوی ربات (کنار کادر پیام) Mini App را باز می‌کند؛ آدرس مستقیم Worker است (بدون واسطه)
      // \u200E (LRM) اول متن: در تلگرامِ اندروید با رابط انگلیسی، برچسب فارسی (راست‌به‌چپ) بیرون از دکمه و روی کادر پیام کشیده می‌شد؛ با LRM جهت پاراگراف چپ‌به‌راست می‌شود و متن داخل دکمه می‌ماند
      await tg(env, "setChatMenuButton", { menu_button: { type: "web_app", text: "\u200Eساخت ارائه", web_app: { url: `${miniappUrl(env)}/app` } } }).catch((e) => console.error("menu button", e));
      // منوی کامل‌تر فقط برای چت خود مدیرها
      for (const id of adminIds(env)) {
        if (isBaleId(id)) continue; // بله scope را پشتیبانی نمی‌کند (منوی مدیر در بله از /bale-setup و فهرست عمومی می‌آید)
        await tg(env, "setMyCommands", { commands: ADMIN_COMMANDS, scope: { type: "chat", chat_id: Number(id) } }).catch((e) => console.error("admin commands", e));
      }
      const info = await tg(env, "getWebhookInfo");
      return noindex(Response.json({ ok: true, webhook: info.url, pending: info.pending_update_count }));
    }

    // اپ اندروید (TWA برای کافه بازار): تأیید پیوند دامنه و اپ با اثر انگشت SHA-256 کلید امضا (از متغیرهای ANDROID_* خوانده می‌شود)
    if (url.pathname === "/.well-known/assetlinks.json") {
      const prints = (env.ANDROID_CERT_SHA256 || "").split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
      const body = [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: env.ANDROID_PACKAGE || "ir.pptsaz.app", sha256_cert_fingerprints: prints } }];
      return new Response(JSON.stringify(body, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" } });
    }
    // لینک اشتراک‌گذاری: اگر اپ اندروید نصب باشد (App Links) مستقیم در اپ باز می‌شود؛ وگرنه کاربر به صفحه‌ی ساخت وب می‌رود.
    // نمونه: /open?topic=هوش مصنوعی در آموزش  (پارامتر tab فقط برای اپ است)
    if (url.pathname === "/open" && (req.method === "GET" || req.method === "HEAD")) {
      const t = (url.searchParams.get("topic") || "").replace(/\s+/g, " ").trim().slice(0, 300);
      return noindex(Response.redirect(`${SITE}/${t.length >= 3 ? `?topic=${encodeURIComponent(t)}` : ""}`, 302));
    }
    // تأیید مالکیت در وب‌مستر یاندکس (مستقیم از Worker تا ریدایرکت .html کلودفلر مانعش نشود)
    if (url.pathname === "/yandex_85baee77d3c502ea.html") {
      return new Response(`<html>\n    <head>\n        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">\n    </head>\n    <body>Verification: 85baee77d3c502ea</body>\n</html>\n`, { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "public, max-age=3600" } });
    }
    // سئو: robots و sitemap با دامنه‌ی واقعی سایت ساخته می‌شوند
    const SMAP = SITE;
    if (url.pathname === "/robots.txt") {
      return new Response(`User-agent: *\nAllow: /\n# یاندکس: پارامتر topic (پیشنهاد موضوع روی صفحه‌ی اصلی) صفحه‌ی تکراری حساب نشود\nClean-param: topic /\n\nSitemap: ${SMAP}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    if (url.pathname === "/sitemap.xml") {
      const xml = memo(`S|${SMAP}`, () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n  <url>\n    <loc>${SMAP}/</loc>\n    <lastmod>${SITEMAP_LASTMOD}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n${imageTags(SMAP, HOME_IMAGES)}  </url>\n${landingSitemapEntries(SMAP)}${blogSitemapEntries(SMAP)}${toolsSitemapEntries(SMAP)}</urlset>\n`);
      return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    // فید RSS وبلاگ
    if (url.pathname === "/feed.xml" && (req.method === "GET" || req.method === "HEAD")) {
      return new Response(req.method === "HEAD" ? null : memo(`F|${SITE}`, () => blogFeed(SITE)), { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    // صفحه‌های سئو (دانشجویی، دفاع پایان‌نامه، معلمان، ...): HTML از landing.ts ساخته می‌شود
    const landing = findLanding(url.pathname);
    if (landing) {
      if (landing.trailingSlash) return Response.redirect(`${SITE}/${landing.page.slug}${url.search}`, 301);
      if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
      const html = memo(`L|${SITE}|${landing.page.slug}`, () => renderLanding(landing.page, SITE));
      return new Response(req.method === "HEAD" ? null : html, { headers: HTML_HEADERS });
    }
    // وبلاگ: فهرست /blog و مقاله‌ها /blog/<slug> (HTML از blog.ts ساخته می‌شود)
    const blog = findBlog(url.pathname);
    if (blog) {
      if (blog.kind === "trailing") return Response.redirect(`${SITE}${blog.to}${url.search}`, 301);
      if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
      const html = blog.kind === "index" ? memo(`B|${SITE}|index`, () => renderBlogIndex(SITE)) : memo(`B|${SITE}|${blog.post.slug}`, () => renderPost(blog.post, SITE));
      return new Response(req.method === "HEAD" ? null : html, { headers: HTML_HEADERS });
    }
    // صفحه‌ی اصلی: نشانه‌ی __ORIGIN__ (canonical، og:url، داده‌ی ساختاریافته) با دامنه‌ی واقعی جایگزین می‌شود
    if (url.pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
      const res = await env.ASSETS.fetch(req);
      if (!res.ok) return res;
      const h = new Headers(res.headers);
      h.delete("content-length"); h.set("cache-control", HTML_HEADERS["cache-control"]); h.set("content-type", "text/html; charset=utf-8"); h.set("content-language", "fa"); h.set("vary", "Accept-Encoding");
      let page = (await res.text()).replaceAll("__ORIGIN__", SITE);
      if (page.includes("<!--REVIEWS-->")) page = page.replace("<!--REVIEWS-->", await renderReviewsSection(env)); // نظرهای کاربران از دیتابیس (reviews.ts؛ در حافظه و لبه کش می‌شود)
      return new Response(page, { status: 200, headers: h });
    }

    // برنامک ایتا: همان صفحه‌ی /app با اسکریپت رسمی کیت توسعه‌ی ایتا (الزام مستند: اولین اسکریپت <head> و مستقیم از developer.eitaa.com).
    // آدرس برنامک در «برنامک من» همین /eitaa است (بدون ریدایرکت). iframe وب ایتا هم باید مجاز باشد (frame-ancestors).
    if (url.pathname === "/eitaa" && (req.method === "GET" || req.method === "HEAD")) {
      const res = await env.ASSETS.fetch(new Request(`${url.origin}/app`, { headers: req.headers }));
      if (!res.ok) return res;
      const html = (await res.text())
        .replace(/<head[^>]*>/i, (m) => `${m}\n<script src="https://developer.eitaa.com/eitaa-web-app.js"></script>`)
        // ویجت تبلیغات ادلی (فقط برنامک ایتا): کانتینر انتهای #app (تا بعد از ورود دیده نشود) و اسکریپت بلافاصله بعد از </main>
        .replace(/(\s*<\/div>\s*)(<\/main>)/i, (_m, a, b) => `\n    <div id="adly-container"></div>${a}${b}\n${ADLY_WIDGET_STYLE}\n${ADLY_WIDGET_SCRIPT}`);
      const h = new Headers(res.headers);
      for (const k of ["content-length", "content-encoding", "etag", "x-frame-options"]) h.delete(k);
      h.set("content-type", "text/html; charset=utf-8");
      h.set("cache-control", "no-cache");
      h.set("x-robots-tag", "noindex, nofollow");
      h.set("content-security-policy", "frame-ancestors 'self' https://eitaa.com https://*.eitaa.com");
      return new Response(req.method === "HEAD" ? null : html, { status: 200, headers: h });
    }

    // مینی‌اپ بله: همان صفحه‌ی /app با اسکریپت رسمی SDK بله (docs.bale.ai/miniapp: باید اولین اسکریپت <head> باشد).
    // آدرس مینی‌اپ اصلی در @botfather و دکمه‌های web_app بازو همین /bale-app است (baleMarkup خودکار /app را به آن تبدیل می‌کند).
    // وب بله مینی‌اپ را در iframe باز می‌کند: X-Frame-Options حذف و frame-ancestors برای bale.ai / ble.ir مجاز می‌شود.
    if (url.pathname === "/bale-app" && (req.method === "GET" || req.method === "HEAD")) {
      const res = await env.ASSETS.fetch(new Request(`${url.origin}/app`, { headers: req.headers }));
      if (!res.ok) return res;
      const html = (await res.text()).replace(/<head[^>]*>/i, (m) => `${m}\n<script src="https://tapi.bale.ai/miniapp.js"></script>`);
      const h = new Headers(res.headers);
      for (const k of ["content-length", "content-encoding", "etag", "x-frame-options"]) h.delete(k);
      h.set("content-type", "text/html; charset=utf-8");
      h.set("cache-control", "no-cache");
      h.set("x-robots-tag", "noindex, nofollow");
      h.set("content-security-policy", "frame-ancestors 'self' https://*.bale.ai https://bale.ai https://*.ble.ir https://ble.ir");
      return new Response(req.method === "HEAD" ? null : html, { status: 200, headers: h });
    }

    // برنامک سروش‌پلاس: همان صفحه‌ی /app با اسکریپت رسمی SDK سروش‌پلاس به‌عنوان اولین اسکریپت <head> (مستندات برنامک‌ها).
    // آدرس برنامک را در پنل مدیریت بات (دکمه‌ی منو) روی https://<دامنه>/splus-app بگذار. وب سروش‌پلاس برنامک را در iframe باز می‌کند:
    // X-Frame-Options حذف و frame-ancestors برای دامنه‌های سروش‌پلاس مجاز می‌شود.
    if (url.pathname === "/splus-app" && (req.method === "GET" || req.method === "HEAD")) {
      const res = await env.ASSETS.fetch(new Request(`${url.origin}/app`, { headers: req.headers }));
      if (!res.ok) return res;
      const html = (await res.text()).replace(/<head[^>]*>/i, (m) => `${m}\n<script src="https://app.splus.ir/js/soroush-web-app.js"></script>`);
      const h = new Headers(res.headers);
      for (const k of ["content-length", "content-encoding", "etag", "x-frame-options"]) h.delete(k);
      h.set("content-type", "text/html; charset=utf-8");
      h.set("cache-control", "no-cache");
      h.set("x-robots-tag", "noindex, nofollow");
      h.set("content-security-policy", "frame-ancestors 'self' https://*.splus.ir https://splus.ir https://*.soroushplus.com https://soroushplus.com");
      return new Response(req.method === "HEAD" ? null : html, { status: 200, headers: h });
    }

    // هر چیز دیگر: صفحه‌ی وب و فایل‌های استاتیک (پوشه‌ی public)
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
