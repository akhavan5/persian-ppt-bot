package ir.pptsaz.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.webkit.CookieManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.net.URLDecoder
import java.util.concurrent.TimeUnit

class InviteInfo(val link: String, val count: Int, val max: Int, val every: Int, val canClaim: Boolean, val plusEvery: Int = 20)

class ApiException(
    message: String,
    val status: Int = 0,
    val needPlan: Boolean = false,
    val noCredit: Boolean = false,
) : Exception(message)

/** کوکی نشست (sid) را در SharedPreferences نگه می‌دارد تا بعد از بستن اپ هم وارد بمانید. */
class PrefsCookieJar(context: Context) : CookieJar {
    private val prefs = context.getSharedPreferences("session", Context.MODE_PRIVATE)

    @Synchronized
    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val e = prefs.edit()
        for (c in cookies) {
            if (c.expiresAt < System.currentTimeMillis() || c.value.isEmpty()) e.remove(c.name)
            else e.putString(c.name, c.toString())
        }
        e.apply()
    }

    @Synchronized
    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val now = System.currentTimeMillis()
        return prefs.all.values.mapNotNull { (it as? String)?.let { s -> Cookie.parse(url, s) } }
            .filter { it.expiresAt > now }
    }

    @Synchronized
    fun clear() {
        prefs.edit().clear().apply()
    }
}

/**
 * فاصله‌ی پرسش وضعیت کار از سرور (پولینگ تطبیقی).
 * هر پرسش یک فراخوانی Worker و یک خواندن KV است و پلن رایگان کلودفلر روزانه ۱۰۰ هزار فراخوانی دارد؛
 * هرچه کار طولانی‌تر شود فاصله بیشتر می‌شود و در قطعی اینترنت (fails >= 3) باز هم بیشتر.
 */
fun pollDelayMs(elapsedMs: Long, fails: Int = 0, fastMs: Long = 3000L): Long {
    val base = when {
        elapsedMs < 20_000L -> fastMs
        elapsedMs < 90_000L -> fastMs * 2
        elapsedMs < 240_000L -> fastMs * 8 / 3
        else -> fastMs * 4
    }
    return if (fails >= 3) maxOf(base, 8000L).coerceAtMost(15_000L) else base
}

object Api {
    const val BASE = "https://pptsaz.ir"
    // نسخه‌ی اپ، فروشگاه و نسخه‌ی اندروید در User-Agent می‌رود: «PptSazApp/1.0.4 (myket; Android 14)».
    // سرور فقط برای آمار و گزارش مدیر می‌خواند (فروشگاه فقط از نسخه‌ای که این قالب را می‌فرستد به بعد شمرده می‌شود)
    private val UA: String =
        "Mozilla/5.0 (Linux; Android ${Build.VERSION.RELEASE}; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 " +
            "PptSazApp/${BuildConfig.VERSION_NAME} (${BuildConfig.STORE}; Android ${Build.VERSION.RELEASE})"
    private const val NO_NET = "اتصال برقرار نشد. اینترنت خود را بررسی کنید."

    private lateinit var jar: PrefsCookieJar
    private lateinit var client: OkHttpClient

    fun init(ctx: Context) {
        if (::client.isInitialized) return
        jar = PrefsCookieJar(ctx.applicationContext)
        client = OkHttpClient.Builder()
            .cookieJar(jar)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(120, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build()
    }

    fun clearSession() = jar.clear()

    private fun builder(path: String) = Request.Builder()
        .url(BASE + path)
        .header("User-Agent", UA)
        .header("Accept", "application/json")
        .header("Origin", BASE) // سرور برای درخواست‌های غیر GET همین هدر را چک می‌کند (ضد CSRF)

    private suspend fun call(method: String, path: String, body: JSONObject? = null): JSONObject {
        val rb = if (method == "GET") null
        else (body ?: JSONObject()).toString().toRequestBody("application/json; charset=utf-8".toMediaType())
        return send(method, path, rb)
    }

    private suspend fun send(method: String, path: String, rb: RequestBody?): JSONObject =
        withContext(Dispatchers.IO) {
            val req = builder(path).method(method, rb).build()
            try {
                client.newCall(req).execute().use { r ->
                    val text = r.body?.string().orEmpty()
                    val j = try { JSONObject(text) } catch (e: Exception) { JSONObject() }
                    if (!r.isSuccessful) {
                        throw ApiException(
                            j.optString("error").ifEmpty { "خطا در ارتباط با سرور (${r.code})" },
                            r.code, j.optBoolean("needPlan"), j.optBoolean("noCredit"),
                        )
                    }
                    j
                }
            } catch (e: IOException) {
                throw ApiException(NO_NET)
            }
        }

    suspend fun config(): Config = parseConfig(call("GET", "/api/config"))

    /** آمار عمومی سرویس (کاربر، ارائه، پلن) و نظرهای منتشرشده‌ی کاربران؛ بدون نیاز به ورود */
    suspend fun publicStats(): JSONObject = call("GET", "/api/public-stats")
    suspend fun publicReviews(): JSONObject = call("GET", "/api/public-reviews")

    /** گزارش کرش دفعه‌ی قبل (بدون ورود هم کار می‌کند). */
    suspend fun reportCrash(report: JSONObject) {
        call("POST", "/api/app/crash", report)
    }

    /** null یعنی وارد نشده‌اید. */
    suspend fun me(): Me? = parseMe(call("GET", "/api/me"))

    /** ورود با کد: id موبایل (پیامک) یا ایمیل (اگر «@» دارد)؛ سرور از روی کلید body تشخیص می‌دهد. */
    suspend fun otpSend(id: String) {
        call("POST", "/api/auth/otp/send", JSONObject().put(if ('@' in id) "email" else "mobile", id))
    }

    suspend fun otpVerify(id: String, code: String) {
        call("POST", "/api/auth/otp/verify", JSONObject().put(if ('@' in id) "email" else "mobile", id).put("code", code))
    }

    /** ورود با ID token گوگل (گرفته‌شده داخل اپ)؛ سرور توکن را اعتبارسنجی و نشست می‌سازد. */
    suspend fun googleLogin(idToken: String) {
        call("POST", "/api/auth/google/token", JSONObject().put("idToken", idToken))
    }

    /** مرورگر پشتیبان: کد یک‌بارمصرفِ pptsaz://login?c=… را به نشست تبدیل می‌کند. */
    suspend fun googleExchange(code: String) {
        call("POST", "/api/auth/google/exchange", JSONObject().put("code", code))
    }

    /** ثبت/حذف توکن FCM دستگاه؛ promo = اعلان‌های اخبار و تخفیف روشن است. */
    suspend fun pushRegister(token: String, promo: Boolean, remove: Boolean = false) {
        call("POST", "/api/app/push", JSONObject().put("token", token).put("promo", promo).put("remove", remove))
    }

    /** لینک ورود یک‌بارمصرف به سایت روی همان ارائه (برای ساخت Google Slides در مرورگر بدون ورود دوباره). */
    suspend fun siteLink(id: String): String = call("POST", "/api/app/site-link", JSONObject().put("id", id)).optString("url")

    suspend fun logout() {
        try { call("POST", "/api/auth/logout") } catch (e: ApiException) { /* مهم نیست */ }
        clearSession()
    }

    suspend fun files(): List<FileItem> = parseFiles(call("GET", "/api/files"))

    /** گفتگوی قبلی با دستیار هوشمند پشتیبانی + تعداد پیام‌های باقی‌مانده‌ی امروز (همان گفتگوی سایت). */
    suspend fun supportHistory(): SupportData = parseSupport(call("GET", "/api/support/history"))

    /** پیام کاربر را می‌فرستد و گفتگوی به‌روز (همراه جواب دستیار) را برمی‌گرداند. خطای ۴۲۹ = سقف روزانه یا ارسال پشت‌سرهم. */
    suspend fun supportSend(text: String): SupportData = parseSupport(call("POST", "/api/support/send", JSONObject().put("text", text)))

    suspend fun generate(topic: String, slides: Int, handout: Boolean, source: String, poster: String?, images: Boolean, audio: Boolean = false, podcast: Boolean = false, imagesMany: Boolean = false, review: Boolean = false, theory: Boolean = false): String {
        val b = JSONObject().put("topic", topic).put("slides", slides).put("handout", handout).put("images", images).put("imagesMany", images && imagesMany)
        if (poster != null) b.put("poster", poster)
        if (audio) b.put("audio", true)
        if (podcast) b.put("podcast", true)
        if (review) b.put("review", true)
        if (theory) b.put("theory", true)
        if (source.isNotEmpty()) b.put("source", source)
        return call("POST", "/api/generate", b).optString("jobId")
    }

    /**
     * ساخت جداگانه‌ی پوستر/جزوه/اسلاید صوتی/پادکست برای ارائه‌ی ساخته‌شده (۱ اعتبار جدا؛ همان سرویس دکمه‌های وب و تلگرام).
     * kind = "poster" | "handout" | "review" | "theory" | "audio" | "podcast"؛ layout فقط برای پوستر ("wide" | "tall"). شناسه‌ی کار را برمی‌گرداند (وضعیت: job()).
     */
    suspend fun startExtra(deckId: String, kind: String, layout: String? = null): String {
        val b = JSONObject().put("kind", kind)
        if (layout != null) b.put("layout", layout)
        return call("POST", "/api/files/" + Uri.encode(deckId) + "/extra", b).optString("jobId")
    }

    suspend fun job(id: String): JSONObject = call("GET", "/api/jobs/" + Uri.encode(id))

    suspend fun putSetting(key: String, value: Any) {
        call("PUT", "/api/settings", JSONObject().put(key, value))
    }

    /** چند تنظیم وابسته در یک درخواست (مثل سطح تصویر: images + imagesMany) */
    suspend fun putSettings(vararg pairs: Pair<String, Any>) {
        val b = JSONObject()
        pairs.forEach { (k, v) -> b.put(k, v) }
        call("PUT", "/api/settings", b)
    }

    /** متن PDF یا عکس را استخراج می‌کند (سرور کار را در پس‌زمینه انجام می‌دهد و ما وضعیت را پیگیری می‌کنیم). */
    suspend fun extractText(bytes: ByteArray, mime: String): String {
        val j = send("POST", "/api/extract", bytes.toRequestBody(mime.toMediaType()))
        val direct = j.optString("text")
        if (direct.isNotEmpty()) return direct
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("استخراج متن انجام نشد.")
        val t0 = System.currentTimeMillis()
        repeat(60) {
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/extract/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> return s.optString("text")
                "error" -> throw ApiException(s.optString("message").ifEmpty { "استخراج متن انجام نشد." })
            }
        }
        throw ApiException("استخراج متن بیش از حد طول کشید. دوباره تلاش کنید.")
    }

    // ------------------------------------------------------------ ابزارها (پولی؛ هر ۲ پردازش = ۱ اعتبار)

    class PosterField(val key: String, val label: String, val def: String)
    class Poster(val id: String, val title: String, val w: Int, val h: Int, val fields: List<PosterField>)
    class ToolsInfo(val enabled: Boolean, val perCredit: Int, val runsLeft: Int, val credits: Int, val unlimited: Boolean, val maxBytes: Long, val ttsEnabled: Boolean = false, val ttsMax: Int = 3000, val ocrEnabled: Boolean = false, val imgEnabled: Boolean = false, val imgMax: Int = 600,
        val imgEdit: Boolean = false, val imgPoster: Boolean = false, val posterTextMax: Int = 60, val editPresets: List<Pair<String, String>> = emptyList(), val posters: List<Poster> = emptyList(),
        val pdfEnabled: Boolean = false, val pdfMax: Int = 500, val pdfMaxPages: Int = 400, val pdfPresets: List<Pair<String, String>> = emptyList(),
        val searchEnabled: Boolean = false, val searchMax: Int = 400,
        val gimgEnabled: Boolean = false, val gimgMax: Int = 2000, val gimgNote: String = "", val gimgKinds: List<Pair<String, String>> = emptyList(), val gimgStyles: List<Pair<String, String>> = emptyList(), val gimgSizes: List<Pair<String, String>> = emptyList(),
        val gammaEnabled: Boolean = false, val gammaMax: Int = 3000, val gammaFreePages: Int = 3, val gammaMaxPages: Int = 10, val gammaHasPlan: Boolean = false, val gammaNote: String = "")
    /** گزینه‌های کاربر: زمان‌بندی، تفکیک گوینده، خلاصه‌ی هوشمند، واژگان تخصصی (با کاما جدا) */
    class SttOpts(val timestamps: Boolean, val speakers: Boolean, val summary: Boolean, val terms: String)
    /** بند زمان‌بندی‌شده (ثانیه) برای ساخت زیرنویس SRT */
    class Seg(val s: Double, val e: Double, val t: String)
    class SttResult(val text: String, val summary: String, val segments: List<Seg>, val seconds: Int, val speakers: Int, val note: String)

    private fun sttResult(j: JSONObject): SttResult {
        val arr = j.optJSONArray("segments")
        val segs = if (arr == null) emptyList() else (0 until arr.length()).mapNotNull { i ->
            arr.optJSONObject(i)?.let { Seg(it.optDouble("s"), it.optDouble("e"), it.optString("t")) }
        }
        return SttResult(j.optString("text"), j.optString("summary"), segs, j.optInt("seconds"), j.optInt("speakers"), j.optString("note"))
    }

    suspend fun toolsInfo(): ToolsInfo {
        val j = call("GET", "/api/tools")
        val tools = j.optJSONArray("tools")
        fun tool(id: String): JSONObject? = (0 until (tools?.length() ?: 0)).mapNotNull { tools?.optJSONObject(it) }.firstOrNull { it.optString("id") == id }
        return ToolsInfo(tool("stt")?.optBoolean("enabled", false) ?: false, j.optInt("perCredit", 3), j.optInt("runsLeft"), j.optInt("credits"), j.optBoolean("unlimited"),
            j.optLong("maxBytes", 24L * 1024 * 1024), tool("tts")?.optBoolean("enabled", false) ?: false, tool("tts")?.optInt("maxChars", 3000) ?: 3000, tool("ocr")?.optBoolean("enabled", false) ?: false, tool("img")?.optBoolean("enabled", false) ?: false, tool("img")?.optInt("maxChars", 600) ?: 600,
            tool("img")?.optBoolean("editEnabled", false) ?: false, tool("img")?.optBoolean("posterEnabled", false) ?: false, tool("img")?.optInt("posterTextMax", 60) ?: 60,
            tool("img")?.optJSONArray("editPresets")?.let { ar -> (0 until ar.length()).mapNotNull { ar.optJSONObject(it) }.map { it.optString("id") to it.optString("title") } } ?: emptyList(),
            tool("img")?.optJSONArray("posters")?.let { ar -> (0 until ar.length()).mapNotNull { ar.optJSONObject(it) }.map { p ->
                Poster(p.optString("id"), p.optString("title"), p.optInt("w"), p.optInt("h"), p.optJSONArray("fields")?.let { fa -> (0 until fa.length()).mapNotNull { fa.optJSONObject(it) }.map { f -> PosterField(f.optString("key"), f.optString("label"), f.optString("def")) } } ?: emptyList())
            } } ?: emptyList(),
            pdfEnabled = tool("pdf")?.optBoolean("enabled", false) ?: false, pdfMax = tool("pdf")?.optInt("maxChars", 500) ?: 500,
            pdfMaxPages = tool("pdf")?.optInt("maxPages", 400) ?: 400,
            pdfPresets = tool("pdf")?.optJSONArray("presets")?.let { a -> (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.optString("title") to it.optString("prompt") } } ?: emptyList(),
            searchEnabled = tool("search")?.optBoolean("enabled", false) ?: false, searchMax = tool("search")?.optInt("maxChars", 400) ?: 400,
            gimgEnabled = tool("gammaimg")?.optBoolean("enabled", false) ?: false, gimgMax = tool("gammaimg")?.optInt("maxChars", 2000) ?: 2000, gimgNote = tool("gammaimg")?.optString("priceNote").orEmpty(),
            gimgKinds = idTitles(tool("gammaimg"), "kinds"), gimgStyles = idTitles(tool("gammaimg"), "styles"), gimgSizes = idTitles(tool("gammaimg"), "sizes"),
            gammaEnabled = tool("gamma")?.optBoolean("enabled", false) ?: false, gammaMax = tool("gamma")?.optInt("maxChars", 3000) ?: 3000,
            gammaFreePages = tool("gamma")?.optInt("freePages", 3) ?: 3, gammaMaxPages = tool("gamma")?.optInt("maxPages", 10) ?: 10,
            gammaHasPlan = tool("gamma")?.optBoolean("hasPlan", false) ?: false, gammaNote = tool("gamma")?.optString("priceNote").orEmpty())
    }

    /** صدا ← متن. kind: "stt" (ویس/فایل) یا "meeting" (پیاده‌سازی جلسه)؛ lang: fa | en | auto. سرور کار را در پس‌زمینه انجام می‌دهد و اینجا پیگیری می‌شود. */
    suspend fun sttRun(bytes: ByteArray, mime: String, kind: String, lang: String, o: SttOpts): SttResult {
        val q = "?kind=" + Uri.encode(kind) + "&lang=" + Uri.encode(lang) + "&timestamps=" + (if (o.timestamps) 1 else 0) + "&speakers=" + (if (o.speakers) 1 else 0) +
            "&summary=" + (if (o.summary) 1 else 0) + (if (o.terms.isNotBlank()) "&terms=" + Uri.encode(o.terms.trim().take(600)) else "")
        val j = send("POST", "/api/tools/stt$q", bytes.toRequestBody(mime.toMediaType()))
        if (j.optBoolean("done")) return sttResult(j)
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("تبدیل صدا به متن انجام نشد.")
        val t0 = System.currentTimeMillis()
        repeat(300) {
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> return sttResult(s)
                "error" -> throw ApiException(s.optString("message").ifEmpty { "تبدیل صدا به متن انجام نشد." })
            }
        }
        throw ApiException("پردازش بیش از حد طول کشید. اگر متنی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /** گزینه‌های ساخت صدا: voice (مثل Kore)، style (natural|formal|warm|story|energetic)، pace (slow|normal|fast)، lang (fa|en) */
    class TtsOpts(val voice: String, val style: String, val pace: String, val lang: String)
    class TtsResult(val bytes: ByteArray, val name: String, val mime: String, val seconds: Int, val note: String)

    /** متن ← صدا (Gemini). سرور کار را در پس‌زمینه انجام می‌دهد؛ اینجا پیگیری و فایل صدا دریافت می‌شود. */
    suspend fun ttsRun(text: String, o: TtsOpts): TtsResult {
        val j = call("POST", "/api/tools/tts", JSONObject().put("text", text).put("voice", o.voice).put("style", o.style).put("pace", o.pace).put("lang", o.lang))
        var fin: JSONObject? = if (j.optBoolean("done")) j else null
        if (fin == null) {
            val id = j.optString("jobId")
            if (id.isEmpty()) throw ApiException("ساخت صدا انجام نشد.")
            val t0 = System.currentTimeMillis()
            repeat(200) {
                if (fin != null) return@repeat
                delay(pollDelayMs(System.currentTimeMillis() - t0))
                val s = call("GET", "/api/tools/job/" + Uri.encode(id))
                when (s.optString("state")) {
                    "done" -> fin = s
                    "error" -> throw ApiException(s.optString("message").ifEmpty { "ساخت صدا انجام نشد." })
                }
            }
        }
        val f = fin ?: throw ApiException("ساخت صدا بیش از حد طول کشید. اگر صدایی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
        val raw = withContext(Dispatchers.IO) {
            val req = Request.Builder().url(BASE + f.optString("audioUrl")).header("User-Agent", UA).header("Origin", BASE).build()
            try { client.newBuilder().readTimeout(120, TimeUnit.SECONDS).build().newCall(req).execute().use { r -> Raw(r.code, r.body?.bytes() ?: ByteArray(0), r.header("Content-Disposition"), r.header("Content-Type")) } }
            catch (e: IOException) { throw ApiException(NO_NET) }
        }
        if (raw.code !in 200..299) throw ApiException("دریافت فایل صدا ناموفق بود؛ دوباره امتحان کن.", raw.code)
        return TtsResult(raw.bytes, f.optString("name", "speech.mp3"), f.optString("mime", "audio/mpeg"), f.optInt("seconds"), f.optString("note"))
    }

    /** گزینه‌های OCR: digits (keep|fa|en)، reflow (یکپارچه‌سازی خط‌ها)، numbers (سلول عددی جدول ← عدد اکسل) */
    class OcrOpts(val digits: String, val reflow: Boolean, val numbers: Boolean)
    /** headers/rows فقط در حالت جدول پر است (پیش‌نمایش ≤۳۰ سطر)؛ xlsx فایل اکسل کامل */
    class OcrResult(val text: String, val pages: Int, val headers: List<String>, val rows: List<List<String>>, val count: Int, val xlsx: ByteArray?, val note: String)

    private suspend fun fetchBytes(path: String): ByteArray {
        val raw = withContext(Dispatchers.IO) {
            val req = Request.Builder().url(BASE + path).header("User-Agent", UA).header("Origin", BASE).build()
            try { client.newBuilder().readTimeout(120, TimeUnit.SECONDS).build().newCall(req).execute().use { r -> Raw(r.code, r.body?.bytes() ?: ByteArray(0), r.header("Content-Disposition"), r.header("Content-Type")) } }
            catch (e: IOException) { throw ApiException(NO_NET) }
        }
        if (raw.code !in 200..299) throw ApiException("دریافت فایل ناموفق بود؛ دوباره امتحان کن.", raw.code)
        return raw.bytes
    }

    /** عکس/PDF ← متن یا جدول اکسل. mode: text | notes | handwriting | table. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود. */
    suspend fun ocrRun(bytes: ByteArray, mime: String, mode: String, o: OcrOpts): OcrResult {
        val q = "?mode=" + Uri.encode(mode) + "&digits=" + Uri.encode(o.digits) + "&reflow=" + (if (o.reflow) 1 else 0) + "&numbers=" + (if (o.numbers) 1 else 0)
        val j = send("POST", "/api/tools/ocr$q", bytes.toRequestBody(mime.toMediaType()))
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("تبدیل انجام نشد.")
        val t0 = System.currentTimeMillis()
        var fin: JSONObject? = null
        repeat(200) {
            if (fin != null) return@repeat
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> fin = s
                "error" -> throw ApiException(s.optString("message").ifEmpty { "تبدیل انجام نشد." })
            }
        }
        val f = fin ?: throw ApiException("پردازش بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
        val tb = f.optJSONObject("table")
        if (tb == null) return OcrResult(f.optString("text"), f.optInt("pages", 1), emptyList(), emptyList(), 0, null, f.optString("note"))
        fun strs(a: org.json.JSONArray?): List<String> = if (a == null) emptyList() else (0 until a.length()).map { a.optString(it) }
        val rowsJ = tb.optJSONArray("rows")
        val rows = if (rowsJ == null) emptyList() else (0 until rowsJ.length()).map { strs(rowsJ.optJSONArray(it)) }
        val xlsx = fetchBytes(f.optString("fileUrl"))
        return OcrResult(f.optString("text"), f.optInt("pages", 1), strs(tb.optJSONArray("headers")), rows, tb.optInt("count"), xlsx, f.optString("note"))
    }

    /** تمپلیت‌های گاما: (شناسه، نام) */
    suspend fun gammaThemes(): List<Pair<String, String>> {
        val a = call("GET", "/api/tools/gamma/themes").optJSONArray("themes") ?: return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.optString("id") to it.optString("name") }
    }

    class GammaResult(val title: String, val pages: Int, val name: String, val mime: String, val bytes: ByteArray)

    /** پاورپوینت گاما: تا freePages صفحه برای همه، بیشتر فقط با پلن (سرور status/needPlan برمی‌گرداند). کار در پس‌زمینه‌ی سرور است. */
    suspend fun gammaRun(topic: String, pages: Int, lang: String, themeId: String = "", engine: String = "classic"): GammaResult {
        val body = JSONObject().put("topic", topic.trim()).put("pages", pages).put("lang", lang).put("engine", engine)
        if (themeId.isNotEmpty()) body.put("themeId", themeId)
        val j = call("POST", "/api/tools/gamma", body)
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("ساخت پاورپوینت انجام نشد.")
        val t0 = System.currentTimeMillis()
        repeat(200) {
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> return GammaResult(s.optString("title"), s.optInt("pages"), s.optString("name").ifEmpty { "presentation.pptx" },
                    s.optString("mime").ifEmpty { "application/vnd.openxmlformats-officedocument.presentationml.presentation" }, fetchBytes(s.optString("fileUrl")))
                "error" -> throw ApiException(s.optString("message").ifEmpty { "ساخت پاورپوینت انجام نشد." })
            }
        }
        throw ApiException("ساخت بیش از حد طول کشید. اگر آماده شود در «فایل‌های من» می‌آید و اگر ناموفق باشد اعتبارت برمی‌گردد.")
    }

    class SearchSource(val title: String, val url: String, val domain: String)
    /** یک پرسش و پاسخ موتور جستجو؛ sources = منابع وب */
    class SearchImage(val thumb: String, val page: String, val title: String)
    class SearchResult(val question: String, val answer: String, val sources: List<SearchSource>, val note: String, val images: List<SearchImage> = emptyList())

    /** دریافت تصویر بیرونیِ نتیجه‌ی جستجو؛ کلاینت جدا و بدون کوکی تا نشست کاربر به سایت دیگری نرود. null = ناموفق */
    suspend fun remoteImage(url: String): ByteArray? = withContext(Dispatchers.IO) {
        if (!url.startsWith("https://")) return@withContext null
        try {
            imageClient.newCall(Request.Builder().url(url).header("User-Agent", UA).build()).execute().use { r ->
                val body = r.body
                if (!r.isSuccessful || body == null || body.contentLength() > 5_000_000) null else body.bytes().takeIf { it.size <= 5_000_000 }
            }
        } catch (_: Exception) { null }
    }
    private val imageClient by lazy { OkHttpClient.Builder().connectTimeout(10, TimeUnit.SECONDS).readTimeout(15, TimeUnit.SECONDS).build() }

    /** موتور جستجوی هوشمند. follow = پرسش بعدی همان گفتگو. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود. */
    suspend fun searchRun(question: String, follow: Boolean): SearchResult {
        val j = call("POST", "/api/tools/search", JSONObject().put("q", question.trim()).put("follow", follow))
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("جستجو انجام نشد.")
        val t0 = System.currentTimeMillis()
        repeat(120) {
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> {
                    val arr = s.optJSONArray("sources")
                    val src = if (arr == null) emptyList() else (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }.map { SearchSource(it.optString("title"), it.optString("url"), it.optString("domain")) }
                    val ia = s.optJSONArray("images")
                    val images = if (ia == null) emptyList() else (0 until ia.length()).mapNotNull { ia.optJSONObject(it) }.map { SearchImage(it.optString("thumb"), it.optString("page"), it.optString("title")) }
                    return SearchResult(s.optString("question"), s.optString("answer"), src, s.optString("note"), images)
                }
                "error" -> throw ApiException(s.optString("message").ifEmpty { "جستجو انجام نشد." })
            }
        }
        throw ApiException("جستجو بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /** یک پرسش و پاسخ از PDF؛ pages = شماره‌ی صفحه‌های مرتبط، turn = شماره‌ی پرسش در نشست */
    class PdfResult(val question: String, val answer: String, val pages: List<Int>, val turn: Int, val note: String)

    /** چت با PDF. bytes != null: PDF تازه (آپلود + پرسش اول)؛ bytes == null: پرسش بعدی همان PDFِ نشست (بدون آپلود؛ اگر نشست منقضی شده باشد status = 409). سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود. */
    suspend fun pdfRun(bytes: ByteArray?, question: String, url: String? = null): PdfResult {
        val q = Uri.encode(question.trim().take(500))
        val j = if (bytes != null) send("POST", "/api/tools/pdf?q=$q", bytes.toRequestBody("application/pdf".toMediaType()))
                else if (url != null) send("POST", "/api/tools/pdf?url=${Uri.encode(url)}&q=$q", ByteArray(0).toRequestBody(null))
                else send("POST", "/api/tools/pdf?follow=1&q=$q", ByteArray(0).toRequestBody(null))
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("چت با PDF انجام نشد.")
        val t0 = System.currentTimeMillis()
        repeat(200) {
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> {
                    val pa = s.optJSONArray("pages")
                    return PdfResult(s.optString("question"), s.optString("answer"), if (pa == null) emptyList() else (0 until pa.length()).map { pa.optInt(it) }, s.optInt("turn", 1), s.optString("note"))
                }
                "error" -> throw ApiException(s.optString("message").ifEmpty { "چت با PDF انجام نشد." })
            }
        }
        throw ApiException("پردازش بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /** پایان نشست: PDF از سرویس پاک می‌شود (رایگان) */
    suspend fun pdfEnd() { send("POST", "/api/tools/pdf-end", ByteArray(0).toRequestBody(null)) }

    /** گزینه‌های تولید عکس: style (auto|photo|illustration|anime|watercolor|render3d|flat|slide)، aspect (1:1|16:9|9:16|4:3|3:4)، enhance (بهبود خودکار توضیح) */
    class ImgOpts(val style: String, val aspect: String, val enhance: Boolean)
    class ImgResult(val bytes: ByteArray, val name: String, val mime: String, val prompt: String, val note: String)

    /** پیگیری کار تولید/ویرایش/پوستر تا آماده‌شدن و دریافت فایل عکس */
    private suspend fun awaitImg(j: JSONObject): ImgResult {
        val id = j.optString("jobId")
        if (id.isEmpty()) throw ApiException("ساخت عکس انجام نشد.")
        val t0 = System.currentTimeMillis()
        var fin: JSONObject? = null
        repeat(120) {
            if (fin != null) return@repeat
            delay(pollDelayMs(System.currentTimeMillis() - t0))
            val s = call("GET", "/api/tools/job/" + Uri.encode(id))
            when (s.optString("state")) {
                "done" -> fin = s
                "error" -> throw ApiException(s.optString("message").ifEmpty { "ساخت عکس انجام نشد." })
            }
        }
        val f = fin ?: throw ApiException("پردازش بیش از حد طول کشید. اگر عکسی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
        val bytes = fetchBytes(f.optString("fileUrl") + "?dl=0")
        return ImgResult(bytes, f.optString("name", "image.png"), f.optString("mime", "image/png"), f.optString("prompt"), f.optString("note"))
    }

    /** توضیح ← عکس. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری و فایل عکس دریافت می‌شود. */
    suspend fun imgRun(prompt: String, o: ImgOpts): ImgResult =
        awaitImg(call("POST", "/api/tools/img", JSONObject().put("prompt", prompt).put("style", o.style).put("aspect", o.aspect).put("enhance", o.enhance)))

    private fun idTitles(tool: JSONObject?, key: String): List<Pair<String, String>> {
        val a = tool?.optJSONArray(key) ?: return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.optString("id") to it.optString("title") }
    }

    /** تصویرساز گاما: هر تصویر ۱ اعتبار */
    suspend fun gammaImageRun(prompt: String, kind: String, style: String, size: String): ImgResult =
        awaitImg(call("POST", "/api/tools/gamma-image", JSONObject().put("prompt", prompt.trim()).put("kind", kind).put("style", style).put("size", size)))

    /** ویرایش عکس (FLUX.2): preset = bg_studio | bg_white | bg_lifestyle | stage_room | custom (با prompt) */
    suspend fun imgEditRun(bytes: ByteArray, mime: String, preset: String, prompt: String): ImgResult =
        awaitImg(send("POST", "/api/tools/img-edit?preset=" + Uri.encode(preset) + (if (preset == "custom") "&prompt=" + Uri.encode(prompt.trim().take(600)) else ""), bytes.toRequestBody(mime.toMediaType())))

    /** پوستر: پس‌زمینه‌ی AI + متن فارسی درست؛ values = متن هر فیلد قالب (خالی = پیش‌فرض) */
    suspend fun imgPosterRun(template: String, values: Map<String, String>, extra: String): ImgResult {
        val v = JSONObject(); values.forEach { (k, x) -> if (x.isNotBlank()) v.put(k, x) }
        return awaitImg(call("POST", "/api/tools/img", JSONObject().put("kind", "poster").put("template", template).put("values", v).put("extra", extra.trim())))
    }

    /** متن صفحه‌ی وب را برای استفاده به‌عنوان منبع می‌گیرد. */
    suspend fun linkSource(url: String): String =
        call("POST", "/api/link", JSONObject().put("url", url)).optString("text")

    // ------------------------------------------------------------ پروفایل

    suspend fun updateName(name: String) {
        call("PUT", "/api/profile", JSONObject().put("name", name))
    }

    /** ثبت موبایل/ایمیل در پروفایل، مرحله‌ی ۱: ارسال کد یک‌بارمصرف (kind: "mobile" پیامک | "email" ایمیل). */
    suspend fun contactSend(kind: String, value: String) {
        call("POST", "/api/auth/otp/send", JSONObject().put(if (kind == "email") "email" else "mobile", value))
    }

    /** مرحله‌ی ۲: تایید کد و ثبت روی حساب. خروجی: تعداد اعتبار هدیه‌ای که همین حالا اضافه شد (۰ = هدیه‌ای نبود). */
    suspend fun contactVerify(kind: String, value: String, code: String): Int {
        val key = if (kind == "email") "email" else "mobile"
        val j = call("POST", "/api/profile/$key", JSONObject().put(key, value).put("code", code))
        return j.optInt("reward")
    }

    // ------------------------------------------------------------ اتصال پلتفرم‌ها

    /** اعلان یک پیام‌رسان (plat: tg | bale | eitaa | rubika | splus) را روشن/خاموش می‌کند. */
    suspend fun channelNotify(plat: String, on: Boolean) {
        call("POST", "/api/profile/channel/notify", JSONObject().put("plat", plat).put("on", on))
    }

    /** پیام‌رسان را از حساب جدا می‌کند (پیام‌رسانِ محل ساخت حساب جدا نمی‌شود؛ سرور پیام فارسی می‌دهد). */
    suspend fun channelUnlink(plat: String) {
        call("POST", "/api/profile/channel/unlink", JSONObject().put("plat", plat))
    }

    // ------------------------------------------------------------ ویدئوی جایزه‌ای

    /** ثبت یک ویدئوی جایزه‌ای کامل‌دیده‌شده. خروجی: (پیشرفت تا اعتبار بعدی، اعتبار هدیه‌ای که همین حالا اضافه شد). خطا = ApiException با پیام فارسی (فاصله/سقف روزانه). */
    suspend fun adReward(): Pair<Int, Int> {
        val j = call("POST", "/api/ad-reward", JSONObject())
        return j.optInt("progress") to j.optInt("granted")
    }

    // ------------------------------------------------------------ دعوت دوستان

    /** وضعیت دعوت این حساب: لینک سایت (برای همه‌ی پلتفرم‌ها کار می‌کند)، دعوت‌های موفق و اینکه هنوز می‌شود کد دعوت دوست را وارد کرد. */
    suspend fun invite(): InviteInfo {
        val j = call("GET", "/api/invite")
        return InviteInfo(
            link = j.optString("webLink").ifEmpty { j.optString("link") },
            count = j.optInt("count"), max = j.optInt("max", 40), every = j.optInt("every", 2), plusEvery = j.optInt("plusEvery", 20),
            canClaim = j.optBoolean("canClaim"),
        )
    }

    /** ثبت کد/لینک دعوت دوست (در هر زمان، یک‌بار برای هر حساب). خطا = ApiException با پیام فارسی. */
    suspend fun inviteClaim(code: String) {
        call("POST", "/api/invite/claim", JSONObject().put("code", code.trim()))
    }

    // ------------------------------------------------------------ پیش‌نمایش و پوستر

    fun previewUrl(id: String): String = "$BASE/api/files/" + Uri.encode(id) + "/preview"

    /** پیش‌نمایش را سرور به‌صورت صفحه‌ی HTML می‌سازد؛ برای نمایش، نشست اپ را به WebView می‌دهیم. */
    /** false = WebView روی این گوشی در دسترس نیست (نصب‌نبودن/غیرفعال‌بودن/در حال به‌روزرسانی Android System WebView، مثلاً گوشی‌های هواوی بدون سرویس گوگل)؛ هرگز کرش نمی‌کند. */
    fun syncCookiesToWebView(): Boolean = try {
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        jar.loadForRequest(BASE.toHttpUrl()).forEach { cm.setCookie(BASE, it.toString()) }
        cm.flush()
        true
    } catch (_: Throwable) {
        false
    }

    /** تصویر پوستر را می‌گیرد (برای نمایش در اپ، با کاهش اندازه‌ی مناسب). */
    suspend fun fetchImage(id: String): Bitmap = withContext(Dispatchers.IO) {
        val req = Request.Builder().url(BASE + "/api/files/" + Uri.encode(id) + "?inline=1")
            .header("User-Agent", UA).header("Origin", BASE).build()
        var bytes: ByteArray? = null
        for (attempt in 0 until 4) {
            try {
                client.newCall(req).execute().use { r -> if (r.isSuccessful) bytes = r.body?.bytes() }
            } catch (e: IOException) {
                throw ApiException(NO_NET)
            }
            if (bytes != null) break
            delay(2000)
        }
        val data = bytes ?: throw ApiException("تصویر دریافت نشد.")
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(data, 0, data.size, bounds)
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 2048) sample *= 2
        BitmapFactory.decodeByteArray(data, 0, data.size, BitmapFactory.Options().apply { inSampleSize = sample })
            ?: throw ApiException("تصویر قابل نمایش نیست.")
    }

    /** گزارش بی‌صدای خطای پرداخت به سرور تا در لاگ و پنل مدیر دیده شود؛ هیچ‌وقت خطا نمی‌دهد. */
    suspend fun reportPay(code: String, msg: String = "", sku: String = "") {
        try {
            call(
                "POST", "/api/app/pay-report",
                JSONObject().put("store", Store.ID).put("code", code).put("msg", msg.take(60)).put("sku", sku).put("v", BuildConfig.VERSION_NAME),
            )
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }

    /** تایید خرید کافه‌بازار روی سرور؛ بعد از موفقیت پلن فعال می‌شود (تکراری‌بودن مشکلی ندارد). */
    suspend fun bazaarVerify(productId: String, purchaseToken: String) {
        call("POST", "/api/pay/" + Store.ID, JSONObject().put("productId", productId).put("purchaseToken", purchaseToken))
    }

    class Fetched(val name: String, val mime: String, val bytes: ByteArray)

    private class Raw(val code: Int, val bytes: ByteArray, val disposition: String?, val type: String?)

    /**
     * فایل را می‌گیرد و در پوشه‌ی Downloads ذخیره می‌کند. بلافاصله بعد از اتمام کار ممکن است فایل چند ثانیه 404 بدهد؛ پس تا maxRetries بار
     * (هر ۳ ثانیه) دوباره تلاش می‌کنیم. برای فایلی که از قبل در فهرست سرور هست عدد کوچک بدهید تا فایل منقضی‌شده یک دقیقه کاربر را معطل نکند.
     */
    suspend fun fetchFile(id: String, maxRetries: Int = 20): Fetched {
        var attempt = 0
        while (true) {
            val raw = withContext(Dispatchers.IO) {
                val req = Request.Builder().url(BASE + "/api/files/" + Uri.encode(id))
                    .header("User-Agent", UA).header("Origin", BASE).build()
                try {
                    client.newCall(req).execute().use { r ->
                        Raw(r.code, r.body?.bytes() ?: ByteArray(0), r.header("Content-Disposition"), r.header("Content-Type"))
                    }
                } catch (e: IOException) {
                    throw ApiException(NO_NET)
                }
            }
            when {
                raw.code in 200..299 -> {
                    val cd = raw.disposition.orEmpty()
                    val star = Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)
                    val plain = Regex("filename=\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)
                    val decoded = try { star?.let { URLDecoder.decode(it, "UTF-8") } } catch (e: Exception) { null }
                    val name = decoded ?: plain ?: "presentation.pptx"
                    val mime = raw.type?.substringBefore(';')?.trim().orEmpty()
                    return Fetched(name, mime, raw.bytes)
                }
                raw.code == 404 && attempt < maxRetries -> {
                    attempt++
                    delay(3000)
                }
                else -> {
                    val msg = try { JSONObject(String(raw.bytes)).optString("error") } catch (e: Exception) { "" }
                    throw ApiException(msg.ifEmpty { "دانلود انجام نشد (${raw.code})" }, raw.code)
                }
            }
        }
    }

    /** نسخه‌ی PDF ارائه؛ اگر قبلاً ساخته نشده باشد سرور همین‌جا می‌سازد (تا حدود یک دقیقه) و در Downloads ذخیره می‌شود. */
    suspend fun downloadPdf(ctx: Context, id: String): Saved {
        val raw = withContext(Dispatchers.IO) {
            val req = Request.Builder().url(BASE + "/api/files/" + Uri.encode(id) + "/pdf")
                .header("User-Agent", UA).header("Origin", BASE).build()
            try {
                client.newBuilder().readTimeout(150, TimeUnit.SECONDS).build().newCall(req).execute().use { r ->
                    Raw(r.code, r.body?.bytes() ?: ByteArray(0), r.header("Content-Disposition"), r.header("Content-Type"))
                }
            } catch (e: IOException) {
                throw ApiException(NO_NET)
            }
        }
        if (raw.code !in 200..299) {
            val msg = try { JSONObject(String(raw.bytes)).optString("error") } catch (e: Exception) { "" }
            throw ApiException(msg.ifEmpty { "ساخت PDF انجام نشد (${raw.code})" }, raw.code)
        }
        val cd = raw.disposition.orEmpty()
        val star = Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)
        val name = try { star?.let { URLDecoder.decode(it, "UTF-8") } } catch (e: Exception) { null } ?: "presentation.pdf"
        return withContext(Dispatchers.IO) { Storage.save(ctx, name, "application/pdf", raw.bytes) }
    }

    /** فایل را می‌گیرد و در پوشه‌ی Downloads ذخیره می‌کند (جزئیات دریافت و تلاش دوباره در fetchFile). */
    suspend fun downloadFile(ctx: Context, id: String, maxRetries: Int = 20): Saved {
        val f = fetchFile(id, maxRetries)
        return withContext(Dispatchers.IO) { Storage.save(ctx, f.name, f.mime, f.bytes) }
    }
}
