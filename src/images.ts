/** تصویر اسلاید (وب و تلگرام): فقط از همان API مدل‌های اصلی (OPENAI_API_KEY، با چرخش حساب‌ها) ساخته می‌شود؛
 *  Workers AI (binding) و Pexels استفاده نمی‌شوند. اگر API تصویر ندهد، اسلاید بدون تصویر می‌ماند.
 *  تعداد تصویر هر ارائه از بیرون می‌آید (وب: رایگان ۱، پلاس ۳، پرو ۶ — تلگرام: MAX_IMAGES = ۱). */
import type { Env } from "./env";
import type { Slide } from "./types";
import { IMAGE_BOX, imageSize } from "./pptx";
import { b64decode } from "./b64";
import { fetchWithAccounts, parseAccounts } from "./accounts";
import type { FoundImage } from "./research";

export const MAX_IMAGES = 1;
/** فاصله‌ی شروع درخواست تصویرها (میلی‌ثانیه): تصویر دوم ۳ ثانیه بعد از اول، سوم ۶ ثانیه بعد و ... */
const IMAGE_STAGGER_MS = 3000;
const MODEL_MAIN = "@cf/black-forest-labs/flux-1-schnell";
const STYLE = ", professional presentation slide image, subject large and centered filling the frame, detailed, vivid colors, high quality, no text, no letters, no watermark";

/** سقف اندازه‌ی عکس واقعی: عکس بزرگ‌تر CPU ساخت فایل را بالا می‌برد؛ عکس بعدی یا ساخت با AI جایگزین می‌شود */
const MAX_REAL_BYTES = 1_500_000;
/** سقف اندازه‌ی تصویر ساخته‌شده با API: زمان CPU ساخت فایل تقریباً خطی با بایت‌های تصویر بالا می‌رود (حدود ۳۰ms برای هر مگابایت)،
 *  و تصویر PNG بزرگ (چند مگابایت) می‌تواند گام ساخت را از سقف CPU رد کند. بزرگ‌تر از این ⇒ یک بار دیگر ساخته می‌شود. */
const MAX_GEN_BYTES = 1_800_000;

const PX_W = 1200;
const PX_H = Math.round((PX_W * IMAGE_BOX.h) / IMAGE_BOX.w);

const fromBase64 = b64decode;

/** مدل‌های مختلف خروجی را متفاوت برمی‌گردانند: {image: base64}، جریان باینری یا بایت خام */
async function toBytes(out: unknown): Promise<Uint8Array | null> {
  let b: Uint8Array | null = null;
  if (out instanceof ReadableStream) b = new Uint8Array(await new Response(out).arrayBuffer());
  else if (out instanceof ArrayBuffer) b = new Uint8Array(out);
  else if (out instanceof Uint8Array) b = out;
  else if (typeof (out as any)?.image === "string") b = fromBase64((out as any).image);
  return b && b.length > 1000 ? b : null; // فایل خیلی کوچک = خروجی خراب
}

/** تصویر از همان API سازگار با OpenAI (همان OPENAI_BASE_URL و OPENAI_API_KEY) گرفته می‌شود، نه از Workers AI/Pexels.
 *  مدل با OPENAI_IMAGE_MODEL (پیش‌فرض dall-e-3) و اندازه با OPENAI_IMAGE_SIZE (اختیاری) تنظیم می‌شود. */
/** ویرایش تصویر فقط وقتی ممکن است که مدل تصویر از خانواده‌ی FLUX.2 روی Workers AI باشد (OPENAI_IMAGE_MODEL) */
export function editSupported(env: Env): boolean {
  const pool = parseAccounts(env);
  return !!pool.length && !!pool[0].cf && /flux-2/i.test(env.OPENAI_IMAGE_MODEL || "");
}
/** نزدیک‌ترین نسبت مجاز به ابعاد دلخواه (برای مدل‌هایی که اندازه‌ی دلخواه نمی‌گیرند) */
export function nearestAspect(w: number, h: number): Aspect {
  const r = w / h;
  const c: [Aspect, number][] = [["1:1", 1], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4]];
  return c.sort((a, b) => Math.abs(Math.log(r / a[1])) - Math.abs(Math.log(r / b[1])))[0][0];
}

/** نسبت تصویر برای ابزار «تولید عکس» (tools.ts)؛ بدون آن، اندازه‌ی افقی پیش‌فرض اسلاید می‌آید */
export type Aspect = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
export interface ArtOpts {
  /** جایگزین STYLE اسلاید (انتهای پرامپت)؛ خالی = بدون پسوند */
  style?: string;
  aspect?: Aspect;
  /** اندازه‌ی دقیق (پیکسل؛ مضرب ۱۶) برای FLUX.2؛ بر aspect برای آن مدل چیره است */
  size?: [number, number];
  /** تصویر(های) ورودی برای ویرایش (حداکثر ۴؛ فقط FLUX.2 روی Workers AI) */
  inputs?: { bytes: Uint8Array; mime: string }[];
}
const FLUX2_SIZE: Record<Aspect, [number, number]> = { "1:1": [1024, 1024], "16:9": [1344, 768], "9:16": [768, 1344], "4:3": [1152, 896], "3:4": [896, 1152] };
const wide = (a: Aspect) => a === "16:9" || a === "4:3";
/** اندازه‌ی مجاز هر خانواده‌ی مدل (OPENAI_IMAGE_SIZE اگر تنظیم شده باشد بر همه چیره است) */
function apiSize(env: Env, model: string, aspect?: Aspect): string {
  if (env.OPENAI_IMAGE_SIZE) return env.OPENAI_IMAGE_SIZE;
  const gpt = /gpt-image/i.test(model);
  if (!aspect) return gpt ? "1536x1024" : "1792x1024";
  if (aspect === "1:1") return "1024x1024";
  if (gpt) return wide(aspect) ? "1536x1024" : "1024x1536";
  return wide(aspect) ? "1792x1024" : "1024x1792";
}

async function viaApi(env: Env, query: string, o: ArtOpts = {}): Promise<Uint8Array | null> {
  const style = o.style ?? STYLE;
  if (o.inputs?.length && !editSupported(env)) return null; // ویرایش تصویر فقط با FLUX.2 روی Workers AI
  const pool = parseAccounts(env); // OPENAI_API_KEY ممکن است فهرستی از حساب‌ها باشد؛ چرخش مثل LLM
  if (!pool.length) return null;
  // اگر آدرس API از نوع OpenAI-compatible کلودفلر باشد (…/accounts/ID/ai/v1)، آن /images/generations را ندارد؛
  // تصویر باید از مسیر …/ai/run/<model> گرفته شود (خروجی: {result:{image:base64}} یا خود تصویر)
  try {
    if (pool[0].cf) {
      const model = env.OPENAI_IMAGE_MODEL || MODEL_MAIN;
      const r = await fetchWithAccounts(env, (a) => {
        const url = `${a.runBase}/${model}`;
        if (/flux-2/i.test(model)) {
          // خانواده‌ی FLUX.2 ورودی را فقط به‌صورت multipart/form-data می‌پذیرد
          const f = new FormData();
          f.append("prompt", query + style);
          const [w, h] = o.size ?? (o.aspect ? FLUX2_SIZE[o.aspect] : [1024, 832]);
          f.append("width", String(w));
          f.append("height", String(h));
          // ویرایش: نام فیلد تصویر طبق قرارداد FLUX.2 = input_image_0 … input_image_3
          (o.inputs ?? []).slice(0, 4).forEach((im, i) => f.append(`input_image_${i}`, new Blob([im.bytes], { type: im.mime }), `input_${i}.${im.mime.includes("png") ? "png" : "jpg"}`));
          return fetch(url, { method: "POST", headers: { authorization: `Bearer ${a.token}` }, body: f, signal: AbortSignal.timeout(90_000) });
        }
        const input = /flux/i.test(model) ? { prompt: query + style, steps: 4 } : { prompt: query + style, num_steps: 8 };
        return fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${a.token}` }, body: JSON.stringify(input), signal: AbortSignal.timeout(60_000) });
      });
      if (!r.ok) { console.error("image api", r.status, (await r.text()).slice(0, 200)); return null; }
      if ((r.headers.get("content-type") || "").startsWith("image/")) return await toBytes(new Uint8Array(await r.arrayBuffer()));
      const j = (await r.json()) as any;
      return await toBytes({ image: j?.result?.image ?? j?.image });
    }
    const model = env.OPENAI_IMAGE_MODEL || "dall-e-3";
    const size = apiSize(env, model, o.aspect);
    const r = await fetchWithAccounts(env, (a) => fetch(`${a.base}/images/generations`, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${a.token}` },
      body: JSON.stringify({ model, prompt: query + style, n: 1, size }), signal: AbortSignal.timeout(90_000),
    }));
    if (!r.ok) { console.error("image api", r.status, (await r.text()).slice(0, 200)); return null; }
    const d = ((await r.json()) as any)?.data?.[0];
    let b: Uint8Array | null = null;
    if (typeof d?.b64_json === "string") b = fromBase64(d.b64_json);
    else if (typeof d?.url === "string") {
      const img = await fetch(d.url, { signal: AbortSignal.timeout(30_000) });
      if (img.ok) b = new Uint8Array(await img.arrayBuffer());
    }
    return b && b.length > 1000 ? b : null;
  } catch (e) {
    console.error("image api failed", String(e).slice(0, 200));
    return null;
  }
}

/** برای تصویر تزئینی اینفوگرافیک (infographic-workflow.ts): همان مسیر ساخت تصویر اسلایدها؛ اگر API تصویر ندهد null */
export const generateImage = viaApi;

/** ساخت یک تصویر دلخواه (ابزار «تولید عکس»): همان API و چرخش حساب اسلایدها، ولی بدون پسوند «اسلاید ارائه» و با نسبت تصویر انتخابی.
 *  null = API تصویر نداد (خطا، محتوای ممنوع، یا غیرفعال). */
export async function generateArt(env: Env, prompt: string, o: ArtOpts = {}): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const b = await viaApi(env, prompt, { style: o.style ?? "", aspect: o.aspect, size: o.size, inputs: o.inputs });
  if (!b) return null;
  const mime = b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x52 && b[1] === 0x49 ? "image/webp" : "image/png";
  return { bytes: b, mime };
}

const words = (t: string) => new Set(t.toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));

/** دانلود تصویر واقعی پیدا‌شده در جستجو؛ فقط JPEG/PNG با اندازه‌ی معقول (وگرنه null و تصویر بعدی/ساخت با هوش مصنوعی) */
async function downloadReal(url: string): Promise<Uint8Array | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; persian-ppt-bot/1.0)", accept: "image/jpeg,image/png,*/*;q=0.5" }, signal: AbortSignal.timeout(10_000), redirect: "follow" });
    if (!r.ok) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    const png = b[0] === 0x89 && b[1] === 0x50, jpg = b[0] === 0xff && b[1] === 0xd8;
    if (!(png || jpg) || b.length < 15_000 || b.length > MAX_REAL_BYTES) return null;
    const d = imageSize(b);
    return d && d.w >= 400 && d.h >= 250 ? b : null; // بندانگشتی/آیکن نه
  } catch { return null; }
}

/** {شماره‌ی اسلاید → بایت‌های تصویر} برای اسلایدهای image_text (حداکثر max تا).
 *  اگر جستجو تصویر مرتبط پیدا کرده باشد (found)، برای هر اسلاید بهترین تصویر استفاده‌نشده (بر اساس شباهت توضیح تصویر با متن اسلاید) دانلود می‌شود؛
 *  اگر دانلود نشد یا تصویری نبود، مثل قبل با API ساخته می‌شود. */
export async function fetchImages(env: Env, slides: Slide[], max = MAX_IMAGES, _useApi = true, found: FoundImage[] = []): Promise<Map<number, Uint8Array>> {
  const out = new Map<number, Uint8Array>();
  const idx = slides.flatMap((s, i) => (s.layout === "image_text" && s.image_query ? [i] : [])).slice(0, max);

  // ۱) تصویر واقعی مرتبط (ترتیب: بهترین تطبیق متن اسلاید؛ در تساوی، ترتیب نتیجه‌ها = Tavily سپس ویکی‌پدیا)
  const used = new Set<number>();
  for (const i of idx) {
    const sl = slides[i];
    const sw = words(`${sl.title} ${sl.bullets.join(" ")} ${sl.image_query ?? ""}`);
    const ranked = found.map((f, k) => ({ k, score: [...words(f.desc)].filter((w) => sw.has(w)).length })).filter((x) => !used.has(x.k)).sort((a, b) => b.score - a.score || a.k - b.k);
    for (const c of ranked.slice(0, 3)) {
      used.add(c.k);
      const b = await downloadReal(found[c.k].url);
      if (b) { out.set(i, b); console.log("image-real", found[c.k].via, found[c.k].url.slice(0, 120)); break; }
      console.log("image-real-failed", found[c.k].url.slice(0, 120));
    }
  }

  // ۲) بقیه‌ی اسلایدها: ساخت با API مثل قبل. بین شروع درخواست هر تصویر چند ثانیه فاصله است تا هم‌زمان به Workers AI نرسند
  const rest = idx.filter((i) => !out.has(i));
  const res = await Promise.all(rest.map(async (i, k) => {
    if (k) await new Promise((r) => setTimeout(r, k * IMAGE_STAGGER_MS));
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await viaApi(env, slides[i].image_query!);
      if (r && r.length <= MAX_GEN_BYTES) { console.log("image-gen", r.length); return r; }
      if (r) console.log("image-gen-too-big", r.length, "attempt", attempt + 1);
      else break; // API تصویر نداد: تلاش دوباره فایده ندارد
    }
    return null;
  }));
  rest.forEach((i, k) => { const r = res[k]; if (r) out.set(i, r); });
  return out;
}
