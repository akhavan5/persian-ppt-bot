/** محافظ ارسال انبوه: قطع بودن یک پیام‌رسان (هر کدام) نباید ارسال به بقیه را متوقف کند.
 *  هر ارسال مهلت کوتاه دارد؛ بعد از چند خطای اتصال پشت‌سرهم، آن پلتفرم «قطع» فرض می‌شود و کاربرانش برای دور بعد کنار گذاشته می‌شوند. */
export const SEND_TIMEOUT_MS = 10_000;
/** بعد از این تعداد خطای اتصال پشت‌سرهم، پلتفرم قطع فرض می‌شود */
export const DOWN_AFTER = 3;
/** سقف زمان کار هر گام؛ خیلی کمتر از مهلت ۵ دقیقه‌ای Workflow */
export const STEP_BUDGET_MS = 200_000;
/** فقط یک دور تلاش دوباره، ۵ دقیقه بعد؛ بعد از آن ادامه پیدا نمی‌کند */
export const RETRY_DELAYS_MIN = [5];

/** خطای «پیام‌رسان در دسترس نیست» (نه خطای مربوط به خودِ کاربر مثل بلاک کردن) */
export const isUnreachable = (e: unknown): boolean =>
  /time(d)? ?out|TimeoutError|abort|fetch failed|network|connect|HTTP[ _]5\d\d|: 5\d\d\b|: 200$|bad gateway|service unavailable|internal server error|error code: 5\d\d/i.test(String(e));

export async function withTimeout<T>(p: Promise<T>, ms = SEND_TIMEOUT_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error("send timed out")), ms); })]);
  } finally { clearTimeout(t); }
}

export function breaker(initial: string[] = []) {
  const down = new Set(initial), fails = new Map<string, number>();
  return {
    isDown: (p: string) => down.has(p),
    ok: (p: string) => { fails.set(p, 0); },
    fail: (p: string) => { const n = (fails.get(p) ?? 0) + 1; fails.set(p, n); if (n >= DOWN_AFTER) down.add(p); },
    list: () => [...down],
  };
}
