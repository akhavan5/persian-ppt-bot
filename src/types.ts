import type { Platform } from "./settings";
export type Layout = "title" | "section" | "bullets" | "image_text" | "two_column" | "three_column" | "stats" | "table" | "chart" | "timeline" | "process" | "quote" | "icons" | "sources" | "questions" | "closing";

export interface Column { heading: string; bullets: string[] }
export interface Stat { value: string; label: string }
/** مرحله‌ی «خط زمان» و «فرایند»: label = تاریخ/نام مرحله، text = توضیح کوتاه */
export interface Step { label: string; text: string }
/** نقل‌قول یا پیام کلیدی؛ author خالی = پیام کلیدی (بدون علامت نقل‌قول) */
export interface Quote { text: string; author?: string }
/** کارت آیکن‌دار؛ icon نام یکی از کلیدهای ICONS در themes.ts است */
export interface IconItem { icon: string; heading: string; text: string }
export interface Table { headers: string[]; rows: string[][] }
/** doughnut: سهم اجزا از یک کل (مثل pie)؛ stacked: ستونی انباشته (اجزای هر دسته روی هم) */
export interface Chart { type: "bar" | "line" | "pie" | "doughnut" | "stacked"; labels: string[]; series: { name: string; values: number[] }[] }

export interface Slide {
  layout: Layout;
  title: string;
  subtitle?: string;
  bullets: string[];
  columns: Column[];
  stats: Stat[];
  table?: Table;
  chart?: Chart;
  steps?: Step[];
  quote?: Quote;
  items?: IconItem[];
  image_query?: string;
  notes?: string;
}

export interface Deck { title: string; slides: Slide[] }
/** kind: اسلایدهای ویژه که چیدمان‌شان ثابت است */
export type SlideKind = "sources" | "questions";
export interface OutlineItem { title: string; summary: string; kind?: SlideKind; /** پیام کلیدی اسلاید (یک جمله) */ message?: string }
export interface Outline { title: string; slides: OutlineItem[] }

/** حالت ساخت: ساختار و سبک محتوا را تعیین می‌کند (فهرست حالت‌ها و برچسب‌ها: MODES در themes.ts) */
export type Mode = "normal" | "student" | "business" | "teacher" | "thesis";

export interface Settings {
  /** انتخاب صریح کاربر برای یادداشت سخنرانی؛ undefined = پیش‌فرض (پلن: روشن، رایگان: خاموش) */
  notesChoice?: boolean;
  theme: string;
  /** زبان خروجی (محتوا، PPTX، پیش‌نمایش، جزوه، پوستر، صوت): fa = فارسی راست‌به‌چپ (پیش‌فرض)، en = انگلیسی چپ‌به‌راست */
  lang?: "fa" | "en";
  /** قالب اسلاید: classic | academic (فهرست: TEMPLATES در template.ts)؛ خالی = classic */
  template?: string;
  font: string;
  slides: number;
  tone: string;
  digits: boolean;
  images: boolean;
  /** تصویر «زیاد» (فقط پلن‌دارها): تعداد تصویر = همان فرمول «نرمال» + ۱؛ فقط وقتی images روشن است معنی دارد */
  imagesMany?: boolean;
  /** normal | student (فهرست، مقدمه، بدنه، نتیجه‌گیری، منابع) | business (خلاصه‌ی مدیریتی، مسئله، راه‌حل، برنامه، گام‌های بعدی) | teacher (اهداف درس، فعالیت، جمع‌بندی، پرسش) | thesis (دفاع پایان‌نامه: مسئله، اهداف، پیشینه، روش، یافته‌ها، نتیجه‌گیری) */
  mode: Mode;
  /** افزودن اسلاید منابع / پرسش‌های پایانی */
  sources: boolean;
  questions: boolean;
  /** مقالات پژوهشی واقعی (OpenAlex) برای یادداشت‌های پژوهشی و اسلاید منابع. undefined = پیش‌فرض (در همه‌ی حالت‌ها خاموش)؛ true/false = انتخاب صریح کاربر (wantPapers در openalex.ts) */
  papers?: boolean;
  /** یادداشت سخنرانی زیر هر اسلاید (در PPTX، پیش‌نمایش و PDF)؛ پیش‌فرض روشن (undefined = روشن) */
  notes?: boolean;
  /** نام مدل انتخابی (از فهرست OPENAI_MODELS)؛ خالی = مدل اول */
  model?: string;
}

export interface DeckParams {
  /** تلگرام: شناسه‌ی چت؛ وب: ۰ */
  chatId: number;
  statusMessageId: number;
  /** تلگرام: عدد؛ وب: رشته‌ی «w_…» */
  userId: number | string;
  /** تلگرام: شناسه‌ی عددی تلگرام فرستنده؛ وقتی حساب به وب وصل است userId شناسه‌ی «w_…» است و این فیلد خود تلگرام را نگه می‌دارد */
  tgId?: number;
  /** کانال تحویل: پیش‌فرض تلگرام. در «web» به‌جای ارسال فایل، در KV ذخیره می‌شود و صفحه‌ی وب آن را دانلود می‌کند */
  channel?: "telegram" | "web";
  /** پلتفرمی که کار از آن شروع شده (برای آمار هفتگی پنل مدیر)؛ خالی = از روی کانال و شناسه حدس زده می‌شود */
  plat?: Platform;
  /** فقط وقتی کار از اپ (اندروید یا iOS) شروع شده: نسخه‌ی اپ و نسخه‌ی سیستم‌عامل دستگاه (برای گزارش مدیر) */
  appv?: string;
  andv?: string;
  /** فقط کانال وب و فقط ساخت‌شده از Mini App: پایان کار یک پیام کوتاه با دکمه‌ی «باز کردن اپ» به تلگرامِ وصل‌شده‌ی کاربر می‌رود (وگرنه با بستن اپ خبر آماده شدن نمی‌رسد) */
  notify?: boolean;
  topic: string;
  /** متن اصلی ارسالی کاربر (کوتاه‌شده) فقط برای نمایش به مدیر در /decks؛ در ساخت ارائه استفاده نمی‌شود */
  orig?: string;
  /** متن استخراج‌شده از فایل آپلودی کاربر (فقط وب)؛ منبع اصلی محتوای ارائه. خالی = ارائه فقط از روی موضوع */
  source?: string;
  settings: Settings;
  /** سقف تعداد تصویر این ارائه (وب: طبق پلن؛ تلگرام: خالی = ۱) */
  maxImages?: number;
  /** اعتبار از کجا کم شده؛ برای برگشت در صورت خطا */
  credit: "plan" | "bonus" | "none";
  /** روز (UTC) کسر اعتبار */
  day: string;
  /** پوستر (اینفوگرافیک) همراه ارائه، در همین Workflow؛ ۱ اعتبار جدا (credit/day: منبع و روز کسر برای برگشت در شکست)، همیشه با تصویر تزئینی. خالی = فقط ارائه */
  poster?: { layout: "wide" | "tall"; credit: "plan" | "bonus" | "none"; day: string };
  /** جزوه‌ی Word (حدود ۳ صفحه با یک تصویر) همراه ارائه، در همین Workflow؛ ۱ اعتبار جدا. خالی = بدون جزوه */
  handout?: { credit: "plan" | "bonus" | "none"; day: string };
  /** «پیشینه پژوهش» (Word، بر پایه‌ی مقالات واقعی OpenAlex) همراه ارائه، در همین Workflow؛ ۱ اعتبار جدا. خالی = بدون پیشینه */
  review?: { credit: "plan" | "bonus" | "none"; day: string };
  /** «ادبیات تحقیق» (مبانی نظری، Word، بر پایه‌ی مقالات واقعی OpenAlex با گزیده‌ی متن کامل) همراه ارائه؛ ۱ اعتبار جدا. فایل جدا از پیشینه */
  theory?: { credit: "plan" | "bonus" | "none"; day: string };
  /** اسلاید صوتی همراه ارائه (صدای گوینده داخل خود PPTX)؛ در AudioWorkflow جدا ساخته می‌شود و ۱ اعتبار جدا دارد. خالی = بدون اسلاید صوتی */
  audio?: { credit: "plan" | "bonus" | "none"; day: string };
  /** پادکست دو‌گوینده همراه ارائه (AudioWorkflow جدا؛ ۱ اعتبار جدا). خالی = بدون پادکست */
  podcast?: { credit: "plan" | "bonus" | "none"; day: string };
  /** فقط در نمونه‌ی «شروع دوباره»: شناسه‌ی نمونه‌ی اصلی؛ فایل‌ها، وضعیت (job:) و شناسه‌ی ارائه همه با همین شناسه ثبت می‌شوند تا صفحه‌ی وب/تلگرام همان کار را دنبال کند */
  rootId?: string;
  /** تعداد دفعاتی که این کار از اول در نمونه‌ی تازه شروع شده (۰ یا نبودن = نمونه‌ی اصلی؛ ۱ = شروع دوباره‌ی آخر، دیگر تکرار نمی‌شود) */
  rerun?: number;
}
