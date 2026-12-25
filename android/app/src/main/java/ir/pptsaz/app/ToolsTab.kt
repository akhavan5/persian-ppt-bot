package ir.pptsaz.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/**
 * تب «ابزارها» (بعد از «تنظیمات»؛ شناسه‌ی تب = ۴): ابزار پولی «صدا به متن» (ویس، فایل صوتی، پیاده‌سازی جلسه).
 * هر ۲ پردازش = ۱ اعتبار؛ منطق قیمت و Deepgram سمت سرور است (src/tools.ts).
 *
 * وضعیت در یک object نگه داشته می‌شود تا با رفتن به تب دیگر، پردازشِ در جریان و نتیجه‌اش از بین نرود
 * (اعتبار همان لحظه‌ی شروع کم می‌شود؛ گم‌شدن نتیجه ناعادلانه است).
 */
private object ToolsModel {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    var info by mutableStateOf<Api.ToolsInfo?>(null)
    var loadErr by mutableStateOf<String?>(null)
    /** کارت‌های بازِ تب ابزارها (search | stt | tts | ocr | img | pdf)؛ مثل برنامک‌ها همه در ابتدا بسته‌اند و هر کارت مستقل با لمس عنوانش باز/بسته می‌شود */
    val open = mutableStateMapOf<String, Boolean>()
    var kind by mutableStateOf("stt")
    var lang by mutableStateOf("fa")
    var ts by mutableStateOf<Boolean?>(null)   // null = پیش‌فرض (جلسه روشن، ویس خاموش)
    var spk by mutableStateOf(false)
    var sum by mutableStateOf(false)
    var terms by mutableStateOf("")
    var view by mutableStateOf("text")
    var loaded = false
    var audio by mutableStateOf<ByteArray?>(null)
    var audioName by mutableStateOf("")
    var audioMime by mutableStateOf("audio/mp4")
    var recording by mutableStateOf(false)
    var recSecs by mutableStateOf(0)
    var busy by mutableStateOf(false)
    var result by mutableStateOf<Api.SttResult?>(null)
    var resultKind by mutableStateOf("stt")
    var error by mutableStateOf<String?>(null)
    var noCredit by mutableStateOf(false)
    // ---- متن به صدا (Gemini)
    var ttsText by mutableStateOf("")
    var ttsVoice by mutableStateOf("Kore")
    var ttsStyle by mutableStateOf("natural")
    var ttsPace by mutableStateOf("normal")
    var ttsLang by mutableStateOf("fa")
    var ttsBusy by mutableStateOf(false)
    var ttsResult by mutableStateOf<Api.TtsResult?>(null)
    var ttsFile by mutableStateOf<File?>(null)
    var ttsErr by mutableStateOf<String?>(null)
    var ttsNoCredit by mutableStateOf(false)
    var playing by mutableStateOf(false)
    var player: MediaPlayer? = null

    fun stopPlayer() { try { player?.release() } catch (_: Exception) {}; player = null; playing = false }

    fun togglePlay() {
        val f = ttsFile ?: return
        if (playing) { stopPlayer(); return }
        try {
            val mp = MediaPlayer().apply { setDataSource(f.absolutePath); prepare(); setOnCompletionListener { stopPlayer() }; start() }
            player = mp; playing = true
        } catch (_: Exception) { stopPlayer() }
    }

    fun runTts(ctx: Context, vm: AppViewModel) {
        val text = ttsText.trim()
        if (ttsBusy || text.length < 2) return
        ttsBusy = true; ttsResult = null; ttsErr = null; ttsNoCredit = false; stopPlayer()
        scope.launch {
            try {
                val r = Api.ttsRun(text, Api.TtsOpts(ttsVoice, ttsStyle, ttsPace, ttsLang))
                val dir = File(ctx.cacheDir, "share").also { it.mkdirs() }
                val f = File(dir, r.name.ifBlank { "speech.mp3" })
                withContext(Dispatchers.IO) { f.writeBytes(r.bytes) }
                ttsFile = f; ttsResult = r
            } catch (e: ApiException) {
                ttsErr = e.message; ttsNoCredit = e.noCredit
            } catch (e: Exception) {
                ttsErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            ttsBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    // ---- موتور جستجوی هوشمند
    var searchQ by mutableStateOf("")
    var searchBusy by mutableStateOf(false)
    val searchTurns = mutableStateListOf<Api.SearchResult>()
    var searchErr by mutableStateOf<String?>(null)
    var searchNoCredit by mutableStateOf(false)

    fun runSearch(vm: AppViewModel) {
        val q = searchQ.trim()
        if (searchBusy || q.length < 2) return
        searchBusy = true; searchErr = null; searchNoCredit = false
        val follow = searchTurns.isNotEmpty()
        scope.launch {
            try {
                searchTurns.add(Api.searchRun(q, follow)); searchQ = ""
            } catch (e: ApiException) {
                searchErr = e.message; searchNoCredit = e.noCredit
            } catch (e: Exception) {
                searchErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            searchBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    // ---- چت با PDF (سرویس PDF): PDF یک‌بار آپلود می‌شود و ۱ ساعت برای پرسش‌های بعدی روی سرویس می‌ماند
    var pdfBytes by mutableStateOf<ByteArray?>(null)
    var pdfName by mutableStateOf("")
    var pdfUrl by mutableStateOf("")
    var pdfQ by mutableStateOf("")
    var pdfBusy by mutableStateOf(false)
    val pdfTurns = mutableStateListOf<Api.PdfResult>()
    var pdfErr by mutableStateOf<String?>(null)
    var pdfNoCredit by mutableStateOf(false)

    fun runPdf(vm: AppViewModel, follow: Boolean) {
        if (pdfBusy) return
        val link = pdfUrl.trim().takeIf { !follow && pdfBytes == null && Regex("^https?://\\S+$", RegexOption.IGNORE_CASE).matches(it) }
        val b = if (follow) null else (pdfBytes ?: if (link != null) null else return)
        pdfBusy = true; pdfErr = null; pdfNoCredit = false
        val q = pdfQ
        scope.launch {
            try {
                val r = Api.pdfRun(b, q, link)
                if (!follow) { pdfTurns.clear(); if (link != null) pdfName = runCatching { java.net.URI(link).host }.getOrNull() ?: "PDF" }
                pdfTurns.add(r); pdfQ = ""
            } catch (e: ApiException) {
                pdfErr = e.message; pdfNoCredit = e.noCredit
                if (e.status == 409) pdfTurns.clear() // نشست منقضی شد؛ فایل هنوز در گوشی هست و با «بپرس» دوباره آپلود می‌شود
            } catch (e: Exception) {
                pdfErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            pdfBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    fun endPdf() {
        pdfTurns.clear(); pdfQ = ""; pdfBytes = null; pdfUrl = ""; pdfName = ""; pdfErr = null
        scope.launch { try { Api.pdfEnd() } catch (_: Exception) {} }
    }

    // ---- OCR (عکس/جزوه/دست‌نوشته/PDF اسکن ← متن؛ عکس جدول ← اکسل)
    var ocrMode by mutableStateOf("text")
    var ocrDigits by mutableStateOf("keep")
    var ocrReflow by mutableStateOf(false)
    var ocrNumbers by mutableStateOf(true)
    var ocrBytes by mutableStateOf<ByteArray?>(null)
    var ocrMime by mutableStateOf("image/jpeg")
    var ocrName by mutableStateOf("")
    var ocrBusy by mutableStateOf(false)
    var ocrResult by mutableStateOf<Api.OcrResult?>(null)
    var ocrResultMode by mutableStateOf("text")
    var ocrFile by mutableStateOf<File?>(null)
    var ocrErr by mutableStateOf<String?>(null)
    var ocrNoCredit by mutableStateOf(false)

    fun runOcr(ctx: Context, vm: AppViewModel) {
        val b = ocrBytes ?: return
        if (ocrBusy) return
        ocrBusy = true; ocrResult = null; ocrErr = null; ocrNoCredit = false
        val mode = ocrMode
        scope.launch {
            try {
                val r = Api.ocrRun(b, ocrMime, mode, Api.OcrOpts(ocrDigits, ocrReflow, ocrNumbers))
                if (r.xlsx != null) {
                    val dir = File(ctx.cacheDir, "share").also { it.mkdirs() }
                    val f = File(dir, "table.xlsx")
                    withContext(Dispatchers.IO) { f.writeBytes(r.xlsx) }
                    ocrFile = f
                }
                ocrResult = r; ocrResultMode = mode
            } catch (e: ApiException) {
                ocrErr = e.message; ocrNoCredit = e.noCredit
            } catch (e: Exception) {
                ocrErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            ocrBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    // ---- تولید عکس
    var imgPrompt by mutableStateOf("")
    var imgStyle by mutableStateOf("auto")
    var imgAspect by mutableStateOf("1:1")
    var imgEnhance by mutableStateOf(true)
    var imgMode by mutableStateOf("gen")          // gen | edit | poster
    var editPreset by mutableStateOf("bg_studio")
    var editPrompt by mutableStateOf("")
    var editBytes by mutableStateOf<ByteArray?>(null)
    var editName by mutableStateOf("")
    var posterTpl by mutableStateOf("")
    val posterValues = mutableStateMapOf<String, String>()
    var posterExtra by mutableStateOf("")
    var camTarget = "ocr"
    var imgBusy by mutableStateOf(false)
    var imgResult by mutableStateOf<Api.ImgResult?>(null)
    var imgBitmap by mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null)
    var imgFile by mutableStateOf<File?>(null)
    var imgErr by mutableStateOf<String?>(null)
    var imgNoCredit by mutableStateOf(false)

    fun runImg(ctx: Context, vm: AppViewModel) {
        val text = imgPrompt.trim()
        if (imgBusy) return
        if (imgMode == "poster" && posterTpl.isEmpty()) info?.posters?.firstOrNull()?.let { posterTpl = it.id }
        if (imgMode == "gen" && text.length < 3) return
        if (imgMode == "edit" && (editBytes == null || (editPreset == "custom" && editPrompt.trim().length < 3))) return
        if (imgMode == "poster" && posterTpl.isEmpty()) return
        val mode = imgMode
        imgBusy = true; imgResult = null; imgBitmap = null; imgErr = null; imgNoCredit = false
        scope.launch {
            try {
                val r = when (mode) {
                    "edit" -> Api.imgEditRun(editBytes!!, "image/jpeg", editPreset, editPrompt)
                    "poster" -> Api.imgPosterRun(posterTpl, posterValues.toMap(), posterExtra)
                    else -> Api.imgRun(text, Api.ImgOpts(imgStyle, imgAspect, imgEnhance))
                }
                val dir = File(ctx.cacheDir, "share").also { it.mkdirs() }
                val f = File(dir, r.name.ifBlank { "image.png" })
                withContext(Dispatchers.IO) { f.writeBytes(r.bytes) }
                imgBitmap = withContext(Dispatchers.Default) { BitmapFactory.decodeByteArray(r.bytes, 0, r.bytes.size)?.asImageBitmap() }
                imgFile = f; imgResult = r
            } catch (e: ApiException) {
                imgErr = e.message; imgNoCredit = e.noCredit
            } catch (e: Exception) {
                imgErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            imgBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    // ---- تصویرساز گاما
    var gimgPrompt by mutableStateOf("")
    var gimgKind by mutableStateOf("free")
    var gimgStyle by mutableStateOf("illustration")
    var gimgSize by mutableStateOf("square")
    var gimgBusy by mutableStateOf(false)
    var gimgResult by mutableStateOf<Api.ImgResult?>(null)
    var gimgBitmap by mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null)
    var gimgFile by mutableStateOf<File?>(null)
    var gimgErr by mutableStateOf<String?>(null)
    var gimgNoCredit by mutableStateOf(false)

    fun runGammaImg(ctx: Context, vm: AppViewModel) {
        val text = gimgPrompt.trim()
        if (gimgBusy || text.length < 3) return
        gimgBusy = true; gimgResult = null; gimgBitmap = null; gimgErr = null; gimgNoCredit = false
        scope.launch {
            try {
                val r = Api.gammaImageRun(text, gimgKind, gimgStyle, gimgSize)
                val dir = File(ctx.cacheDir, "share").also { it.mkdirs() }
                val f = File(dir, "gamma-" + r.name.ifBlank { "image.png" })
                withContext(Dispatchers.IO) { f.writeBytes(r.bytes) }
                gimgBitmap = withContext(Dispatchers.Default) { BitmapFactory.decodeByteArray(r.bytes, 0, r.bytes.size)?.asImageBitmap() }
                gimgFile = f; gimgResult = r
            } catch (e: ApiException) {
                gimgErr = e.message; gimgNoCredit = e.noCredit
            } catch (e: Exception) {
                gimgErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            gimgBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    // ---- پاورپوینت گاما
    var gammaTopic by mutableStateOf("")
    var gammaPages by mutableStateOf(3)
    var gammaLang by mutableStateOf("fa")
    var gammaBusy by mutableStateOf(false)
    var gammaResult by mutableStateOf<Api.GammaResult?>(null)
    var gammaFile by mutableStateOf<File?>(null)
    var gammaErr by mutableStateOf<String?>(null)
    var gammaNeedAccount by mutableStateOf(false)
    var gammaManual by mutableStateOf(false)
    var gammaEngine by mutableStateOf("classic")
    var gammaTheme by mutableStateOf("")
    var gammaThemes by mutableStateOf<List<Pair<String, String>>>(emptyList())

    fun loadGammaThemes() {
        if (gammaThemes.isNotEmpty()) return
        scope.launch { try { gammaThemes = Api.gammaThemes() } catch (e: Exception) { /* تمپلیت خودکار */ } }
    }

    fun runGamma(ctx: Context, vm: AppViewModel) {
        val topic = gammaTopic.trim()
        if (gammaBusy || topic.length < 3) return
        gammaBusy = true; gammaResult = null; gammaErr = null; gammaNeedAccount = false
        val pages = gammaPages
        val lang = gammaLang
        val themeId = if (gammaManual) gammaTheme else ""
        val engine = gammaEngine
        scope.launch {
            try {
                val r = Api.gammaRun(topic, pages, lang, themeId, engine)
                val dir = File(ctx.cacheDir, "share").also { it.mkdirs() }
                val f = File(dir, "gamma.pptx")
                withContext(Dispatchers.IO) { f.writeBytes(r.bytes) }
                gammaFile = f; gammaResult = r
            } catch (e: ApiException) {
                gammaErr = e.message; gammaNeedAccount = e.noCredit || e.needPlan
            } catch (e: Exception) {
                gammaErr = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            gammaBusy = false
            loadInfo()
            vm.refresh()
        }
    }

    var recorder: MediaRecorder? = null
    var recFile: File? = null

    suspend fun loadInfo() {
        try { info = Api.toolsInfo(); loadErr = null } catch (e: ApiException) { loadErr = e.message }
    }

    fun setAudio(bytes: ByteArray, name: String, mime: String, max: Long): String? {
        if (bytes.size > max) return "حجم فایل حداکثر ${(max / 1048576).toInt().fa()} مگابایت می‌تواند باشد."
        audio = bytes; audioName = name; audioMime = mime; result = null; error = null; noCredit = false
        return null
    }

    fun stopRecording(): Boolean {
        val r = recorder ?: return false
        recorder = null; recording = false
        try { r.stop() } catch (_: Exception) { /* ضبط خیلی کوتاه */ }
        try { r.release() } catch (_: Exception) {}
        val f = recFile ?: return false
        val ok = f.exists() && f.length() > 200
        if (ok) {
            val b = f.readBytes()
            audio = b; audioName = "ویس ضبط‌شده"; audioMime = "audio/mp4"; result = null; error = null; noCredit = false
        }
        f.delete()
        return ok
    }

    fun run(vm: AppViewModel) {
        val bytes = audio ?: return
        if (busy) return
        busy = true; result = null; error = null; noCredit = false
        val k = kind
        scope.launch {
            try {
                result = Api.sttRun(bytes, audioMime, k, lang, Api.SttOpts(ts ?: (k == "meeting"), k == "meeting" || spk, sum, terms)); resultKind = k; view = "text"
            } catch (e: ApiException) {
                error = e.message; noCredit = e.noCredit
            } catch (e: Exception) {
                error = "خطای ناشناخته؛ دوباره امتحان کن."
            }
            busy = false
            loadInfo()
            vm.refresh() // اعتبار سربرگ‌ها
        }
    }
}

/** پیش‌نمایش یک عکس نتیجه‌ی جستجو؛ تا بارگذاری یا در صورت خطا چیزی نشان نمی‌دهد */
@Composable
private fun SearchThumb(img: Api.SearchImage, onClick: () -> Unit) {
    var bmp by androidx.compose.runtime.remember(img.thumb) { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
    LaunchedEffect(img.thumb) {
        val bytes = Api.remoteImage(img.thumb) ?: return@LaunchedEffect
        bmp = withContext(Dispatchers.Default) {
            val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
            var s = 1
            while (maxOf(o.outWidth, o.outHeight) / s > 512) s *= 2
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = s })?.asImageBitmap()
        }
    }
    bmp?.let { Image(bitmap = it, contentDescription = img.title, modifier = Modifier.size(112.dp).clickable(onClick = onClick), contentScale = ContentScale.Crop) }
}

private fun srtStamp(x: Double): String {
    val ms = Math.round(x * 1000); val h = ms / 3_600_000; val m = (ms % 3_600_000) / 60_000; val s = (ms % 60_000) / 1000
    return "%02d:%02d:%02d,%03d".format(h, m, s, ms % 1000)
}
private const val XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

private fun toSrt(segs: List<Api.Seg>): String =
    segs.mapIndexed { i, g -> "${i + 1}\n${srtStamp(g.s)} --> ${srtStamp(maxOf(g.e, g.s + 0.5))}\n${g.t}\n" }.joinToString("\n")

/** پیش‌بارگذاری اطلاعات تب «ابزارها» (GET /api/tools) در پس‌زمینه بعد از ورود، تا اولین باز شدن تب بدون چرخ انتظار باشد؛ خطا بی‌صدا است و خود تب دوباره تلاش می‌کند. */
suspend fun prefetchToolsInfo() {
    try { ToolsModel.loadInfo() } catch (e: CancellationException) { throw e } catch (_: Exception) { }
}

/** هنگام خروج از حساب: وضعیت/اعتبارِ حساب قبلی در تب ابزارها نماند. */
fun clearToolsInfo() { ToolsModel.info = null; ToolsModel.loadErr = null; ToolsModel.searchTurns.clear(); ToolsModel.searchQ = ""; ToolsModel.searchErr = null; ToolsModel.gammaTopic = ""; ToolsModel.gammaResult = null; ToolsModel.gammaFile = null; ToolsModel.gammaErr = null }

private fun loadPrefs(ctx: Context) {
    if (ToolsModel.loaded) return
    ToolsModel.loaded = true
    val p = ctx.getSharedPreferences("tools", Context.MODE_PRIVATE)
    ToolsModel.lang = p.getString("lang", "fa") ?: "fa"
    ToolsModel.spk = p.getBoolean("spk", false); ToolsModel.sum = p.getBoolean("sum", false)
    ToolsModel.terms = p.getString("terms", "") ?: ""
    if (p.contains("ts")) ToolsModel.ts = p.getBoolean("ts", false)
}
private fun savePrefs(ctx: Context) {
    val m = ToolsModel
    ctx.getSharedPreferences("tools", Context.MODE_PRIVATE).edit().putString("lang", m.lang).putBoolean("spk", m.spk).putBoolean("sum", m.sum).putString("terms", m.terms)
        .apply { m.ts?.let { putBoolean("ts", it) } }.apply()
}

private fun mimeFromName(name: String, reported: String?): String {
    if (reported != null && (reported.startsWith("audio/") || reported == "video/webm")) return reported
    return when (name.substringAfterLast('.', "").lowercase()) {
        "mp3" -> "audio/mpeg"; "m4a" -> "audio/mp4"; "wav" -> "audio/wav"; "ogg", "oga", "opus" -> "audio/ogg"
        "flac" -> "audio/flac"; "aac" -> "audio/aac"; "webm" -> "audio/webm"; "amr" -> "audio/amr"
        else -> "audio/mpeg"
    }
}

private fun startRecorder(ctx: Context): Boolean {
    return try {
        val f = File(ctx.cacheDir, "tool_rec.m4a").also { it.delete() }
        @Suppress("DEPRECATION")
        val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(ctx) else MediaRecorder()
        r.setAudioSource(MediaRecorder.AudioSource.MIC)
        r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
        r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
        r.setAudioChannels(1); r.setAudioSamplingRate(16_000); r.setAudioEncodingBitRate(48_000)
        r.setOutputFile(f.absolutePath)
        r.prepare(); r.start()
        ToolsModel.recorder = r; ToolsModel.recFile = f; ToolsModel.recording = true; ToolsModel.recSecs = 0
        true
    } catch (e: Exception) { false }
}

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
fun ToolsTab(st: UiState, me: Me, vm: AppViewModel) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val cs = MaterialTheme.colorScheme
    val m = ToolsModel
    val clip = LocalClipboardManager.current
    val uriHandler = androidx.compose.ui.platform.LocalUriHandler.current
    val maxBytes = m.info?.maxBytes ?: (24L * 1024 * 1024)

    LaunchedEffect(Unit) { loadPrefs(ctx); m.loadInfo() }
    // شمارنده‌ی زمان ضبط؛ بعد از ۳۰ دقیقه خودکار تمام می‌شود (سقف حجم ۲۴ مگابایت)
    LaunchedEffect(m.recording) {
        while (m.recording) { delay(1000); m.recSecs += 1; if (m.recSecs >= 1800) m.stopRecording() }
    }
    DisposableEffect(Unit) { onDispose { /* ضبط ناتمام و پخش با خروج از تب ادامه نمی‌دهد */ if (m.recording) m.stopRecording(); m.stopPlayer() } }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val name = withContext(Dispatchers.IO) {
                ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
            } ?: "audio"
            val bytes = withContext(Dispatchers.IO) { try { ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } } catch (_: Exception) { null } }
            if (bytes == null) { vm.toast("فایل خوانده نشد."); return@launch }
            m.setAudio(bytes, name, mimeFromName(name, ctx.contentResolver.getType(uri)), maxBytes)?.let { vm.toast(it) }
        }
    }
    val micPerm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        if (!ok) vm.toast("برای ضبط ویس، مجوز میکروفون را بده؛ یا فایل صوتی انتخاب کن.")
        else if (!startRecorder(ctx)) vm.toast("ضبط شروع نشد.")
    }
    // ---- OCR: انتخاب/عکس‌گرفتن؛ تصویر با Images.normalize (چرخش EXIF، کوچک‌کردن، JPEG ≤ ۳٫۵ مگابایت) آماده می‌شود، PDF همان‌طور که هست
    fun loadOcr(uri: Uri) {
        scope.launch {
            try {
                val name = withContext(Dispatchers.IO) { ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } } ?: "عکس"
                val type = ctx.contentResolver.getType(uri).orEmpty()
                val pdf = type == "application/pdf" || name.lowercase().endsWith(".pdf")
                val raw = withContext(Dispatchers.IO) { ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } } ?: run { vm.toast("فایل خوانده نشد."); return@launch }
                if (pdf) {
                    if (raw.size > maxBytes) { vm.toast("حجم PDF حداکثر ${(maxBytes / 1048576).toInt().fa()} مگابایت می‌تواند باشد."); return@launch }
                    m.ocrBytes = raw; m.ocrMime = "application/pdf"
                } else {
                    m.ocrBytes = withContext(Dispatchers.Default) { Images.normalize(raw) }; m.ocrMime = "image/jpeg"
                }
                m.ocrName = name; m.ocrResult = null; m.ocrErr = null; m.ocrNoCredit = false
            } catch (e: Exception) { vm.toast("خواندن عکس ممکن نشد.") }
        }
    }
    fun loadEdit(uri: Uri) {
        scope.launch {
            try {
                val raw = withContext(Dispatchers.IO) { ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } } ?: run { vm.toast("فایل خوانده نشد."); return@launch }
                m.editBytes = withContext(Dispatchers.Default) { Images.normalize(raw) }
                m.editName = withContext(Dispatchers.IO) { ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } } ?: "عکس"
                m.imgResult = null; m.imgBitmap = null; m.imgErr = null
            } catch (e: Exception) { vm.toast("خواندن عکس ممکن نشد.") }
        }
    }
    val editPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? -> if (uri != null) loadEdit(uri) }
    val ocrPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? -> if (uri != null) loadOcr(uri) }
    // ---- چت با PDF: فقط PDF؛ همان‌طور که هست آپلود می‌شود
    val pdfPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            try {
                val name = withContext(Dispatchers.IO) { ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } } ?: "PDF"
                val raw = withContext(Dispatchers.IO) { ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } } ?: run { vm.toast("فایل خوانده نشد."); return@launch }
                if (raw.size > maxBytes) { vm.toast("حجم PDF حداکثر ${(maxBytes / 1048576).toInt().fa()} مگابایت می‌تواند باشد."); return@launch }
                if (raw.size < 200 || String(raw, 0, minOf(raw.size, 1024), Charsets.ISO_8859_1).indexOf("%PDF-") < 0) { vm.toast("این فایل PDF نیست."); return@launch }
                m.pdfBytes = raw; m.pdfName = name; m.pdfErr = null; m.pdfNoCredit = false
            } catch (e: Exception) { vm.toast("خواندن PDF ممکن نشد.") }
        }
    }
    var camUri by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf<Uri?>(null) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val u = camUri; camUri = null
        if (ok && u != null) { if (m.camTarget == "edit") loadEdit(u) else loadOcr(u) }
    }
    fun takePhoto(target: String = "ocr") {
        m.camTarget = target
        try {
            val dir = File(ctx.cacheDir, "camera").apply { mkdirs() }
            val now = System.currentTimeMillis()
            dir.listFiles()?.forEach { if (now - it.lastModified() > 3_600_000L) it.delete() }
            val u = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", File(dir, "ocr-$now.jpg"))
            camUri = u; camera.launch(u)
        } catch (e: Exception) { vm.toast("باز کردن دوربین ممکن نشد") }
    }

    fun toggleRecord() {
        if (m.busy) return
        if (m.recording) { if (!m.stopRecording()) vm.toast("ضبط خیلی کوتاه بود؛ دوباره امتحان کن."); return }
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            if (!startRecorder(ctx)) vm.toast("ضبط شروع نشد.")
        } else micPerm.launch(Manifest.permission.RECORD_AUDIO)
    }

    val info = m.info
    Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 112.dp)) {
        ScreenHeader(title = "ابزارها", subtitle = "هر ۲ پردازش = ۱ اعتبار؛ ناموفق حساب نمی‌شود")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (info?.searchEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["search"] = m.open["search"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Search, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("موتور جستجوی هوشمند", style = MaterialTheme.typography.titleMedium)
                            Text("بپرس؛ وب جستجو می‌شود و پاسخ فارسی با منابع می‌آید.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["search"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["search"] == true) {
                    val live = m.searchTurns.isNotEmpty()
                    m.searchTurns.forEach { r ->
                        Text("❓ ${r.question}", style = MaterialTheme.typography.labelLarge)
                        SelectionContainer { Text(r.answer, style = MaterialTheme.typography.bodyLarge) }
                        if (r.images.isNotEmpty()) Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            r.images.forEach { img -> SearchThumb(img) { runCatching { uriHandler.openUri(img.page) } } }
                        }
                        val sources = r.sources.filter { Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(it.url) }
                        if (sources.isNotEmpty()) {
                            Text("🔗 منابع", style = MaterialTheme.typography.labelLarge)
                            sources.forEachIndexed { i, src ->
                                Text(
                                    "${(i + 1).fa()}. ${src.title.ifBlank { src.domain }} — ${src.domain}",
                                    style = MaterialTheme.typography.bodySmall, color = cs.primary,
                                    modifier = Modifier.fillMaxWidth().clickable { runCatching { uriHandler.openUri(src.url) } }.padding(vertical = 4.dp),
                                )
                            }
                        }
                        val full = "پرسش: ${r.question}\n\n${r.answer}" + (if (sources.isNotEmpty()) "\n\nمنابع:\n" + sources.joinToString("\n") { "${it.title}\n${it.url}" } else "")
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { clip.setText(AnnotatedString(full)); vm.toast("کپی شد") }) { Text("📋 کپی") }
                            OutlinedButton(onClick = { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, full) }, null)) }) { Text("اشتراک‌گذاری") }
                        }
                    }
                    OutlinedTextField(
                        value = m.searchQ, onValueChange = { m.searchQ = it.take(info.searchMax) }, enabled = !m.searchBusy,
                        label = { Text(if (live) "پرسش بعدی" else "پرسش") },
                        placeholder = { Text(if (live) "در ادامه‌ی همین گفتگو بپرس…" else "هر چه می‌خواهی بپرس…") },
                        modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 6,
                    )
                    Text("${m.searchQ.length.fa()} / ${info.searchMax.fa()} · هر پرسش یک پردازش است. پاسخ را هوش مصنوعی از منابع وب می‌نویسد؛ نکته‌های مهم را از خود منبع بررسی کن.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    GradientButton("جستجو — ۱/۲ اعتبار", { m.runSearch(vm) }, Modifier.fillMaxWidth(), enabled = m.searchQ.trim().length >= 2 && !m.searchBusy, loading = m.searchBusy)
                    if (live) OutlinedButton(onClick = { m.searchTurns.clear(); m.searchQ = ""; m.searchErr = null }, enabled = !m.searchBusy) { Text("🆕 گفتگوی تازه") }
                    if (m.searchBusy) Text("در حال جستجو در وب… تا یک دقیقه؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.searchErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.searchNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                    }
                    }
                }
            }
            SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["stt"] = m.open["stt"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Mic, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("صدا به متن", style = MaterialTheme.typography.titleMedium)
                            Text("ویس، فایل صوتی و جلسه را به متن تبدیل کن.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["stt"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["stt"] == true) {
                    when {
                        info == null && m.loadErr != null -> {
                            Text(m.loadErr ?: "", color = cs.error, style = MaterialTheme.typography.bodyMedium)
                            OutlinedButton(onClick = { scope.launch { m.loadInfo() } }) { Text("تلاش دوباره") }
                        }
                        info == null -> CircularProgressIndicator()
                        !info.enabled -> Text("این ابزار فعلاً فعال نیست.", color = cs.error)
                        else -> {
                            Text(
                                if (info.unlimited) "💳 اعتبار شما نامحدود است."
                                else "💳 اعتبار: ${info.credits.fa()}",
                                style = MaterialTheme.typography.bodyMedium, color = cs.onSurfaceVariant,
                            )
                            Text("نوع کار", style = MaterialTheme.typography.labelLarge)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = m.kind == "stt", enabled = !m.busy, onClick = { m.kind = "stt" }, label = { Text("ویس و فایل صوتی به متن") })
                                FilterChip(selected = m.kind == "meeting", enabled = !m.busy, onClick = { m.kind = "meeting" }, label = { Text("پیاده‌سازی جلسه (با تفکیک گوینده)") })
                            }
                            Text("زبان صدا", style = MaterialTheme.typography.labelLarge)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf("fa" to "فارسی", "en" to "English", "auto" to "تشخیص خودکار").forEach { (id, t) ->
                                    FilterChip(selected = m.lang == id, enabled = !m.busy, onClick = { m.lang = id; savePrefs(ctx) }, label = { Text(t) })
                                }
                            }
                            Text("تنظیمات خروجی", style = MaterialTheme.typography.labelLarge)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                val meeting = m.kind == "meeting"
                                FilterChip(selected = m.ts ?: meeting, enabled = !m.busy, onClick = { m.ts = !(m.ts ?: meeting); savePrefs(ctx) }, label = { Text("⏱ زمان‌بندی") })
                                FilterChip(selected = meeting || m.spk, enabled = !m.busy && !meeting, onClick = { m.spk = !m.spk; savePrefs(ctx) }, label = { Text("👥 تفکیک گوینده") })
                                FilterChip(selected = m.sum, enabled = !m.busy, onClick = { m.sum = !m.sum; savePrefs(ctx) }, label = { Text("🧠 خلاصه‌ی هوشمند") })
                            }
                            Text("خلاصه شامل نکات کلیدی، تصمیم‌ها و اقدام‌هاست و هزینه‌ی جدا ندارد. در «جلسه» تفکیک گوینده همیشه روشن است.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                            OutlinedTextField(
                                value = m.terms, onValueChange = { m.terms = it.take(600); savePrefs(ctx) }, enabled = !m.busy,
                                label = { Text("واژگان تخصصی (اختیاری)") }, placeholder = { Text("نام‌ها، برندها و اصطلاح‌ها؛ با کاما جدا کن") },
                                modifier = Modifier.fillMaxWidth(), maxLines = 2,
                            )
                            Text("صدا", style = MaterialTheme.typography.labelLarge)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { toggleRecord() }, enabled = !m.busy) {
                                    AppIcon(AppIcons.Mic, size = 18.dp)
                                    Text(if (m.recording) "  ⏹ پایان ضبط (${(m.recSecs / 60).fa()}:${(m.recSecs % 60).toString().padStart(2, '0').map { '۰' + (it - '0') }.joinToString("")})" else "  ضبط ویس")
                                }
                                OutlinedButton(onClick = { picker.launch(arrayOf("audio/*", "video/webm", "application/ogg")) }, enabled = !m.busy && !m.recording) { Text("📎 انتخاب فایل صوتی") }
                            }
                            val a = m.audio
                            Text(
                                if (m.recording) "● در حال ضبط…" else if (a != null) "${m.audioName} · ${"%.1f".format(a.size / 1048576.0)} مگابایت" else "ویس بگیر یا فایل صوتی انتخاب کن (حداکثر ${(maxBytes / 1048576).toInt().fa()} مگابایت)",
                                style = MaterialTheme.typography.bodySmall, color = if (m.recording) cs.error else cs.onSurfaceVariant,
                            )
                            GradientButton(
                                "تبدیل به متن — ۱/۲ اعتبار", { m.run(vm) }, Modifier.fillMaxWidth(),
                                enabled = a != null && !m.busy && !m.recording, loading = m.busy,
                            )
                            if (m.busy) Text("در حال تبدیل… فایل‌های بلند چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                            m.error?.let { e ->
                                Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                                if (m.noCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                            }
                        }
                    }
                    }
                }
            }
            if (info?.ttsEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["tts"] = m.open["tts"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Sparkles, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("متن به صدا", style = MaterialTheme.typography.titleMedium)
                            Text("متن فارسی یا انگلیسی را با صدای طبیعی به فایل صوتی تبدیل کن.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["tts"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["tts"] == true) {
                    val max = info.ttsMax
                    OutlinedTextField(
                        value = m.ttsText, onValueChange = { m.ttsText = it.take(max) }, enabled = !m.ttsBusy,
                        label = { Text("متن") }, placeholder = { Text("متنی که می‌خواهی خوانده شود…") },
                        modifier = Modifier.fillMaxWidth(), minLines = 5, maxLines = 12,
                    )
                    Text("${m.ttsText.length.fa()} / ${max.fa()}", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    Text("صدا", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Kore" to "کُره (زن)", "Aoede" to "آئود (زن)", "Zephyr" to "زفیر (زن)", "Sulafat" to "سولافات (زن)",
                            "Puck" to "پاک (مرد)", "Charon" to "کارون (مرد)", "Orus" to "اوروس (مرد)", "Achird" to "آخرد (مرد)").forEach { (id, label) ->
                            FilterChip(selected = m.ttsVoice == id, enabled = !m.ttsBusy, onClick = { m.ttsVoice = id }, label = { Text(label) })
                        }
                    }
                    Text("سبک گفتار", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("natural" to "طبیعی و گفتاری", "formal" to "رسمی و خبری", "warm" to "گرم و دوستانه", "story" to "روایی (کتاب صوتی)", "energetic" to "پرانرژی (تبلیغ)").forEach { (id, label) ->
                            FilterChip(selected = m.ttsStyle == id, enabled = !m.ttsBusy, onClick = { m.ttsStyle = id }, label = { Text(label) })
                        }
                    }
                    Text("سرعت و زبان", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("slow" to "آهسته", "normal" to "معمولی", "fast" to "تند").forEach { (id, label) ->
                            FilterChip(selected = m.ttsPace == id, enabled = !m.ttsBusy, onClick = { m.ttsPace = id }, label = { Text(label) })
                        }
                        listOf("fa" to "فارسی", "en" to "English").forEach { (id, label) ->
                            FilterChip(selected = m.ttsLang == id, enabled = !m.ttsBusy, onClick = { m.ttsLang = id }, label = { Text(label) })
                        }
                    }
                    GradientButton(
                        "ساخت صدا — ۱/۲ اعتبار", { m.runTts(ctx, vm) }, Modifier.fillMaxWidth(),
                        enabled = m.ttsText.trim().length >= 2 && !m.ttsBusy, loading = m.ttsBusy,
                    )
                    if (m.ttsBusy) Text("در حال ساخت صدا… متن‌های بلندتر چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.ttsErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.ttsNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                    }
                    m.ttsResult?.let { r ->
                        Text("✅ صدا آماده است" + if (r.seconds > 0) " (${(r.seconds / 60).fa()}:${(r.seconds % 60).toString().padStart(2, '0').map { '۰' + (it - '0') }.joinToString("")})" else "", style = MaterialTheme.typography.titleMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { m.togglePlay() }) { Text(if (m.playing) "⏸ توقف" else "▶ پخش") }
                            Button(onClick = { vm.saveBytes(r.name.ifBlank { "speech.mp3" }, r.mime, r.bytes) }) { Text("💾 ذخیره در گوشی") }
                            OutlinedButton(onClick = {
                                m.ttsFile?.let { f ->
                                    val uri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", f)
                                    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = r.mime; putExtra(Intent.EXTRA_STREAM, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }, null))
                                }
                            }) { Text("📤 اشتراک‌گذاری فایل") }
                        }
                        if (r.note.isNotBlank()) Text(r.note, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    }
                    }
                }
            }
            if (info?.ocrEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["ocr"] = m.open["ocr"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Camera, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("عکس و PDF اسکن به متن (OCR)", style = MaterialTheme.typography.titleMedium)
                            Text("عکس، جزوه، دست‌نوشته و PDF اسکن را به متن تبدیل کن؛ عکس جدول را به اکسل بگیر.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["ocr"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["ocr"] == true) {
                    Text("نوع کار", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("text" to "عکس/PDF به متن", "notes" to "جزوه و کتاب", "handwriting" to "دست‌نوشته", "table" to "جدول به اکسل").forEach { (id, label) ->
                            FilterChip(selected = m.ocrMode == id, enabled = !m.ocrBusy, onClick = { m.ocrMode = id; m.ocrResult = null; m.ocrErr = null }, label = { Text(label) })
                        }
                    }
                    Text("تنظیمات خروجی", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("keep" to "ارقام: مثل اصل", "fa" to "ارقام فارسی ۱۲۳", "en" to "ارقام لاتین 123").forEach { (id, label) ->
                            FilterChip(selected = m.ocrDigits == id, enabled = !m.ocrBusy, onClick = { m.ocrDigits = id }, label = { Text(label) })
                        }
                        if (m.ocrMode == "table") FilterChip(selected = m.ocrNumbers, enabled = !m.ocrBusy, onClick = { m.ocrNumbers = !m.ocrNumbers }, label = { Text("عدد اکسل") })
                        else FilterChip(selected = m.ocrReflow, enabled = !m.ocrBusy, onClick = { m.ocrReflow = !m.ocrReflow }, label = { Text("یکپارچه‌سازی خط‌ها") })
                    }
                    Text(
                        when (m.ocrMode) {
                            "table" -> "«عدد اکسل»: سلول‌های عددی عدد واقعی می‌شوند؛ کد و شماره‌ی با صفر اول و ارقام فارسیِ خواسته‌شده متن می‌مانند. فایل اکسل راست‌به‌چپ است."
                            "handwriting" -> "کلمه‌ی ناخوانا به‌جای حدس، با [؟] مشخص می‌شود؛ متن را یک‌بار با عکس تطبیق بده."
                            else -> "«یکپارچه‌سازی خط‌ها» خط‌های شکسته‌ی یک پاراگراف را به هم می‌چسباند؛ سرفصل و فهرست جدا می‌ماند."
                        }, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { takePhoto() }, enabled = !m.ocrBusy) { Text("📷 دوربین") }
                        OutlinedButton(onClick = { ocrPicker.launch(arrayOf("image/*", "application/pdf")) }, enabled = !m.ocrBusy) { Text("🖼 انتخاب عکس یا PDF") }
                    }
                    Text(
                        m.ocrBytes?.let { "${m.ocrName} · ${"%.1f".format(it.size / 1048576.0)} مگابایت" } ?: "عکس (خودکار کوچک می‌شود) یا PDF اسکن (تا ${(maxBytes / 1048576).toInt().fa()} مگابایت)",
                        style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant,
                    )
                    GradientButton(
                        if (m.ocrMode == "table") "تبدیل به اکسل — ۱/۲ اعتبار" else "تبدیل به متن — ۱/۲ اعتبار", { m.runOcr(ctx, vm) }, Modifier.fillMaxWidth(),
                        enabled = m.ocrBytes != null && !m.ocrBusy, loading = m.ocrBusy,
                    )
                    if (m.ocrBusy) Text("در حال خواندن… PDFهای چندصفحه‌ای چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.ocrErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.ocrNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                    }
                    m.ocrResult?.let { r ->
                        Text("✅ آماده است" + if (r.pages > 1) " (${r.pages.fa()} صفحه)" else "", style = MaterialTheme.typography.titleMedium)
                        if (m.ocrResultMode == "table" && r.headers.isNotEmpty()) {
                            Text("${r.count.fa()} سطر، ${r.headers.size.fa()} ستون" + if (r.count > r.rows.size) " (پیش‌نمایش ${r.rows.size.fa()} سطر اول)" else "", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                            Column(Modifier.horizontalScroll(rememberScrollState())) {
                                (listOf(r.headers) + r.rows).forEachIndexed { i, row ->
                                    Row {
                                        row.forEach { c -> Text(c, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp), style = if (i == 0) MaterialTheme.typography.labelLarge else MaterialTheme.typography.bodySmall, maxLines = 1) }
                                    }
                                }
                            }
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                r.xlsx?.let { xb ->
                                    Button(onClick = { vm.saveBytes("table.xlsx", XLSX_MIME, xb) }) { Text("💾 ذخیره‌ی اکسل در گوشی") }
                                }
                                OutlinedButton(onClick = {
                                    m.ocrFile?.let { f ->
                                        val uri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", f)
                                        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = XLSX_MIME; putExtra(Intent.EXTRA_STREAM, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }, null))
                                    }
                                }) { Text("📤 اشتراک‌گذاری اکسل") }
                                OutlinedButton(onClick = { clip.setText(AnnotatedString(r.text.lines().joinToString("\n") { it.replace(" | ", "\t") })); vm.toast("کپی شد") }) { Text("📋 کپی جدول") }
                            }
                        } else {
                            SelectionContainer { Text(r.text, style = MaterialTheme.typography.bodyLarge) }
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { clip.setText(AnnotatedString(r.text)); vm.toast("کپی شد") }) { Text("📋 کپی") }
                                OutlinedButton(onClick = { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, r.text) }, null)) }) { Text("اشتراک‌گذاری") }
                            }
                        }
                        if (r.note.isNotBlank()) Text(r.note, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    }
                    }
                }
            }
            if (info?.pdfEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["pdf"] = m.open["pdf"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Doc, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("چت با PDF", style = MaterialTheme.typography.titleMedium)
                            Text("PDF را بفرست و از آن بپرس؛ پاسخ با شماره‌ی صفحه‌های مرتبط می‌آید.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["pdf"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["pdf"] == true) {
                    val live = m.pdfTurns.isNotEmpty()
                    if (!live) {
                        OutlinedButton(onClick = { pdfPicker.launch(arrayOf("application/pdf")) }, enabled = !m.pdfBusy) { Text("📄 انتخاب PDF") }
                        Text(
                            m.pdfBytes?.let { "${m.pdfName} · ${"%.1f".format(it.size / 1048576.0)} مگابایت" } ?: "PDF با لایه‌ی متن، تا ${(maxBytes / 1048576).toInt().fa()} مگابایت و ${info.pdfMaxPages.fa()} صفحه (PDF اسکن را اول با OCR به متن تبدیل کن)",
                            style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant,
                        )
                        OutlinedTextField(
                            value = m.pdfUrl, onValueChange = { m.pdfUrl = it.trim() }, enabled = !m.pdfBusy, singleLine = true,
                            label = { Text("یا لینک مستقیم PDF") }, placeholder = { Text("https://example.com/file.pdf") },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    } else {
                        Text("📄 ${m.pdfName.ifBlank { "PDF" }} — روی سرویس آماده است؛ تا یک ساعت هر چند پرسش که خواستی بپرس (بدون آپلود دوباره).", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        m.pdfTurns.forEach { r ->
                            Text("❓ ${r.question}", style = MaterialTheme.typography.labelLarge)
                            SelectionContainer { Text(r.answer, style = MaterialTheme.typography.bodyLarge) }
                            if (r.pages.isNotEmpty()) Text("📑 صفحه‌های مرتبط: " + r.pages.take(12).joinToString("، ") { it.fa() }, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { clip.setText(AnnotatedString(r.answer)); vm.toast("کپی شد") }) { Text("📋 کپی") }
                                OutlinedButton(onClick = { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, "پرسش: ${r.question}\n\n${r.answer}") }, null)) }) { Text("اشتراک‌گذاری") }
                            }
                        }
                    }
                    if (info.pdfPresets.isNotEmpty()) {
                        Text(if (live) "یک لمس، یک پرسش" else "پرسش آماده", style = MaterialTheme.typography.labelLarge)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            info.pdfPresets.forEach { (title, prompt) ->
                                OutlinedButton(onClick = { m.pdfQ = prompt.take(info.pdfMax); if (live) m.runPdf(vm, true) }, enabled = !m.pdfBusy) { Text(title) }
                            }
                        }
                    }
                    if (live && m.pdfTurns.size > 1) OutlinedButton(onClick = {
                        val all = (if (m.pdfName.isNotBlank()) "PDF: ${m.pdfName}\n\n" else "") + m.pdfTurns.mapIndexed { i, r -> "${i + 1}) پرسش: ${r.question}\n\n${r.answer}" + (if (r.pages.isNotEmpty()) "\n\nصفحه‌های مرتبط: " + r.pages.joinToString("، ") { it.fa() } else "") }.joinToString("\n\n----------------------------------------\n\n")
                        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, all) }, null))
                    }) { Text("⬇️ ذخیره / اشتراک کل گفتگو") }
                    OutlinedTextField(
                        value = m.pdfQ, onValueChange = { m.pdfQ = it.take(info.pdfMax) }, enabled = !m.pdfBusy,
                        label = { Text(if (live) "پرسش بعدی" else "پرسش") },
                        placeholder = { Text(if (live) "پرسش تازه‌ای درباره‌ی همین PDF…" else "خالی = خلاصه و نکات کلیدی سند") },
                        modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 6,
                    )
                    Text("${m.pdfQ.length.fa()} / ${info.pdfMax.fa()} · هر پرسش یک پردازش است؛ PDF یک ساعت روی سرویس می‌ماند و بعد خودکار پاک می‌شود.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    GradientButton(
                        "بپرس — ۱/۲ اعتبار", { m.runPdf(vm, live) }, Modifier.fillMaxWidth(),
                        enabled = (if (live) m.pdfQ.trim().length >= 2 else (m.pdfBytes != null || Regex("^https?://\\S+$", RegexOption.IGNORE_CASE).matches(m.pdfUrl))) && !m.pdfBusy, loading = m.pdfBusy,
                    )
                    if (live) OutlinedButton(onClick = { m.endPdf() }, enabled = !m.pdfBusy) { Text("🗑 پایان و پاک‌کردن PDF") }
                    if (m.pdfBusy) Text(if (live) "در حال پاسخ به پرسش…" else "در حال خواندن PDF… PDFهای بزرگ چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.pdfErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.pdfNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                    }
                    }
                }
            }
            if (info?.imgEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["img"] = m.open["img"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Sparkles, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("تولید عکس با هوش مصنوعی", style = MaterialTheme.typography.titleMedium)
                            Text("تصویر دلخواهت را فارسی یا انگلیسی توصیف کن.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["img"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["img"] == true) {
                    val modes = buildList { add("gen" to "🎨 ساخت عکس"); if (info.imgEdit) add("edit" to "🖌 ویرایش عکس"); if (info.imgPoster) add("poster" to "📣 پوستر با متن فارسی") }
                    if (modes.size > 1) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        modes.forEach { (id, label) -> FilterChip(selected = m.imgMode == id, enabled = !m.imgBusy, onClick = { m.imgMode = id; m.imgResult = null; m.imgBitmap = null; m.imgErr = null }, label = { Text(label) }) }
                    }
                    if (m.imgMode == "gen") {
                    val max = info.imgMax
                    OutlinedTextField(
                        value = m.imgPrompt, onValueChange = { m.imgPrompt = it.take(max) }, enabled = !m.imgBusy,
                        label = { Text("توضیح عکس") }, placeholder = { Text("مثلاً: گربه‌ی نارنجی روی پشت‌بام در غروب آفتاب") },
                        modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 8,
                    )
                    Text("${m.imgPrompt.length.fa()} / ${max.fa()}", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    Text("سبک", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("auto" to "خودکار", "photo" to "عکس واقع‌گرایانه", "illustration" to "تصویرسازی", "anime" to "انیمه و کارتونی", "watercolor" to "آبرنگ و نقاشی",
                            "render3d" to "سه‌بعدی", "flat" to "مینیمال و فلت", "slide" to "تصویر ارائه").forEach { (id, label) ->
                            FilterChip(selected = m.imgStyle == id, enabled = !m.imgBusy, onClick = { m.imgStyle = id }, label = { Text(label) })
                        }
                    }
                    Text("نسبت تصویر", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("1:1" to "مربع", "16:9" to "افقی ۱۶:۹", "9:16" to "عمودی ۹:۱۶", "4:3" to "افقی ۴:۳", "3:4" to "عمودی ۳:۴").forEach { (id, label) ->
                            FilterChip(selected = m.imgAspect == id, enabled = !m.imgBusy, onClick = { m.imgAspect = id }, label = { Text(label) })
                        }
                        FilterChip(selected = m.imgEnhance, enabled = !m.imgBusy, onClick = { m.imgEnhance = !m.imgEnhance }, label = { Text("🧠 بهبود خودکار توضیح") })
                    }
                    Text("توضیح فارسی به پرامپت انگلیسی دقیق‌تر تبدیل می‌شود. نوشتن متن فارسی داخل عکس قابل‌اعتماد نیست؛ نسبت تصویر بسته به مدل فعال ممکن است تقریبی باشد.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    } else if (m.imgMode == "edit") {
                        Text("عکس اصلی", style = MaterialTheme.typography.labelLarge)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { takePhoto("edit") }, enabled = !m.imgBusy) { Text("📷 دوربین") }
                            OutlinedButton(onClick = { editPicker.launch(arrayOf("image/*")) }, enabled = !m.imgBusy) { Text("🖼 انتخاب عکس") }
                        }
                        Text(m.editBytes?.let { "${m.editName} · ${"%.1f".format(it.size / 1048576.0)} مگابایت" } ?: "عکس محصول، اتاق خالی یا هر عکس دیگر (خودکار کوچک می‌شود)", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        Text("تغییر", style = MaterialTheme.typography.labelLarge)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            info.editPresets.forEach { (id, label) -> FilterChip(selected = m.editPreset == id, enabled = !m.imgBusy, onClick = { m.editPreset = id }, label = { Text(label) }) }
                        }
                        if (m.editPreset == "custom") OutlinedTextField(
                            value = m.editPrompt, onValueChange = { m.editPrompt = it.take(info.imgMax) }, enabled = !m.imgBusy,
                            label = { Text("دستور ویرایش") }, placeholder = { Text("مثلاً: پس‌زمینه را به یک کافه تغییر بده") },
                            modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 5,
                        )
                        Text("تغییر چهره و بدن افراد، ساخت محتوای گمراه‌کننده از افراد واقعی و حذف واترمارک انجام نمی‌شود.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    } else {
                        if (m.posterTpl.isEmpty() || info.posters.none { it.id == m.posterTpl }) info.posters.firstOrNull()?.let { m.posterTpl = it.id }
                        val tp = info.posters.firstOrNull { it.id == m.posterTpl }
                        Text("قالب", style = MaterialTheme.typography.labelLarge)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            info.posters.forEach { p -> FilterChip(selected = m.posterTpl == p.id, enabled = !m.imgBusy, onClick = { m.posterTpl = p.id; m.posterValues.clear() }, label = { Text(p.title) }) }
                        }
                        tp?.fields?.forEach { f ->
                            OutlinedTextField(
                                value = m.posterValues[f.key] ?: f.def, onValueChange = { m.posterValues[f.key] = it.take(info.posterTextMax) }, enabled = !m.imgBusy,
                                label = { Text(f.label) }, modifier = Modifier.fillMaxWidth(), singleLine = true,
                            )
                        }
                        OutlinedTextField(
                            value = m.posterExtra, onValueChange = { m.posterExtra = it.take(200) }, enabled = !m.imgBusy,
                            label = { Text("توضیح اضافه برای پس‌زمینه (اختیاری)") }, placeholder = { Text("مثلاً: رنگ‌ها آبی و طلایی باشد") },
                            modifier = Modifier.fillMaxWidth(), singleLine = true,
                        )
                        Text("پس‌زمینه با هوش مصنوعی (بدون متن) ساخته می‌شود و متن فارسی با فونت وزیرمتن درست روی آن می‌نشیند${tp?.let { "؛ اندازه‌ی خروجی ${it.w.fa()}×${it.h.fa()}" } ?: ""}.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    }
                    GradientButton(
                        when (m.imgMode) { "edit" -> "ویرایش عکس — ۱/۲ اعتبار"; "poster" -> "ساخت پوستر — ۱/۲ اعتبار"; else -> "ساخت عکس — ۱/۲ اعتبار" }, { m.runImg(ctx, vm) }, Modifier.fillMaxWidth(),
                        enabled = !m.imgBusy && when (m.imgMode) {
                            "edit" -> m.editBytes != null && (m.editPreset != "custom" || m.editPrompt.trim().length >= 3)
                            "poster" -> m.posterTpl.isNotEmpty()
                            else -> m.imgPrompt.trim().length >= 3
                        }, loading = m.imgBusy,
                    )
                    if (m.imgBusy) Text("در حال ساخت عکس… معمولاً چند ثانیه تا یک دقیقه؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.imgErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.imgNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                    }
                    m.imgResult?.let { r ->
                        Text("✅ عکس آماده است", style = MaterialTheme.typography.titleMedium)
                        m.imgBitmap?.let { Image(bitmap = it, contentDescription = "عکس ساخته‌شده", modifier = Modifier.fillMaxWidth(), contentScale = ContentScale.FillWidth) }
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            // ذخیره‌ی واقعی در گالری/دانلودهای گوشی (قبلاً فقط پنجره‌ی اشتراک‌گذاری باز می‌شد)
                            Button(onClick = { vm.saveImage(r.name.ifBlank { "image.png" }, r.mime, r.bytes) }) { Text("💾 ذخیره در گوشی") }
                            OutlinedButton(onClick = {
                                m.imgFile?.let { f ->
                                    val uri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", f)
                                    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = r.mime; putExtra(Intent.EXTRA_STREAM, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }, null))
                                }
                            }) { Text("📤 اشتراک‌گذاری") }
                            OutlinedButton(onClick = { clip.setText(AnnotatedString(r.prompt)); vm.toast("پرامپت کپی شد") }) { Text("📋 کپی پرامپت نهایی") }
                        }
                        if (r.note.isNotBlank()) Text(r.note, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    }
                    }
                }
            }
            // تصویرساز گاما
            if (info?.gimgEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["gammaimg"] = m.open["gammaimg"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Slides, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("تصویرساز گاما", style = MaterialTheme.typography.titleMedium)
                            Text("تصویر، اینفوگرافیک، پوستر یا لوگو با Gamma بساز.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["gammaimg"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["gammaimg"] == true) {
                        listOf(
                            Triple("نوع طرح", info.gimgKinds, m.gimgKind to { v: String -> m.gimgKind = v }),
                            Triple("سبک", info.gimgStyles, m.gimgStyle to { v: String -> m.gimgStyle = v }),
                            Triple("اندازه", info.gimgSizes, m.gimgSize to { v: String -> m.gimgSize = v }),
                        ).forEach { (title, list, sel) ->
                            Text(title, style = MaterialTheme.typography.labelLarge)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                list.forEach { (id, label) -> FilterChip(selected = sel.first == id, enabled = !m.gimgBusy, onClick = { sel.second(id) }, label = { Text(label) }) }
                            }
                        }
                        OutlinedTextField(
                            value = m.gimgPrompt, onValueChange = { m.gimgPrompt = it.take(info.gimgMax) }, enabled = !m.gimgBusy,
                            label = { Text("چه تصویری می‌خواهی؟") }, placeholder = { Text("مثلاً: اینفوگرافیک مزایای پیاده‌روی") },
                            modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 6,
                        )
                        Text("${info.gimgNote}؛ متن فارسیِ داخل تصویر ممکن است غلط نوشته شود.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        GradientButton("ساخت تصویر — ۱ اعتبار", { m.runGammaImg(ctx, vm) }, Modifier.fillMaxWidth(), enabled = m.gimgPrompt.trim().length >= 3 && !m.gimgBusy, loading = m.gimgBusy)
                        m.gimgErr?.let { e ->
                            Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                            if (m.gimgNoCredit) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای افزایش اعتبار") }
                        }
                        m.gimgResult?.let { r ->
                            Text("✅ تصویر آماده است", style = MaterialTheme.typography.titleMedium)
                            m.gimgBitmap?.let { androidx.compose.foundation.Image(it, contentDescription = "تصویر ساخته‌شده", modifier = Modifier.fillMaxWidth(), contentScale = androidx.compose.ui.layout.ContentScale.FillWidth) }
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = { vm.saveBytes(r.name, r.mime, r.bytes) }) { Text("💾 ذخیره‌ی تصویر") }
                                OutlinedButton(onClick = {
                                    m.gimgFile?.let { f ->
                                        val uri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", f)
                                        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = r.mime; putExtra(Intent.EXTRA_STREAM, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }, null))
                                    }
                                }) { Text("📤 اشتراک‌گذاری") }
                            }
                        }
                    }
                }
            }
            // پاورپوینت گاما: آخرین ابزار پولی
            if (info?.gammaEnabled == true) SurfaceCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { m.open["gamma"] = m.open["gamma"] != true }, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        IconTile(AppIcons.Slides, LocalExtra.current.brand, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text("پاورپوینت گاما", style = MaterialTheme.typography.titleMedium)
                            Text("موضوع را بنویس تا Gamma یک ارائه‌ی طراحی‌شده (PPTX) بسازد.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                        }
                        AppIcon(AppIcons.ChevronDown, modifier = Modifier.rotate(if (m.open["gamma"] == true) 180f else 0f), tint = cs.onSurfaceVariant, size = 24.dp)
                    }
                    if (m.open["gamma"] == true) {
                    val locked = m.gammaPages > info.gammaFreePages && !info.gammaHasPlan
                    OutlinedTextField(
                        value = m.gammaTopic, onValueChange = { m.gammaTopic = it.take(info.gammaMax) }, enabled = !m.gammaBusy,
                        label = { Text("موضوع ارائه") }, placeholder = { Text("مثلاً: انرژی خورشیدی در ایران") },
                        modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 6,
                    )
                    Text("تعداد صفحه", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        (1..info.gammaMaxPages).forEach { n ->
                            FilterChip(selected = m.gammaPages == n, enabled = !m.gammaBusy, onClick = { m.gammaPages = n }, label = { Text(if (n > info.gammaFreePages && !info.gammaHasPlan) "🔒 ${n.fa()}" else n.fa()) })
                        }
                    }
                    Text("زبان", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("fa" to "فارسی", "en" to "English").forEach { (id, title) ->
                            FilterChip(selected = m.gammaLang == id, enabled = !m.gammaBusy, onClick = { m.gammaLang = id }, label = { Text(title) })
                        }
                    }
                    Text("موتور", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("classic" to "Classic", "g5" to "Gamma 5").forEach { (id, label) -> FilterChip(selected = m.gammaEngine == id, enabled = !m.gammaBusy, onClick = { m.gammaEngine = id }, label = { Text(label) }) }
                    }
                    if (m.gammaEngine == "g5") Text("Gamma 5: هر ساخت ۱ اعتبار؛ ممکن است تا ۲۰ دقیقه طول بکشد.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    Text("تمپلیت", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = !m.gammaManual, enabled = !m.gammaBusy, onClick = { m.gammaManual = false }, label = { Text("خودکار") })
                        FilterChip(selected = m.gammaManual, enabled = !m.gammaBusy, onClick = { m.gammaManual = true; m.loadGammaThemes() }, label = { Text("دستی") })
                    }
                    if (m.gammaManual) Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        m.gammaThemes.forEach { (id, label) -> FilterChip(selected = m.gammaTheme == id, enabled = !m.gammaBusy, onClick = { m.gammaTheme = id }, label = { Text(label) }) }
                    }
                    if (info.gammaNote.isNotBlank()) Text(info.gammaNote, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    if (locked) GradientButton("خرید پلن برای ${m.gammaPages.fa()} صفحه", { vm.setTab(3) }, Modifier.fillMaxWidth())
                    else GradientButton(if (m.gammaPages > info.gammaFreePages || m.gammaEngine == "g5") "ساخت پاورپوینت — ۱ اعتبار" else "ساخت پاورپوینت — ۱/۲ اعتبار", { m.runGamma(ctx, vm) }, Modifier.fillMaxWidth(), enabled = m.gammaTopic.trim().length >= 3 && !m.gammaBusy, loading = m.gammaBusy)
                    if (m.gammaBusy) Text("در حال ساخت… چند دقیقه طول می‌کشد؛ می‌توانی به تب دیگری بروی.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    m.gammaErr?.let { e ->
                        Text(e, color = cs.error, style = MaterialTheme.typography.bodyMedium)
                        if (m.gammaNeedAccount) OutlinedButton(onClick = { vm.setTab(3) }) { Text("رفتن به حساب برای خرید پلن یا اعتبار") }
                    }
                    m.gammaResult?.let { r ->
                        Text("✅ «${r.title}» آماده است", style = MaterialTheme.typography.titleMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { vm.saveBytes(r.name, r.mime, r.bytes) }) { Text("💾 ذخیره‌ی PPTX") }
                            OutlinedButton(onClick = {
                                m.gammaFile?.let { f ->
                                    val uri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", f)
                                    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = r.mime; putExtra(Intent.EXTRA_STREAM, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }, null))
                                }
                            }) { Text("📤 اشتراک‌گذاری") }
                        }
                    }
                    }
                }
            }
            if (m.open["stt"] == true) m.result?.let { r ->
                SurfaceCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        val meta = buildList {
                            if (r.seconds > 0) add("${(r.seconds / 60).fa()} دقیقه")
                            if (m.resultKind == "meeting" && r.speakers > 0) add("${r.speakers.fa()} گوینده")
                        }
                        Text("✅ متن آماده است" + if (meta.isNotEmpty()) " (${meta.joinToString(" · ")})" else "", style = MaterialTheme.typography.titleMedium)
                        val showSum = r.summary.isNotBlank() && m.view == "summary"
                        if (r.summary.isNotBlank()) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = !showSum, onClick = { m.view = "text" }, label = { Text("📝 متن کامل") })
                                FilterChip(selected = showSum, onClick = { m.view = "summary" }, label = { Text("🧠 خلاصه") })
                            }
                        }
                        val cur = if (showSum) r.summary else r.text
                        fun share(text: String) = ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text) }, null))
                        SelectionContainer { Text(cur, style = MaterialTheme.typography.bodyLarge) }
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { clip.setText(AnnotatedString(cur)); vm.toast("کپی شد") }) { Text("📋 کپی") }
                            OutlinedButton(onClick = { share(cur) }) { Text("اشتراک‌گذاری") }
                            if (r.segments.isNotEmpty()) OutlinedButton(onClick = { share(toSrt(r.segments)) }) { Text("🎬 اشتراک‌گذاری SRT") }
                            if (r.segments.isNotEmpty()) OutlinedButton(onClick = { vm.saveBytes("subtitle.srt", "application/x-subrip", toSrt(r.segments).toByteArray(Charsets.UTF_8)) }) { Text("💾 ذخیره‌ی SRT") }
                        }
                        if (r.note.isNotBlank()) Text(r.note, style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                    }
                }
            }
        }
    }
}
