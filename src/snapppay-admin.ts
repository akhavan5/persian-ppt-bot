/**
 * پنل وب بررسی اسنپ‌پی (/snapppay-admin) برای تیم اسنپ‌پی و مدیر: فهرست سفارش‌ها، وضعیت زنده، کنسل و آپدیت.
 * ورود با توکن مدیریتی SNAPPPAY_ADMIN_TOKEN (Secret کلودفلر؛ حداقل ۱۶ نویسه) در هدر x-admin-token. بدون آن، پنل غیرفعال است.
 * فقط سفارش‌های اسنپ‌پی را نشان می‌دهد؛ به بقیه‌ی بخش‌های مدیریت دسترسی نمی‌دهد. کنسل/آپدیت برگشت‌ناپذیرند و صفحه پیش از ارسال تایید می‌گیرد.
 */
import type { Env } from "./env";
import { hitLimit } from "./auth";
import { listSnappOrders, loadSnappRec, snapppayCancelOrder, snapppayStatusOf, snapppayUpdateOrder } from "./payment";

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** مقایسه‌ی زمان‌ثابت (SHA-256 هر دو طرف) */
async function sameToken(a: string, b: string): Promise<boolean> {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

export async function snapppayAdmin(env: Env, req: Request, url: URL, ip: string): Promise<Response> {
  const secret = (env.SNAPPPAY_ADMIN_TOKEN ?? "").trim();
  if (secret.length < 16) return json({ error: "پنل غیرفعال است." }, 503);
  if (await hitLimit(env, `spadm:${ip}`, 120, 600)) return json({ error: "درخواست زیاد بود؛ کمی بعد دوباره امتحان کن." }, 429);
  if (!(await sameToken(req.headers.get("x-admin-token") ?? "", secret))) {
    if (await hitLimit(env, `spadmf:${ip}`, 10, 900)) return json({ error: "تلاش ناموفق زیاد بود؛ ۱۵ دقیقه بعد." }, 429);
    return json({ error: "توکن نامعتبر است." }, 401);
  }
  const act = url.pathname.split("/").pop();
  const body = req.method === "POST" ? (((await req.json().catch(() => null)) as Record<string, unknown> | null) ?? {}) : {};
  const order = String(body.order ?? url.searchParams.get("order") ?? "");

  if (act === "orders" && req.method === "GET") {
    const l = await listSnappOrders(env, 100, String(url.searchParams.get("q") ?? "")); // q: جستجو با transactionId اسنپ‌پی یا شماره‌ی سفارش
    return json({ orders: l.map((r) => ({ order: r.order, plan: r.plan ?? null, toman: r.toman ?? Math.round(r.amount / 10), state: r.state, t: r.t, tid: r.tid ?? null, updates: r.upd ?? [] })) });
  }
  if (act === "status" && req.method === "GET") {
    const rec = await loadSnappRec(env, order);
    if (!rec) return json({ error: "سفارش پیدا نشد." }, 404);
    return json({ order, state: rec.state, toman: rec.toman ?? Math.round(rec.amount / 10), tid: rec.tid ?? null, ptoken: rec.ptoken ?? null, live: await snapppayStatusOf(env, order) });
  }
  if (act === "cancel" && req.method === "POST") return json(await snapppayCancelOrder(env, order, body.revokePlan === true));
  if (act === "update" && req.method === "POST") return json(await snapppayUpdateOrder(env, order, Math.trunc(Number(body.toman))));
  return json({ error: "نامعتبر" }, 404);
}
