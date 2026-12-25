import SwiftUI
import UniformTypeIdentifiers
import AVFoundation
import PhotosUI

/// تب «ابزارها» (بعد از «تنظیمات»، tag = 4): ابزار پولی «صدا به متن» (ویس، فایل صوتی، پیاده‌سازی جلسه).
/// هر ۲ پردازش = ۱ اعتبار؛ منطق قیمت و Deepgram سمت سرور است (src/tools.ts).
@MainActor
final class ToolsModel: ObservableObject {
    @Published var info: Api.ToolsInfo?
    @Published var loadError: String?
    /// کارت‌های بازِ تب ابزارها (stt | tts | ocr | img)؛ مثل برنامک‌ها همه در ابتدا بسته‌اند و هر کارت مستقل با لمس عنوانش باز/بسته می‌شود
    @Published var open: Set<String> = []
    @Published var kind = "stt"
    @Published var lang = "fa" { didSet { save() } }
    @Published var ts: Bool? { didSet { save() } }          // nil = پیش‌فرض (جلسه روشن، ویس خاموش)
    @Published var spk = false { didSet { save() } }
    @Published var sum = false { didSet { save() } }
    @Published var terms = "" { didSet { save() } }
    @Published var showSummary = false
    @Published var audio: Data?
    @Published var audioName = ""
    @Published var audioMime = "audio/mp4"
    @Published var busy = false
    @Published var result: Api.SttResult?
    @Published var resultKind = "stt"
    @Published var error: String?
    @Published var noCredit = false
    let recorder = VoiceRecorder()

    // ---- متن به صدا (Gemini)
    @Published var ttsText = ""
    @Published var ttsOpts = Api.TtsOpts() { didSet { UserDefaults.standard.set([ttsOpts.voice, ttsOpts.style, ttsOpts.pace, ttsOpts.lang], forKey: "tools.tts") } }
    @Published var ttsBusy = false
    @Published var ttsResult: Api.TtsResult?
    @Published var ttsFile: URL?
    @Published var ttsError: String?
    @Published var ttsNoCredit = false
    @Published var playing = false
    // ---- OCR (عکس/جزوه/دست‌نوشته/PDF اسکن ← متن؛ عکس جدول ← اکسل)
    @Published var ocrMode = "text"
    @Published var ocrOpts = Api.OcrOpts() { didSet { UserDefaults.standard.set([ocrOpts.digits, ocrOpts.reflow ? "1" : "0", ocrOpts.numbers ? "1" : "0"], forKey: "tools.ocr") } }
    @Published var ocrData: Data?
    @Published var ocrMime = "image/jpeg"
    @Published var ocrName = ""
    @Published var ocrBusy = false
    @Published var ocrResult: Api.OcrResult?
    @Published var ocrResultMode = "text"
    @Published var ocrFile: URL?
    @Published var ocrError: String?
    @Published var ocrNoCredit = false

    // MARK: موتور جستجوی هوشمند
    @Published var searchQ = ""
    @Published var searchBusy = false
    @Published var searchTurns: [Api.SearchResult] = []
    @Published var searchError: String?
    @Published var searchNoCredit = false

    func runSearch(refresh: @escaping () async -> Void) {
        let q = searchQ.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !searchBusy, q.count >= 2 else { return }
        searchBusy = true; searchError = nil; searchNoCredit = false
        let follow = !searchTurns.isEmpty
        Task {
            do {
                let r = try await Notify.shared.trackTool("search") { try await Api.shared.searchRun(q, follow: follow) }
                searchTurns.append(r); searchQ = ""
                Haptic.success()
            } catch let e as ApiError {
                searchError = e.message; searchNoCredit = e.noCredit
            } catch {
                searchError = Api.noNet
            }
            searchBusy = false
            await loadInfo()
            await refresh()
        }
    }

    // MARK: پاورپوینت گاما
    @Published var gammaTopic = ""
    @Published var gammaPages = 3
    @Published var gammaLang = "fa"
    @Published var gammaBusy = false
    @Published var gammaResult: Api.GammaResult?
    @Published var gammaFile: URL?
    @Published var gammaError: String?
    @Published var gammaNeedAccount = false
    @Published var gammaManual = false
    @Published var gammaEngine = "classic"
    @Published var gammaTheme = ""
    @Published var gammaThemes: [(id: String, name: String)] = []

    // MARK: تصویرساز گاما
    @Published var gimgPrompt = ""
    @Published var gimgKind = "free"
    @Published var gimgStyle = "illustration"
    @Published var gimgSize = "square"
    @Published var gimgBusy = false
    @Published var gimgResult: Api.ImgResult?
    @Published var gimgImage: UIImage?
    @Published var gimgFile: URL?
    @Published var gimgError: String?
    @Published var gimgNoCredit = false

    func runGammaImg(refresh: @escaping () async -> Void) {
        let text = gimgPrompt.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !gimgBusy, text.count >= 3 else { return }
        gimgBusy = true; gimgResult = nil; gimgImage = nil; gimgFile = nil; gimgError = nil; gimgNoCredit = false
        let kind = gimgKind, style = gimgStyle, size = gimgSize
        Task {
            do {
                let r = try await Notify.shared.trackTool("img") { try await Api.shared.gammaImageRun(text, kind: kind, style: style, size: size) }
                let u = FileManager.default.temporaryDirectory.appendingPathComponent("gamma-" + r.name)
                try r.data.write(to: u, options: .atomic)
                gimgFile = u; gimgImage = UIImage(data: r.data); gimgResult = r
                Haptic.success()
            } catch let e as ApiError {
                gimgError = e.message; gimgNoCredit = e.noCredit
            } catch {
                gimgError = Api.noNet
            }
            gimgBusy = false
            await loadInfo()
            await refresh()
        }
    }

    func loadGammaThemes() {
        guard gammaThemes.isEmpty else { return }
        Task { gammaThemes = (try? await Api.shared.gammaThemes()) ?? [] }
    }

    func runGamma(refresh: @escaping () async -> Void) {
        let topic = gammaTopic.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !gammaBusy, topic.count >= 3 else { return }
        gammaBusy = true; gammaResult = nil; gammaFile = nil; gammaError = nil; gammaNeedAccount = false
        let pages = gammaPages, lang = gammaLang
        let themeId = gammaManual ? gammaTheme : ""
        let engine = gammaEngine
        Task {
            do {
                let r = try await Notify.shared.trackTool("gamma") { try await Api.shared.gammaRun(topic, pages: pages, lang: lang, themeId: themeId, engine: engine) }
                let u = FileManager.default.temporaryDirectory.appendingPathComponent("gamma-presentation.pptx")
                try? r.data.write(to: u, options: .atomic)
                gammaFile = u; gammaResult = r
                Haptic.success()
            } catch let e as ApiError {
                gammaError = e.message; gammaNeedAccount = e.noCredit || e.needPlan
            } catch {
                gammaError = Api.noNet
            }
            gammaBusy = false
            await loadInfo()
            await refresh()
        }
    }

    // MARK: چت با PDF (سرویس PDF): PDF یک‌بار آپلود می‌شود و ۱ ساعت برای پرسش‌های بعدی روی سرویس می‌ماند
    @Published var pdfData: Data?
    @Published var pdfName = ""
    @Published var pdfUrl = ""
    @Published var pdfQ = ""
    @Published var pdfBusy = false
    @Published var pdfTurns: [Api.PdfResult] = []
    @Published var pdfError: String?
    @Published var pdfNoCredit = false

    func loadPdf(url: URL) -> String? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let d = try? Data(contentsOf: url) else { return "فایل خوانده نشد." }
        if d.count > maxBytes { return "حجم PDF حداکثر \(Fa.digits(String(maxBytes / 1_048_576))) مگابایت می‌تواند باشد." }
        let head = String(decoding: d.prefix(1024), as: UTF8.self)
        if d.count < 200 || !head.contains("%PDF-") { return "این فایل PDF نیست." }
        pdfData = d; pdfName = url.lastPathComponent; pdfError = nil; pdfNoCredit = false
        return nil
    }

    func runPdf(follow: Bool, refresh: @escaping () async -> Void) {
        guard !pdfBusy else { return }
        let link = pdfUrl.trimmingCharacters(in: .whitespaces)
        let useUrl = !follow && pdfData == nil && link.range(of: "^https?://\\S+$", options: [.regularExpression, .caseInsensitive]) != nil
        let d: Data? = follow ? nil : pdfData
        if !follow && d == nil && !useUrl { return }
        pdfBusy = true; pdfError = nil; pdfNoCredit = false
        let q = pdfQ
        Task {
            do {
                let r = try await Notify.shared.trackTool("pdf") { try await Api.shared.pdfRun(d, question: q, url: useUrl ? link : nil) }
                if !follow { pdfTurns = []; if useUrl { pdfName = URL(string: link)?.host ?? "PDF" } }
                pdfTurns.append(r); pdfQ = ""
                Haptic.success()
            } catch let e as ApiError {
                pdfError = e.message; pdfNoCredit = e.noCredit
                if e.status == 409 { pdfTurns = [] } // نشست منقضی شد؛ فایل هنوز در گوشی هست و با «بپرس» دوباره آپلود می‌شود
            } catch {
                pdfError = Api.noNet
            }
            pdfBusy = false
            await loadInfo()
            await refresh()
        }
    }

    func endPdf() {
        pdfTurns = []; pdfQ = ""; pdfData = nil; pdfUrl = ""; pdfName = ""; pdfError = nil
        Task { try? await Api.shared.pdfEnd() }
    }

    func setOcr(_ d: Data, name: String, mime: String) {
        ocrData = d; ocrName = name; ocrMime = mime; ocrResult = nil; ocrError = nil; ocrNoCredit = false
    }

    func loadOcr(imageData: Data, name: String) {
        guard let jpg = ImageTools.normalizedJPEG(imageData) else { ocrError = "خواندن عکس ممکن نشد."; return }
        setOcr(jpg, name: name, mime: "image/jpeg")
    }

    func loadOcr(url: URL) -> String? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let d = try? Data(contentsOf: url) else { return "فایل خوانده نشد." }
        if url.pathExtension.lowercased() == "pdf" {
            if d.count > maxBytes { return "حجم PDF حداکثر \(Fa.digits(String(maxBytes / 1_048_576))) مگابایت می‌تواند باشد." }
            setOcr(d, name: url.lastPathComponent, mime: "application/pdf")
        } else {
            guard let jpg = ImageTools.normalizedJPEG(d) else { return "خواندن عکس ممکن نشد." }
            setOcr(jpg, name: url.lastPathComponent, mime: "image/jpeg")
        }
        return nil
    }

    func runOcr(refresh: @escaping () async -> Void) {
        guard let d = ocrData, !ocrBusy else { return }
        ocrBusy = true; ocrResult = nil; ocrError = nil; ocrNoCredit = false
        let mode = ocrMode, o = ocrOpts, mime = ocrMime
        Task {
            do {
                let r = try await Notify.shared.trackTool(mode == "table" ? "table" : "ocr") { try await Api.shared.ocrRun(d, mime: mime, mode: mode, opts: o) }
                if let x = r.xlsx {
                    let u = FileManager.default.temporaryDirectory.appendingPathComponent("table.xlsx")
                    try x.write(to: u, options: .atomic)
                    ocrFile = u
                }
                ocrResult = r; ocrResultMode = mode
                Haptic.success()
            } catch let e as ApiError {
                ocrError = e.message; ocrNoCredit = e.noCredit
            } catch {
                ocrError = Api.noNet
            }
            ocrBusy = false
            await loadInfo()
            await refresh()
        }
    }

    // ---- تولید عکس
    @Published var imgMode = "gen"            // gen | edit | poster
    @Published var editPreset = "bg_studio"
    @Published var editPrompt = ""
    @Published var editData: Data?
    @Published var editName = ""
    @Published var posterTpl = ""
    @Published var posterValues: [String: String] = [:]
    @Published var posterExtra = ""
    @Published var imgPrompt = ""
    @Published var imgOpts = Api.ImgOpts() { didSet { UserDefaults.standard.set([imgOpts.style, imgOpts.aspect, imgOpts.enhance ? "1" : "0"], forKey: "tools.img") } }
    @Published var imgBusy = false
    @Published var imgResult: Api.ImgResult?
    @Published var imgImage: UIImage?
    @Published var imgFile: URL?
    @Published var imgError: String?
    @Published var imgNoCredit = false

    func runImg(refresh: @escaping () async -> Void) {
        let text = imgPrompt.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !imgBusy else { return }
        if imgMode == "poster", posterTpl.isEmpty, let f = info?.posters.first { posterTpl = f.id }
        if imgMode == "gen", text.count < 3 { return }
        if imgMode == "edit", editData == nil || (editPreset == "custom" && editPrompt.trimmingCharacters(in: .whitespacesAndNewlines).count < 3) { return }
        if imgMode == "poster", posterTpl.isEmpty { return }
        imgBusy = true; imgResult = nil; imgImage = nil; imgError = nil; imgNoCredit = false
        let o = imgOpts, mode = imgMode, ed = editData, preset = editPreset, ep = editPrompt, tpl = posterTpl, vals = posterValues, extra = posterExtra
        Task {
            do {
                let r: Api.ImgResult = try await Notify.shared.trackTool(mode == "edit" ? "edit" : (mode == "poster" ? "poster" : "img")) {
                    switch mode {
                    case "edit": return try await Api.shared.imgEditRun(ed ?? Data(), preset: preset, prompt: ep)
                    case "poster": return try await Api.shared.imgPosterRun(template: tpl, values: vals, extra: extra)
                    default: return try await Api.shared.imgRun(text, opts: o)
                    }
                }
                let u = FileManager.default.temporaryDirectory.appendingPathComponent(r.name)
                try r.data.write(to: u, options: .atomic)
                imgFile = u; imgImage = UIImage(data: r.data); imgResult = r
                Haptic.success()
            } catch let e as ApiError {
                imgError = e.message; imgNoCredit = e.noCredit
            } catch {
                imgError = Api.noNet
            }
            imgBusy = false
            await loadInfo()
            await refresh()
        }
    }

    private var player: AVAudioPlayer?
    private var playerDelegate: PlayerDone?

    private final class PlayerDone: NSObject, AVAudioPlayerDelegate {
        let done: () -> Void
        init(_ done: @escaping () -> Void) { self.done = done }
        func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) { done() }
    }

    func stopPlayer() { player?.stop(); player = nil; playing = false }

    func togglePlay() {
        if playing { stopPlayer(); return }
        guard let u = ttsFile else { return }
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback)
            try AVAudioSession.sharedInstance().setActive(true)
            let p = try AVAudioPlayer(contentsOf: u)
            let d = PlayerDone { [weak self] in Task { @MainActor in self?.stopPlayer() } }
            p.delegate = d; playerDelegate = d
            player = p; playing = p.play()
        } catch { stopPlayer() }
    }

    func runTts(refresh: @escaping () async -> Void) {
        let text = ttsText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !ttsBusy, text.count >= 2 else { return }
        ttsBusy = true; ttsResult = nil; ttsError = nil; ttsNoCredit = false; stopPlayer()
        let o = ttsOpts
        Task {
            do {
                let r = try await Notify.shared.trackTool("tts") { try await Api.shared.ttsRun(text, opts: o) }
                let u = FileManager.default.temporaryDirectory.appendingPathComponent(r.name)
                try r.data.write(to: u, options: .atomic)
                ttsFile = u; ttsResult = r
                Haptic.success()
            } catch let e as ApiError {
                ttsError = e.message; ttsNoCredit = e.noCredit
            } catch {
                ttsError = Api.noNet
            }
            ttsBusy = false
            await loadInfo()
            await refresh()
        }
    }

    private var loading = true
    private func save() {
        guard !loading else { return }
        let d = UserDefaults.standard
        d.set(lang, forKey: "tools.lang"); d.set(spk, forKey: "tools.spk"); d.set(sum, forKey: "tools.sum"); d.set(terms, forKey: "tools.terms")
        if let ts { d.set(ts, forKey: "tools.ts") } else { d.removeObject(forKey: "tools.ts") }
    }

    init() {
        let d = UserDefaults.standard
        lang = d.string(forKey: "tools.lang") ?? "fa"
        spk = d.bool(forKey: "tools.spk"); sum = d.bool(forKey: "tools.sum"); terms = d.string(forKey: "tools.terms") ?? ""
        ts = d.object(forKey: "tools.ts") == nil ? nil : d.bool(forKey: "tools.ts")
        if let a = d.stringArray(forKey: "tools.img"), a.count == 3 { imgOpts = Api.ImgOpts(style: a[0], aspect: a[1], enhance: a[2] == "1") }
        if let a = d.stringArray(forKey: "tools.ocr"), a.count == 3 { ocrOpts = Api.OcrOpts(digits: a[0], reflow: a[1] == "1", numbers: a[2] == "1") }
        if let a = d.stringArray(forKey: "tools.tts"), a.count == 4 { ttsOpts = Api.TtsOpts(voice: a[0], style: a[1], pace: a[2], lang: a[3]) }
        loading = false
        recorder.limit = 1800 // تا ۳۰ دقیقه (سقف حجم ۲۴ مگابایت با m4a ۴۸kbps حدود ۴۰ دقیقه است)
        recorder.onAutoStop = { [weak self] in self?.stopRecording() }
    }

    var maxBytes: Int { info?.maxBytes ?? 24 * 1024 * 1024 }

    func loadInfo() async {
        do { info = try await Api.shared.toolsInfo(); loadError = nil }
        catch { loadError = (error as? ApiError)?.message ?? Api.noNet }
    }

    func setAudio(_ d: Data, name: String, mime: String) -> String? {
        if d.count > maxBytes { return "حجم فایل حداکثر \(Fa.digits(String(maxBytes / 1_048_576))) مگابایت می‌تواند باشد." }
        audio = d; audioName = name; audioMime = mime; result = nil; error = nil; noCredit = false
        return nil
    }

    func toggleRecord(toast: @escaping (String) -> Void) async {
        if busy { return }
        if recorder.recording { stopRecording(toast: toast); return }
        if let e = await recorder.start() { toast(e) }
    }

    func stopRecording(toast: ((String) -> Void)? = nil) {
        if let d = recorder.stop() { _ = setAudio(d, name: "ویس ضبط‌شده", mime: "audio/mp4") }
        else { toast?("ضبط خیلی کوتاه بود؛ دوباره امتحان کن.") }
    }

    func importFile(_ url: URL) -> String? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let d = try? Data(contentsOf: url) else { return "فایل خوانده نشد." }
        let map = ["mp3": "audio/mpeg", "m4a": "audio/mp4", "mp4": "audio/mp4", "wav": "audio/wav", "ogg": "audio/ogg", "oga": "audio/ogg",
                   "opus": "audio/ogg", "flac": "audio/flac", "aac": "audio/aac", "webm": "audio/webm", "amr": "audio/amr", "caf": "audio/mp4"]
        return setAudio(d, name: url.lastPathComponent, mime: map[url.pathExtension.lowercased()] ?? "audio/mpeg")
    }

    func run(refresh: @escaping () async -> Void) {
        guard let d = audio, !busy else { return }
        busy = true; result = nil; error = nil; noCredit = false
        let k = kind, l = lang, mime = audioMime
        let o = Api.SttOpts(timestamps: ts ?? (k == "meeting"), speakers: k == "meeting" || spk, summary: sum, terms: terms)
        showSummary = false
        Task {
            do {
                result = try await Notify.shared.trackTool(k == "meeting" ? "meeting" : "stt") { try await Api.shared.sttRun(d, mime: mime, kind: k, lang: l, opts: o) }
                resultKind = k
                Haptic.success()
            } catch let e as ApiError {
                error = e.message; noCredit = e.noCredit
            } catch {
                self.error = Api.noNet // داخل catch بی‌قیدوشرط «error» همان خطای ضمنی است؛ با self به پروپرتی می‌رسیم
            }
            busy = false
            await loadInfo()
            await refresh() // اعتبار سربرگ‌ها
        }
    }
}

struct ToolsView: View {
    @EnvironmentObject var m: AppModel
    @ObservedObject var t: ToolsModel // از MainTabs می‌آید تا اطلاعات ابزارها قبل از باز شدن تب پیش‌بارگذاری شود
    @State private var importing = false
    @State private var ocrPhoto: PhotosPickerItem?
    @State private var editPhoto: PhotosPickerItem?
    @State private var editScanning = false
    @State private var ocrImporting = false
    @State private var pdfImporting = false
    @State private var ocrScanning = false
    /// فایلی که برای «ذخیره در Files» به DocumentExporter داده می‌شود
    @State private var exportItem: ToolsExportItem?

    /// ShareLink فقط برگه‌ی اشتراک‌گذاری را نشان می‌دهد؛ این تابع فایل را واقعاً در Files ذخیره می‌کند.
    private func saveToFiles(_ u: URL) { exportItem = ToolsExportItem(url: u) }
    private func saveText(_ text: String, name: String) {
        let u = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do { try text.write(to: u, atomically: true, encoding: .utf8); saveToFiles(u) } catch { m.toast("ذخیره‌ی فایل انجام نشد") }
    }

    private let kinds = [("stt", "ویس و فایل صوتی به متن"), ("meeting", "پیاده‌سازی جلسه (با تفکیک گوینده)")]
    private let langs = [("fa", "فارسی"), ("en", "English"), ("auto", "تشخیص خودکار")]
    private var audioTypes: [UTType] {
        [UTType.audio] + ["ogg", "opus", "flac", "webm", "amr"].compactMap { UTType(filenameExtension: $0) }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if t.info?.searchEnabled == true { searchCard }
                    toolCard
                    if t.open.contains("stt"), let r = t.result { resultCard(r) }
                    if t.info?.ttsEnabled == true { ttsCard }
                    if t.info?.ocrEnabled == true { ocrCard }
                    if t.info?.pdfEnabled == true { pdfCard }
                    if t.info?.imgEnabled == true { imgCard }
                    if t.info?.gimgEnabled == true { gammaImgCard }
                    if t.info?.gammaEnabled == true { gammaCard } // آخرین ابزار پولی
                }
                .padding(16)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("ابزارها")
        }
        .task { await t.loadInfo() }
        .sheet(item: $exportItem) { DocumentExporter(url: $0.url) }
        .fileImporter(isPresented: $importing, allowedContentTypes: audioTypes) { res in
            guard case .success(let url) = res else { return }
            if let e = t.importFile(url) { m.toast(e) }
        }
        .fileImporter(isPresented: $ocrImporting, allowedContentTypes: [.pdf, .image]) { res in
            guard case .success(let url) = res else { return }
            if let e = t.loadOcr(url: url) { m.toast(e) }
        }
        .fileImporter(isPresented: $pdfImporting, allowedContentTypes: [.pdf]) { res in
            guard case .success(let url) = res else { return }
            if let e = t.loadPdf(url: url) { m.toast(e) }
        }
        .onChange(of: editPhoto) { item in
            guard let item else { return }
            Task {
                if let d = try? await item.loadTransferable(type: Data.self), let jpg = ImageTools.normalizedJPEG(d) { t.editData = jpg; t.editName = "عکس"; t.imgResult = nil; t.imgImage = nil; t.imgError = nil } else { m.toast("خواندن عکس ممکن نشد.") }
                editPhoto = nil
            }
        }
        .fullScreenCover(isPresented: $editScanning) {
            DocumentScanner(onFinish: { pages in
                editScanning = false
                guard let first = pages.first, let jpg = ImageTools.normalizedJPEG(first) else { return }
                t.editData = jpg; t.editName = "اسکن"; t.imgResult = nil; t.imgImage = nil; t.imgError = nil
            }, onCancel: { editScanning = false })
            .ignoresSafeArea()
        }
        .onChange(of: ocrPhoto) { item in
            guard let item else { return }
            Task {
                if let d = try? await item.loadTransferable(type: Data.self) { t.loadOcr(imageData: d, name: "عکس") } else { m.toast("خواندن عکس ممکن نشد.") }
                ocrPhoto = nil
            }
        }
        .fullScreenCover(isPresented: $ocrScanning) {
            DocumentScanner(onFinish: { pages in
                ocrScanning = false
                guard let first = pages.first, let jpg = ImageTools.normalizedJPEG(first) else { return }
                t.setOcr(jpg, name: "اسکن", mime: "image/jpeg")
                if pages.count > 1 { m.toast("فقط صفحه‌ی اول خوانده می‌شود؛ برای چند صفحه، PDF بده یا چند بار بگیر.") }
            }, onCancel: { ocrScanning = false })
            .ignoresSafeArea()
        }
        .onDisappear { if t.recorder.recording { t.stopRecording() }; t.stopPlayer() } // ضبط ناتمام با خروج از تب ادامه نمی‌دهد
    }

    private var toolCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "waveform").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("صدا به متن").font(.headline)
                    Text("هر ۲ پردازش = ۱ اعتبار؛ ناموفق حساب نمی‌شود").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("stt") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("stt") { t.open.remove("stt") } else { t.open.insert("stt") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("stt") {
            if t.info == nil, let e = t.loadError {
                Text(e).font(.subheadline).foregroundColor(.red)
                Button("تلاش دوباره") { Task { await t.loadInfo() } }.buttonStyle(SoftButtonStyle())
            } else if let info = t.info {
                if !info.enabled {
                    Text("این ابزار فعلاً فعال نیست.").foregroundColor(.red)
                } else {
                    content(info)
                }
            } else {
                ProgressView().frame(maxWidth: .infinity)
            }
            }
        }
        .card()
    }

    @ViewBuilder
    private func content(_ info: Api.ToolsInfo) -> some View {
        Text(info.unlimited ? "💳 اعتبار شما نامحدود است."
             : "💳 اعتبار: \(Fa.digits(String(info.credits)))")
            .font(.subheadline).foregroundColor(.secondary)

        Text("نوع کار").font(.subheadline.weight(.semibold))
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) { ForEach(kinds, id: \.0) { k in Chip(text: k.1, selected: t.kind == k.0) { if !t.busy { t.kind = k.0 } } } }
        }
        Text("زبان صدا").font(.subheadline.weight(.semibold))
        HStack(spacing: 8) { ForEach(langs, id: \.0) { l in Chip(text: l.1, selected: t.lang == l.0) { if !t.busy { t.lang = l.0 } } } }

        Text("تنظیمات خروجی").font(.subheadline.weight(.semibold))
        let meeting = t.kind == "meeting"
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                Chip(text: "⏱ زمان‌بندی", selected: t.ts ?? meeting) { if !t.busy { t.ts = !(t.ts ?? meeting) } }
                Chip(text: "👥 تفکیک گوینده", selected: meeting || t.spk) { if !t.busy && !meeting { t.spk.toggle() } }
                Chip(text: "🧠 خلاصه‌ی هوشمند", selected: t.sum) { if !t.busy { t.sum.toggle() } }
            }
        }
        Text("خلاصه شامل نکات کلیدی، تصمیم‌ها و اقدام‌هاست و هزینه‌ی جدا ندارد. در «جلسه» تفکیک گوینده همیشه روشن است.").font(.caption).foregroundColor(.secondary)
        TextField("واژگان تخصصی (اختیاری): نام‌ها، برندها، اصطلاح‌ها؛ با کاما", text: $t.terms)
            .textFieldStyle(.roundedBorder).disabled(t.busy)

        Text("صدا").font(.subheadline.weight(.semibold))
        HStack(spacing: 10) {
            Button {
                Task { await t.toggleRecord { m.toast($0) } }
            } label: {
                Label(t.recorder.recording ? "پایان ضبط (\(clock(t.recorder.seconds)))" : "ضبط ویس", systemImage: t.recorder.recording ? "stop.circle.fill" : "mic.fill")
            }
            .buttonStyle(SoftButtonStyle()).disabled(t.busy)
            Button { importing = true } label: { Label("انتخاب فایل", systemImage: "doc.badge.plus") }
                .buttonStyle(SoftButtonStyle()).disabled(t.busy || t.recorder.recording)
        }
        Text(t.recorder.recording ? "● در حال ضبط…"
             : (t.audio.map { "\(t.audioName) · \(Fa.digits(String(format: "%.1f", Double($0.count) / 1_048_576))) مگابایت" }
                ?? "ویس بگیر یا فایل صوتی انتخاب کن (حداکثر \(Fa.digits(String(t.maxBytes / 1_048_576))) مگابایت)"))
            .font(.caption).foregroundColor(t.recorder.recording ? .red : .secondary)

        Button {
            t.run { await m.refreshMe() }
        } label: {
            if t.busy { ProgressView().tint(.white) } else { Text("تبدیل به متن — ۱/۲ اعتبار") }
        }
        .buttonStyle(PrimaryButtonStyle())
        .disabled(t.audio == nil || t.busy || t.recorder.recording)
        if t.busy {
            Text("در حال تبدیل… فایل‌های بلند چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary)
        }
        if let e = t.error {
            Text(e).font(.subheadline).foregroundColor(.red)
            if t.noCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
        }
    }

    private func resultCard(_ r: Api.SttResult) -> some View {
        let showSum = !r.summary.isEmpty && t.showSummary
        let cur = showSum ? r.summary : r.text
        return VStack(alignment: .leading, spacing: 10) {
            Text("✅ آماده است" + metaText(r)).font(.headline)
            if !r.summary.isEmpty {
                HStack(spacing: 8) {
                    Chip(text: "📝 متن کامل", selected: !showSum) { t.showSummary = false }
                    Chip(text: "🧠 خلاصه", selected: showSum) { t.showSummary = true }
                }
            }
            Text(cur).textSelection(.enabled).font(.body)
            HStack(spacing: 10) {
                Button { UIPasteboard.general.string = cur; m.toast("کپی شد") } label: { Label("کپی", systemImage: "doc.on.doc") }
                    .buttonStyle(SoftButtonStyle())
                ShareLink(item: cur) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }
                    .buttonStyle(SoftButtonStyle())
            }
            if !r.segments.isEmpty {
HStack(spacing: 10) {
                    Button { saveText(srt(r.segments), name: "subtitle.srt") } label: { Label("ذخیره‌ی SRT در Files", systemImage: "folder.badge.plus") }
                        .buttonStyle(SoftButtonStyle())
                    ShareLink(item: srt(r.segments)) { Label("🎬 اشتراک‌گذاری SRT", systemImage: "captions.bubble") }
                        .buttonStyle(SoftButtonStyle())
                }
            }
            if !r.note.isEmpty { Text(r.note).font(.caption).foregroundColor(.secondary) }
        }
        .card()
    }

    private func srtStamp(_ x: Double) -> String {
        let ms = Int((x * 1000).rounded()), h = ms / 3_600_000, mi = (ms % 3_600_000) / 60_000, s = (ms % 60_000) / 1000
        return String(format: "%02d:%02d:%02d,%03d", h, mi, s, ms % 1000)
    }
    private func srt(_ segs: [Api.Seg]) -> String {
        segs.enumerated().map { "\($0.offset + 1)\n\(srtStamp($0.element.s)) --> \(srtStamp(max($0.element.e, $0.element.s + 0.5)))\n\($0.element.t)\n" }.joined(separator: "\n")
    }

    private let imgStyles = [("auto", "خودکار"), ("photo", "عکس واقع‌گرایانه"), ("illustration", "تصویرسازی"), ("anime", "انیمه و کارتونی"), ("watercolor", "آبرنگ و نقاشی"),
                            ("render3d", "سه‌بعدی"), ("flat", "مینیمال و فلت"), ("slide", "تصویر ارائه")]
    private let imgAspects = [("1:1", "مربع"), ("16:9", "افقی ۱۶:۹"), ("9:16", "عمودی ۹:۱۶"), ("4:3", "افقی ۴:۳"), ("3:4", "عمودی ۳:۴")]

    private var imgCard: some View {
        let max = t.info?.imgMax ?? 600
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "photo.artframe").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("تولید عکس با هوش مصنوعی").font(.headline)
                    Text("تصویر دلخواهت را فارسی یا انگلیسی توصیف کن.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("img") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("img") { t.open.remove("img") } else { t.open.insert("img") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("img") {
            let info = t.info
            let modes: [(String, String)] = [("gen", "🎨 ساخت عکس")] + (info?.imgEdit == true ? [("edit", "🖌 ویرایش عکس")] : []) + (info?.imgPoster == true ? [("poster", "📣 پوستر با متن فارسی")] : [])
            if modes.count > 1 {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) { ForEach(modes, id: \.0) { x in Chip(text: x.1, selected: t.imgMode == x.0) { if !t.imgBusy { t.imgMode = x.0; t.imgResult = nil; t.imgImage = nil; t.imgError = nil } } } }
                }
            }
            if t.imgMode == "edit", let info {
                Text("عکس اصلی").font(.subheadline.weight(.semibold))
                HStack(spacing: 10) {
                    if DocumentScanner.supported { Button { editScanning = true } label: { Label("دوربین", systemImage: "camera.fill") }.buttonStyle(SoftButtonStyle()).disabled(t.imgBusy) }
                    PhotosPicker(selection: $editPhoto, matching: .images) { Label("گالری", systemImage: "photo") }.buttonStyle(SoftButtonStyle()).disabled(t.imgBusy)
                }
                Text(t.editData.map { "\(t.editName) · \(Fa.digits(String(format: "%.1f", Double($0.count) / 1_048_576))) مگابایت" } ?? "عکس محصول، اتاق خالی یا هر عکس دیگر (خودکار کوچک می‌شود)").font(.caption).foregroundColor(.secondary)
                Text("تغییر").font(.subheadline.weight(.semibold))
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) { ForEach(info.editPresets, id: \.id) { p in Chip(text: p.title, selected: t.editPreset == p.id) { if !t.imgBusy { t.editPreset = p.id } } } }
                }
                if t.editPreset == "custom" {
                    TextField("دستور ویرایش؛ مثلاً: پس‌زمینه را به یک کافه تغییر بده", text: $t.editPrompt).textFieldStyle(.roundedBorder).disabled(t.imgBusy)
                }
                Text("تغییر چهره و بدن افراد، ساخت محتوای گمراه‌کننده از افراد واقعی و حذف واترمارک انجام نمی‌شود.").font(.caption).foregroundColor(.secondary)
            } else if t.imgMode == "poster", let info {
                let tp = info.posters.first(where: { $0.id == t.posterTpl }) ?? info.posters.first
                Text("قالب").font(.subheadline.weight(.semibold))
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) { ForEach(info.posters, id: \.id) { p in Chip(text: p.title, selected: (tp?.id ?? "") == p.id) { if !t.imgBusy { t.posterTpl = p.id; t.posterValues = [:] } } } }
                }
                if let tp {
                    ForEach(tp.fields, id: \.key) { f in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(f.label).font(.caption).foregroundColor(.secondary)
                            TextField(f.def, text: Binding(get: { t.posterValues[f.key] ?? f.def }, set: { t.posterValues[f.key] = String($0.prefix(info.posterTextMax)) })).textFieldStyle(.roundedBorder).disabled(t.imgBusy)
                        }
                    }
                    TextField("توضیح اضافه برای پس‌زمینه (اختیاری): رنگ‌ها آبی و طلایی باشد", text: $t.posterExtra).textFieldStyle(.roundedBorder).disabled(t.imgBusy)
                    Text("پس‌زمینه با هوش مصنوعی (بدون متن) ساخته می‌شود و متن فارسی با فونت وزیرمتن درست روی آن می‌نشیند؛ اندازه‌ی خروجی \(Fa.digits(String(tp.w)))×\(Fa.digits(String(tp.h))).").font(.caption).foregroundColor(.secondary)
                }
            } else {
            TextEditor(text: Binding(get: { t.imgPrompt }, set: { t.imgPrompt = String($0.prefix(max)) }))
                .frame(minHeight: 100).padding(6)
                .background(RoundedRectangle(cornerRadius: 10).stroke(Color.secondary.opacity(0.35)))
                .disabled(t.imgBusy)
            Text("\(Fa.digits(String(t.imgPrompt.count))) / \(Fa.digits(String(max)))").font(.caption).foregroundColor(.secondary)
            Text("سبک").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) { ForEach(imgStyles, id: \.0) { s in Chip(text: s.1, selected: t.imgOpts.style == s.0) { if !t.imgBusy { t.imgOpts.style = s.0 } } } }
            }
            Text("نسبت تصویر").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(imgAspects, id: \.0) { a in Chip(text: a.1, selected: t.imgOpts.aspect == a.0) { if !t.imgBusy { t.imgOpts.aspect = a.0 } } }
                    Chip(text: "🧠 بهبود خودکار توضیح", selected: t.imgOpts.enhance) { if !t.imgBusy { t.imgOpts.enhance.toggle() } }
                }
            }
            Text("توضیح فارسی به پرامپت انگلیسی دقیق‌تر تبدیل می‌شود. نوشتن متن فارسی داخل عکس قابل‌اعتماد نیست؛ نسبت تصویر بسته به مدل فعال ممکن است تقریبی باشد.").font(.caption).foregroundColor(.secondary)
            }
            Button {
                t.runImg { await m.refreshMe() }
            } label: {
                if t.imgBusy { ProgressView().tint(.white) } else { Text(t.imgMode == "edit" ? "ویرایش عکس — ۱/۲ اعتبار" : t.imgMode == "poster" ? "ساخت پوستر — ۱/۲ اعتبار" : "ساخت عکس — ۱/۲ اعتبار") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(t.imgBusy || (t.imgMode == "gen" && t.imgPrompt.trimmingCharacters(in: .whitespacesAndNewlines).count < 3) || (t.imgMode == "edit" && (t.editData == nil || (t.editPreset == "custom" && t.editPrompt.trimmingCharacters(in: .whitespacesAndNewlines).count < 3))) || (t.imgMode == "poster" && t.info?.posters.isEmpty != false))
            if t.imgBusy { Text("در حال ساخت عکس… معمولاً چند ثانیه تا یک دقیقه؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
            if let e = t.imgError {
                Text(e).font(.subheadline).foregroundColor(.red)
                if t.imgNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
            }
            if let r = t.imgResult {
                Text("✅ عکس آماده است").font(.headline)
                if let ui = t.imgImage { Image(uiImage: ui).resizable().scaledToFit().cornerRadius(12) }
                HStack(spacing: 10) {
                    if let u = t.imgFile { ShareLink(item: u) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle()) }
                    Button {
                        if let ui = t.imgImage { UIImageWriteToSavedPhotosAlbum(ui, nil, nil, nil); m.toast("در گالری ذخیره شد") }
                    } label: { Label("ذخیره در گالری", systemImage: "photo.badge.plus") }.buttonStyle(SoftButtonStyle())
                }
                Button { UIPasteboard.general.string = r.prompt; m.toast("پرامپت کپی شد") } label: { Label("کپی پرامپت نهایی", systemImage: "doc.on.doc") }.buttonStyle(SoftButtonStyle())
                if !r.note.isEmpty { Text(r.note).font(.caption).foregroundColor(.secondary) }
            }
            }
        }
        .card()
    }

    private let ocrModes = [("text", "عکس/PDF به متن"), ("notes", "جزوه و کتاب"), ("handwriting", "دست‌نوشته"), ("table", "جدول به اکسل")]
    private let digitModes = [("keep", "ارقام: مثل اصل"), ("fa", "ارقام فارسی ۱۲۳"), ("en", "ارقام لاتین 123")]

    private var ocrCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "text.viewfinder").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("عکس و PDF اسکن به متن (OCR)").font(.headline)
                    Text("عکس، جزوه، دست‌نوشته و PDF اسکن را به متن تبدیل کن؛ عکس جدول را به اکسل بگیر.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("ocr") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("ocr") { t.open.remove("ocr") } else { t.open.insert("ocr") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("ocr") {
            Text("نوع کار").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) { ForEach(ocrModes, id: \.0) { x in Chip(text: x.1, selected: t.ocrMode == x.0) { if !t.ocrBusy { t.ocrMode = x.0; t.ocrResult = nil; t.ocrError = nil } } } }
            }
            Text("تنظیمات خروجی").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(digitModes, id: \.0) { x in Chip(text: x.1, selected: t.ocrOpts.digits == x.0) { if !t.ocrBusy { t.ocrOpts.digits = x.0 } } }
                    if t.ocrMode == "table" { Chip(text: "عدد اکسل", selected: t.ocrOpts.numbers) { if !t.ocrBusy { t.ocrOpts.numbers.toggle() } } }
                    else { Chip(text: "یکپارچه‌سازی خط‌ها", selected: t.ocrOpts.reflow) { if !t.ocrBusy { t.ocrOpts.reflow.toggle() } } }
                }
            }
            Text(t.ocrMode == "table" ? "«عدد اکسل»: سلول‌های عددی عدد واقعی می‌شوند؛ کد و شماره‌ی با صفر اول و ارقام فارسیِ خواسته‌شده متن می‌مانند. فایل اکسل راست‌به‌چپ است."
                 : t.ocrMode == "handwriting" ? "کلمه‌ی ناخوانا به‌جای حدس، با [؟] مشخص می‌شود؛ متن را یک‌بار با عکس تطبیق بده."
                 : "«یکپارچه‌سازی خط‌ها» خط‌های شکسته‌ی یک پاراگراف را به هم می‌چسباند؛ سرفصل و فهرست جدا می‌ماند.")
                .font(.caption).foregroundColor(.secondary)

            HStack(spacing: 10) {
                if DocumentScanner.supported { Button { ocrScanning = true } label: { Label("دوربین", systemImage: "camera.fill") }.buttonStyle(SoftButtonStyle()).disabled(t.ocrBusy) }
                PhotosPicker(selection: $ocrPhoto, matching: .images) { Label("گالری", systemImage: "photo") }.buttonStyle(SoftButtonStyle()).disabled(t.ocrBusy)
                Button { ocrImporting = true } label: { Label("PDF/فایل", systemImage: "doc") }.buttonStyle(SoftButtonStyle()).disabled(t.ocrBusy)
            }
            Text(t.ocrData.map { "\(t.ocrName) · \(Fa.digits(String(format: "%.1f", Double($0.count) / 1_048_576))) مگابایت" } ?? "عکس (خودکار کوچک می‌شود) یا PDF اسکن (تا \(Fa.digits(String(t.maxBytes / 1_048_576))) مگابایت)")
                .font(.caption).foregroundColor(.secondary)

            Button {
                t.runOcr { await m.refreshMe() }
            } label: {
                if t.ocrBusy { ProgressView().tint(.white) } else { Text(t.ocrMode == "table" ? "تبدیل به اکسل — ۱/۲ اعتبار" : "تبدیل به متن — ۱/۲ اعتبار") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(t.ocrData == nil || t.ocrBusy)
            if t.ocrBusy { Text("در حال خواندن… PDFهای چندصفحه‌ای چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
            if let e = t.ocrError {
                Text(e).font(.subheadline).foregroundColor(.red)
                if t.ocrNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
            }
            if let r = t.ocrResult {
                Text("✅ آماده است" + (r.pages > 1 ? " (\(Fa.digits(String(r.pages))) صفحه)" : "")).font(.headline)
                if t.ocrResultMode == "table", !r.headers.isEmpty {
                    Text("\(Fa.digits(String(r.count))) سطر، \(Fa.digits(String(r.headers.count))) ستون").font(.caption).foregroundColor(.secondary)
                    ScrollView(.horizontal) {
                        VStack(alignment: .leading, spacing: 4) {
                            ForEach(Array(([r.headers] + r.rows).enumerated()), id: \.offset) { i, row in
                                HStack(spacing: 14) { ForEach(Array(row.enumerated()), id: \.offset) { _, c in Text(c).font(i == 0 ? .caption.bold() : .caption).lineLimit(1) } }
                            }
                        }
                    }
                    HStack(spacing: 10) {
                        if let u = t.ocrFile {
                            Button { saveToFiles(u) } label: { Label("ذخیره‌ی اکسل در Files", systemImage: "folder.badge.plus") }.buttonStyle(SoftButtonStyle())
                            ShareLink(item: u) { Label("اشتراک‌گذاری اکسل", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                        }
                        Button { UIPasteboard.general.string = r.text.split(separator: "\n", omittingEmptySubsequences: false).map { $0.replacingOccurrences(of: " | ", with: "\t") }.joined(separator: "\n"); m.toast("کپی شد") } label: { Label("کپی جدول", systemImage: "doc.on.doc") }
                            .buttonStyle(SoftButtonStyle())
                    }
                } else {
                    Text(r.text).textSelection(.enabled).font(.body)
                    HStack(spacing: 10) {
                        Button { UIPasteboard.general.string = r.text; m.toast("کپی شد") } label: { Label("کپی", systemImage: "doc.on.doc") }.buttonStyle(SoftButtonStyle())
                        ShareLink(item: r.text) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                    }
                }
                if !r.note.isEmpty { Text(r.note).font(.caption).foregroundColor(.secondary) }
            }
            }
        }
        .card()
    }

    private func searchText(_ r: Api.SearchResult, _ sources: [Api.SearchSource]) -> String {
        var out = "پرسش: \(r.question)\n\n\(r.answer)"
        if !sources.isEmpty {
            let list: [String] = sources.map { "\($0.title)\n\($0.url)" }
            out += "\n\nمنابع:\n" + list.joined(separator: "\n")
        }
        return out
    }

    private func searchImages(_ images: [Api.SearchImage]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(images.indices, id: \.self) { i in
                    if let src = URL(string: images[i].thumb), src.scheme == "https", let page = URL(string: images[i].page), page.scheme == "https" {
                        Link(destination: page) {
                            AsyncImage(url: src) { phase in
                                if let img = phase.image { img.resizable().scaledToFill() } else { Color.secondary.opacity(0.15) }
                            }
                            .frame(width: 112, height: 112)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                        .accessibilityLabel(images[i].title)
                    }
                }
            }
        }
    }

    private var searchCard: some View {
        let max = t.info?.searchMax ?? 400
        let live = !t.searchTurns.isEmpty
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("موتور جستجوی هوشمند").font(.headline)
                    Text("بپرس؛ وب جستجو می‌شود و پاسخ فارسی با منابع می‌آید.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("search") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("search") { t.open.remove("search") } else { t.open.insert("search") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("search") {
            ForEach(t.searchTurns) { r in
                let sources = r.sources.filter { $0.url.range(of: "^https?://", options: [.regularExpression, .caseInsensitive]) != nil && URL(string: $0.url) != nil }
                let full = searchText(r, sources)
                VStack(alignment: .leading, spacing: 8) {
                    Text("❓ \(r.question)").font(.subheadline.weight(.semibold))
                    Text(r.answer).textSelection(.enabled).font(.body)
                    if !r.images.isEmpty { searchImages(r.images) }
                    if !sources.isEmpty {
                        Text("🔗 منابع").font(.subheadline.weight(.semibold))
                        ForEach(sources.indices, id: \.self) { i in
                            Link("\(Fa.digits(String(i + 1))). \(sources[i].title.isEmpty ? sources[i].domain : sources[i].title) — \(sources[i].domain)", destination: URL(string: sources[i].url)!)
                                .font(.caption)
                        }
                    }
                    HStack(spacing: 10) {
                        Button { UIPasteboard.general.string = full; m.toast("کپی شد") } label: { Label("کپی", systemImage: "doc.on.doc") }.buttonStyle(SoftButtonStyle())
                        ShareLink(item: full) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                    }
                }
            }
            TextField(live ? "در ادامه‌ی همین گفتگو بپرس…" : "هر چه می‌خواهی بپرس…", text: Binding(get: { t.searchQ }, set: { t.searchQ = String($0.prefix(max)) }), axis: .vertical)
                .lineLimit(2...6).textFieldStyle(.roundedBorder).disabled(t.searchBusy)
            Text("\(Fa.digits(String(t.searchQ.count))) / \(Fa.digits(String(max))) · هر پرسش یک پردازش است. پاسخ را هوش مصنوعی از منابع وب می‌نویسد؛ نکته‌های مهم را از خود منبع بررسی کن.").font(.caption).foregroundColor(.secondary)
            Button {
                t.runSearch { await m.refreshMe() }
            } label: {
                if t.searchBusy { ProgressView().tint(.white) } else { Text("جستجو — ۱/۲ اعتبار") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(t.searchQ.trimmingCharacters(in: .whitespacesAndNewlines).count < 2 || t.searchBusy)
            if live { Button { t.searchTurns = []; t.searchQ = ""; t.searchError = nil } label: { Label("گفتگوی تازه", systemImage: "plus.bubble") }.buttonStyle(SoftButtonStyle()).disabled(t.searchBusy) }
            if t.searchBusy { Text("در حال جستجو در وب… تا یک دقیقه؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
            if let e = t.searchError {
                Text(e).font(.subheadline).foregroundColor(.red)
                if t.searchNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
            }
            }
        }
        .card()
    }

    private func gimgChips(_ title: String, _ list: [(String, String)], _ selected: String, _ pick: @escaping (String) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(list, id: \.0) { x in Chip(text: x.1, selected: selected == x.0) { if !t.gimgBusy { pick(x.0) } } }
                }
            }
        }
    }

    private var gammaImgCard: some View {
        let max = t.info?.gimgMax ?? 2000
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "paintbrush.pointed").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("تصویرساز گاما").font(.headline)
                    Text("تصویر، اینفوگرافیک، پوستر یا لوگو با Gamma بساز.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("gammaimg") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("gammaimg") { t.open.remove("gammaimg") } else { t.open.insert("gammaimg") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("gammaimg") {
                gimgChips("نوع طرح", t.info?.gimgKinds ?? [], t.gimgKind) { t.gimgKind = $0 }
                gimgChips("سبک", t.info?.gimgStyles ?? [], t.gimgStyle) { t.gimgStyle = $0 }
                gimgChips("اندازه", t.info?.gimgSizes ?? [], t.gimgSize) { t.gimgSize = $0 }
                TextField("چه تصویری می‌خواهی؟", text: Binding(get: { t.gimgPrompt }, set: { t.gimgPrompt = String($0.prefix(max)) }), axis: .vertical)
                    .lineLimit(2...6).textFieldStyle(.roundedBorder).disabled(t.gimgBusy)
                Text("\(t.info?.gimgNote ?? "")؛ متن فارسیِ داخل تصویر ممکن است غلط نوشته شود.").font(.caption).foregroundColor(.secondary)
                Button {
                    t.runGammaImg { await m.refreshMe() }
                } label: {
                    if t.gimgBusy { ProgressView().tint(.white) } else { Text("ساخت تصویر — ۱ اعتبار") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(t.gimgPrompt.trimmingCharacters(in: .whitespacesAndNewlines).count < 3 || t.gimgBusy)
                if let e = t.gimgError {
                    Text(e).font(.subheadline).foregroundColor(.red)
                    if t.gimgNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
                }
                if t.gimgResult != nil {
                    Text("✅ تصویر آماده است").font(.headline)
                    if let ui = t.gimgImage { Image(uiImage: ui).resizable().scaledToFit().cornerRadius(12) }
                    HStack(spacing: 10) {
                        if let u = t.gimgFile { ShareLink(item: u) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle()) }
                        Button {
                            if let ui = t.gimgImage { UIImageWriteToSavedPhotosAlbum(ui, nil, nil, nil); m.toast("در گالری ذخیره شد") }
                        } label: { Label("ذخیره در گالری", systemImage: "photo.badge.plus") }.buttonStyle(SoftButtonStyle())
                    }
                }
            }
        }
        .card()
    }

    private var gammaCard: some View {
        let max = t.info?.gammaMax ?? 3000
        let free = t.info?.gammaFreePages ?? 3
        let top = t.info?.gammaMaxPages ?? 10
        let hasPlan = t.info?.gammaHasPlan ?? false
        let locked = t.gammaPages > free && !hasPlan
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "rectangle.on.rectangle.angled").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("پاورپوینت گاما").font(.headline)
                    Text("موضوع را بنویس تا Gamma یک ارائه‌ی طراحی‌شده (PPTX) بسازد.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("gamma") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("gamma") { t.open.remove("gamma") } else { t.open.insert("gamma") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("gamma") {
                TextField("موضوع ارائه؛ مثلاً: انرژی خورشیدی در ایران", text: Binding(get: { t.gammaTopic }, set: { t.gammaTopic = String($0.prefix(max)) }), axis: .vertical)
                    .lineLimit(2...6).textFieldStyle(.roundedBorder).disabled(t.gammaBusy)
                Text("تعداد صفحه").font(.subheadline.weight(.semibold))
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(1...Swift.max(1, top), id: \.self) { n in
                            Chip(text: (n > free && !hasPlan ? "🔒 " : "") + Fa.digits(String(n)), selected: t.gammaPages == n) { if !t.gammaBusy { t.gammaPages = n } }
                        }
                    }
                }
                Text("زبان").font(.subheadline.weight(.semibold))
                HStack(spacing: 8) {
                    Chip(text: "فارسی", selected: t.gammaLang == "fa") { if !t.gammaBusy { t.gammaLang = "fa" } }
                    Chip(text: "English", selected: t.gammaLang == "en") { if !t.gammaBusy { t.gammaLang = "en" } }
                }
                Text("موتور").font(.subheadline.weight(.semibold))
                HStack(spacing: 8) {
                    Chip(text: "Classic", selected: t.gammaEngine == "classic") { if !t.gammaBusy { t.gammaEngine = "classic" } }
                    Chip(text: "Gamma 5", selected: t.gammaEngine == "g5") { if !t.gammaBusy { t.gammaEngine = "g5" } }
                }
                if t.gammaEngine == "g5" { Text("Gamma 5: هر ساخت ۱ اعتبار؛ ممکن است تا ۲۰ دقیقه طول بکشد.").font(.caption).foregroundColor(.secondary) }
                Text("تمپلیت").font(.subheadline.weight(.semibold))
                HStack(spacing: 8) {
                    Chip(text: "خودکار", selected: !t.gammaManual) { if !t.gammaBusy { t.gammaManual = false } }
                    Chip(text: "دستی", selected: t.gammaManual) { if !t.gammaBusy { t.gammaManual = true; t.loadGammaThemes() } }
                }
                if t.gammaManual {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(t.gammaThemes, id: \.id) { th in
                                Chip(text: th.name, selected: t.gammaTheme == th.id) { if !t.gammaBusy { t.gammaTheme = th.id } }
                            }
                        }
                    }
                }
                if let note = t.info?.gammaNote, !note.isEmpty { Text(note).font(.caption).foregroundColor(.secondary) }
                if locked {
                    Button { m.selectedTab = 3 } label: { Text("خرید پلن برای \(Fa.digits(String(t.gammaPages))) صفحه") }
                        .buttonStyle(PrimaryButtonStyle())
                } else {
                    Button {
                        t.runGamma { await m.refreshMe() }
                    } label: {
                        if t.gammaBusy { ProgressView().tint(.white) } else { Text(t.gammaPages > free || t.gammaEngine == "g5" ? "ساخت پاورپوینت — ۱ اعتبار" : "ساخت پاورپوینت — ۱/۲ اعتبار") }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(t.gammaTopic.trimmingCharacters(in: .whitespacesAndNewlines).count < 3 || t.gammaBusy)
                }
                if t.gammaBusy { Text("در حال ساخت… چند دقیقه طول می‌کشد؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
                if let e = t.gammaError {
                    Text(e).font(.subheadline).foregroundColor(.red)
                    if t.gammaNeedAccount { Button("رفتن به حساب برای خرید پلن یا اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
                }
                if let r = t.gammaResult, let u = t.gammaFile {
                    Text("✅ «\(r.title)» آماده است").font(.headline)
                    HStack(spacing: 10) {
                        ShareLink(item: u) { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                        Button { saveToFiles(u) } label: { Label("ذخیره در Files", systemImage: "folder.badge.plus") }.buttonStyle(SoftButtonStyle())
                    }
                }
            }
        }
        .card()
    }

    private var pdfCard: some View {
        let max = t.info?.pdfMax ?? 500
        let live = !t.pdfTurns.isEmpty
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "doc.text.magnifyingglass").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("چت با PDF").font(.headline)
                    Text("PDF را بفرست و از آن بپرس؛ پاسخ با شماره‌ی صفحه‌های مرتبط می‌آید.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("pdf") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("pdf") { t.open.remove("pdf") } else { t.open.insert("pdf") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("pdf") {
            if !live {
                Button { pdfImporting = true } label: { Label("انتخاب PDF", systemImage: "doc") }.buttonStyle(SoftButtonStyle()).disabled(t.pdfBusy)
                Text(t.pdfData.map { "\(t.pdfName) · \(Fa.digits(String(format: "%.1f", Double($0.count) / 1_048_576))) مگابایت" } ?? "PDF با لایه‌ی متن، تا \(Fa.digits(String(t.maxBytes / 1_048_576))) مگابایت و \(Fa.digits(String(t.info?.pdfMaxPages ?? 400))) صفحه (PDF اسکن را اول با OCR به متن تبدیل کن)")
                    .font(.caption).foregroundColor(.secondary)
                TextField("یا لینک مستقیم PDF (https://…)", text: Binding(get: { t.pdfUrl }, set: { t.pdfUrl = $0.trimmingCharacters(in: .whitespaces) }))
                    .textFieldStyle(.roundedBorder).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().disabled(t.pdfBusy)
            } else {
                Text("📄 \(t.pdfName.isEmpty ? "PDF" : t.pdfName) — روی سرویس آماده است؛ تا یک ساعت هر چند پرسش که خواستی بپرس (بدون آپلود دوباره).").font(.caption).foregroundColor(.secondary)
                ForEach(t.pdfTurns) { r in
                    VStack(alignment: .leading, spacing: 8) {
                        Text("❓ \(r.question)").font(.subheadline.weight(.semibold))
                        Text(r.answer).textSelection(.enabled).font(.body)
                        if !r.pages.isEmpty { Text("📑 صفحه‌های مرتبط: " + r.pages.prefix(12).map { Fa.digits(String($0)) }.joined(separator: "، ")).font(.caption).foregroundColor(.secondary) }
                        HStack(spacing: 10) {
                            Button { UIPasteboard.general.string = r.answer; m.toast("کپی شد") } label: { Label("کپی", systemImage: "doc.on.doc") }.buttonStyle(SoftButtonStyle())
                            ShareLink(item: "پرسش: \(r.question)\n\n\(r.answer)") { Label("اشتراک‌گذاری", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                        }
                    }
                }
            }
            if let presets = t.info?.pdfPresets, !presets.isEmpty {
                Text(live ? "یک لمس، یک پرسش" : "پرسش آماده").font(.subheadline.weight(.semibold))
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(presets.indices, id: \.self) { i in
                            Button(presets[i].title) {
                                t.pdfQ = String(presets[i].prompt.prefix(max))
                                if live { t.runPdf(follow: true) { await m.refreshMe() } }
                            }.buttonStyle(SoftButtonStyle()).disabled(t.pdfBusy)
                        }
                    }
                }
            }
            if live && t.pdfTurns.count > 1 {
                ShareLink(item: (t.pdfName.isEmpty ? "" : "PDF: \(t.pdfName)\n\n") + t.pdfTurns.enumerated().map { "\($0.offset + 1)) پرسش: \($0.element.question)\n\n\($0.element.answer)" + ($0.element.pages.isEmpty ? "" : "\n\nصفحه‌های مرتبط: " + $0.element.pages.map { Fa.digits(String($0)) }.joined(separator: "، ")) }.joined(separator: "\n\n----------------------------------------\n\n")) {
                    Label("ذخیره / اشتراک کل گفتگو", systemImage: "square.and.arrow.up")
                }.buttonStyle(SoftButtonStyle())
            }
            TextField(live ? "پرسش بعدی درباره‌ی همین PDF…" : "پرسش (خالی = خلاصه و نکات کلیدی سند)", text: Binding(get: { t.pdfQ }, set: { t.pdfQ = String($0.prefix(max)) }), axis: .vertical)
                .lineLimit(2...6).textFieldStyle(.roundedBorder).disabled(t.pdfBusy)
            Text("\(Fa.digits(String(t.pdfQ.count))) / \(Fa.digits(String(max))) · هر پرسش یک پردازش است؛ PDF یک ساعت روی سرویس می‌ماند و بعد خودکار پاک می‌شود.").font(.caption).foregroundColor(.secondary)
            Button {
                t.runPdf(follow: live) { await m.refreshMe() }
            } label: {
                if t.pdfBusy { ProgressView().tint(.white) } else { Text("بپرس — ۱/۲ اعتبار") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled((live ? t.pdfQ.trimmingCharacters(in: .whitespacesAndNewlines).count < 2 : (t.pdfData == nil && t.pdfUrl.range(of: "^https?://\\S+$", options: [.regularExpression, .caseInsensitive]) == nil)) || t.pdfBusy)
            if live { Button { t.endPdf() } label: { Label("پایان و پاک‌کردن PDF", systemImage: "trash") }.buttonStyle(SoftButtonStyle()).disabled(t.pdfBusy) }
            if t.pdfBusy { Text(live ? "در حال پاسخ به پرسش…" : "در حال خواندن PDF… PDFهای بزرگ چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
            if let e = t.pdfError {
                Text(e).font(.subheadline).foregroundColor(.red)
                if t.pdfNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
            }
            }
        }
        .card()
    }

    private let voices = [("Kore", "کُره (زن)"), ("Aoede", "آئود (زن)"), ("Zephyr", "زفیر (زن)"), ("Sulafat", "سولافات (زن)"),
                          ("Puck", "پاک (مرد)"), ("Charon", "کارون (مرد)"), ("Orus", "اوروس (مرد)"), ("Achird", "آخرد (مرد)")]
    private let styles = [("natural", "طبیعی و گفتاری"), ("formal", "رسمی و خبری"), ("warm", "گرم و دوستانه"), ("story", "روایی (کتاب صوتی)"), ("energetic", "پرانرژی (تبلیغ)")]
    private let paces = [("slow", "آهسته"), ("normal", "معمولی"), ("fast", "تند")]

    private var ttsCard: some View {
        let max = t.info?.ttsMax ?? 3000
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "speaker.wave.2.fill").font(.title3).foregroundColor(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    Text("متن به صدا").font(.headline)
                    Text("متن فارسی یا انگلیسی را با صدای طبیعی به فایل صوتی تبدیل کن.").font(.caption).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundColor(.secondary).rotationEffect(.degrees(t.open.contains("tts") ? 180 : 0))
            }
            .contentShape(Rectangle()).onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { if t.open.contains("tts") { t.open.remove("tts") } else { t.open.insert("tts") } } }
            .accessibilityAddTraits(.isButton)
            if t.open.contains("tts") {
            TextEditor(text: Binding(get: { t.ttsText }, set: { t.ttsText = String($0.prefix(max)) }))
                .frame(minHeight: 130).padding(6)
                .background(RoundedRectangle(cornerRadius: 10).stroke(Color.secondary.opacity(0.35)))
                .disabled(t.ttsBusy)
            Text("\(Fa.digits(String(t.ttsText.count))) / \(Fa.digits(String(max)))").font(.caption).foregroundColor(.secondary)

            Text("صدا").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) { ForEach(voices, id: \.0) { v in Chip(text: v.1, selected: t.ttsOpts.voice == v.0) { if !t.ttsBusy { t.ttsOpts.voice = v.0 } } } }
            }
            Text("سبک گفتار").font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) { ForEach(styles, id: \.0) { s in Chip(text: s.1, selected: t.ttsOpts.style == s.0) { if !t.ttsBusy { t.ttsOpts.style = s.0 } } } }
            }
            Text("سرعت و زبان").font(.subheadline.weight(.semibold))
            HStack(spacing: 8) {
                ForEach(paces, id: \.0) { p in Chip(text: p.1, selected: t.ttsOpts.pace == p.0) { if !t.ttsBusy { t.ttsOpts.pace = p.0 } } }
                Chip(text: "فارسی", selected: t.ttsOpts.lang == "fa") { if !t.ttsBusy { t.ttsOpts.lang = "fa" } }
                Chip(text: "English", selected: t.ttsOpts.lang == "en") { if !t.ttsBusy { t.ttsOpts.lang = "en" } }
            }

            Button {
                t.runTts { await m.refreshMe() }
            } label: {
                if t.ttsBusy { ProgressView().tint(.white) } else { Text("ساخت صدا — ۱/۲ اعتبار") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(t.ttsText.trimmingCharacters(in: .whitespacesAndNewlines).count < 2 || t.ttsBusy)
            if t.ttsBusy { Text("در حال ساخت صدا… متن‌های بلندتر چند دقیقه طول می‌کشند؛ می‌توانی به تب دیگری بروی.").font(.caption).foregroundColor(.secondary) }
            if let e = t.ttsError {
                Text(e).font(.subheadline).foregroundColor(.red)
                if t.ttsNoCredit { Button("رفتن به حساب برای افزایش اعتبار") { m.selectedTab = 3 }.buttonStyle(SoftButtonStyle()) }
            }
            if let r = t.ttsResult {
                Text("✅ صدا آماده است" + (r.seconds > 0 ? " (\(Fa.digits(String(format: "%d:%02d", r.seconds / 60, r.seconds % 60))))" : "")).font(.headline)
                HStack(spacing: 10) {
                    Button { t.togglePlay() } label: { Label(t.playing ? "توقف" : "پخش", systemImage: t.playing ? "pause.fill" : "play.fill") }
                        .buttonStyle(SoftButtonStyle())
                    if let u = t.ttsFile {
                        Button { saveToFiles(u) } label: { Label("ذخیره در Files", systemImage: "folder.badge.plus") }.buttonStyle(SoftButtonStyle())
                        ShareLink(item: u) { Label("اشتراک‌گذاری فایل", systemImage: "square.and.arrow.up") }.buttonStyle(SoftButtonStyle())
                    }
                }
                if !r.note.isEmpty { Text(r.note).font(.caption).foregroundColor(.secondary) }
            }
            }
        }
        .card()
    }

    private func metaText(_ r: Api.SttResult) -> String {
        var meta: [String] = []
        if r.seconds > 0 { meta.append("\(Fa.digits(String(r.seconds / 60))) دقیقه") }
        if t.resultKind == "meeting" && r.speakers > 0 { meta.append("\(Fa.digits(String(r.speakers))) گوینده") }
        return meta.isEmpty ? "" : " (\(meta.joined(separator: " · ")))"
    }

    private func clock(_ s: Int) -> String { Fa.digits(String(format: "%d:%02d", s / 60, s % 60)) }
}

/// برای `.sheet(item:)`؛ URL به‌تنهایی Identifiable نیست.
struct ToolsExportItem: Identifiable {
    let id = UUID()
    let url: URL
}
