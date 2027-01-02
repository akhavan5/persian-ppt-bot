/** خرید پلن با کیف پول بله داخل خود بازو: ارسال صورتحساب، پاسخ به pre_checkout_query و ثبت successful_payment */
import type { Env } from "./env";
import { PLANS, baleWalletEnabled, baleWalletToken, checkBaleOrder, createBaleOrder, settleBaleOrder } from "./payment";
import { isBaleId } from "./bale-format";
import { hitLimit } from "./auth";
import { alertAdmins } from "./admin-alert";
import { esc, sendMessage, tg } from "./telegram";
import { toFa } from "./util";

/** ردیف دکمه‌های خرید برای کاربر بله؛ بدون توکن یا خارج از بله خالی است */
export const baleBuyRows = (env: Env, userId?: number) =>
  isBaleId(userId) && baleWalletEnabled(env)
    ? PLANS.map((p) => [{ text: `👛 پلن ${p.name} — ${toFa((p.price * 1000).toLocaleString("en-US"))} تومان`, callback_data: `bp:${p.id}` }])
    : [];

export async function sendBaleInvoice(env: Env, chatId: number, userId: number, uid: string | number, planId: string) {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan || !isBaleId(userId) || !baleWalletEnabled(env)) return;
  if (await hitLimit(env, `payrl:${uid}`, 20, 3600)) return await sendMessage(env, chatId, "تعداد درخواست پرداخت زیاد بود؛ کمی بعد دوباره امتحان کن.");
  try {
    const { order, amount } = await createBaleOrder(env, String(uid), userId, plan);
    await tg(env, "sendInvoice", {
      chat_id: chatId,
      title: `پلن ${plan.name}`,
      description: `${toFa(String(plan.credits))} ارائه، تا ${toFa(String(plan.maxSlides))} اسلاید و ${toFa(String(plan.maxImages))} تصویر در هر ارائه، ${toFa(String(plan.days))} روزه`,
      payload: order,
      provider_token: baleWalletToken(env),
      prices: [{ label: `پلن ${plan.name}`, amount }],
    });
  } catch (e) {
    console.error("bale invoice", String(e).slice(0, 300));
    await alertAdmins(env, "صورتحساب کیف پول بله", { user: userId, reason: e });
    await sendMessage(env, chatId, "⚠️ ساخت صورتحساب ممکن نشد؛ چند دقیقه بعد دوباره امتحان کن.");
  }
}

/** باید ظرف ۱۰ ثانیه پاسخ داده شود، وگرنه بله پرداخت را لغو می‌کند */
export async function handlePreCheckout(env: Env, q: any) {
  let error: string | null;
  try {
    error = await checkBaleOrder(env, String(q.invoice_payload ?? ""), Number(q.from?.id), Number(q.total_amount), String(q.currency ?? ""));
  } catch (e) {
    console.error("bale pre_checkout", String(e).slice(0, 200));
    error = "بررسی سفارش ممکن نشد؛ کمی بعد دوباره امتحان کن.";
  }
  await tg(env, "answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok: !error, ...(error ? { error_message: error } : {}) });
}

export async function handleSuccessfulPayment(env: Env, msg: any) {
  const p = msg.successful_payment;
  const order = String(p.invoice_payload ?? "");
  const charge = String(p.telegram_payment_charge_id ?? "");
  const tracking = String(p.provider_payment_charge_id || charge);
  let res: "paid" | "duplicate" | "issue" = "issue";
  try {
    res = await settleBaleOrder(env, order, Number(p.total_amount), tracking, charge);
  } catch (e) {
    console.error("bale successful_payment", order, String(e).slice(0, 200));
  }
  if (res !== "issue") return; // رسید را settlePayment خودش می‌فرستد
  await alertAdmins(env, "پرداخت کیف پول بله (پول دریافت شده، پلن فعال نشده)", { user: msg.from?.id, detail: order, reason: `charge=${charge} tracking=${tracking} rial=${p.total_amount}`, always: true });
  await sendMessage(env, msg.chat.id, `⚠️ پرداختت دریافت شد ولی فعال‌سازی پلن کامل نشد. دوباره پرداخت نکن؛ این کد را برای پشتیبانی بفرست:\n<code>${esc(tracking)}</code>`);
}
