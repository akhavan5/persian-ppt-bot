import Foundation
import UIKit

struct ApiError: Error, LocalizedError {
    var message: String
    var status: Int = 0
    var needPlan = false
    var noCredit = false
    var needMobile = false
    var errorDescription: String? { message }
}

struct Fetched {
    var name: String
    var mime: String
    var data: Data
}

/// ارتباط با API سایت (همان سرویس اپ اندروید). نشست با کوکی `sid` نگه داشته می‌شود.
final class Api {
    static let shared = Api()
    static let base = "https://pptsaz.ir"

    static let noNet = "اتصال برقرار نشد. اینترنت خود را بررسی کنید."
    private static let cookieKey = "pptsaz.cookies.v1"

    private let session: URLSession
    private let ua: String

    private init() {
        let cfg = URLSessionConfiguration.default
        cfg.httpCookieStorage = HTTPCookieStorage.shared
        cfg.httpShouldSetCookies = true
        cfg.httpCookieAcceptPolicy = .always
        cfg.timeoutIntervalForRequest = 120
        cfg.timeoutIntervalForResource = 300
        session = URLSession(configuration: cfg)
        let v = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0.0"
        ua = "PptSazApp/\(v) (ios; iOS \(UIDevice.current.systemVersion))"
        restoreCookies()
    }

    // MARK: کوکی نشست

    /// کوکی نشست را علاوه بر ذخیره‌ی خود سیستم، در UserDefaults هم نگه می‌داریم تا بعد از بستن اپ وارد بمانید.
    func persistCookies() {
        guard let url = URL(string: Api.base) else { return }
        let list = HTTPCookieStorage.shared.cookies(for: url) ?? []
        var saved: [[String: Any]] = []
        for c in list {
            guard let props = c.properties else { continue }
            var d: [String: Any] = [:]
            for (k, v) in props { d[k.rawValue] = v }
            saved.append(d)
        }
        UserDefaults.standard.set(saved, forKey: Api.cookieKey)
    }

    private func restoreCookies() {
        guard let saved = UserDefaults.standard.array(forKey: Api.cookieKey) as? [[String: Any]] else { return }
        for d in saved {
            var props: [HTTPCookiePropertyKey: Any] = [:]
            for (k, v) in d { props[HTTPCookiePropertyKey(rawValue: k)] = v }
            if let c = HTTPCookie(properties: props), (c.expiresDate ?? Date.distantFuture) > Date() {
                HTTPCookieStorage.shared.setCookie(c)
            }
        }
    }

    func clearSession() {
        if let url = URL(string: Api.base) {
            for c in HTTPCookieStorage.shared.cookies(for: url) ?? [] { HTTPCookieStorage.shared.deleteCookie(c) }
        }
        UserDefaults.standard.removeObject(forKey: Api.cookieKey)
    }

    // MARK: درخواست پایه

    private func makeRequest(_ method: String, _ path: String, body: Data? = nil, contentType: String? = nil) throws -> URLRequest {
        guard let url = URL(string: Api.base + path) else { throw ApiError(message: "نشانی نامعتبر است.") }
        var r = URLRequest(url: url)
        r.httpMethod = method
        r.setValue(ua, forHTTPHeaderField: "User-Agent")
        r.setValue("application/json", forHTTPHeaderField: "Accept")
        r.setValue(Api.base, forHTTPHeaderField: "Origin") // سرور برای درخواست‌های غیر GET همین هدر را چک می‌کند (ضد CSRF)
        if let body = body {
            r.httpBody = body
            r.setValue(contentType ?? "application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
        }
        return r
    }

    private func perform(_ req: URLRequest) async throws -> (Data, HTTPURLResponse) {
        do {
            let (data, resp) = try await session.data(for: req)
            guard let http = resp as? HTTPURLResponse else { throw ApiError(message: Api.noNet) }
            return (data, http)
        } catch let e as URLError {
            if e.code == .cancelled { throw CancellationError() }
            throw ApiError(message: Api.noNet)
        }
    }

    private func errorFrom(_ data: Data, _ status: Int, fallback: String? = nil) -> ApiError {
        let j = J(try? JSONSerialization.jsonObject(with: data))
        let msg = j["error"].str
        return ApiError(
            message: msg.isEmpty ? (fallback ?? "خطا در ارتباط با سرور (\(Fa.digits(String(status))))") : msg,
            status: status, needPlan: j["needPlan"].bool, noCredit: j["noCredit"].bool, needMobile: j["needMobile"].bool
        )
    }

    private func send(_ method: String, _ path: String, body: Data?, contentType: String? = nil) async throws -> J {
        let req = try makeRequest(method, path, body: body, contentType: contentType)
        let (data, http) = try await perform(req)
        if !(200..<300).contains(http.statusCode) { throw errorFrom(data, http.statusCode) }
        return J(try? JSONSerialization.jsonObject(with: data))
    }

    private func call(_ method: String, _ path: String, _ body: [String: Any]? = nil) async throws -> J {
        var data: Data? = nil
        if method != "GET" { data = try JSONSerialization.data(withJSONObject: body ?? [:]) }
        return try await send(method, path, body: data)
    }

    private func enc(_ s: String) -> String {
        s.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? s
    }

    // MARK: پیکربندی و حساب

    func config() async throws -> Config { parseConfig(try await call("GET", "/api/config")) }

    /// آمار عمومی سرویس (کاربر، ارائه، پلن) و نظرهای منتشرشده‌ی کاربران؛ بدون نیاز به ورود
    func publicStats() async throws -> J { try await call("GET", "/api/public-stats") }
    func publicReviews() async throws -> J { try await call("GET", "/api/public-reviews") }

    /// nil یعنی وارد نشده‌اید
    func me() async throws -> Me? { parseMe(try await call("GET", "/api/me")) }

    func otpSend(_ id: String) async throws {
        let key = id.contains("@") ? "email" : "mobile"
        _ = try await call("POST", "/api/auth/otp/send", [key: id])
    }

    func otpVerify(_ id: String, code: String) async throws {
        let key = id.contains("@") ? "email" : "mobile"
        _ = try await call("POST", "/api/auth/otp/verify", [key: id, "code": code])
        persistCookies()
    }

    /// لینک ورود یک‌بارمصرف به سایت روی همان ارائه (برای ساخت Google Slides در Safari بدون ورود دوباره)
    func siteLink(_ id: String) async throws -> String {
        try await call("POST", "/api/app/site-link", ["id": id])["url"].str
    }

    /// لینک ورود یک‌بارمصرف به سایت که مستقیم پنجره‌ی پلن‌ها را باز می‌کند (مثل «خرید پلن در سایت» ربات)
    func siteBuyLink() async throws -> String {
        try await call("POST", "/api/app/site-link", ["to": "buy"])["url"].str
    }

    func logout() async {
        _ = try? await call("POST", "/api/auth/logout")
        clearSession()
    }

    func putSettings(_ pairs: [String: Any]) async throws {
        _ = try await call("PUT", "/api/settings", pairs)
    }

    func updateName(_ name: String) async throws {
        _ = try await call("PUT", "/api/profile", ["name": name])
    }

    func contactSend(kind: String, value: String) async throws {
        let key = kind == "email" ? "email" : "mobile"
        _ = try await call("POST", "/api/auth/otp/send", [key: value])
    }

    /// تایید کد و ثبت روی حساب؛ خروجی: اعتبار هدیه‌ای که همین حالا اضافه شد
    func contactVerify(kind: String, value: String, code: String) async throws -> Int {
        let key = kind == "email" ? "email" : "mobile"
        let j = try await call("POST", "/api/profile/\(key)", [key: value, "code": code])
        return j["reward"].int
    }

    func channelNotify(plat: String, on: Bool) async throws {
        _ = try await call("POST", "/api/profile/channel/notify", ["plat": plat, "on": on])
    }

    func channelUnlink(plat: String) async throws {
        _ = try await call("POST", "/api/profile/channel/unlink", ["plat": plat])
    }

    func invite() async throws -> InviteInfo {
        let j = try await call("GET", "/api/invite")
        let link = j["webLink"].str.isEmpty ? j["link"].str : j["webLink"].str
        return InviteInfo(
            link: link, count: j["count"].int,
            max: j["max"].exists ? j["max"].int : 40,
            every: j["every"].exists ? j["every"].int : 2,
            plusEvery: j["plusEvery"].exists ? j["plusEvery"].int : 20,
            canClaim: j["canClaim"].bool
        )
    }

    func inviteClaim(_ code: String) async throws {
        _ = try await call("POST", "/api/invite/claim", ["code": code.trimmingCharacters(in: .whitespacesAndNewlines)])
    }

    // MARK: پشتیبانی

    func supportHistory() async throws -> SupportData { parseSupport(try await call("GET", "/api/support/history")) }

    func supportSend(_ text: String) async throws -> SupportData {
        parseSupport(try await call("POST", "/api/support/send", ["text": text]))
    }

    // MARK: ساخت

    func generate(topic: String, slides: Int, handout: Bool, source: String, poster: String?, images: Bool, imagesMany: Bool, audio: Bool, podcast: Bool, review: Bool = false, theory: Bool = false) async throws -> String {
        var b: [String: Any] = ["topic": topic, "slides": slides, "handout": handout, "images": images, "imagesMany": images && imagesMany]
        if let p = poster, !p.isEmpty { b["poster"] = p }
        if audio { b["audio"] = true }
        if podcast { b["podcast"] = true }
        if review { b["review"] = true }
        if theory { b["theory"] = true }
        if !source.isEmpty { b["source"] = source }
        return try await call("POST", "/api/generate", b)["jobId"].str
    }

    /// ساخت جداگانه‌ی پوستر/جزوه/اسلاید صوتی/پادکست برای ارائه‌ی ساخته‌شده (۱ اعتبار)
    func startExtra(deckId: String, kind: String, layout: String?) async throws -> String {
        var b: [String: Any] = ["kind": kind]
        if let l = layout { b["layout"] = l }
        return try await call("POST", "/api/files/\(enc(deckId))/extra", b)["jobId"].str
    }

    func job(_ id: String) async throws -> J { try await call("GET", "/api/jobs/\(enc(id))") }

    /// متن PDF یا عکس را در سرور استخراج می‌کند
    func extractText(_ data: Data, mime: String) async throws -> String {
        let j = try await send("POST", "/api/extract", body: data, contentType: mime)
        let direct = j["text"].str
        if !direct.isEmpty { return direct }
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "استخراج متن انجام نشد.") }
        let t0 = Date()
        for _ in 0..<60 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/extract/\(enc(id))")
            switch s["state"].str {
            case "done": return s["text"].str
            case "error": throw ApiError(message: s["message"].str.isEmpty ? "استخراج متن انجام نشد." : s["message"].str)
            default: break
            }
        }
        throw ApiError(message: "استخراج متن بیش از حد طول کشید. دوباره تلاش کنید.")
    }

    func linkSource(_ url: String) async throws -> String {
        try await call("POST", "/api/link", ["url": url])["text"].str
    }

    // MARK: ابزارها (پولی؛ هر ۲ پردازش = ۱ اعتبار)

    struct ToolsInfo {
        var enabled = false
        var perCredit = 3
        var runsLeft = 0
        var credits = 0
        var unlimited = false
        var maxBytes = 24 * 1024 * 1024
        var ttsEnabled = false
        var ttsMax = 3000
        var ocrEnabled = false
        var imgEnabled = false
        var imgMax = 600
        var imgEdit = false
        var imgPoster = false
        var posterTextMax = 60
        var editPresets: [(id: String, title: String)] = []
        var posters: [Poster] = []
        var pdfEnabled = false
        var pdfMax = 500
        var pdfMaxPages = 400
        var pdfPresets: [(title: String, prompt: String)] = []
        var searchEnabled = false
        var searchMax = 400
        var gimgEnabled = false
        var gimgMax = 2000
        var gimgNote = ""
        var gimgKinds: [(String, String)] = []
        var gimgStyles: [(String, String)] = []
        var gimgSizes: [(String, String)] = []
        var gammaEnabled = false
        var gammaMax = 3000
        var gammaFreePages = 3
        var gammaMaxPages = 10
        var gammaHasPlan = false
        var gammaNote = ""
    }
    struct PosterField { var key: String; var label: String; var def: String }
    struct Poster { var id: String; var title: String; var w: Int; var h: Int; var fields: [PosterField] }
    /// گزینه‌های کاربر: زمان‌بندی، تفکیک گوینده، خلاصه‌ی هوشمند، واژگان تخصصی (با کاما جدا)
    struct SttOpts {
        var timestamps = false
        var speakers = false
        var summary = false
        var terms = ""
    }
    /// بند زمان‌بندی‌شده (ثانیه) برای ساخت زیرنویس SRT
    struct Seg { var s: Double; var e: Double; var t: String }
    struct SttResult {
        var text = ""
        var summary = ""
        var segments: [Seg] = []
        var seconds = 0
        var speakers = 0
        var note = ""
    }

    func toolsInfo() async throws -> ToolsInfo {
        let j = try await call("GET", "/api/tools")
        var i = ToolsInfo()
        let tools = j["tools"].arr
        i.enabled = tools.first(where: { $0["id"].str == "stt" })?["enabled"].bool ?? false
        let tts = tools.first(where: { $0["id"].str == "tts" })
        i.ttsEnabled = tts?["enabled"].bool ?? false
        if let m = tts?["maxChars"].int, m > 0 { i.ttsMax = m }
        i.ocrEnabled = tools.first(where: { $0["id"].str == "ocr" })?["enabled"].bool ?? false
        let img = tools.first(where: { $0["id"].str == "img" })
        i.imgEnabled = img?["enabled"].bool ?? false
        if let m = img?["maxChars"].int, m > 0 { i.imgMax = m }
        i.imgEdit = img?["editEnabled"].bool ?? false
        i.imgPoster = img?["posterEnabled"].bool ?? false
        if let m = img?["posterTextMax"].int, m > 0 { i.posterTextMax = m }
        i.editPresets = (img?["editPresets"].arr ?? []).map { (id: $0["id"].str, title: $0["title"].str) }
        i.posters = (img?["posters"].arr ?? []).map { p in
            Poster(id: p["id"].str, title: p["title"].str, w: p["w"].int, h: p["h"].int,
                   fields: p["fields"].arr.map { PosterField(key: $0["key"].str, label: $0["label"].str, def: $0["def"].str) })
        }
        let pdf = tools.first(where: { $0["id"].str == "pdf" })
        i.pdfEnabled = pdf?["enabled"].bool ?? false
        if let m = pdf?["maxChars"].int, m > 0 { i.pdfMax = m }
        if let m = pdf?["maxPages"].int, m > 0 { i.pdfMaxPages = m }
        i.pdfPresets = (pdf?["presets"].arr ?? []).map { (title: $0["title"].str, prompt: $0["prompt"].str) }.filter { !$0.title.isEmpty && !$0.prompt.isEmpty }
        let search = tools.first(where: { $0["id"].str == "search" })
        i.searchEnabled = search?["enabled"].bool ?? false
        if let m = search?["maxChars"].int, m > 0 { i.searchMax = m }
        let gimg = tools.first(where: { $0["id"].str == "gammaimg" })
        i.gimgEnabled = gimg?["enabled"].bool ?? false
        if let m = gimg?["maxChars"].int, m > 0 { i.gimgMax = m }
        i.gimgNote = gimg?["priceNote"].str ?? ""
        i.gimgKinds = (gimg?["kinds"].arr ?? []).map { ($0["id"].str, $0["title"].str) }
        i.gimgStyles = (gimg?["styles"].arr ?? []).map { ($0["id"].str, $0["title"].str) }
        i.gimgSizes = (gimg?["sizes"].arr ?? []).map { ($0["id"].str, $0["title"].str) }
        let gamma = tools.first(where: { $0["id"].str == "gamma" })
        i.gammaEnabled = gamma?["enabled"].bool ?? false
        if let m = gamma?["maxChars"].int, m > 0 { i.gammaMax = m }
        if let m = gamma?["freePages"].int, m > 0 { i.gammaFreePages = m }
        if let m = gamma?["maxPages"].int, m > 0 { i.gammaMaxPages = m }
        i.gammaHasPlan = gamma?["hasPlan"].bool ?? false
        i.gammaNote = gamma?["priceNote"].str ?? ""
        i.perCredit = max(1, j["perCredit"].int)
        i.runsLeft = j["runsLeft"].int
        i.credits = j["credits"].int
        i.unlimited = j["unlimited"].bool
        if j["maxBytes"].int > 0 { i.maxBytes = j["maxBytes"].int }
        return i
    }

    /// صدا ← متن. kind: "stt" (ویس/فایل) یا "meeting" (پیاده‌سازی جلسه)؛ lang: fa | en | auto.
    /// سرور کار را در پس‌زمینه انجام می‌دهد و اینجا وضعیتش پیگیری می‌شود.
    func sttRun(_ data: Data, mime: String, kind: String, lang: String, opts: SttOpts) async throws -> SttResult {
        var q = "?kind=\(kind)&lang=\(lang)&timestamps=\(opts.timestamps ? 1 : 0)&speakers=\(opts.speakers ? 1 : 0)&summary=\(opts.summary ? 1 : 0)"
        let terms = opts.terms.trimmingCharacters(in: .whitespacesAndNewlines)
        if !terms.isEmpty, let enc = String(terms.prefix(600)).addingPercentEncoding(withAllowedCharacters: .alphanumerics) { q += "&terms=\(enc)" }
        let j = try await send("POST", "/api/tools/stt\(q)", body: data, contentType: mime)
        func result(_ x: J) -> SttResult {
            SttResult(text: x["text"].str, summary: x["summary"].str,
                      segments: x["segments"].arr.map { Seg(s: $0["s"].double, e: $0["e"].double, t: $0["t"].str) },
                      seconds: x["seconds"].int, speakers: x["speakers"].int, note: x["note"].str)
        }
        if j["done"].bool { return result(j) }
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "تبدیل صدا به متن انجام نشد.") }
        let t0 = Date()
        for _ in 0..<300 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            switch s["state"].str {
            case "done": return result(s)
            case "error": throw ApiError(message: s["message"].str.isEmpty ? "تبدیل صدا به متن انجام نشد." : s["message"].str)
            default: break
            }
        }
        throw ApiError(message: "پردازش بیش از حد طول کشید. اگر متنی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /// گزینه‌های ساخت صدا: voice (مثل Kore)، style (natural|formal|warm|story|energetic)، pace (slow|normal|fast)، lang (fa|en)
    struct TtsOpts { var voice = "Kore"; var style = "natural"; var pace = "normal"; var lang = "fa" }
    struct TtsResult { var data = Data(); var name = "speech.mp3"; var mime = "audio/mpeg"; var seconds = 0; var note = "" }

    /// متن ← صدا (Gemini). سرور کار را در پس‌زمینه انجام می‌دهد؛ اینجا پیگیری و فایل صدا دریافت می‌شود.
    func ttsRun(_ text: String, opts: TtsOpts) async throws -> TtsResult {
        let body = try JSONSerialization.data(withJSONObject: ["text": text, "voice": opts.voice, "style": opts.style, "pace": opts.pace, "lang": opts.lang])
        let j = try await send("POST", "/api/tools/tts", body: body)
        var fin: J? = j["done"].bool ? j : nil
        if fin == nil {
            let id = j["jobId"].str
            if id.isEmpty { throw ApiError(message: "ساخت صدا انجام نشد.") }
            let t0 = Date()
            for _ in 0..<200 {
                try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
                let s = try await call("GET", "/api/tools/job/\(enc(id))")
                if s["state"].str == "done" { fin = s; break }
                if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "ساخت صدا انجام نشد." : s["message"].str) }
            }
        }
        guard let f = fin else { throw ApiError(message: "ساخت صدا بیش از حد طول کشید. اگر صدایی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.") }
        let req = try makeRequest("GET", f["audioUrl"].str, body: nil)
        let (data, http) = try await perform(req)
        if !(200..<300).contains(http.statusCode) { throw ApiError(message: "دریافت فایل صدا ناموفق بود؛ دوباره امتحان کن.", status: http.statusCode) }
        return TtsResult(data: data, name: f["name"].str.isEmpty ? "speech.mp3" : f["name"].str, mime: f["mime"].str, seconds: f["seconds"].int, note: f["note"].str)
    }

    /// تمپلیت‌های گاما
    func gammaThemes() async throws -> [(id: String, name: String)] {
        let j = try await call("GET", "/api/tools/gamma/themes")
        return j["themes"].arr.map { (id: $0["id"].str, name: $0["name"].str) }
    }

    struct GammaResult { var title = ""; var pages = 0; var name = ""; var data = Data() }

    /// پاورپوینت گاما: تا freePages صفحه برای همه، بیشتر فقط با پلن (سرور needPlan برمی‌گرداند). کار در پس‌زمینه‌ی سرور است.
    func gammaRun(_ topic: String, pages: Int, lang: String, themeId: String = "", engine: String = "classic") async throws -> GammaResult {
        var body: [String: Any] = ["topic": topic.trimmingCharacters(in: .whitespacesAndNewlines), "pages": pages, "lang": lang, "engine": engine]
        if !themeId.isEmpty { body["themeId"] = themeId }
        let j = try await call("POST", "/api/tools/gamma", body)
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "ساخت پاورپوینت انجام نشد.") }
        let t0 = Date()
        for _ in 0..<200 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "ساخت پاورپوینت انجام نشد." : s["message"].str) }
            if s["state"].str != "done" { continue }
            let req = try makeRequest("GET", s["fileUrl"].str, body: nil)
            let (data, http) = try await perform(req)
            if !(200..<300).contains(http.statusCode) { throw ApiError(message: "دریافت فایل ناموفق بود؛ فایل در «فایل‌ها» می‌ماند.", status: http.statusCode) }
            return GammaResult(title: s["title"].str, pages: s["pages"].int, name: s["name"].str.isEmpty ? "presentation.pptx" : s["name"].str, data: data)
        }
        throw ApiError(message: "ساخت بیش از حد طول کشید. اگر آماده شود در «فایل‌ها» می‌آید و اگر ناموفق باشد اعتبارت برمی‌گردد.")
    }

    struct SearchSource { var title = ""; var url = ""; var domain = "" }
    /// یک پرسش و پاسخ موتور جستجو؛ sources = منابع وب
    struct SearchImage { var thumb = ""; var page = ""; var title = "" }
    struct SearchResult: Identifiable { var id = UUID(); var question = ""; var answer = ""; var sources: [SearchSource] = []; var note = ""; var images: [SearchImage] = [] }

    /// موتور جستجوی هوشمند. follow = پرسش بعدی همان گفتگو. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود.
    func searchRun(_ question: String, follow: Bool) async throws -> SearchResult {
        let j = try await call("POST", "/api/tools/search", ["q": question.trimmingCharacters(in: .whitespacesAndNewlines), "follow": follow])
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "جستجو انجام نشد.") }
        let t0 = Date()
        for _ in 0..<120 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            if s["state"].str == "done" {
                return SearchResult(question: s["question"].str, answer: s["answer"].str,
                                    sources: s["sources"].arr.map { SearchSource(title: $0["title"].str, url: $0["url"].str, domain: $0["domain"].str) },
                                    note: s["note"].str,
                                    images: s["images"].arr.map { SearchImage(thumb: $0["thumb"].str, page: $0["page"].str, title: $0["title"].str) })
            }
            if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "جستجو انجام نشد." : s["message"].str) }
        }
        throw ApiError(message: "جستجو بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /// یک پرسش و پاسخ از PDF؛ pages = شماره‌ی صفحه‌های مرتبط، turn = شماره‌ی پرسش در نشست
    struct PdfResult: Identifiable { var id = UUID(); var question = ""; var answer = ""; var pages: [Int] = []; var turn = 1; var note = "" }

    /// چت با PDF. data != nil: PDF تازه (آپلود + پرسش اول)؛ data == nil: پرسش بعدی همان PDFِ نشست (بدون آپلود؛ اگر نشست منقضی شده باشد status = 409).
    /// سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود.
    func pdfRun(_ data: Data?, question: String, url: String? = nil) async throws -> PdfResult {
        // .urlPathAllowed بدلیل & و + و = برای query امن نیست؛ فقط نویسه‌های بدون‌ابهام نمی‌شوند
        let safe = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~")
        let q = String(question.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500)).addingPercentEncoding(withAllowedCharacters: safe) ?? ""
        let j: J
        if let data { j = try await send("POST", "/api/tools/pdf?q=\(q)", body: data, contentType: "application/pdf") }
        else if let url, let u = url.addingPercentEncoding(withAllowedCharacters: safe) { j = try await send("POST", "/api/tools/pdf?url=\(u)&q=\(q)", body: Data(), contentType: "text/plain") }
        else { j = try await send("POST", "/api/tools/pdf?follow=1&q=\(q)", body: Data(), contentType: "text/plain") }
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "چت با PDF انجام نشد.") }
        let t0 = Date()
        for _ in 0..<200 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            if s["state"].str == "done" {
                return PdfResult(question: s["question"].str, answer: s["answer"].str, pages: s["pages"].arr.map { $0.int }, turn: max(1, s["turn"].int), note: s["note"].str)
            }
            if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "چت با PDF انجام نشد." : s["message"].str) }
        }
        throw ApiError(message: "پردازش بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.")
    }

    /// پایان نشست: PDF از سرویس پاک می‌شود (رایگان)
    func pdfEnd() async throws { _ = try await send("POST", "/api/tools/pdf-end", body: Data(), contentType: "text/plain") }

    /// گزینه‌های OCR: digits (keep|fa|en)، reflow (یکپارچه‌سازی خط‌ها)، numbers (سلول عددی جدول ← عدد اکسل)
    struct OcrOpts { var digits = "keep"; var reflow = false; var numbers = true }
    /// headers/rows فقط در حالت جدول پر است (پیش‌نمایش ≤۳۰ سطر)؛ xlsx فایل اکسل کامل
    struct OcrResult { var text = ""; var pages = 1; var headers: [String] = []; var rows: [[String]] = []; var count = 0; var xlsx: Data?; var note = "" }

    /// عکس/PDF ← متن یا جدول اکسل. mode: text | notes | handwriting | table. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری می‌شود.
    func ocrRun(_ data: Data, mime: String, mode: String, opts: OcrOpts) async throws -> OcrResult {
        let q = "?mode=\(mode)&digits=\(opts.digits)&reflow=\(opts.reflow ? 1 : 0)&numbers=\(opts.numbers ? 1 : 0)"
        let j = try await send("POST", "/api/tools/ocr\(q)", body: data, contentType: mime)
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "تبدیل انجام نشد.") }
        let t0 = Date()
        var fin: J?
        for _ in 0..<200 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            if s["state"].str == "done" { fin = s; break }
            if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "تبدیل انجام نشد." : s["message"].str) }
        }
        guard let f = fin else { throw ApiError(message: "پردازش بیش از حد طول کشید. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.") }
        var r = OcrResult(text: f["text"].str, pages: max(1, f["pages"].int), note: f["note"].str)
        let tb = f["table"]
        let headers = tb["headers"].arr.map { $0.str }
        if !headers.isEmpty {
            r.headers = headers
            r.rows = tb["rows"].arr.map { $0.arr.map { $0.str } }
            r.count = tb["count"].int
            let req = try makeRequest("GET", f["fileUrl"].str, body: nil)
            let (data, http) = try await perform(req)
            if !(200..<300).contains(http.statusCode) { throw ApiError(message: "دریافت فایل اکسل ناموفق بود؛ دوباره امتحان کن.", status: http.statusCode) }
            r.xlsx = data
        }
        return r
    }

    /// گزینه‌های تولید عکس: style (auto|photo|illustration|anime|watercolor|render3d|flat|slide)، aspect (1:1|16:9|9:16|4:3|3:4)، enhance (بهبود خودکار توضیح)
    struct ImgOpts { var style = "auto"; var aspect = "1:1"; var enhance = true }
    struct ImgResult { var data = Data(); var name = "image.png"; var mime = "image/png"; var prompt = ""; var note = "" }

    /// پیگیری کار تولید/ویرایش/پوستر تا آماده‌شدن و دریافت فایل عکس
    private func awaitImg(_ j: J) async throws -> ImgResult {
        let id = j["jobId"].str
        if id.isEmpty { throw ApiError(message: "ساخت عکس انجام نشد.") }
        let t0 = Date()
        var fin: J?
        for _ in 0..<120 {
            try await Task.sleep(nanoseconds: Poll.delayNs(elapsed: Date().timeIntervalSince(t0)))
            let s = try await call("GET", "/api/tools/job/\(enc(id))")
            if s["state"].str == "done" { fin = s; break }
            if s["state"].str == "error" { throw ApiError(message: s["message"].str.isEmpty ? "ساخت عکس انجام نشد." : s["message"].str) }
        }
        guard let f = fin else { throw ApiError(message: "پردازش بیش از حد طول کشید. اگر عکسی نرسید، اعتبارت برمی‌گردد؛ دوباره تلاش کن.") }
        let req = try makeRequest("GET", f["fileUrl"].str + "?dl=0", body: nil)
        let (data, http) = try await perform(req)
        if !(200..<300).contains(http.statusCode) { throw ApiError(message: "دریافت عکس ناموفق بود؛ دوباره امتحان کن.", status: http.statusCode) }
        return ImgResult(data: data, name: f["name"].str.isEmpty ? "image.png" : f["name"].str, mime: f["mime"].str, prompt: f["prompt"].str, note: f["note"].str)
    }

    /// توضیح ← عکس. سرور در پس‌زمینه کار می‌کند؛ اینجا پیگیری و فایل عکس دریافت می‌شود.
    func imgRun(_ prompt: String, opts: ImgOpts) async throws -> ImgResult {
        let body = try JSONSerialization.data(withJSONObject: ["prompt": prompt, "style": opts.style, "aspect": opts.aspect, "enhance": opts.enhance])
        return try await awaitImg(try await send("POST", "/api/tools/img", body: body))
    }

    /// تصویرساز گاما: هر تصویر ۱ اعتبار
    func gammaImageRun(_ prompt: String, kind: String, style: String, size: String) async throws -> ImgResult {
        let body = try JSONSerialization.data(withJSONObject: ["prompt": prompt, "kind": kind, "style": style, "size": size])
        return try await awaitImg(try await send("POST", "/api/tools/gamma-image", body: body))
    }

    /// ویرایش عکس (FLUX.2): preset = bg_studio | bg_white | bg_lifestyle | stage_room | custom (با prompt)
    func imgEditRun(_ data: Data, preset: String, prompt: String) async throws -> ImgResult {
        var q = "?preset=\(preset)"
        if preset == "custom", let enc = String(prompt.trimmingCharacters(in: .whitespacesAndNewlines).prefix(600)).addingPercentEncoding(withAllowedCharacters: .alphanumerics) { q += "&prompt=\(enc)" }
        return try await awaitImg(try await send("POST", "/api/tools/img-edit\(q)", body: data, contentType: "image/jpeg"))
    }

    /// پوستر: پس‌زمینه‌ی AI + متن فارسی درست؛ values = متن هر فیلد قالب (خالی = پیش‌فرض)
    func imgPosterRun(template: String, values: [String: String], extra: String) async throws -> ImgResult {
        let v = values.filter { !$0.value.trimmingCharacters(in: .whitespaces).isEmpty }
        let body = try JSONSerialization.data(withJSONObject: ["kind": "poster", "template": template, "values": v, "extra": extra.trimmingCharacters(in: .whitespacesAndNewlines)] as [String: Any])
        return try await awaitImg(try await send("POST", "/api/tools/img", body: body))
    }

    // MARK: پرداخت

    /// نشانی صفحه‌ی پرداخت (درگاه) برای پلن
    func payStart(plan: String) async throws -> URL {
        let r = try await call("POST", "/api/pay/start", ["plan": plan])["url"].str
        let full = r.hasPrefix("http") ? r : Api.base + r
        guard r.isEmpty == false, let u = URL(string: full) else { throw ApiError(message: "اتصال به درگاه پرداخت ممکن نشد.") }
        return u
    }

    /// سیب‌اپ: نشانی sibapp://package_purchase… برای خرید پلن
    func sibappStart(plan: String) async throws -> URL {
        let r = try await call("POST", "/api/pay/sibapp/start", ["plan": plan])["url"].str
        guard let u = URL(string: r), u.scheme == "sibapp" else { throw ApiError(message: "اتصال به سیب‌اپ ممکن نشد.") }
        return u
    }

    /// سیب‌اپ: تایید خرید با شناسه‌ی خرید و فعال‌سازی پلن
    func sibappVerify(purchaseId: String) async throws {
        _ = try await call("POST", "/api/pay/sibapp", ["purchaseId": purchaseId])
    }

    // MARK: فایل‌ها

    func files() async throws -> [FileItem] { parseFiles(try await call("GET", "/api/files")) }

    func previewURL(_ id: String) -> URL? { URL(string: Api.base + "/api/files/\(enc(id))/preview") }

    private static func filename(from cd: String) -> String? {
        if let r = cd.range(of: "filename*=UTF-8''", options: .caseInsensitive) {
            var rest = String(cd[r.upperBound...])
            if let semi = rest.firstIndex(of: ";") { rest = String(rest[..<semi]) }
            if let dec = rest.removingPercentEncoding, !dec.isEmpty { return dec }
        }
        if let r = cd.range(of: "filename=", options: .caseInsensitive) {
            var rest = String(cd[r.upperBound...])
            if let semi = rest.firstIndex(of: ";") { rest = String(rest[..<semi]) }
            rest = rest.trimmingCharacters(in: CharacterSet(charactersIn: "\" "))
            if !rest.isEmpty { return rest }
        }
        return nil
    }

    /// فایل را می‌گیرد. بلافاصله بعد از اتمام کار ممکن است چند ثانیه 404 بدهد؛ پس تا maxRetries بار (هر ۳ ثانیه) دوباره تلاش می‌شود.
    func fetchFile(_ id: String, suffix: String = "", fallbackName: String = "presentation.pptx", maxRetries: Int = 20) async throws -> Fetched {
        var attempt = 0
        while true {
            let req = try makeRequest("GET", "/api/files/\(enc(id))\(suffix)")
            let (data, http) = try await perform(req)
            if (200..<300).contains(http.statusCode) {
                let cd = http.value(forHTTPHeaderField: "Content-Disposition") ?? ""
                let name = Api.filename(from: cd) ?? fallbackName
                let mime = (http.value(forHTTPHeaderField: "Content-Type") ?? "").components(separatedBy: ";").first ?? ""
                return Fetched(name: name, mime: mime.trimmingCharacters(in: .whitespaces), data: data)
            }
            if http.statusCode == 404 && attempt < maxRetries {
                attempt += 1
                try await Task.sleep(nanoseconds: 3_000_000_000)
                continue
            }
            throw errorFrom(data, http.statusCode, fallback: "دانلود انجام نشد (\(Fa.digits(String(http.statusCode))))")
        }
    }
}
