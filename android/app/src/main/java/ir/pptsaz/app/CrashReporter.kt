package ir.pptsaz.app

import android.app.Application
import android.os.Build
import android.os.Looper
import org.json.JSONObject
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter

/**
 * گزارش کرش بدون کتابخانه‌ی اضافه: هنگام کرش، مشخصات حداقلی (نسخه‌ی اپ، مدل گوشی، متن خطا) در یک فایل کوچک ذخیره می‌شود
 * و دفعه‌ی بعد که اپ باز شد (با اینترنت) به سرور خودمان فرستاده و پاک می‌شود. هیچ اطلاعات حساب یا محتوای کاربر ارسال نمی‌شود.
 */
object CrashReporter {
    private const val FILE = "pending_crash.json"
    private const val MAX_AGE_MS = 7L * 24 * 3600 * 1000

    fun install(app: Application) {
        val prev = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            if (isBazaarUpdaterGlitch(e)) return@setDefaultUncaughtExceptionHandler // باگ داخلی BazaarUpdater (unbind دوباره‌ی سرویس)؛ اپ نباید به‌خاطرش بسته شود
            if (isNetworkCallbackOsGlitch(e)) return@setDefaultUncaughtExceptionHandler // باگ سیستم‌عامل (اندروید ۱۱ و برخی ROMها)؛ فقط thread همان کتابخانه می‌افتد و اپ باید بماند
            if (isCursorWindowMemoryGlitch(t, e)) return@setDefaultUncaughtExceptionHandler // کم‌حافظه‌ی گوشی‌های ضعیف روی thread پایگاه‌داده‌ی یک کتابخانه (WorkManager/SDKها)؛ فقط همان thread می‌افتد و اپ باید بماند
            try {
                val sw = StringWriter()
                e.printStackTrace(PrintWriter(sw))
                val j = JSONObject()
                    .put("v", BuildConfig.VERSION_NAME)
                    .put("c", BuildConfig.VERSION_CODE)
                    .put("sdk", Build.VERSION.SDK_INT)
                    .put("model", "${Build.MANUFACTURER} ${Build.MODEL}")
                    .put("thread", t.name)
                    .put("t", System.currentTimeMillis())
                    .put("trace", sw.toString().take(6000))
                File(app.filesDir, FILE).writeText(j.toString())
            } catch (_: Throwable) {
            }
            prev?.uncaughtException(t, e)
        }
    }

    /** خطاهای داخلی کتابخانه‌ی BazaarUpdater که روی thread خودش (Dispatchers.IO) پرتاب می‌شوند و try/catch ما به آن‌ها نمی‌رسد:
     *  ۱) IllegalArgumentException «Service not registered» (SDK یک اتصال را دوبار unbind می‌کند)
     *  ۲) DeadObjectException / RemoteException: پروسه‌ی بازار وسط getRemoteVersionCode مرده (کم‌حافظه، به‌روزرسانی یا بستن بازار)
     *  فقط وقتی نادیده گرفته می‌شود که در ردپا (یا علت‌های آن) کلاسی از com.farsitel.bazaar.updater باشد؛ کرش‌های خودِ اپ همچنان ثبت می‌شوند. */
    private fun isBazaarUpdaterGlitch(e: Throwable): Boolean {
        var c: Throwable? = e
        var depth = 0
        while (c != null && depth++ < 6) {
            val known = (c is IllegalArgumentException && c.message?.contains("Service not registered") == true) ||
                c is android.os.RemoteException || c is android.os.DeadObjectException
            if (known && c.stackTrace.any { it.className.startsWith("com.farsitel.bazaar.updater") }) return true
            c = c.cause
        }
        return false
    }

    /** «SecurityException: Package android does not belong to <uid>» هنگام ConnectivityManager.registerDefaultNetworkCallback / requestNetwork:
     *  باگ شناخته‌شده‌ی اندروید (بیشتر ۱۱ و برخی ROMها) وقتی کتابخانه‌ای (تبلیغات، FCM، …) با Context سیستمی یا وقتی پروسه در پس‌زمینه بیدار شده شبکه را رصد می‌کند.
     *  کد خودِ اپ این فراخوانی را try/catch کرده؛ این خطا روی thread کتابخانه پرتاب می‌شود و به ما نمی‌رسد.
     *  فقط وقتی نادیده گرفته می‌شود که پیام «does not belong to» باشد و در ردپا ConnectivityManager باشد؛ کرش‌های دیگر همچنان ثبت می‌شوند. */
    private fun isNetworkCallbackOsGlitch(e: Throwable): Boolean {
        var c: Throwable? = e
        var depth = 0
        while (c != null && depth++ < 6) {
            if (c is SecurityException && c.message?.contains("does not belong to") == true &&
                c.stackTrace.any { it.className == "android.net.ConnectivityManager" || it.className.startsWith("android.net.IConnectivityManager") }
            ) return true
            c = c.cause
        }
        return false
    }

    /** «CursorWindowAllocationException: Cursor window allocation of 2048 kb failed»: با mapping.txt ردپا این است:
     *  SerialExecutorImpl$Task.run (WorkManager) ← InvalidationTracker$refreshRunnable$1.checkUpdatedTable (Room، خطوط ۴۰۷–۴۰۹) ← Cursor.moveToNext.
     *  یعنی کوئری نگهدار داخلی Room روی پایگاه‌داده‌ی خودِ WorkManager (جدول کوچک room_table_modification_log)؛ ربطی به حجم داده‌ی ما ندارد و فقط کمبود حافظه‌ی مشترک (ashmem)
     *  روی گوشی‌های کم‌رم (مثلاً Galaxy A2 Core با ۱ گیگ و اندروید ۸٫۱) است که پنجره‌ی ۲ مگابایتی کرسر را نمی‌دهد.
     *  اپ خودمان SQLite مستقیم ندارد و این خطا روی thread پس‌زمینه‌ی WorkManager پرتاب می‌شود؛ با نادیده گرفتنش فقط همان thread می‌افتد و کارهای WorkManager ادامه می‌یابند.
     *  فقط وقتی نادیده گرفته می‌شود که thread اصلی نباشد و در ردپا کلاسی از خودِ اپ (ir.pptsaz.app) نباشد؛ بقیه‌ی کرش‌ها همچنان ثبت می‌شوند. */
    private fun isCursorWindowMemoryGlitch(t: Thread, e: Throwable): Boolean {
        if (t === Looper.getMainLooper().thread) return false
        var c: Throwable? = e
        var depth = 0
        while (c != null && depth++ < 6) {
            if (c is android.database.CursorWindowAllocationException &&
                c.stackTrace.none { it.className.startsWith("ir.pptsaz.app") }
            ) return true
            c = c.cause
        }
        return false
    }

    /** اگر گزارش کرشِ ارسال‌نشده‌ای هست می‌فرستد؛ در صورت خطای شبکه فایل می‌ماند تا دفعه‌ی بعد. */
    suspend fun sendPending(app: Application) {
        val f = File(app.filesDir, FILE)
        if (!f.exists()) return
        val j = try { JSONObject(f.readText()) } catch (_: Exception) { f.delete(); return }
        if (System.currentTimeMillis() - j.optLong("t") > MAX_AGE_MS) { f.delete(); return }
        try {
            Api.reportCrash(j)
            f.delete()
        } catch (_: Exception) {
        }
    }
}
