/**
 * تست دودی جریان اسنپ‌پی بدون شبکه و بدون اسنپ‌پی واقعی: `npm run snapppay:smoke`
 * - API اسنپ‌پی با یک mock درون‌پردازشی شبیه‌سازی می‌شود (قوانین مستند: قالب +98، transactionId، محاسبه‌ی مبلغ، وضعیت‌ها و کدهای خطای ۱۰۰۵/۱۰۰۹/۱۰۱۱/۱۰۴۲/۱۰۷۸)
 * - D1 با node:sqlite ساخته می‌شود (JSON1 واقعی) تا همان SQLهای payment.ts اجرا شوند
 * سناریوها: موفق، timeout در verify، settle ناموفق، FAILED، مغایرت مبلغ، callback تکراری، cron، کنسل، آپدیت، not-eligible.
 */
import { DatabaseSync } from "node:sqlite";
import type { Env } from "../src/env";
import { withStore } from "../src/store";
import { getActiveSub } from "../src/settings";
import { PLANS, listSnappOrders, payGateways, reconcileSnapp, snapppayCallback, snapppayCancelOrder, snapppayEligible, snapppayStatusOf, snapppayUpdateOrder, startPayment } from "../src/payment";

// ---------- D1 روی sqlite ----------
function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  const wrap = (sql: string, args: unknown[] = []): any => ({
    bind: (...a: unknown[]) => wrap(sql, a),
    run: async () => { const r = db.prepare(sql).run(...(args as any[])); return { success: true, meta: { changes: Number(r.changes) } }; },
    first: async () => (db.prepare(sql).get(...(args as any[])) as any) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as any[])) as any[] }),
  });
  return {
    exec: async (sql: string) => { db.exec(sql); return { count: 1, duration: 0 }; },
    prepare: (sql: string) => wrap(sql),
    batch: async (st: any[]) => { db.exec("BEGIN"); try { const out = []; for (const s of st) out.push(await s.run()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } },
  } as unknown as D1Database;
}

// ---------- mock اسنپ‌پی ----------
interface Tx { tid: string; amount: number; status: string; mobile: string; items: number }
const txs = new Map<string, Tx>();
const inject = { verify: [] as string[], settle: [] as string[], eligible: true };
let tokenSeq = 0;
const calls: string[] = [];
const raw: { path: string; query: string; body: string }[] = [];
const ok = (response: unknown) => new Response(JSON.stringify({ successful: true, response }), { status: 200, headers: { "content-type": "application/json" } });
const bad = (http: number, errorCode: number, message = "x") => new Response(JSON.stringify({ successful: false, errorData: { errorCode, message, data: null } }), { status: http, headers: { "content-type": "application/json" } });

async function snapMock(u: URL, init: RequestInit): Promise<Response> {
  const path = u.pathname, method = (init.method ?? "GET").toUpperCase();
  calls.push(`${method} ${path}`);
  raw.push({ path, query: u.search, body: init.body ? String(init.body) : "" });
  if (path === "/api/online/v1/oauth/token") {
    const auth = String((init.headers as Record<string, string>).authorization ?? "");
    if (!auth.startsWith("Basic ") || !String(init.body).includes("scope=online-merchant") || !String(init.body).includes("grant_type=password")) return bad(401, 1000);
    return new Response(JSON.stringify({ access_token: "jwt-" + ++tokenSeq, token_type: "bearer", expires_in: 3600 }), { status: 200 });
  }
  if (!String((init.headers as Record<string, string>).authorization ?? "").startsWith("Bearer jwt-")) return bad(401, 1000);
  const body = init.body ? JSON.parse(String(init.body)) : {};
  if (path === "/api/online/offer/v1/eligible") {
    const amount = Number(u.searchParams.get("amount"));
    const e = inject.eligible && amount >= 40_000 && amount <= 100_000_000; // استیجینگ: کمتر از ۴ هزار تومان و بیشتر از ۱۰ میلیون تومان ⇒ false
    return ok({ eligible: e, title_message: e ? "پرداخت اقساطی اسنپ‌پی" : "", description: e ? `۴ قسط ماهانه ${Math.round(amount / 40).toLocaleString()} تومان` : "" });
  }
  if (path === "/api/online/payment/v1/token") {
    if (!/^\+98\d{10}$/.test(body.mobile ?? "")) return bad(400, 1005, "مقدار با الگوی \"\\+98\\d{10}\" همخوانی ندارد");
    const tid = String(body.transactionId ?? "");
    if (tid.length < 5 || tid.length > 10 || (tid.length >= 10 && !/[a-z]/i.test(tid))) return bad(400, 1005, "transactionId");
    if ([...txs.values()].some((t) => t.tid === tid)) return bad(409, 1009);
    // محاسبه‌ی مبلغ طبق مستند: totalAmount = count×amount (+ارسال/مالیات اگر شامل نیست)؛ amount = Σ totalAmount − discount − externalSource
    let sum = 0;
    for (const c of body.cartList ?? []) {
      const t = c.cartItems.reduce((a: number, i: any) => a + i.count * i.amount, 0) + (c.isShipmentIncluded ? 0 : c.shippingAmount) + (c.isTaxIncluded ? 0 : c.taxAmount);
      if (t !== c.totalAmount) return bad(400, 1005, "totalAmount");
      sum += c.totalAmount;
      for (const i of c.cartItems) if (!i.name || !i.category || typeof i.id !== "number" || i.commissionType !== 100) return bad(400, 1005, "item");
    }
    if (sum - body.discountAmount - body.externalSourceAmount !== body.amount) return bad(400, 1005, "amount");
    const paymentToken = "tok" + ++tokenSeq;
    txs.set(paymentToken, { tid, amount: body.amount, status: "REGISTERED", mobile: body.mobile, items: body.cartList[0].cartItems.length });
    return ok({ paymentToken, paymentPageUrl: `https://pay.snapp.test/${paymentToken}` });
  }
  const t = txs.get(body.paymentToken ?? u.searchParams.get("paymentToken") ?? "");
  if (!t) return bad(404, 1007);
  const queue = (q: string[]) => q.shift();
  switch (path.split("/").pop()) {
    case "status": return ok({ transactionId: t.tid, status: t.status, amount: t.amount });
    case "verify": {
      const inj = queue(inject.verify);
      if (inj === "timeout") { if (t.status === "PENDING") t.status = "VERIFY"; throw new DOMException("timeout", "TimeoutError"); } // سرور verify کرد ولی پاسخ نرسید
      if (inj === "timeout-lost") throw new DOMException("timeout", "TimeoutError"); // درخواست اصلاً به سرور نرسید
      if (inj === "500") return bad(500, 1000);
      if (t.status !== "PENDING") return bad(400, 1011);
      t.status = "VERIFY"; return ok({ transactionId: t.tid });
    }
    case "settle": {
      const inj = queue(inject.settle);
      if (inj === "500") return bad(500, 1000);
      if (t.status !== "VERIFY") return bad(400, 1011);
      t.status = "SETTLE"; return ok({ transactionId: t.tid });
    }
    case "cancel": if (t.status !== "SETTLE") return bad(400, 1011); t.status = "CANCEL"; return ok({ transactionId: t.tid });
    case "update": {
      if (t.status !== "SETTLE") return bad(400, 1011);
      if (body.amount > t.amount) return bad(409, 1042);
      if (t.items === 99) return bad(400, 1078);
      t.amount = body.amount; return ok({ transactionId: t.tid });
    }
  }
  return bad(404, 1007);
}
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const u = new URL(typeof input === "string" ? input : input.url);
  if (u.host === "api.snapppay.test") return snapMock(u, init);
  return realFetch(input, init);
}) as typeof fetch;

// ---------- محیط ----------
const env = withStore({
  DB: d1(), FILES: {} as any, ASSETS: {} as any,
  SNAPPPAY_BASE_URL: "https://api.snapppay.test/", SNAPPPAY_CLIENT_ID: "cid", SNAPPPAY_CLIENT_SECRET: "sec", SNAPPPAY_USERNAME: "u", SNAPPPAY_PASSWORD: "p",
} as unknown as Env);
let n = 0;
const mkUser = () => ({ id: `w_${(++n).toString(16).padStart(16, "0")}`, mobile: "09000000000", name: "تست" }) as any;
const URL0 = new URL("https://pptsaz.ir/api/pay/start");

let fails = 0;
const check = (name: string, cond: unknown, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  ← " + extra}`); if (!cond) fails++; };

async function start(user: any, plan = "plus") {
  const res = await startPayment(env, URL0, user, { plan, gateway: "snapppay" });
  const j = (await res.json()) as any;
  const order = j.url ? new URL(j.url, "https://x").searchParams.get("t")! : "";
  const rec = order ? ((await env.KV.get(`pay:${order}`, "json")) as any) : null;
  return { res, j, order, rec };
}
const cb = (order: string, f: Record<string, string>, method = "POST") => {
  const u = new URL(`https://pptsaz.ir/api/pay/callback/snapppay/${order}`);
  const fd = new URLSearchParams(f);
  return snapppayCallback(env, new Request(u, { method, body: method === "POST" ? fd : undefined, headers: { "content-type": "application/x-www-form-urlencoded" } }), u);
};
const loc = (r: Response) => r.headers.get("location") ?? "";
const gatewayPay = (rec: any) => { txs.get(rec.ptoken)!.status = "PENDING"; }; // کاربر قسط اول را در درگاه اسنپ‌پی پرداخت کرد
const state = async (order: string) => ((await env.KV.get(`pay:${order}`, "json")) as any)?.state;

// ---------- سناریوها ----------
console.log("درگاه‌ها:", payGateways(env).map((g) => g.id).join(","));
check("اسنپ‌پی در لیست درگاه‌ها", payGateways(env).some((g) => g.id === "snapppay"));

{ // eligible
  const r = (await (await snapppayEligible(env, new URL("https://pptsaz.ir/api/pay/snapppay/eligible?plan=plus"), "1.1.1.1")).json()) as any;
  check("eligible: عنوان/توضیح بدون تغییر از API", r.eligible === true && r.title === "پرداخت اقساطی اسنپ‌پی" && r.description.includes("قسط"), JSON.stringify(r));
  const el = raw.filter((x) => x.path.endsWith("/eligible"));
  check("eligible: پارامتر paymentMethodTypes اصلاً ارسال نمی‌شود", el.length >= 1 && el.every((x) => !/paymentMethodTypes/i.test(x.query)), JSON.stringify(el));
  inject.eligible = false;
  const r2 = (await (await snapppayEligible(env, new URL("https://pptsaz.ir/api/pay/snapppay/eligible?plan=pro"), "1.1.1.1")).json()) as any;
  check("eligible=false برمی‌گردد", r2.eligible === false);
  const s = await start(mkUser());
  check("شروع پرداخت وقتی not-eligible: ۴۰۰ و بدون ساخت توکن", s.res.status === 400 && !s.order, JSON.stringify(s.j));
  inject.eligible = true;
}

{ // موفق
  const u = mkUser(); const s = await start(u);
  check("start: رکورد pending با gw/tid/ptoken و مبلغ ریالی", s.rec?.state === "pending" && s.rec.gw === "snapppay" && /^s[a-z0-9]{9}$/.test(s.rec.tid) && s.rec.amount === PLANS[0].price * 10_000, JSON.stringify(s.rec));
  check("start: انتقال از طریق /api/pay/go", s.j.url?.startsWith("/api/pay/go?t="));
  const tk = raw.filter((x) => x.path.endsWith("/payment/v1/token")).pop();
  check("token: پارامتر forcedPaymentMethodTypes اصلاً ارسال نمی‌شود", !!tk && !/forcedPaymentMethodTypes/i.test(tk.body), tk?.body);
  gatewayPay(s.rec);
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("موفق: بازگشت pay=ok", loc(r).includes("pay=ok"), loc(r));
  check("callback: transaction_id در آدرس صفحه‌ی نتیجه می‌آید", new URL(loc(r)).searchParams.get("tid") === s.rec.tid, loc(r));
  const found = await listSnappOrders(env, 10, s.rec.tid.toUpperCase().slice(0, 7));
  check("جستجو با transactionId (بخشی، حساس‌نبودن به حروف)", found.length === 1 && found[0].order === s.order, JSON.stringify(found.map((x) => x.order)));
  check("جستجوی ناموجود ⇒ خالی", (await listSnappOrders(env, 10, "zzzzzzzz")).length === 0);
  check("موفق: وضعیت اسنپ‌پی SETTLE", txs.get(s.rec.ptoken)!.status === "SETTLE");
  const sub = await getActiveSub(env, u.id);
  check("موفق: پلن فعال شد", sub?.plan === "plus" && sub.credits === PLANS[0].credits + 1, JSON.stringify(sub));
  check("ترتیب فراخوانی: status → verify → settle", ["status", "verify", "settle"].every((x, i, a) => calls.filter((c) => /payment\/v1\/(status|verify|settle)/.test(c)).slice(-3)[i]?.includes(x)), calls.slice(-4).join(" | "));
  const again = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("callback تکراری: بدون فعال‌سازی دوباره (pay=ok)", loc(again).includes("pay=ok") && (await getActiveSub(env, u.id))?.credits === PLANS[0].credits + 1);
  const verifyCount = calls.filter((c) => c.endsWith("/verify")).length;
  check("verify فقط یک‌بار صدا زده شد", verifyCount === 1, String(verifyCount));
}

{ // timeout در verify: سرور verify کرده → status=VERIFY → settle
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec); inject.verify.push("timeout");
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("timeout verify (سمت اسنپ‌پی انجام شده): با status ادامه و موفق", loc(r).includes("pay=ok") && txs.get(s.rec.ptoken)!.status === "SETTLE", loc(r));
}
{ // timeout و درخواست گم شده: status=PENDING → دوباره verify
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec); inject.verify.push("timeout-lost");
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("timeout verify (درخواست نرسیده): status=PENDING ⇒ verify دوباره ⇒ موفق", loc(r).includes("pay=ok") && txs.get(s.rec.ptoken)!.status === "SETTLE", loc(r));
}
{ // settle ناموفق یک‌بار
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec); inject.settle.push("500");
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("settle خطا ⇒ status=VERIFY ⇒ settle دوباره ⇒ موفق", loc(r).includes("pay=ok") && txs.get(s.rec.ptoken)!.status === "SETTLE", loc(r));
}
{ // FAILED
  const u = mkUser(); const s = await start(u);
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "FAILED", amount: String(s.rec.amount) });
  check("FAILED: transaction_id هم به کاربر نشان داده می‌شود", new URL(loc(r)).searchParams.get("tid") === s.rec.tid, loc(r));
  check("جستجو، سفارش ناموفق/pending را هم پیدا می‌کند", (await listSnappOrders(env, 10, s.rec.tid)).length === 1);
  check("state=FAILED ⇒ pay=cancel و رکورد failed، بدون پلن", loc(r).includes("pay=cancel") && (await state(s.order)) === "failed" && !(await getActiveSub(env, u.id)));
}
{ // مغایرت مبلغ
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec);
  const r = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: "1000" });
  const rec = (await env.KV.get(`pay:${s.order}`, "json")) as any;
  check("مغایرت مبلغ callback ⇒ رد، pending با issue، verify صدا زده نشد", loc(r).includes("pay=fail") && rec.state === "pending" && rec.issue === "amount" && txs.get(s.rec.ptoken)!.status === "PENDING", JSON.stringify(rec));
}
{ // transactionId اشتباه
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec);
  const r = await cb(s.order, { transactionId: "sxxxxxxxxx", state: "OK", amount: String(s.rec.amount) });
  check("transactionId نامطابق ⇒ tid جعلی نمایش داده نمی‌شود", !new URL(loc(r)).searchParams.has("tid"), loc(r));
  check("transactionId نامطابق ⇒ رد", loc(r).includes("pay=fail") && !(await getActiveSub(env, u.id)));
}
{ // cron: callback هرگز نرسید
  const u = mkUser(); const s = await start(u); gatewayPay(s.rec);
  const old = { ...s.rec, t: Date.now() - 45 * 60_000 };
  await env.KV.put(`pay:${s.order}`, JSON.stringify(old), { expirationTtl: 3600 });
  const r = await reconcileSnapp(env);
  check("cron: سفارش ۴۵ دقیقه‌ای با status=PENDING سرانجام شد و پلن فعال", r.paid >= 1 && (await state(s.order)) === "paid" && (await getActiveSub(env, u.id))?.plan === "plus", JSON.stringify(r));
}
{ // cron: کاربر هرگز پرداخت نکرد (REGISTERED)
  const u = mkUser(); const s = await start(u);
  await env.KV.put(`pay:${s.order}`, JSON.stringify({ ...s.rec, t: Date.now() - 45 * 60_000 }), { expirationTtl: 3600 });
  await reconcileSnapp(env);
  check("cron: پرداخت‌نشده ⇒ failed و بدون پلن", (await state(s.order)) === "failed" && !(await getActiveSub(env, u.id)));
}

{ // کنسل + آپدیت
  const u = mkUser(); const s = await start(u, "pro"); gatewayPay(s.rec);
  await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(s.rec.amount) });
  check("آماده برای cancel/update: SETTLE", (await snapppayStatusOf(env, s.order)).status === "SETTLE");
  const bigger = await snapppayUpdateOrder(env, s.order, PLANS[1].price * 1000 + 1);
  check("update: مبلغ بیشتر/مساوی رد می‌شود (بدون تماس با API)", !bigger.ok, bigger.msg);
  const half = Math.round((PLANS[1].price * 1000) / 2);
  const up = await snapppayUpdateOrder(env, s.order, half);
  const rec = (await env.KV.get(`pay:${s.order}`, "json")) as any;
  check("update: مبلغ در اسنپ‌پی و رکورد ما کم شد", up.ok && txs.get(s.rec.ptoken)!.amount === half * 10 && rec.toman === half && rec.upd?.length === 1, up.msg);
  const cx = await snapppayCancelOrder(env, s.order, true);
  check("cancel: موفق، رکورد canceled، اشتراک برداشته شد", cx.ok && (await state(s.order)) === "canceled" && !(await getActiveSub(env, u.id)) && txs.get(s.rec.ptoken)!.status === "CANCEL", cx.msg);
  const cx2 = await snapppayCancelOrder(env, s.order, false);
  check("cancel دوباره رد می‌شود", !cx2.ok);
  const cbAfter = await cb(s.order, { transactionId: s.rec.tid, state: "OK", amount: String(half * 10) });
  check("callback بعد از کنسل ⇒ pay=fail و فعال‌سازی دوباره‌ای نیست", loc(cbAfter).includes("pay=fail") && !(await getActiveSub(env, u.id)));
}
{ // update روی سفارشی که settle نشده یا قبل از پرداخت
  const u = mkUser(); const s = await start(u);
  const r = await snapppayUpdateOrder(env, s.order, 1000);
  check("update/cancel برای سفارش پرداخت‌نشده رد می‌شود", !r.ok && !(await snapppayCancelOrder(env, s.order, false)).ok);
}
{
  const list = await listSnappOrders(env);
  check("فهرست مدیر: فقط paid/canceled", list.length > 0 && list.every((r) => r.state === "paid" || r.state === "canceled"), String(list.length));
}

console.log(fails ? `\n❌ ${fails} مورد ناموفق` : "\n✅ همه‌ی سناریوها موفق");
process.exit(fails ? 1 : 0);
