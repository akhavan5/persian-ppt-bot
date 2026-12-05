/**
 * پوستر و پست با «متن فارسی درست» (ابزار تولید عکس، حالت پوستر):
 *   ۱) مدل تصویر فقط «پس‌زمینه‌ی بدون متن» با جای خالی برای متن می‌سازد (مدل‌های تصویر حروف فارسی را درست نمی‌نویسند)
 *   ۲) متن فارسی با وزیرمتن روی آن می‌نشیند: HTML ← تصویر با همان Browser Rendering که پوستر/PDF استفاده می‌کند
 * قالب‌ها از آزمایش‌های flux2_persian_overlay.py آمده‌اند.
 */
import type { Env } from "./env";
import { hasBrowser } from "./browser-api";
import { renderInfographicImage, type IgImage } from "./infographic";

const ORIGIN = "https://pptsaz.ir"; // فونت وزیرمتن؛ مرورگرِ بدون‌مبدأ آدرس مطلق می‌خواهد (مثل themes.ts)
const NO_TEXT = ", no text, no letters, no numbers, no watermark";

interface TextSpec {
  key: string; text: string; y: number; x?: number;
  /** اندازه‌ی فونت (کسری از عرض) */ size: number;
  /** بیشینه عرض (کسری از عرض) */ maxw: number;
  color: string; bold?: boolean; shadow?: boolean;
  /** پس‌زمینه‌ی نشان: رنگ (با آلفا)، padding (کسری از اندازه‌ی فونت)، گردی */
  box?: [string, number, number];
}
export interface PosterTpl { id: string; title: string; w: number; h: number; bg: string; texts: TextSpec[] }

const SQ: [number, number] = [1024, 1024], PORTRAIT: [number, number] = [1024, 1280], STORY: [number, number] = [768, 1344], WIDE: [number, number] = [1344, 768];
const T = (id: string, title: string, [w, h]: [number, number], bg: string, texts: TextSpec[]): PosterTpl => ({ id, title, w, h, bg, texts });

export const POSTERS: Record<string, PosterTpl> = Object.fromEntries([
  T("yalda", "شب یلدا (پست مربع)", SQ,
    "Festive Yalda night background: cut pomegranates and watermelon slices arranged along the bottom edge, deep red and burgundy backdrop, warm candlelight glow, large empty dark area in the upper and middle part for a headline",
    [{ key: "title", text: "شب یلدا مبارک", y: 0.30, size: 0.12, color: "#F7D35C", shadow: true, maxw: 0.86 }, { key: "sub", text: "بلندترین شب سال، گرم و دوست‌داشتنی", y: 0.44, size: 0.04, color: "#FFFFFF", bold: false, maxw: 0.8 }]),
  T("nowruz", "نوروز (پست ۴:۵)", PORTRAIT,
    "Nowruz haft-sin table with sabzeh, goldfish bowl and hyacinth at the bottom third, soft spring light, fresh green and pink palette, large clean empty area in the upper half for a headline",
    [{ key: "title", text: "سال نو مبارک", y: 0.20, size: 0.13, color: "#1E6B4A", maxw: 0.86 }, { key: "sub", text: "نوروزتان پیروز", y: 0.31, size: 0.05, color: "#B5446E", maxw: 0.8 }]),
  T("ramadan", "ماه رمضان (پست مربع)", SQ,
    "Ramadan background: crescent moon and hanging lanterns at the top corners, starry deep blue night sky, golden glow, large calm empty area in the center for a headline",
    [{ key: "title", text: "ماه رمضان مبارک", y: 0.50, size: 0.11, color: "#F7D35C", shadow: true, maxw: 0.86 }, { key: "sub", text: "ماه مهمانی خدا", y: 0.62, size: 0.045, color: "#FFFFFF", bold: false, maxw: 0.8 }]),
  T("sale_story", "حراج (استوری ۹:۱۶)", STORY,
    "Vertical instagram story background for an autumn sale: orange and teal geometric shapes, falling leaves at the edges, soft gradient, large empty area in the center and lower middle for text, flat modern design",
    [{ key: "title", text: "حراج پاییزه", y: 0.38, size: 0.17, color: "#FFFFFF", shadow: true, maxw: 0.88 }, { key: "badge", text: "تا ۵۰٪ تخفیف", y: 0.52, size: 0.09, color: "#FFFFFF", box: ["#E4572ECC", 0.35, 0.5], maxw: 0.7 }, { key: "foot", text: "همین حالا خرید کنید", y: 0.68, size: 0.05, color: "#FFFFFF", bold: false, maxw: 0.8 }]),
  T("sale_percent", "تخفیف (پست مربع)", SQ,
    "Promotional poster background: red and white confetti and ribbons on a deep red backdrop, spotlight in the middle, large empty center, energetic retail sale design",
    [{ key: "title", text: "۳۰٪ تخفیف", y: 0.44, size: 0.20, color: "#FFFFFF", shadow: true, maxw: 0.88 }, { key: "sub", text: "فقط تا پایان هفته", y: 0.62, size: 0.06, color: "#1A1A1A", box: ["#FFD84DEE", 0.4, 0.5], maxw: 0.7 }]),
  T("shop_banner", "بنر فروشگاه (افقی ۱۶:۹)", WIDE,
    "Wide website banner background for an online store: clean soft light background, shopping bags and a gift box on the left side, large empty space on the right two thirds for a headline, minimal design",
    [{ key: "title", text: "ارسال رایگان به سراسر کشور", y: 0.40, x: 0.64, size: 0.055, color: "#16324F", maxw: 0.6 }, { key: "sub", text: "خرید مطمئن، تحویل سریع", y: 0.58, x: 0.64, size: 0.032, color: "#4A6580", bold: false, maxw: 0.55 }]),
  T("cafe_menu", "منوی کافه (پوستر ۴:۵)", PORTRAIT,
    "Cafe poster background: a steaming latte and coffee beans at the bottom, dark wooden table, warm cozy light, large dark empty area in the upper two thirds for a title and a short menu list",
    [{ key: "title", text: "کافه گل‌سنگ", y: 0.12, size: 0.12, color: "#F3D9B1", shadow: true, maxw: 0.86 }, { key: "m1", text: "اسپرسو", y: 0.27, size: 0.055, color: "#FFFFFF", bold: false, maxw: 0.7 }, { key: "m2", text: "لاته", y: 0.35, size: 0.055, color: "#FFFFFF", bold: false, maxw: 0.7 }, { key: "m3", text: "کاپوچینو", y: 0.43, size: 0.055, color: "#FFFFFF", bold: false, maxw: 0.7 }]),
  T("price_tag", "معرفی محصول با قیمت (پست مربع)", SQ,
    "Product promotion background: a sneaker floating over a bright yellow circle in the upper half, soft shadow, clean modern layout, empty lower third for product name and price",
    [{ key: "name", text: "کفش ورزشی", y: 0.76, size: 0.075, color: "#1A1A1A", maxw: 0.8 }, { key: "price", text: "۱۲۹٬۰۰۰ تومان", y: 0.89, size: 0.07, color: "#FFFFFF", box: ["#E63946", 0.35, 0.5], maxw: 0.75 }]),
  T("realestate", "آگهی املاک (افقی ۱۶:۹)", WIDE,
    "Modern apartment building facade at sunset with a blue sky, real estate advertisement photo, a calm empty area in the lower part of the image for a text strip",
    [{ key: "title", text: "فروش آپارتمان ۱۲۰ متری", y: 0.80, size: 0.05, color: "#FFFFFF", box: ["#101820CC", 0.45, 0.25], maxw: 0.8 }, { key: "sub", text: "نوساز، تک‌واحدی، سند آماده", y: 0.91, size: 0.03, color: "#F3D9B1", bold: false, maxw: 0.7 }]),
  T("logo_bakery", "لوگوی نانوایی (مربع)", SQ,
    "Minimal flat logo mark for a bakery: a single wheat stalk icon in brown, centered in the upper half, cream background, lots of empty space below the icon",
    [{ key: "name", text: "نان‌وا", y: 0.72, size: 0.18, color: "#7A4A21", maxw: 0.7 }, { key: "sub", text: "نانوایی سنتی", y: 0.85, size: 0.05, color: "#A9825A", bold: false, maxw: 0.6 }]),
].map((t) => [t.id, t]));

const LABELS: Record<string, string> = { title: "عنوان", sub: "زیرعنوان", badge: "نشان", foot: "پانویس", name: "نام", price: "قیمت", m1: "آیتم ۱", m2: "آیتم ۲", m3: "آیتم ۳" };
export const isPosterTpl = (x: unknown): x is string => typeof x === "string" && x in POSTERS;
export const posterEnabled = (env: Env): boolean => hasBrowser(env);
export const POSTER_TEXT_MAX = 60;

/** فهرست قالب‌ها و فیلدهای متنی هرکدام (برای رابط‌ها) */
export const posterCatalog = () => Object.values(POSTERS).map((t) => ({
  id: t.id, title: t.title, w: t.w, h: t.h,
  fields: t.texts.map((x) => ({ key: x.key, label: LABELS[x.key] ?? x.key, def: x.text })),
}));

/** پرامپت پس‌زمینه‌ی قالب (+ توضیح اضافه‌ی انگلیسیِ کاربر) */
export const posterBgPrompt = (tpl: PosterTpl, extra = "") => tpl.bg + (extra ? `, ${extra}` : "") + NO_TEXT;

/** مقدارهای کاربر ← متن هر فیلد (خالی = پیش‌فرض قالب)؛ فقط کلیدهای قالب و حداکثر ۶۰ نویسه */
export function posterValues(tpl: PosterTpl, raw: unknown): Record<string, string> {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const t of tpl.texts) {
    const v = typeof o[t.key] === "string" ? (o[t.key] as string).replace(/[\r\n\t]+/g, " ").trim().slice(0, POSTER_TEXT_MAX) : "";
    out[t.key] = v || t.text;
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

/** پس‌زمینه + متن فارسی ← تصویر نهایی (PNG، و اگر بزرگ باشد JPEG) */
export async function renderPoster(env: Env, bg: { bytes: Uint8Array; mime: string }, tpl: PosterTpl, values: Record<string, string>): Promise<IgImage> {
  return await renderInfographicImage(env, posterHtml(bg, tpl, values), tpl.w);
}

/** HTML نهایی پوستر (جدا شده تا بی‌نیاز از مرورگر آزمایش شود) */
export function posterHtml(bg: { bytes: Uint8Array; mime: string }, tpl: PosterTpl, values: Record<string, string>, origin = ORIGIN): string {
  const W = tpl.w, H = tpl.h;
  const texts = tpl.texts.map((t) => {
    const fs = Math.round(t.size * W);
    const box = t.box ? `background:${t.box[0]};padding:${Math.round(fs * t.box[1] * 0.5)}px ${Math.round(fs * t.box[1] * 1.2)}px;border-radius:${Math.round(fs * t.box[2] * 1.4)}px;` : "";
    const shadow = t.shadow ? "text-shadow:0 3px 14px rgba(0,0,0,.55);" : "";
    return `<div class="t" data-mw="${Math.round(t.maxw * W)}" data-fs="${fs}" style="left:${(t.x ?? 0.5) * W}px;top:${t.y * H}px;font-size:${fs}px;color:${t.color};font-weight:${t.bold === false ? 400 : 700};${shadow}${box}">${esc(values[t.key] ?? t.text)}</div>`;
  }).join("");
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:'Vazirmatn';font-weight:100 600;font-style:normal;font-display:block;src:url('${origin}/fonts/Vazirmatn-Regular.woff2') format('woff2'),url('${origin}/fonts/Vazirmatn-Regular.ttf') format('truetype')}
@font-face{font-family:'Vazirmatn';font-weight:700 900;font-style:normal;font-display:block;src:url('${origin}/fonts/Vazirmatn-Bold.woff2') format('woff2'),url('${origin}/fonts/Vazirmatn-Bold.ttf') format('truetype')}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}
#c{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:'Vazirmatn','Tahoma',sans-serif}
#c>img{position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover}
.t{position:absolute;transform:translate(-50%,-50%);text-align:center;line-height:1.4;white-space:nowrap;direction:rtl;unicode-bidi:plaintext}
</style></head><body><div id="c"><img alt="" src="data:${bg.mime};base64,${b64(bg.bytes)}">${texts}</div><script>
// هر متن در یک خط و در عرض مجاز جا می‌شود: فونت تا ۳۵٪ کوچک می‌شود؛ باز هم نشد، چندخطی و ۶۰٪ اندازه
(function(){function fit(){var n=document.querySelectorAll(".t");for(var i=0;i<n.length;i++){var e=n[i],mw=+e.dataset.mw,fs=+e.dataset.fs,min=Math.max(12,Math.round(fs*0.35));e.style.whiteSpace="nowrap";e.style.maxWidth="none";while(e.offsetWidth>mw&&fs>min){fs-=2;e.style.fontSize=fs+"px";}if(e.offsetWidth>mw){e.style.whiteSpace="normal";e.style.maxWidth=mw+"px";e.style.textWrap="balance";e.style.fontSize=Math.round(+e.dataset.fs*0.6)+"px";}}document.documentElement.setAttribute("data-fit","1");}
if(document.fonts&&document.fonts.ready){document.fonts.ready.then(fit);}else{window.addEventListener("load",fit);}})();
</script></body></html>`;
  return html;
}
