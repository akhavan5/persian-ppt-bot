import type { DeckParams } from "./types";
import type { BroadcastParams } from "./broadcast";
import type { Store } from "./store";
import type { OcrParams } from "./ocr-workflow";
import type { WebOcrParams } from "./web-ocr-workflow";
import type { AudioParams } from "./audio-workflow";
import type { ToolsParams } from "./tools-workflow";
import type { ExtraParams } from "./extra-workflow";

export interface Env {
  /** پایگاه داده‌ی D1: همه‌ی داده‌های کوچک (کاربران، نشست‌ها، اعتبار، آمار، قفل‌ها) اینجا ذخیره می‌شود */
  DB: D1Database;
  /** D1های اضافه (سرریز) برای بایت‌های فایل‌ها: وقتی یکی پر شد (۵۰۰ مگابایت) نوشتن به بعدی می‌رود. همه اختیاری‌اند و در wrangler.jsonc تعریف می‌شوند (حداکثر تا DB10؛ پلن رایگان ۱۰ دیتابیس اجازه می‌دهد). داده‌ی کوچک (کاربران، اعتبار، نشست‌ها) فقط در DB اصلی می‌ماند */
  DB2?: D1Database;
  DB3?: D1Database;
  DB4?: D1Database;
  DB5?: D1Database;
  DB6?: D1Database;
  DB7?: D1Database;
  DB8?: D1Database;
  DB9?: D1Database;
  DB10?: D1Database;
  /** KV واقعی: فقط برای بایت‌های فایل pptx (یک نوشتن برای هر ارائه، با انقضای خودکار) */
  FILES: KVNamespace;
  /** KV واقعی بعد از withStore (فقط نمونه‌های دائمی)؛ در wrangler تعریف نمی‌شود */
  FILES_KV?: KVNamespace;
  /** نمای سازگار با KV روی D1؛ در index.ts و Workflowها با withStore ساخته می‌شود و در wrangler تعریف نمی‌شود */
  KV: Store;
  /** فایل‌های استاتیک نسخه‌ی وب (پوشه‌ی public) */
  ASSETS: Fetcher;
  /** Browser Rendering (مرورگر بدون‌سر کلودفلر) برای ساخت PDF در ربات تلگرام؛ در wrangler.jsonc با کلید browser تعریف می‌شود */
  BROWSER?: Fetcher;
  /** اختیاری: حساب‌های کلودفلر پشتیبان برای مرورگر (وقتی binding به سقف ۴۲۹ می‌خورد). هر خط یا «;» یک حساب: ACCOUNT_ID|API_TOKEN (توکن با دسترسی Browser Rendering - Edit) */
  BROWSER_ACCOUNTS?: string;
  /** اختیاری: api ⇒ PDF و پوستر فقط از BROWSER_ACCOUNTS ساخته می‌شود و binding نادیده گرفته می‌شود (OCR همچنان از binding استفاده می‌کند). خالی = اول binding، با خطا حساب‌های پشتیبان */
  BROWSER_MODE?: string;
  DECK_WORKFLOW: Workflow<DeckParams>;
  BROADCAST_WORKFLOW: Workflow<BroadcastParams>;
  /** خواندن فایل‌های PDF/عکس تلگرام (OCR چندصفحه‌ای) خارج از سقف ۳۰ ثانیه‌ی waitUntil؛ اختیاری: اگر تعریف نشود، مسیر درون‌خطی */
  OCR_WORKFLOW?: Workflow<OcrParams>;
  /** همان کار برای نسخه‌ی وب (آپلود PDF/عکس از صفحه‌ی سایت)؛ اختیاری: اگر تعریف نشود، خواندن در همان درخواست انجام می‌شود */
  WEB_OCR_WORKFLOW?: Workflow<WebOcrParams>;

  /** اسلاید صوتی و پادکست (فقط مدیر، فقط تلگرام): خواندن متن سخنرانی/گفت‌وگو با Gemini؛ اختیاری: اگر تعریف نشود، دکمه‌های صوتی نمایش داده نمی‌شوند */
  AUDIO_WORKFLOW?: Workflow<AudioParams>;
  /** ابزارهای پولی (صدا به متن و جلسه؛ tools.ts) */
  TOOLS_WORKFLOW?: Workflow<ToolsParams>;
  /** پوستر و جزوه‌ی Word که بعد از ساخت ارائه با دکمه‌ی زیر ارائه خواسته می‌شوند (Workflow «persian-ppt-extra»)؛ بدون آن این دو دکمه نمایش داده نمی‌شوند */
  EXTRA_WORKFLOW?: Workflow<ExtraParams>;
  /** کلید API رسمی Gamma (Gamma ← Settings ← API Keys)؛ به‌صورت secret بگذارید. کردیت از حساب صاحب کلید کم می‌شود. بدون آن ابزار «پاورپوینت گاما» خاموش است */
  GAMMA_API_KEY?: string;
  /** اختیاری: آدرس پایه‌ی API Gamma (پیش‌فرض https://public-api.gamma.app/v1.0) */
  GAMMA_API_BASE?: string;
  /** رله‌ی Gamma: اگر GAMMA_API_BASE به ‎/api‎ رله‌ی Vercel اشاره کند (relay/api/search.js). این رمز اختیاری است و اگر نباشد EXA_RELAY_TOKEN استفاده می‌شود */
  GAMMA_RELAY_TOKEN?: string;
  /** کلیدهای Gemini (هر خط یا «;» یا «,» یک کلید). هر کلید ۳ درخواست می‌گیرد و بعد نوبت کلید بعدی است؛ با هر خطا (۴۲۹، ۴۰۱، ۴۰۳، ۴۰۰، ۵xx، تایم‌اوت) همان درخواست با کلید بعدی تکرار می‌شود. به‌صورت secret بگذارید */
  GEMINI_API_KEYS?: string;
  /** اختیاری: تعداد درخواست پشت‌سرهم هر کلید قبل از رفتن به کلید بعدی (پیش‌فرض ۳) */
  GEMINI_KEY_STEP?: string;
  /** اختیاری: مدل(های) صدا به ترتیب اولویت، با «,» جدا می‌شود. پیش‌فرض: gemini-3.8-flash-tts ← gemini-3.8-flash-lite-tts ← gemini-3.1-flash-tts-preview (اگر مدل اول شلوغ بود به بعدی می‌رود) */
  GEMINI_TTS_MODEL?: string;
  /** اختیاری: صدای خواندن اسلایدها (پیش‌فرض Kore) و صدای مجری/مهمان پادکست (پیش‌فرض Achird و Sulafat) */
  GEMINI_TTS_VOICE?: string;
  GEMINI_TTS_VOICE_A?: string;
  GEMINI_TTS_VOICE_B?: string;
  /** اختیاری: سرعت گفتار اسلاید صوتی؛ normal | brisk (پیش‌فرض، کمی تندتر) | fast (تند) */
  GEMINI_TTS_PACE?: string;
  /** اختیاری: فرمت فایل صوتی پادکست و اسلاید صوتی؛ خالی = MP3 (با مرورگر کلودفلر: binding یا حساب‌های پشتیبان BROWSER_ACCOUNTS؛ اگر هیچ‌کدام کار نکرد WAV) | wav = همیشه WAV */
  AUDIO_FORMAT?: string;
  /** اختیاری: نرخ بیت MP3 (۳۲ تا ۱۶۰ کیلوبیت بر ثانیه)؛ پیش‌فرض ۶۴ (برای گفتار تک‌کاناله) */
  MP3_KBPS?: string;
  /** اختیاری: آدرس پایه‌ی Gemini (پیش‌فرض https://generativelanguage.googleapis.com)؛ اگر منطقه‌ی اجرای Worker پشتیبانی نشد، آدرس پروکسی را بگذارید */
  GEMINI_BASE_URL?: string;
  /** اختیاری: نرخ نمونه‌برداری صدا (۸۰۰۰، ۱۶۰۰۰ یا ۲۴۰۰۰؛ پیش‌فرض ۲۴۰۰۰). ۱۶۰۰۰ حجم فایل را یک‌سوم کم می‌کند */
  GEMINI_TTS_SAMPLE_RATE?: string;

  /** پرچم داخلی (در wrangler تعریف نمی‌شود): مقدارهای داشبوردِ متغیرهای هوش مصنوعی، پیش از نشستن مقدارهای پنل مدیریت (ai-config.ts) */
  AI_DASHBOARD?: Record<string, unknown>;

  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;

  /** کلید API؛ می‌تواند فهرست چند حساب باشد (هر خط یا «;»): ACCOUNT_ID|API_TOKEN برای حساب کلودفلر، یا کلید ساده با OPENAI_BASE_URL. با ۴۲۹ (سقف نورون) به حساب بعدی می‌رود */
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  /** اختیاری: فهرست مدل‌های قابل انتخاب در وب، با کاما/خط جدید (نام نمایشی با «|») یا JSON؛ مدل اول پیش‌فرض است. مثال: gpt-4o-mini|سریع, gpt-4o|دقیق */
  OPENAI_MODELS?: string;
  /** قدیمی: اگر OPENAI_MODELS خالی باشد، مدل دوم از اینجا خوانده می‌شود */
  OPENAI_MODEL_2?: string;
  /** اختیاری: ارائه‌دهنده‌ی دوم فقط برای مدل‌های متنی (سازگار با OpenAI). مدل‌هایش در فهرست «قبل از» مدل‌های کلودفلر می‌آیند و تصویر همچنان فقط از کلودفلر است. فقط برای پلن/مدیر.
   *  EXTRA_LLM_BASE_URL: آدرس گیت‌وی تا /v1 (مثل https://example.com/v1)؛ EXTRA_LLM_API_KEY: کلید همان گیت‌وی؛
   *  EXTRA_LLM_MODELS: فهرست مدل‌ها با همان قالب OPENAI_MODELS (کاما/خط جدید، نام نمایشی با «|») یا JSON */
  EXTRA_LLM_BASE_URL?: string;
  EXTRA_LLM_API_KEY?: string;
  EXTRA_LLM_MODELS?: string;
  /** اختیاری: مدل‌های متنیِ مستقل، JSON: یک شیء برای هر مدل با آدرس و کلید خودش. free: true ⇒ برای کاربران رایگان هم باز است (پیش‌فرض false = فقط پلن/مدیر)؛ name اختیاری.
   *  fallbacks اختیاری: گیت‌وی‌های پشتیبان به ترتیب، هرکدام {"base","key","model"?}؛ timeout اختیاری (ثانیه).
   *  [{"model":"...","base":"https://host/v1","key":"...","free":true,"name":"نام نمایشی"}] */
  CUSTOM_LLM_MODELS?: string | object; // نوع «Text» (رشته) یا «JSON» (شیء/آرایه) در داشبورد
  /** تصویر نسخه‌ی وب از همان API (OPENAI_BASE_URL) گرفته می‌شود؛ مدل تصویر (پیش‌فرض dall-e-3) و اندازه (اختیاری، مثل 1536x1024) */
  OPENAI_IMAGE_MODEL?: string;
  OPENAI_IMAGE_SIZE?: string;
  /** اختیاری: آدرس پایه‌ی اجرای مدل تصویر در کلودفلر (…/ai/run)؛ خالی = از OPENAI_BASE_URL مشتق می‌شود */
  OPENAI_IMAGE_BASE_URL?: string;
  PEXELS_API_KEY?: string;
  /** Workers AI (تولید تصویر)؛ در wrangler.jsonc با «ai» تعریف می‌شود و کلید جدا ندارد */
  AI?: Ai;

  /** ربات بله (اختیاری): بدون BALE_BOT_TOKEN ربات بله خاموش است و رفتار تلگرام هیچ تغییری نمی‌کند.
   *  BALE_BOT_TOKEN: توکن بازو از @botfather در بله (secret)
   *  BALE_WEBHOOK_BASE: دامنه‌ای که بله به آن وبهوک می‌زند (پیش‌فرض SITE_URL)؛ باید از ایران قابل دسترس و روی پورت ۴۴۳ یا ۸۸ باشد
   *  BALE_API_BASE: آدرس API بله (پیش‌فرض https://tapi.bale.ai)؛ اگر Worker از خارج ایران به آن نرسید، آدرس یک رله‌ی ایرانی را بگذارید */
  BALE_BOT_TOKEN?: string;
  BALE_WEBHOOK_BASE?: string;
  BALE_API_BASE?: string;
  /** توکن پرداخت کیف پولی بله از @botfather (secret). بدون آن دکمه‌های خرید داخل بله نمایش داده نمی‌شوند */
  BALE_PROVIDER_TOKEN?: string;
  /** «1»: سایت موقتاً در دسترس نیست؛ دکمه‌ها و ارجاع‌های سایت و مینی‌اپ در بله پنهان می‌شوند (bale-offline.ts) */
  BALE_SITE_OFF?: string;
  /** ربات سروش‌پلاس (اختیاری): بدون SPLUS_BOT_TOKEN خاموش است و رفتار بقیه‌ی پلتفرم‌ها تغییری نمی‌کند.
   *  SPLUS_BOT_TOKEN: توکن بات از splus.ir/botfather (secret؛ هرگز در کد یا مخزن نگذارید)
   *  SPLUS_WEBHOOK_BASE: دامنه‌ای که سروش‌پلاس به آن وبهوک می‌زند (پیش‌فرض SITE_URL؛ پورت ۴۴۳/۸۰/۸۸/۸۴۴۳)
   *  SPLUS_API_BASE: آدرس API (پیش‌فرض https://api.splus.ir) */
  SPLUS_BOT_TOKEN?: string;
  SPLUS_WEBHOOK_BASE?: string;
  SPLUS_API_BASE?: string;
  /** ربات گپ (اختیاری): بدون GAP_BOT_TOKEN خاموش است و رفتار بقیه‌ی پلتفرم‌ها تغییری نمی‌کند.
   *  GAP_BOT_TOKEN: توکن ربات از پرتال my.gap.im ← بات پلتفرم (secret؛ ربات باید «تعاملی» باشد)
   *  راز آدرس وبهوک (/gap/<secret>) همان TELEGRAM_WEBHOOK_SECRET است؛ آدرس کامل را در فیلد callback ربات در پرتال وارد کن (/gap-setup آن را می‌دهد)
   *  GAP_WEBHOOK_BASE: دامنه‌ای که گپ به آن وبهوک می‌زند (پیش‌فرض SITE_URL)
   *  GAP_API_BASE: آدرس API (پیش‌فرض https://api.gap.im)
   *  GAP_BOT_USERNAME: نام کاربری ربات (بدون @)؛ اختیاری، پیش‌فرض در gap-format.ts: pptsaz_bot */
  GAP_BOT_TOKEN?: string;
  GAP_WEBHOOK_BASE?: string;
  GAP_API_BASE?: string;
  GAP_BOT_USERNAME?: string;
  /** ربات روبیکا (اختیاری): بدون RUBIKA_BOT_TOKEN ربات روبیکا خاموش است و رفتار تلگرام و بله هیچ تغییری نمی‌کند.
   *  RUBIKA_BOT_TOKEN: توکن بازو از @BotFather در روبیکا (secret)
   *  راز آدرس وبهوک (/rubika/<secret>) همان TELEGRAM_WEBHOOK_SECRET است (روبیکا هدر محرمانه نمی‌فرستد)
   *  RUBIKA_WEBHOOK_BASE: دامنه‌ای که روبیکا به آن وبهوک می‌زند (پیش‌فرض SITE_URL)؛ باید از ایران قابل دسترس و HTTPS باشد
   *  RUBIKA_API_BASE: آدرس API روبیکا (پیش‌فرض رله‌ی https://pptsaz.ir/rubika، بدون /v3) */
  RUBIKA_BOT_TOKEN?: string;
  RUBIKA_WEBHOOK_BASE?: string;
  RUBIKA_API_BASE?: string;
  /** برنامک ایتا (اختیاری): بدون EITAA_APP_TOKEN ورود از ایتا خاموش است و رفتار بقیه‌ی پلتفرم‌ها هیچ تغییری نمی‌کند.
   *  EITAA_APP_TOKEN: توکن برنامه از «برنامک من» ← تولید توکن (secret)؛ هم امضای initData و هم ارسال پیام (eitaayar.ir) با آن است
   *  EITAA_MINIAPP_LINK: لینک مستقیم برنامک، مثل https://eitaa.com/pptsaz_app/main (برای پیام‌ها؛ پیش‌فرض همین لینک) */
  EITAA_APP_TOKEN?: string;
  EITAA_MINIAPP_LINK?: string;
  /** پرچم داخلی (در wrangler تعریف نمی‌شود): env ساخته‌شده برای پردازش آپدیت بله؛ متدهای بدون chat_id مثل answerCallbackQuery و getFile با آن به بله می‌روند */
  PLATFORM?: "bale" | "rubika" | "splus" | "gap";
  /** پرچم داخلی: شناسه‌ی چتِ callback در حال پردازش (بله)؛ برای کلاینت‌های قدیمی که answerCallbackQuery ندارند، متن به‌صورت پیام در همین چت فرستاده می‌شود */
  BALE_CQ_CHAT?: number;
  /** پرچم داخلی: شناسه‌ی چتِ callback در حال پردازش (گپ)؛ answerCallback گپ chat_id می‌خواهد ولی answerCallbackQuery تلگرامی ندارد */
  GAP_CQ_CHAT?: number;

  /** فقط برای تست محلی با سرور شبیه‌ساز تلگرام؛ در تولید تنظیم نکنید */
  TELEGRAM_API_BASE?: string;

  /** اختیاری: شناسه عددی کاربران مجاز، با کاما جدا شود. خالی = همه مجازند */
  ALLOWED_USER_IDS?: string;
  /** اختیاری: شناسه عددی مدیرها، با کاما. مدیرها اعتبار نامحدود دارند و به دستورهای /admin دسترسی دارند */
  ADMIN_IDS?: string;
  /** اختیاری: شناسه‌ی عددی مدیرها در بله (همان عددی که بله به ربات می‌دهد، بدون جمع با BALE_ID_BASE)، با کاما؛ پنل /admin در بله هم برایشان باز می‌شود */
  BALE_ADMIN_IDS?: string;
  /** ورود با گوگل (اختیاری): بدون این دو مقدار، دکمه‌ی گوگل نمایش داده نمی‌شود */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** درگاه دیجی‌پی (فقط نسخه‌ی وب): از داشبورد کلودفلر تنظیم شود؛ بدون هر چهار مقدار، خرید به تلگرام پشتیبان هدایت می‌شود */
  DIGIPAY_CLIENT_ID?: string;
  DIGIPAY_CLIENT_SECRET?: string;
  DIGIPAY_USERNAME?: string;
  DIGIPAY_PASSWORD?: string;
  /** درگاه اسنپ‌پی (خرید اقساطی، فقط نسخه‌ی وب، درگاه سوم): از داشبورد کلودفلر تنظیم شود (Secret)؛ بدون هر پنج مقدار، اسنپ‌پی در لیست درگاه‌ها نمی‌آید.
   *  SNAPPPAY_BASE_URL استیجینگ: https://api.snapppay.dev. IP خروجی باید نزد اسنپ‌پی whitelist باشد؛ کلودفلر IP ثابت ندارد ⇒ از رله‌ی ایران (snapppay-relay.nginx.conf) رد کن */
  /** آدرس ورکر «سامانه‌ی کلاس» (سرویس جدا) که برگشت پرداختش از همین دامنه رله می‌شود؛ پیش‌فرض در src/payment.ts */
  CLASS_PAY_ORIGIN?: string;
  SEARCH_PAY_ORIGIN?: string;
  BOURSE_PAY_ORIGIN?: string; // آدرس برنامک بورس روی ورسل، برای برگشت پرداخت
  SNAPPPAY_BASE_URL?: string;
  SNAPPPAY_CLIENT_ID?: string;
  SNAPPPAY_CLIENT_SECRET?: string;
  SNAPPPAY_USERNAME?: string;
  SNAPPPAY_PASSWORD?: string;
  /** توکن ورود به پنل وب بررسی اسنپ‌پی (/snapppay-admin)؛ حداقل ۱۶ نویسه، فقط Secret. بدون آن پنل غیرفعال است */
  SNAPPPAY_ADMIN_TOKEN?: string;
  /** اختیاری: کلید مشترک رله‌ی IP ثابت (هدر x-relay-key) */
  SNAPPPAY_RELAY_KEY?: string;
  /** صفحه‌ی حمایت /support با درگاه آقای پرداخت: کد پین درگاه (برای آزمایش بدون پول واقعی مقدار «sandbox»). بدون آن، پرداخت حمایتی غیرفعال است */
  AQAYE_PIN?: string;
  /** صفحه‌ی حمایت /support با درگاه نکس‌پال (فقط با SUPPORT_GATEWAY=nexpal): کلید API کسب‌وکار؛ فقط سمت سرور (Secret کلودفلر). بدون آن، پرداخت حمایتی غیرفعال است */
  NEXPAL_API_KEY?: string;
  /** «1» ⇒ محیط آزمایشی نکس‌پال (/v1/payment/sandbox/…) بدون جابه‌جایی پول واقعی */
  NEXPAL_SANDBOX?: string;
  /** پیش‌فرض آقای پرداخت (AQAYE_PIN). فقط مقدار «nexpal» صفحه‌ی حمایت را روی نکس‌پال می‌برد (نیازمند NEXPAL_API_KEY) */
  SUPPORT_GATEWAY?: string;
  /** پرداخت درون‌برنامه‌ای کافه‌بازار (اپ اندروید): از پنل پیشخان ← تنظیمات ← API توسعه‌دهندگان (Client ID / Client Secret) و refresh_token همان کلاینت؛
   *  شناسه‌ی محصول‌های مصرفی در بازار: plan_plus و plan_pro. بدون هر سه مقدار، خرید از طریق بازار در اپ غیرفعال است */
  /** بررسی نسخه‌ی اپ اندروید (versionCode): آخرین نسخه‌ی منتشرشده → پیشنهاد به‌روزرسانی؛ حداقل نسخه‌ی مجاز → به‌روزرسانی اجباری.
   *  ANDROID_UPDATE_URL اختیاری است (پیش‌فرض: صفحه‌ی اپ در کافه‌بازار) */
  ANDROID_LATEST_VERSION?: string;
  ANDROID_MIN_VERSION?: string;
  ANDROID_UPDATE_URL?: string;
  /** اختیاری: لینک به‌روزرسانی مخصوص هر فروشگاه (پیش‌فرض: صفحه‌ی اپ در کافه‌بازار / مایکت با ANDROID_PACKAGE) */
  ANDROID_UPDATE_URL_BAZAAR?: string;
  ANDROID_UPDATE_URL_MYKET?: string;
  BAZAAR_CLIENT_ID?: string;
  BAZAAR_CLIENT_SECRET?: string;
  BAZAAR_REFRESH_TOKEN?: string;
  /** پرداخت درون‌برنامه‌ای مایکت: کلید عمومی RSA پنل مایکت (اختیاری؛ پیش‌فرض داخل کد است) و MYKET_PAY=off برای خاموش‌کردن. شناسه‌ی محصول‌ها مثل بازار: plan_plus و plan_pro (مصرفی) */
  MYKET_PUBLIC_KEY?: string;
  MYKET_PAY?: string;
  /** توکن صحت‌سنجی مایکت (پنل توسعه‌دهندگان؛ اختیاری و محرمانه): اگر گذاشته شود، سرور وضعیت خرید را از API مایکت هم می‌پرسد تا خرید برگشت‌خورده فعال نشود. */
  MYKET_ACCESS_TOKEN?: string;
  /** پرداخت درون‌برنامه‌ای سیب‌اپ (اپ iOS): SIBAPP_TOKEN = توکن پنل توسعه‌دهندگان (secret)؛ SIBAPP_PACKAGES = «plus:<شناسه‌ی بسته>,pro:<شناسه‌ی بسته>»؛ SIBAPP_APP_ID اختیاری */
  SIBAPP_TOKEN?: string;
  SIBAPP_PACKAGES?: string;
  SIBAPP_APP_ID?: string;
  /** ایمیل با Resend (اختیاری): بدون RESEND_API_KEY هیچ ایمیلی فرستاده نمی‌شود (نه خوش‌آمد، نه رسید خرید، نه کد ورود با ایمیل). کلید را به‌صورت secret بگذارید.
   *  EMAIL_FROM: فرستنده روی دامنه‌ی تاییدشده در Resend، مثل «پاورپوینت‌ساز فارسی <info@pptsaz.ir>» (پیش‌فرض: info@ دامنه‌ی SITE_URL)
   *  EMAIL_REPLY_TO: نشانی دریافت پاسخ کاربران (اختیاری) */
  RESEND_API_KEY?: string;
  /** سرریز ایمیل با Brevo (اختیاری): وقتی سهمیه یا نرخ Resend پر شد، همان ایمیل با Brevo می‌رود و بعد از ۱۵ دقیقه دوباره اول Resend امتحان می‌شود.
   *  کلید API را فقط به‌صورت secret بگذارید (wrangler secret put BREVO_API_KEY)؛ فرستنده و دامنه همان EMAIL_FROM است و باید در Brevo هم تأیید شده باشد. */
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
  /** اعلان وب (Web Push برای PWA/مرورگر؛ webpush.ts): کلید عمومی (۶۵ بایت) و خصوصی (۳۲ بایت) VAPID به‌صورت base64url. ساخت: `npx tsx scripts/vapid-keys.ts`.
   *  بدون این دو، اعلان وب خاموش است. VAPID_SUBJECT اختیاری: mailto:… یا آدرس سایت (پیش‌فرض SITE_URL). کلید خصوصی را به‌صورت secret بگذارید. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  /** ورود با پیامک یک‌بارمصرف (OTP). ترتیب سرویس‌ها: ایران‌پیامک ← sms.ir ← s.api.ir؛ بدون هیچ‌کدام از کلیدها ورود با شماره‌ی موبایل غیرفعال است.
   *  IRANPAYAMAK_API_KEY: کلید دسترسی پنل (secret: wrangler secret put IRANPAYAMAK_API_KEY) */
  IRANPAYAMAK_API_KEY?: string;
  /** اختیاری: کد پترن (پیش‌فرض HDpJ7CgUFl)، خط ارسال (پیش‌فرض 90008361)، نام متغیر (پیش‌فرض CODE) و آدرس وب‌سرویس */
  IRANPAYAMAK_PATTERN_CODE?: string;
  IRANPAYAMAK_LINE?: string;
  IRANPAYAMAK_PARAM_NAME?: string;
  IRANPAYAMAK_API_URL?: string;
  /** sms.ir (سرویس دوم): کلید (secret)، و اختیاری شناسه‌ی قالب، نام متغیر و آدرس وب‌سرویس */
  SMSIR_API_KEY?: string;
  SMSIR_TEMPLATE_ID?: string;
  SMSIR_PARAM_NAME?: string;
  SMSIR_API_URL?: string;
  /** s.api.ir (سرویس سوم) */
  SMS_API_TOKEN?: string;
  /** ارسال کد ورود در بله (علاوه بر پیامک، نه جایگزین آن) با سرویس سفیر (safir.bale.ai؛ safir.ts)؛ بدون SAFIR_API_KEY خاموش است.
   *  SAFIR_API_KEY: «Api Access Key» از پنل کسب‌وکار بله (secret: wrangler secret put SAFIR_API_KEY)
   *  SAFIR_BOT_ID: شناسه‌ی عددی بازوی فرستنده (اختیاری؛ پیش‌فرض بازوی فعلی)
   *  SAFIR_WELCOME_TEMPLATE: شناسه‌ی قالب پیام خوش‌آمد (اختیاری؛ پیش‌فرض قالب فعلی، off = ارسال نشود) */
  SAFIR_API_KEY?: string;
  SAFIR_BOT_ID?: string;
  SAFIR_WELCOME_TEMPLATE?: string;
  /** سقف ثبت‌نام جدید در روز برای هر IP (پیش‌فرض ۱۰۰؛ برای ایمیل حداکثر ۳۰). شبکه‌های موبایل ایران IP مشترک دارند، پس کم نگذارید. */
  SIGNUP_IP_DAILY?: string;
  /** سقف درخواست کد (پیامک/ایمیل) در ساعت برای هر IP (پیش‌فرض ۱۲۰) */
  OTP_IP_HOURLY?: string;
  /** اختیاری: آدرس وب‌سرویس (پیش‌فرض https://s.api.ir/api/sw1/SmsOTP) */
  SMS_API_URL?: string;
  /** اختیاری: نوع قالب پیامک: کد=0، کد ورود=1 (پیش‌فرض)، کد تایید=2، رمز=3، رمز ورود=4 */
  SMS_TEMPLATE?: string;
  /** جستجوی آنلاین پشت‌صحنه (رایگان: ویکی‌پدیا + DuckDuckGo): WEB_SEARCH=off خاموش می‌کند؛ TAVILY_API_KEY اختیاری (سطح رایگان tavily.com)؛ چند کلید هم مجاز است (هر خط یا «;» یا «,»): با پر شدن سهمیه‌ی یک کلید خودکار کلید بعدی استفاده می‌شود (tavily.ts) */
  WEB_SEARCH?: string;
  TAVILY_API_KEY?: string;
  /** اختیاری: Exa (exa.ai) کنار Tavily برای جستجوی پشت‌صحنه؛ یک یا چند کلید (هر خط یا «;» یا «,»)، با تمام شدن اعتبار/محدودیت نرخ یک کلید خودکار کلید بعدی استفاده می‌شود (exa.ts) */
  EXA_API_KEY?: string;
  /** اختیاری: نوع جستجوی Exa در ابزار پولی «موتور جستجو» (search.ts): deep (پیش‌فرض) | deep-lite | deep-reasoning | auto (بدون پاسخ ترکیبی Exa؛ جمع‌بندی با مدل متنی خودمان) */
  SEARCH_EXA_TYPE?: string;
  /** «off» = نتایج تصویری موتور جستجو خاموش */
  SEARCH_IMAGES?: string;
  /** اختیاری: مقالات پژوهشی واقعی از OpenAlex (openalex.org؛ کلید رایگان از openalex.org/settings/api). فقط وقتی کاربر تنظیم «مقالات پژوهشی» را روشن کند (پیش‌فرض خاموش است) یا همراه «پیشینه پژوهش» (extras.ts) را بسازد؛ بدون این کلید دکمه‌ی پیشینه پژوهش نمایش داده نمی‌شود. فقط یک کلید (قوانین OpenAlex چرخش چند کلید رایگان را ممنوع کرده)؛ بودجه‌ی رایگان ~۱ دلار در روز (نیمه‌شب UTC ریست) ≈ ۱۰۰۰ جستجو (openalex.ts) */
  /** یک کلید، یا چند کلید با جداکننده‌ی کاما/خط‌جدید برای چرخش و جایگزینی خودکار (هر کلید سقف روزانه‌ی جدا دارد؛ شرایط OpenAlex را رعایت کن) */
  OPENALEX_API_KEY?: string;
  /** سقف نرم جستجوی روزانه‌ی OpenAlex در KV، کمتر از بودجه‌ی واقعی (پیش‌فرض ۹۵۰) */
  OPENALEX_DAILY_CAP?: string;
  /** نوع جستجوی Exa: deep (پیش‌فرض، عمیق‌تر؛ ۴ تا ۱۵ ثانیه، حدود ۰٫۰۱۲ دلار) | deep-lite (سبک‌تر، ~۴ ثانیه) | auto | lite (ارزان‌ترین) */
  EXA_SEARCH_TYPE?: string;
  /** اختیاری: اگر فایروال Exa درخواست مستقیم Worker را بلاک کرد (۴۰۳ «Attention Required | Cloudflare»)، آدرس یک رله‌ی ساده (مثلاً Deno Deploy) که به api.exa.ai می‌فرستد؛ پیش‌فرض https://api.exa.ai. EXA_RELAY_TOKEN: رمز مشترک با رله (هدر x-relay-token) */
  EXA_BASE_URL?: string;
  EXA_RELAY_TOKEN?: string;
  /** ابزار پولی «چت با PDF» (pdfchat.ts): کلید API سرویس PDF (sec_…)؛ فقط به‌صورت Secret. چند کلید هم مجاز است (هر خط یا «;» یا «,»؛ خط‌های # نادیده گرفته می‌شوند):
   *  هر کلید ماهانه ۵۰۰۰ صفحه و ۵۰۰ پیام دارد؛ با پر شدن سهمیه، نامعتبر بودن یا محدودیت نرخ یک کلید، کل چرخه با کلید بعدی تکرار می‌شود. بدون آن ابزار خاموش است. */
  CHATPDF_API_KEY?: string;
  /** ساخت ارائه از روی لینک (Tavily Extract): با داشتن TAVILY_API_KEY فعال است؛ LINK_SOURCE=off خاموش می‌کند.
   *  LINK_DAILY_LIMIT: سقف لینک در روز برای هر کاربر (پیش‌فرض ۱۰)؛ LINK_GLOBAL_DAILY: سقف کل سایت در روز (اختیاری، خالی = بدون سقف) */
  LINK_SOURCE?: string;
  LINK_DAILY_LIMIT?: string;
  LINK_GLOBAL_DAILY?: string;
  /** ورودی صوتی (ویس و فایل صوتی تلگرام ← متن) با Deepgram: کلید API (چند کلید: هر خط یا «;» یا «,»). بدون آن ورودی صوتی خاموش است. DEEPGRAM_MODEL پیش‌فرض nova-3؛ DEEPGRAM_LANGUAGE پیش‌فرض fa (auto = تشخیص خودکار زبان، multi = چندزبانه) */
  DEEPGRAM_API_KEY?: string;
  DEEPGRAM_MODEL?: string;
  DEEPGRAM_LANGUAGE?: string;
  /** تبدیل تصویر/PDF اسکن‌شده به متن (OCR) با ocr.space؛ کلید رایگان از ocr.space/ocrapi/freekey. بدون آن از کلید دموی عمومی (با سقف بسیار کم) استفاده می‌شود */
  OCR_SPACE_API_KEY?: string;
  /** اختیاری: مدل‌های vision کلودفلر برای OCR (با کاما، به ترتیب اولویت). پیش‌فرض: gemma-4-26b-a4b-it ← qwen3.8-27b ← mistral-small-3.1 */
  OCR_VISION_MODELS?: string;
  /** آدرس اصلی سایت برای canonical/sitemap/OG (پیش‌فرض https://pptsaz.ir) */
  SITE_URL?: string;
  /** اختیاری: آدرس Mini App تلگرام. پیش‌فرض آدرس مستقیم Worker (https://persian-ppt-bot.umz1.workers.dev)؛ برای برگشت به دامنه‌ی اصلی مقدار SITE_URL یا دامنه‌ی دلخواه را بگذارید */
  MINIAPP_URL?: string;
  /** رمز مشترک بین nginx سرور ایرانی و Worker (هدر X-Proxy-Secret). با آن، دامنه‌ی واقعی (X-Forwarded-Host) و IP واقعی کاربر (X-Client-IP) پذیرفته می‌شود؛ بدون آن رفتار قبلی است */
  PROXY_SECRET?: string;
  /** اختیاری: اپ اندروید (کافه بازار). ANDROID_PACKAGE: شناسه‌ی بسته (پیش‌فرض ir.pptsaz.app)؛ ANDROID_CERT_SHA256: اثر انگشت SHA-256 کلید امضای APK (چند مقدار با کاما)؛ برای /.well-known/assetlinks.json */
  ANDROID_PACKAGE?: string;
  ANDROID_CERT_SHA256?: string;
  /** اختیاری: اعلان اپ اندروید با FCM؛ کل JSON «حساب سرویس» فایربیس (Project settings ← Service accounts ← Generate new private key) به‌صورت secret */
  FCM_SERVICE_ACCOUNT?: string;
}
