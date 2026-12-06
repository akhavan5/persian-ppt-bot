package ir.pptsaz.app

import android.app.Activity
import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.launch

/**
 * نقطه‌ی ورود تبلیغات اپ؛ بقیه‌ی کد فقط با این شیء (و AdsNative) کار دارد.
 * شبکه‌ی تبلیغاتی هر فروشگاه در زمان بیلد با متغیرهای گیت‌هاب BAZAAR_ADS / MYKET_ADS تعیین می‌شود (BuildConfig.ADS_NETWORK):
 * tapsell (TapsellAds) یا adivery (AdiveryAds).
 * معمولاً فقط یکی روشن است. وقتی هر دو روشن باشند (مقدار both)، تقسیم «به ازای نمایش» است: برای هر نوع تبلیغ (آنی، جایزه‌ای، بنر، همسان)
 * شمارنده‌ی نمایش‌های واقعی هر شبکه در گوشی ذخیره می‌شود و نمایش بعدی به شبکه‌ای می‌رسد که از سهم هدفش (BuildConfig.ADS_TAPSELL_PERCENT، پیش‌فرض ۵۰) عقب‌تر است.
 * اگر شبکه‌ی انتخاب‌شده آماده نبود، دیگری نمایش می‌دهد و همان در شمارنده ثبت می‌شود؛ پس نسبت خودش اصلاح می‌شود.
 * - کاربر پولی تبلیغ بنری/آنی/همسان نمی‌بیند؛ ویدئو جایزه‌ای برای همه اختیاری است و هر ۵ ویدئو = ۱ اعتبار (سرور: /api/ad-reward).
 * - هر خطای SDK بی‌صدا نادیده گرفته می‌شود تا اپ کرش نکند.
 */
object Ads {

    val bannerOn get() = TapsellAds.bannerOn || AdiveryAds.bannerOn
    val rewardedOn get() = TapsellAds.rewardedOn || AdiveryAds.rewardedOn

    fun adFree(): Boolean = false

    /** سهم تپسل از نمایش‌ها (٪)؛ با متغیر محیطی ADS_TAPSELL_PERCENT در بیلد عوض می‌شود. */
    private val TAPSELL_PERCENT get() = BuildConfig.ADS_TAPSELL_PERCENT

    /**
     * تقسیم به ازای نمایش: آیا نمایش بعدی از نوع [kind] باید اول از تپسل امتحان شود؟
     * شمارنده‌ی نمایش‌های واقعی هر شبکه برای هر نوع تبلیغ در SharedPreferences نگه داشته می‌شود؛
     * تپسل وقتی انتخاب می‌شود که سهمش از نمایش‌های تا الان کمتر از ADS_TAPSELL_PERCENT باشد (با ۵۰ ⇒ یکی‌درمیان).
     * این تابع فقط می‌خواند؛ بعد از نمایش واقعی باید [countShown] صدا زده شود.
     */
    internal fun tapsellFirst(ctx: Context, kind: String): Boolean {
        return try {
            val p = ctx.getSharedPreferences("ads", Context.MODE_PRIVATE)
            val t = p.getInt("shown_t_$kind", 0)
            val a = p.getInt("shown_a_$kind", 0)
            t.toLong() * 100 < TAPSELL_PERCENT.toLong() * (t + a + 1)
        } catch (_: Throwable) { true }
    }

    /** ثبت یک نمایش واقعی برای شبکه‌ی [tapsell] (true = تپسل، false = ادیوری) در نوع [kind]. */
    internal fun countShown(ctx: Context, kind: String, tapsell: Boolean) {
        try {
            val p = ctx.getSharedPreferences("ads", Context.MODE_PRIVATE)
            var t = p.getInt("shown_t_$kind", 0)
            var a = p.getInt("shown_a_$kind", 0)
            if (tapsell) t++ else a++
            if (t + a > 1_000_000) { t /= 2; a /= 2 } // جلوگیری از سرریز؛ نسبت حفظ می‌شود
            p.edit().putInt("shown_t_$kind", t).putInt("shown_a_$kind", a).apply()
        } catch (_: Throwable) {}
    }

    /** در onCreate اکتیویتی صدا زده شود. */
    fun start(activity: Activity) {
        if (!BuildConfig.ADS_ENABLED) return
        TapsellAds.start(activity)
        AdiveryAds.start(activity)
    }

    /**
     * تبلیغ آنیِ زمان‌بندی‌شده؛ دیگر به آماده‌شدن ارائه/اکسترا وابسته نیست.
     * MainActivity تا وقتی هر فایلی در تب «فایل‌ها» هست (ارائه، اکسترا، خروجی ابزارها، نسخه‌ی روی گوشی) هر چند ثانیه این تابع را صدا می‌زند؛
     * خود تابع فاصله‌ی ۵ دقیقه‌ای از آخرین نمایش را رعایت می‌کند (زمان آخرین نمایش در گوشی ذخیره می‌شود تا با بستن اپ هم حفظ شود).
     * [paid] = کاربر پلن پولی دارد ⇒ تبلیغ ندارد. اگر تبلیغ هنوز آماده نباشد چیزی نمایش داده نمی‌شود و نوبت بعدی دوباره امتحان می‌کند.
     */
    fun maybeShowInterstitial(activity: Activity, paid: Boolean) {
        if (!BuildConfig.ADS_ENABLED || paid) return
        try {
            val prefs = activity.getSharedPreferences("ads", Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val last = prefs.getLong("interstitial_at", 0L)
            if (now - last in 0 until INTERSTITIAL_MIN_GAP_MS) return
            val tFirst = tapsellFirst(activity, "interstitial")
            val byTapsell: Boolean? =
                if (tFirst) {
                    if (TapsellAds.showInterstitialIfReady(activity)) true else if (AdiveryAds.showInterstitialIfReady()) false else null
                } else {
                    if (AdiveryAds.showInterstitialIfReady()) false else if (TapsellAds.showInterstitialIfReady(activity)) true else null
                }
            if (byTapsell != null) {
                countShown(activity, "interstitial", byTapsell)
                prefs.edit().putLong("interstitial_at", now).apply()
            }
        } catch (_: Throwable) {}
    }

    /** حداقل فاصله‌ی زمانی بین دو تبلیغ آنی (۵ دقیقه). */
    private const val INTERSTITIAL_MIN_GAP_MS = 5 * 60 * 1000L

    fun rewardedReady(): Boolean = TapsellAds.rewardedReady() || AdiveryAds.rewardedReady()

    /**
     * نمایش ویدئو جایزه‌ای.
     * onReward: کاربر ویدئو را کامل دیده؛ onFail: تبلیغی آماده/نمایش‌پذیر نبود؛
     * onNoReward: ویدئو نمایش داده شد ولی کاربر بدون دریافت جایزه بستش (فقط ادیوری؛ برای باز شدن دکمه).
     */
    fun showRewarded(activity: Activity, onReward: () -> Unit, onFail: () -> Unit, onNoReward: () -> Unit = {}) {
        try {
            val tFirst = tapsellFirst(activity, "rewarded")
            val tReady = TapsellAds.rewardedReady()
            val aReady = AdiveryAds.rewardedReady()
            when {
                tReady && (tFirst || !aReady) -> { countShown(activity, "rewarded", true); TapsellAds.showRewarded(activity, onReward, onFail) }
                aReady -> { countShown(activity, "rewarded", false); AdiveryAds.showRewarded(onReward, onNoReward) }
                else -> {
                    TapsellAds.showRewarded(activity, onReward) {} // فقط بارگذاری را شروع می‌کند
                    AdiveryAds.showRewarded(onReward) {}           // فقط prepare دوباره (در صورت لزوم)
                    onFail()
                }
            }
        } catch (_: Throwable) { onFail() }
    }

    // ---------------------------------------------------------------- بنر استاندارد
    /** بنر ۳۲۰×۵۰ بالای نوار پایین، فقط در تب تنظیمات و وسط‌چین؛ برای کاربر پولی یا «بدون تبلیغ» چیزی ترسیم نمی‌شود. */
    @Composable
    fun Banner(paid: Boolean, modifier: Modifier = Modifier) {
        if (!bannerOn || paid) return
        val ctx = LocalContext.current
        // remember: هر بار که بنر در صفحه ساخته می‌شود یک «نمایش» حساب می‌شود؛ با recompose عوض نمی‌شود تا بنر از نو بارگذاری نشود
        val useTapsell = remember {
            val t = TapsellAds.bannerOn && (!AdiveryAds.bannerOn || tapsellFirst(ctx, "banner"))
            if (TapsellAds.bannerOn && AdiveryAds.bannerOn) countShown(ctx, "banner", t)
            t
        }
        if (useTapsell) TapsellAds.Banner(modifier) else AdiveryAds.Banner(modifier)
    }

    // ---------------------------------------------------------------- کارت «ویدئو ببین، اعتبار بگیر»
    /** در تب حساب: هر [every] ویدئوی کامل = [credits] اعتبار رایگان. شمارش و اعطای اعتبار سمت سرور است. */
    @Composable
    fun RewardCard(every: Int, progress: Int, credits: Int, left: Int, onClaimed: (granted: Int) -> Unit, say: (String) -> Unit) {
        if (!rewardedOn) return
        val activity = LocalContext.current as? Activity ?: return
        val scope = androidx.compose.runtime.rememberCoroutineScope()
        var shown by remember(progress) { mutableStateOf(progress) }
        var busy by remember { mutableStateOf(false) }
        // سقف روزانه تمام شده ⇒ ویدئو پخش نمی‌شود (با سرور قدیمی left=99 است و همیشه فعال می‌ماند)
        var capped by remember(left) { mutableStateOf(left <= 0) }
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
                Text("اعتبار رایگان با دیدن ویدئو", style = MaterialTheme.typography.titleMedium)
                Text("هر ${every.toString().faDigits()} ویدئوی کوتاه = ${credits.toString().faDigits()} اعتبار رایگان. تا اینجا ${shown.toString().faDigits()} از ${every.toString().faDigits()} را دیده‌اید.", style = MaterialTheme.typography.bodyMedium)
                Button(enabled = !busy && !capped, onClick = {
                    busy = true
                    showRewarded(activity, onReward = {
                        scope.launch {
                            try {
                                val (prog, granted) = Api.adReward()
                                shown = prog
                                if (granted > 0) say("${granted.toString().faDigits()} اعتبار رایگان گرفتید 🎉")
                                onClaimed(granted)
                            } catch (e: ApiException) { if (e.status == 429) capped = true; say(e.message ?: "ثبت ویدئو انجام نشد") }
                            catch (_: Exception) { say("ثبت ویدئو انجام نشد؛ اینترنت را بررسی کنید") }
                            busy = false
                        }
                    }, onFail = { busy = false; say("فعلاً ویدئویی آماده نیست؛ کمی بعد دوباره امتحان کنید") }, onNoReward = { busy = false })
                }) { Text(if (capped) "سقف امروز تمام شد؛ فردا دوباره" else "دیدن ویدئو") }
            }
        }
    }

    private fun String.faDigits(): String = map { if (it in '0'..'9') '۰' + (it - '0') else it }.joinToString("")
}
