# اتصال اسنپ‌پی (درگاه سوم)

فایل‌ها: `src/snapppay.ts` (کلاینت API)، `src/payment.ts` (جریان، callback، cron، کنسل/آپدیت)، `src/admin.ts` (پنل مدیر ← 💰 پرداخت‌ها ← 🅢 اسنپ‌پی)، `public/index.html` (انتخاب درگاه + پیام اقساط)، `snapppay-relay.nginx.conf`، `scripts/snapppay-smoke.ts` (`npm run snapppay:smoke`).

## متغیرهای کلودفلر (Secret؛ در گیت نگذار)
SNAPPPAY_BASE_URL، SNAPPPAY_CLIENT_ID، SNAPPPAY_CLIENT_SECRET، SNAPPPAY_USERNAME، SNAPPPAY_PASSWORD، (اختیاری) SNAPPPAY_RELAY_KEY.
مقادیر استیجینگ در فایل `ppt-saz-stage.txt` اسنپ‌پی است. بدون این‌ها درگاه در لیست نمی‌آید.

## نقشه‌ی مستند ← کد
- eligible: هر پلن جدا از سرور؛ عنوان/توضیح بی‌تغییر؛ false ⇒ نمایش داده نمی‌شود.
- token: موبایل `+98…`، مبلغ ریال، transactionId ۱۰ نویسه با حرف، commissionType=100، returnURL = `/api/pay/callback/snapppay/<سفارش>`.
- callback (POST فرم): Get Payment Status ← verify (۳۰ ثانیه) ← settle؛ در timeout/خطا بازیابی با status طبق مستند. verify فقط یک‌بار (قفل).
- cron ساعتی: سفارش‌های pending بالای ۳۰ دقیقه با status سرانجام می‌شوند.
- cancel / update: پنل مدیر، با مرحله‌ی تایید؛ update فقط کاهش مبلغ؛ کد ۱۰۷۸ ⇒ فقط کنسل.
- revert: طبق مستند نیاز نیست (در کلاینت آماده است ولی صدا زده نمی‌شود).

## قبل از دمو
1. whitelist IP (رله‌ی nginx بالا) — بدون آن «Access Denied» می‌گیری.
2. دامنه‌ی returnURL باید pptsaz.ir باشد (whitelist شده).
3. در استیجینگ با 09000000000 و OTP ثابت 111111 دو سناریوی ویدئو را اجرا کن؛ مبلغ eligible: بین ۴ هزار تا ۱۰ میلیون تومان.
4. مبلغ `amount` در Get Payment Status را در استیجینگ چک کن که ریال است (اگر فرق داشت سفارش با issue=amount علامت می‌خورد و فعال نمی‌شود).

## پنل وب بررسی (برای تیم اسنپ‌پی)
آدرس: `https://pptsaz.ir/snapppay-admin` — فهرست سفارش‌ها، وضعیت زنده، کنسل و آپدیت (با تایید پیش از ارسال).
ورود با Secret کلودفلر `SNAPPPAY_ADMIN_TOKEN` (حداقل ۱۶ نویسه؛ بدون آن پنل غیرفعال است). فقط سفارش‌های اسنپ‌پی را نشان می‌دهد. فایل‌ها: `src/snapppay-admin.ts`، `public/snapppay-admin.html`.
