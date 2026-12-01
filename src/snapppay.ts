/**
 * کلاینت API اسنپ‌پی (خرید اقساطی پذیرندگان آنلاین، مستند REST نسخه‌ی ۲.۱) — فقط نسخه‌ی وب؛ درگاه سوم خرید پلن بعد از آقای پرداخت و دیجی‌پی.
 * این فایل فقط ارتباط با API است (بدون منطق فروش/اشتراک)؛ جریان پرداخت در payment.ts است تا وابستگی دوری ساخته نشود.
 *
 * متغیرها (Workers → Settings → Variables and Secrets؛ هیچ‌کدام نباید در گیت بیایند):
 *   SNAPPPAY_BASE_URL       آدرس پایه‌ی API (استیجینگ: https://api.snapppay.dev). بدون «/» پایانی هم کار می‌کند
 *   SNAPPPAY_CLIENT_ID / SNAPPPAY_CLIENT_SECRET / SNAPPPAY_USERNAME / SNAPPPAY_PASSWORD
 *   SNAPPPAY_RELAY_KEY      اختیاری: اگر درخواست‌ها از رله‌ی IP ثابت ایران رد می‌شوند (snapppay-relay.nginx.conf)، کلید مشترک رله (هدر x-relay-key)
 *
 * مبلغ‌ها همه ریال‌اند (IRR). موبایل باید با قالب +98XXXXXXXXXX برود (خطای 1005). فقط ۱۰۰٪ سمت سرور؛ هیچ مقدارِ اسنپ‌پی در مرورگر محاسبه نمی‌شود.
 */
import type { Env } from "./env";

const cfg = (env: Env) => ({
  base: (env.SNAPPPAY_BASE_URL ?? "").trim().replace(/\/+$/, ""),
  clientId: (env.SNAPPPAY_CLIENT_ID ?? "").trim(),
  clientSecret: (env.SNAPPPAY_CLIENT_SECRET ?? "").trim(),
  username: (env.SNAPPPAY_USERNAME ?? "").trim(),
  password: (env.SNAPPPAY_PASSWORD ?? "").trim(),
  relayKey: (env.SNAPPPAY_RELAY_KEY ?? "").trim(),
});

/** تا هر پنج مقدار تنظیم نشوند، درگاه اسنپ‌پی غیرفعال است و در لیست درگاه‌ها نمی‌آید */
export const snapEnabled = (env: Env): boolean => {
  const c = cfg(env);
  return /^https:\/\//i.test(c.base) && Boolean(c.clientId && c.clientSecret && c.username && c.password);
};

/** وضعیت‌های سفارش در Get Payment Status (مستند): PENDING = کاربر قسط اول را پرداخته و منتظر verify پذیرنده است */
export type SnapStatus = "PENDING" | "VERIFY" | "SETTLE" | "CANCEL" | "REVERT" | string;

export interface SnapResult<T = any> {
  /** HTTP 2xx و successful=true */
  ok: boolean;
  http: number;
  /** بدنه‌ی response در موفقیت */
  data?: T;
  /** errorData.errorCode در خطا (مثلاً 1011، 1053، 1048) */
  code?: number;
  message?: string;
  /** خطای شبکه یا timeout (پاسخی از اسنپ‌پی نیامد) */
  net?: boolean;
}

const TOKEN_KEY = "snp:token";

/**
 * روش‌های پرداختی که به اسنپ‌پی اعلام می‌شود (مستند ۲.۱: paymentMethodTypes در eligible و forcedPaymentMethodTypes در token).
 * پیش‌فرض هر سه روش: INSTALLMENT (اقساطی)، FINANCING، POSTPAID (پرداخت آخر ماه).
 * SNAPPPAY_METHODS (اختیاری): فهرست جداشده با کاما برای تغییر، یا «none» تا هیچ‌کدام فرستاده نشود (کاربر همه‌ی روش‌های فعال را می‌بیند).
 * توجه: forcedPaymentMethodTypes باید از سمت تیم اسنپ‌پی برای پذیرنده فعال شده باشد، وگرنه نادیده گرفته می‌شود.
 */
const SNAP_METHODS_ALL = ["INSTALLMENT", "FINANCING", "POSTPAID"] as const;
export const snapMethods = (env: Env): string[] => {
  const raw = (env.SNAPPPAY_METHODS ?? "").trim();
  if (!raw) return [...SNAP_METHODS_ALL];
  if (/^(none|-|off)$/i.test(raw)) return [];
  return raw.split(/[,\s;]+/).map((x) => x.trim().toUpperCase()).filter((x) => (SNAP_METHODS_ALL as readonly string[]).includes(x));
};

const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** رله‌ی nginx روی هر پاسخ /snapp/ هدر X-Snapp-Relay: hit می‌گذارد. اگر پاسخی بدون آن آمد، درخواست به پاد/مسیری بدون بلوک /snapp/ رسیده (۴۰۴ یا صفحه‌ی nginx)؛ پس تا ۴ بار دوباره می‌زنیم. برای آدرس مستقیم api.snapppay.* بررسی خاموش است. */
async function relayFetch(base: string, url: string, mk: () => RequestInit): Promise<Response> {
  const viaRelay = !/^https?:\/\/api\.snapppay\./i.test(base);
  let r = await fetch(url, mk());
  for (let i = 1; viaRelay && i < 4 && !r.headers.has("x-snapp-relay"); i++) {
    console.error("snapppay relay miss", r.status, "attempt=" + i, "server=" + (r.headers.get("server") ?? "-"), "pod=" + (r.headers.get("x-pod") ?? "-"), "loc=" + (r.headers.get("x-loc") ?? "-"));
    await r.body?.cancel().catch(() => {});
    await sleepMs(200 * i);
    r = await fetch(url, mk());
  }
  return r;
}

/** توکن JWT (۳۶۰۰ ثانیه): در KV با حاشیه‌ی ۲ دقیقه کش می‌شود و با 401 یک‌بار تازه می‌شود */
async function oauthToken(env: Env, force = false): Promise<string | null> {
  if (!force) {
    const c = (await env.KV.get(TOKEN_KEY, "json").catch(() => null)) as { t: string } | null;
    if (c?.t) return c.t;
  }
  const c = cfg(env);
  const r = await relayFetch(c.base, `${c.base}/api/online/v1/oauth/token`, () => ({
    method: "POST",
    headers: {
      authorization: `Basic ${btoa(`${c.clientId}:${c.clientSecret}`)}`,
      "content-type": "application/x-www-form-urlencoded",
      ...(c.relayKey ? { "x-relay-key": c.relayKey } : {}),
    },
    body: new URLSearchParams({ grant_type: "password", scope: "online-merchant", username: c.username, password: c.password }).toString(),
    signal: AbortSignal.timeout(15_000),
  })).catch((e) => { console.error("snapppay auth", String(e).slice(0, 200)); return null; });
  const raw = (await r?.text().catch(() => "")) ?? "";
  let d: any = null; try { d = JSON.parse(raw); } catch { /* بدنه JSON نیست (مثلاً صفحه‌ی خطای CDN یا nginx) */ }
  const token = r?.ok ? (d?.access_token as string | undefined) : undefined;
  if (!token) { console.error("snapppay auth failed", r?.status, "server=" + (r?.headers.get("server") ?? "-"), "url=" + c.base + "/api/online/v1/oauth/token", "redirected=" + String(r?.redirected) + " final=" + (r?.url ?? "-"), "headers=" + JSON.stringify([...(r?.headers.entries() ?? [])]).slice(0, 700), raw.replace(/\s+/g, " ").slice(0, 200)); return null; }
  const ttl = Math.max(60, Math.min(Number(d?.expires_in) || 3600, 3600) - 120);
  await env.KV.put(TOKEN_KEY, JSON.stringify({ t: token }), { expirationTtl: ttl }).catch(() => {});
  return token;
}

/** فراخوانی عمومی. هیچ‌وقت throw نمی‌کند؛ خطای شبکه/timeout ⇒ net=true */
async function call<T = any>(env: Env, method: "GET" | "POST", path: string, body?: unknown, timeoutMs = 20_000, retry = true): Promise<SnapResult<T>> {
  const token = await oauthToken(env, !retry);
  if (!token) return { ok: false, http: 0, net: true, message: "auth" };
  const c = cfg(env);
  let r: Response;
  try {
    r = await relayFetch(c.base, `${c.base}${path}`, () => ({
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(c.relayKey ? { "x-relay-key": c.relayKey } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    }));
  } catch (e) {
    console.error("snapppay net", method, path.split("?")[0], String(e).slice(0, 160));
    return { ok: false, http: 0, net: true };
  }
  if (r.status === 401 && retry) return call<T>(env, method, path, body, timeoutMs, false);
  const d = (await r.json().catch(() => null)) as any;
  if (r.ok && d?.successful !== false) return { ok: true, http: r.status, data: d?.response as T };
  const code = Number(d?.errorData?.errorCode);
  console.error("snapppay error", method, path.split("?")[0], r.status, "base=" + c.base, "relay=" + (r.headers.get("x-snapp-relay") ?? "none"), "server=" + (r.headers.get("server") ?? "-"), "pod=" + (r.headers.get("x-pod") ?? "-"), JSON.stringify(d?.errorData ?? d).slice(0, 300));
  return { ok: false, http: r.status, code: Number.isFinite(code) ? code : undefined, message: String(d?.errorData?.message ?? "").slice(0, 200), data: d?.errorData?.data };
}

/** موبایل ایران (09XXXXXXXXX) → +98XXXXXXXXXX؛ نامعتبر → null */
export const snapMobile = (m09: string | null): string | null => (m09 && /^09\d{9}$/.test(m09) ? `+98${m09.slice(1)}` : null);

/** یک‌بار eligible با فهرست روش‌های مشخص؛ خطا ⇒ null */
async function eligibleFor(env: Env, amountRial: number, methods: string[]): Promise<{ eligible: boolean; title: string; description: string } | null> {
  const r = await call<{ eligible?: boolean; title_message?: string; description?: string }>(env, "GET", `/api/online/offer/v1/eligible?amount=${Math.round(amountRial)}${methods.length ? `&paymentMethodTypes=${methods.join(",")}` : ""}`, undefined, 10_000);
  if (!r.ok || !r.data) return null;
  return { eligible: r.data.eligible === true, title: String(r.data.title_message ?? ""), description: String(r.data.description ?? "") };
}

/**
 * ۱) بررسی امکان پرداخت اقساطی برای یک مبلغ (ریال). متن‌ها بدون هیچ تغییری نشان داده می‌شوند؛ خطا ⇒ null (روش نمایش داده نشود).
 * تصمیم نمایش/عدم نمایش با همه‌ی روش‌های فعال (snapMethods) است تا مشتری از همه‌ی روش‌ها بتواند پرداخت کند (توکن هم همین‌ها را می‌فرستد).
 * ولی چون با چند روش، اسنپ‌پی پیام عمومی («۴ قسطه، آخر ماه، اعتبار بانکی») بدون مبلغ می‌دهد، برای «مبلغ هر قسط» یک بار هم فقط با INSTALLMENT می‌پرسیم
 * و اگر eligible=true بود همان عنوان و توضیحِ اقساطی (بی‌تغییر) نمایش داده می‌شود؛ وگرنه پیام عمومی.
 */
export async function snapEligible(env: Env, amountRial: number): Promise<{ eligible: boolean; title: string; description: string } | null> {
  const all = await eligibleFor(env, amountRial, snapMethods(env));
  if (!all || !all.eligible) return all;
  if (!snapMethods(env).includes("INSTALLMENT")) return all;
  const inst = await eligibleFor(env, amountRial, ["INSTALLMENT"]);
  return inst && inst.eligible && inst.title && inst.description ? inst : all;
}

/** سبد خرید (مشترک بین token و update). مالیات و ارسال داخل مبلغ است (isShipmentIncluded/isTaxIncluded=true) پس totalAmount = count × amount */
export interface SnapCart { id: number; name: string; category: string; amountRial: number }
const cartBody = (c: SnapCart, mobile: string | null, extra: Record<string, unknown>) => ({
  amount: c.amountRial,
  cartList: [{
    cartId: 1,
    cartItems: [{ amount: c.amountRial, category: c.category, count: 1, id: c.id, name: c.name, commissionType: 100 }],
    isShipmentIncluded: true, isTaxIncluded: true, shippingAmount: 0, taxAmount: 0, totalAmount: c.amountRial,
  }],
  discountAmount: 0,
  externalSourceAmount: 0,
  ...(mobile ? { mobile } : {}),
  ...extra,
});

/** ۲) دریافت payment token. transactionId: ۵ تا ۱۰ نویسه، یکتا؛ از ۱۰ نویسه به بالا حتماً حرف داشته باشد */
export async function snapGetToken(env: Env, p: { cart: SnapCart; mobile: string; returnURL: string; transactionId: string }): Promise<SnapResult<{ paymentToken: string; paymentPageUrl: string }>> {
  const m = snapMethods(env);
  return call(env, "POST", "/api/online/payment/v1/token", cartBody(p.cart, p.mobile, { returnURL: p.returnURL, transactionId: p.transactionId, ...(m.length ? { forcedPaymentMethodTypes: m } : {}) }));
}

/** ۳) verify؛ مهلت ۳۰ ثانیه (مستند). فقط یک‌بار برای هر سفارش صدا زده شود */
export const snapVerify = (env: Env, paymentToken: string) => call<{ transactionId: string }>(env, "POST", "/api/online/payment/v1/verify", { paymentToken }, 30_000);

/** ۴) settle؛ بعد از verify موفق اجباری است */
export const snapSettle = (env: Env, paymentToken: string) => call<{ transactionId: string }>(env, "POST", "/api/online/payment/v1/settle", { paymentToken }, 30_000);

/** ۵) Get Payment Status: استعلام وضعیت برای جلوگیری از مغایرت (اجباری طبق مستند) */
export const snapStatus = (env: Env, paymentToken: string) =>
  call<{ transactionId: string; status: SnapStatus; amount?: number }>(env, "GET", `/api/online/payment/v1/status?paymentToken=${encodeURIComponent(paymentToken)}`, undefined, 15_000);

/** ۶) cancel: فقط بعد از settle؛ برگشت‌ناپذیر ⇒ قبل از فراخوانی باید تاییدیه‌ی مدیر گرفته شود (در پنل مدیر انجام می‌شود) */
export const snapCancel = (env: Env, paymentToken: string) => call<{ transactionId: string }>(env, "POST", "/api/online/payment/v1/cancel", { paymentToken }, 30_000);

/** ۷) update: فقط بعد از settle، مبلغ جدید باید ≤ مبلغ قبلی باشد؛ برگشت‌ناپذیر ⇒ تاییدیه‌ی مدیر لازم است. */
export const snapUpdate = (env: Env, p: { cart: SnapCart; mobile: string | null; paymentToken: string }) =>
  call<{ transactionId: string }>(env, "POST", "/api/online/payment/v1/update", cartBody(p.cart, p.mobile, { paymentToken: p.paymentToken }), 30_000);

/** ۸) revert: طبق مستند «نیازی به پیاده‌سازی نیست مگر پشتیبانی اسنپ‌پی اعلام کند»؛ برای آن حالت آماده است و در جریان عادی صدا زده نمی‌شود */
export const snapRevert = (env: Env, paymentToken: string) => call<{ transactionId: string }>(env, "POST", "/api/online/payment/v1/revert", { paymentToken }, 30_000);

/** خطاهای متداول (فایل رسمی کدهای خطا) به متن فارسی برای مدیر/لاگ */
export const SNAP_ERR: Record<number, string> = {
  1000: "خطای عمومی اسنپ‌پی (شبکه/غیرقابل‌پیش‌بینی)", 1005: "داده‌ی نامعتبر (مثلاً قالب موبایل یا توکن خالی)", 1007: "پیمنت‌توکن پیدا نشد", 100: "پیمنت‌توکن پیدا نشد",
  1009: "تراکنش تکراری (transactionId)", 1011: "وضعیت تراکنش برای این عملیات مناسب نیست", 1036: "سفارشی برای این توکن پیدا نشد",
  1042: "مبلغ آپدیت باید کمتر یا مساوی مبلغ سفارش باشد", 1048: "توکن مربوط به این فروشگاه نیست", 1051: "آدرس بازگشت با دامنه‌ی ثبت‌شده نمی‌خواند",
  1053: "درخواست قبلی در حال پردازش است؛ چند ثانیه بعد دوباره", 1078: "سفارش با کد تخفیف اسنپ‌پی ثبت شده؛ آپدیت ممکن نیست (فقط کنسل)",
};
