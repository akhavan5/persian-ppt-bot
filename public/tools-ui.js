/*
 * رابط مشترک تب «ابزارها» (ابزارهای پولی؛ هر ۲ پردازش = ۱ اعتبار، به‌جز «پاورپوینت گاما»ی بیش از ۳ صفحه که هر ساخت ۱ اعتبار است).
 * یک‌بار نوشته شده و همه‌جا استفاده می‌شود:
 *   - Mini App تلگرام/بله/ایتا/سروش‌پلاس و PWA: تب «ابزارها» در public/app.html (نشست Bearer)
 *   - سایت: صفحه‌ی /paid-tools.html (نشست کوکی)
 *   - اپ اندروید و iOS رابط بومیِ خودشان را دارند (ToolsTab.kt و ToolsView.swift) و همان API را صدا می‌زنند
 * استفاده:  PPTools.mount(el, { request(path, init) → Promise<Response>, record: true|false, onNeedCredit(), onBalance(info) })
 * API سرور: src/tools-web.ts
 */
(function () {
  "use strict";
  var CSS =
    ".pt{--ptb:var(--btn,#2481cc);color:var(--fg,#17212b);font-family:Vazirmatn,Tahoma,sans-serif;line-height:1.8}" +
    ".pt *{box-sizing:border-box}" +
    ".pt .card{background:var(--card,#fff);border:1px solid var(--line,#e3e8ee);border-radius:14px;padding:14px;margin:0 0 12px}" +
    ".pt h2{font-size:1.02rem;margin:0 0 4px}.pt .muted{color:var(--hint,#6b7a8a);font-size:.82rem}" +
    ".pt .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
    ".pt .chip,.pt .seg{border:2px solid var(--line,#e3e8ee);background:var(--sec,#f1f3f6);color:var(--fg,#17212b);border-radius:999px;padding:4px 14px;font:inherit;font-size:.85rem;cursor:pointer}" +
    ".pt .on{border-color:var(--ptb);background:color-mix(in srgb,var(--ptb) 12%,var(--sec,#f1f3f6))}" +
    ".pt .btn{font:700 .95rem Vazirmatn,Tahoma,sans-serif;border:0;border-radius:12px;padding:11px 16px;background:var(--ptb);color:var(--btn-fg,#fff);width:100%;cursor:pointer}" +
    ".pt .btn.ghost{background:var(--sec,#f1f3f6);color:var(--fg,#17212b);border:1px solid var(--line,#e3e8ee)}" +
    ".pt .btn.sm{width:auto;padding:7px 14px;font-size:.85rem}.pt .btn[disabled]{opacity:.5;cursor:default}" +
    ".pt details{border:1px solid var(--line,#e3e8ee);border-radius:14px;background:var(--card,#fff);margin:0 0 12px}" +
    ".pt summary{cursor:pointer;list-style:none;padding:14px;font-weight:700}.pt summary::-webkit-details-marker{display:none}" +
    ".pt .body{padding:0 14px 14px}.pt .lbl{font-weight:700;font-size:.88rem;margin:14px 0 6px}" +
    ".pt textarea{width:100%;min-height:200px;font:inherit;font-size:16px;color:var(--fg,#17212b);background:var(--sec,#f1f3f6);border:1px solid var(--line,#e3e8ee);border-radius:10px;padding:10px;resize:vertical}" +
    ".pt .drop{border:2px dashed var(--line,#e3e8ee);border-radius:14px;padding:14px;text-align:center;background:var(--sec,#f1f3f6)}" +
    ".pt audio{width:100%;margin-top:8px}.pt .err{color:var(--danger,#d14343);font-size:.85rem;margin-top:8px}" +
    ".pt .spin{width:28px;height:28px;margin:6px auto;border:3px solid var(--line,#e3e8ee);border-top-color:var(--ptb);border-radius:50%;animation:ptsp .8s linear infinite}" +
    "@keyframes ptsp{to{transform:rotate(360deg)}}.pt .rec{color:var(--danger,#d14343);font-weight:700}";

  var EXT_MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", flac: "audio/flac", aac: "audio/aac", webm: "audio/webm", amr: "audio/amr" };
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function mb(n) { return fa((n / 1048576).toFixed(1)); }

  function mount(root, opts) {
    opts = opts || {};
    if (!document.getElementById("ptCss")) { var st = document.createElement("style"); st.id = "ptCss"; st.textContent = CSS; document.head.appendChild(st); }
    root.textContent = "";
    root.classList.add("pt");
    var req = opts.request;
    var S = { info: null, kind: "stt", lang: "fa", blob: null, name: "", busy: false, recorder: null, url: "", result: null, err: null,
      ts: null, spk: false, sum: false, terms: "", view: "text",
      open: { search: false, stt: false, tts: false, ocr: false, img: false, pdf: false, gamma: false, gammaimg: false }, // همه‌ی ابزارها در ابتدا بسته‌اند
      i: { mode: "gen", prompt: "", style: "auto", aspect: "1:1", enhance: true, busy: false, result: null, resultMode: "gen", err: null, url: "", file: null, thumb: "", preset: "bg_studio", editPrompt: "", tpl: "", values: {}, extra: "" },
      o: { mode: "text", digits: "keep", reflow: false, numbers: true, blob: null, name: "", thumb: "", busy: false, result: null, err: null },
      t: { text: "", voice: "Kore", style: "natural", pace: "normal", lang: "fa", busy: false, result: null, err: null, url: "" },
      p: { blob: null, name: "", url: "", q: "", busy: false, turns: [], note: "", err: null },
      s: { q: "", busy: false, turns: [], note: "", err: null },
      g: { topic: "", pages: 3, lang: "fa", mode: "auto", engine: "classic", themeId: "", themes: null, themeScroll: 0, busy: false, result: null, err: null },
      gi: { prompt: "", kind: "free", style: "illustration", size: "square", busy: false, result: null, url: "", err: null } };
    try { var sv = JSON.parse(localStorage.getItem("pt_opts") || "{}"); if (sv.lang) S.lang = sv.lang; S.spk = !!sv.spk; S.sum = !!sv.sum; S.terms = String(sv.terms || "").slice(0, 600); if (typeof sv.ts === "boolean") S.ts = sv.ts; } catch (e) {}
    try { var sv2 = JSON.parse(localStorage.getItem("pt_tts") || "{}"); ["voice", "style", "pace", "lang"].forEach(function (k) { if (sv2[k]) S.t[k] = sv2[k]; }); } catch (e) {}
    try { var sv3 = JSON.parse(localStorage.getItem("pt_ocr") || "{}"); if (sv3.mode) S.o.mode = sv3.mode; if (sv3.digits) S.o.digits = sv3.digits; S.o.reflow = !!sv3.reflow; if (typeof sv3.numbers === "boolean") S.o.numbers = sv3.numbers; } catch (e) {}
    // مهمان (صفحه‌ی اختصاصی هر ابزار): همه‌ی گزینه‌ها دیده می‌شود و فقط با زدن دکمه‌ی اجرا ورود خواسته می‌شود؛ متن‌های نوشته‌شده بعد از ورود برمی‌گردند
    function guestGate() {
      if (!(S.info && S.info.guest)) return false;
      try { sessionStorage.setItem("ptDraft", JSON.stringify({ t: S.t.text, p: S.i.prompt, e: S.i.editPrompt, x: S.i.extra, q: S.s.q, g: S.g.topic, gn: S.g.pages, gl: S.g.lang, gi: S.gi.prompt })); } catch (e) {}
      if (opts.onNeedLogin) opts.onNeedLogin();
      return true;
    }
    try {
      var dr = JSON.parse(sessionStorage.getItem("ptDraft") || "null"); sessionStorage.removeItem("ptDraft");
      if (dr) { S.t.text = String(dr.t || "").slice(0, 3000); S.i.prompt = String(dr.p || "").slice(0, 600); S.i.editPrompt = String(dr.e || "").slice(0, 600); S.i.extra = String(dr.x || "").slice(0, 200); S.s.q = String(dr.q || "").slice(0, 400); S.g.topic = String(dr.g || "").slice(0, 3000); if (dr.gn >= 1 && dr.gn <= 10) S.g.pages = dr.gn | 0; if (dr.gl === "en") S.g.lang = "en"; S.gi.prompt = String(dr.gi || "").slice(0, 2000); }
    } catch (e) {}
    // لینک مستقیم از صفحه‌ی هر محصول (/paid-tools.html?tool=stt|tts|ocr|img&mode=…): همان کارت باز شود و حالت درست انتخاب شود
    (function () {
      var ot = opts.tool, om = opts.mode;
      if (ot === "search" || ot === "stt" || ot === "tts" || ot === "ocr" || ot === "img" || ot === "pdf" || ot === "gamma" || ot === "gammaimg") S.open[ot] = true;
      if (ot === "stt" && om === "meeting") S.kind = "meeting";
      if (ot === "ocr" && /^(text|notes|handwriting|table)$/.test(om || "")) S.o.mode = om;
      if (ot === "img" && /^(gen|edit|poster)$/.test(om || "")) S.i.mode = om;
    })();
    function saveOcr() { try { localStorage.setItem("pt_ocr", JSON.stringify({ mode: S.o.mode, digits: S.o.digits, reflow: S.o.reflow, numbers: S.o.numbers })); } catch (e) {} }
    try { var sv4 = JSON.parse(localStorage.getItem("pt_img") || "{}"); if (sv4.style) S.i.style = sv4.style; if (sv4.aspect) S.i.aspect = sv4.aspect; if (typeof sv4.enhance === "boolean") S.i.enhance = sv4.enhance; } catch (e) {}
    function saveImg() { try { localStorage.setItem("pt_img", JSON.stringify({ style: S.i.style, aspect: S.i.aspect, enhance: S.i.enhance })); } catch (e) {} }
    function saveTts() { try { localStorage.setItem("pt_tts", JSON.stringify({ voice: S.t.voice, style: S.t.style, pace: S.t.pace, lang: S.t.lang })); } catch (e) {} }
    function saveOpts() { try { localStorage.setItem("pt_opts", JSON.stringify({ lang: S.lang, ts: S.ts, spk: S.spk, sum: S.sum, terms: S.terms })); } catch (e) {} }
    function tsOn() { return S.ts === null ? S.kind === "meeting" : S.ts; }
    function spkOn() { return S.kind === "meeting" || S.spk; }

    var head = el("div", "card");
    var balance = el("div", "muted");
    if (!opts.only) {
      head.appendChild(el("h2", null, "🛠 ابزارها"));
      head.appendChild(el("div", "muted", "ابزارهای هوشمند با همان اعتبار ساخت ارائه. هر ۲ پردازش = ۱ اعتبار (پاورپوینت گامای بیش از ۳ صفحه: هر ساخت ۱ اعتبار)؛ پردازش ناموفق حساب نمی‌شود."));
    }
    head.appendChild(balance);
    root.appendChild(head);

    var box = el("div"); root.appendChild(box);

    function showBalance() {
      var i = S.info; if (!i) return;
      if (i.guest) { balance.textContent = "🔓 همه‌ی گزینه‌ها را ببین؛ برای اجرا وارد شو یا ثبت‌نام کن (پردازش اول رایگان است)."; return; }
      balance.textContent = i.unlimited ? "💳 اعتبار شما نامحدود است."
        : "💳 اعتبار: " + fa(i.credits);
      if (opts.onBalance) try { opts.onBalance(i); } catch (e) {}
    }
    async function load() {
      try {
        var r = await req("/api/tools", { headers: { accept: "application/json" } });
        var d = await r.json();
        if (!r.ok) throw new Error(d.error || "خطا");
        S.info = d; showBalance(); draw();
      } catch (e) {
        box.textContent = "";
        var c = el("div", "card"); c.appendChild(el("div", "err", "بارگذاری ابزارها ناموفق بود: " + (e.message || e)));
        var b = el("button", "btn ghost sm", "تلاش دوباره"); b.onclick = load; c.appendChild(b); box.appendChild(c);
      }
    }

    function draw() {
      box.textContent = "";
      if (opts.only === "search") { // صفحه‌ی موتور جستجو: ظاهر موتور جستجو به‌جای کارت ابزار
        head.style.display = "none";
        var st1 = (S.info.tools || []).filter(function (x) { return x.id === "search"; })[0];
        if (st1) box.appendChild(searchPage(st1));
        return;
      }
      (S.info.tools || []).forEach(function (t) {
        if (opts.only && t.id !== opts.only) return; // صفحه‌ی اختصاصی هر ابزار (tool-embed.js): فقط همان یک ابزار
        var d = t.id === "search" ? searchCard(t) : t.id === "tts" ? ttsCard(t) : t.id === "ocr" ? ocrCard(t) : t.id === "img" ? imgCard(t) : t.id === "pdf" ? pdfCard(t) : t.id === "gamma" ? gammaCard(t) : t.id === "gammaimg" ? gammaImgCard(t) : sttCard(t);
        d.open = !!S.open[t.id];
        d.addEventListener("toggle", function () { S.open[t.id] = d.open; });
        box.appendChild(d);
      });
    }

    function sttCard(t) {
      var d = el("details");
      d.appendChild(el("summary", null, "🎙 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }

      body.appendChild(el("div", "lbl", "نوع کار"));
      var kr = el("div", "row");
      t.kinds.forEach(function (k) {
        var b = el("button", "seg" + (S.kind === k.id ? " on" : ""), k.title);
        b.onclick = function () { if (S.busy) return; S.kind = k.id; draw(); };
        kr.appendChild(b);
      });
      body.appendChild(kr);

      body.appendChild(el("div", "lbl", "زبان صدا"));
      var lr = el("div", "row");
      t.langs.forEach(function (l) {
        var b = el("button", "chip" + (S.lang === l.id ? " on" : ""), l.title);
        b.onclick = function () { if (S.busy) return; S.lang = l.id; saveOpts(); draw(); };
        lr.appendChild(b);
      });
      body.appendChild(lr);

      body.appendChild(el("div", "lbl", "تنظیمات خروجی"));
      var orow = el("div", "row");
      function opt(label, on, locked, fn) {
        var b = el("button", "chip" + (on ? " on" : ""), (on ? "✓ " : "") + label);
        b.onclick = function () { if (S.busy || locked) return; fn(); saveOpts(); draw(); };
        if (locked) b.style.opacity = ".7";
        orow.appendChild(b);
      }
      opt("⏱ زمان‌بندی", tsOn(), false, function () { S.ts = !tsOn(); });
      opt("👥 تفکیک گوینده", spkOn(), S.kind === "meeting", function () { S.spk = !S.spk; });
      opt("🧠 خلاصه‌ی هوشمند", S.sum, false, function () { S.sum = !S.sum; });
      body.appendChild(orow);
      body.appendChild(el("div", "muted", "خلاصه شامل نکات کلیدی، تصمیم‌ها و اقدام‌هاست و هزینه‌ی جدا ندارد. در «جلسه» تفکیک گوینده همیشه روشن است."));
      var tl = el("div", "lbl", "واژگان تخصصی (اختیاری)"); body.appendChild(tl);
      var tin = document.createElement("input"); tin.type = "text"; tin.maxLength = 600; tin.value = S.terms; tin.disabled = S.busy;
      tin.placeholder = "نام‌ها، برندها و اصطلاح‌ها؛ با کاما جدا کن"; tin.dir = "auto";
      tin.style.cssText = "width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line,#e3e8ee);background:var(--sec,#f1f3f6);color:var(--fg,#17212b)";
      tin.oninput = function () { S.terms = tin.value; saveOpts(); };
      body.appendChild(tin);

      body.appendChild(el("div", "lbl", "صدا"));
      var drop = el("div", "drop"); body.appendChild(drop);
      var pr = el("div", "row"); pr.style.justifyContent = "center"; drop.appendChild(pr);
      var canRec = opts.record !== false && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
      var recBtn = null;
      if (canRec) { recBtn = el("button", "btn ghost sm", S.recorder ? "⏹ پایان ضبط" : "🎤 ضبط ویس"); recBtn.onclick = toggleRec; pr.appendChild(recBtn); }
      var fileBtn = el("button", "btn ghost sm", "📎 انتخاب فایل صوتی");
      var inp = document.createElement("input"); inp.type = "file"; inp.accept = "audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac,.aac,.webm,.amr"; inp.hidden = true;
      inp.onchange = function () { var f = inp.files && inp.files[0]; if (f) setBlob(f, f.name); inp.value = ""; };
      fileBtn.onclick = function () { if (!S.busy && !S.recorder) inp.click(); };
      pr.appendChild(fileBtn); drop.appendChild(inp);
      var info = el("div", "muted"); info.style.marginTop = "8px"; drop.appendChild(info);
      if (S.recorder) { info.textContent = "● در حال ضبط… "; info.className = "muted rec"; }
      else if (S.blob) {
        info.textContent = S.name + " · " + mb(S.blob.size) + " مگابایت";
        var au = document.createElement("audio"); au.controls = true; au.src = S.url; drop.appendChild(au);
      } else info.textContent = "ویس بگیر یا فایل صوتی انتخاب کن (حداکثر " + mb(S.info.maxBytes) + " مگابایت)";

      var go = el("button", "btn", "تبدیل به متن — ۱/۲ اعتبار"); go.style.marginTop = "14px";
      go.disabled = !S.blob || S.busy || !!S.recorder; go.onclick = start;
      body.appendChild(go);
      var out = el("div"); out.id = "ptOut"; body.appendChild(out); drawOut(out);
      return d;
    }

    function setBlob(b, name) {
      if (b.size > S.info.maxBytes) { toast("حجم فایل حداکثر " + mb(S.info.maxBytes) + " مگابایت می‌تواند باشد."); return; }
      if (S.url) URL.revokeObjectURL(S.url);
      S.blob = b; S.name = name; S.url = URL.createObjectURL(b); S.result = null; S.err = null; draw();
    }
    function toast(m) { if (opts.toast) opts.toast(m); else alert(m); }
    // دانلود: در Mini Appها (opts.download) blob:/a.download کار نمی‌کند؛ مثل تب «فایل‌ها» سرور لینک ۵ دقیقه‌ای می‌دهد و opts.download آن را با
    // web_app_request_file_download / downloadFile می‌گیرد. spec = {kind:"file"|"audio", id, name} یا {kind:"text", name, text}.
    // اگر opts.download نباشد (سایت/اپ) یا نتیجه‌اش false باشد، همان روش قبلی (fallback) اجرا می‌شود.
    function jobIdOf(url) { var m = /\/api\/tools\/(?:file|audio)\/([\w-]+)/.exec(String(url || "")); return m ? m[1] : ""; }
    function anchorSave(href, name, revoke) { var a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); if (revoke) setTimeout(function () { URL.revokeObjectURL(href); }, 4000); }
    // بله/سروش‌پلاس/تلگرام قدیمی: دانلود بومی نیست؛ مثل «ارسال به چت» تب «فایل‌ها» (opts.send) ربات فایل را به چت کاربر می‌فرستد.
    async function sendFile(spec, fallback) {
      try {
        var r = await req("/api/tools/send", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(spec) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) { toast(d.error || "ارسال به چت ناموفق بود؛ دوباره امتحان کن."); return; }
        toast("✅ فایل به چت ربات ارسال شد");
        if (opts.sent) opts.sent();
      } catch (e) { fallback(); }
    }
    // متن دکمه‌ی دانلود: در حالت «ارسال به چت» (بدون opts.download) متن مناسب نشان داده می‌شود
    function dlLabel(t) {
      if (opts.download || !opts.send) return t;
      if (/^⬇️ دانلود/.test(t)) return "📥 ارسال " + t.replace(/^⬇️ دانلود\s*/, "") + " به چت";
      if (/^⬇️ /.test(t)) return "📥 ارسال " + t.slice(3) + " به چت";
      return t + " (ارسال به چت)";
    }
    async function saveFile(spec, fallback) {
      if (!opts.download) return opts.send ? sendFile(spec, fallback) : fallback();
      try {
        var r = await req("/api/tools/dl", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(spec) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok || !d.path) { toast(d.error || "دانلود شروع نشد؛ دوباره امتحان کن."); return; }
        var ok = await opts.download(d.path, d.name || spec.name);
        if (!ok) fallback();
      } catch (e) { fallback(); }
    }

    async function toggleRec() {
      if (S.busy) return;
      if (S.recorder) { S.recorder.stop(); return; }
      try {
        var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        var types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
        var mt = types.filter(function (t) { return window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0] || "";
        var rec = new MediaRecorder(stream, mt ? { mimeType: mt } : undefined), chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (x) { x.stop(); });
          S.recorder = null;
          var type = rec.mimeType || mt || "audio/webm";
          setBlob(new Blob(chunks, { type: type }), "ویس ضبط‌شده");
        };
        rec.start(); S.recorder = rec; draw();
      } catch (e) { toast("اجازه‌ی میکروفون داده نشد؛ در تنظیمات برای این برنامه مجازش کن یا فایل صوتی انتخاب کن."); }
    }

    function mimeOf(b, name) {
      var t = (b.type || "").split(";")[0].toLowerCase();
      if (t.indexOf("audio/") === 0 || t === "video/webm") return b.type || t;
      var e = (name.split(".").pop() || "").toLowerCase();
      return EXT_MIME[e] || "audio/mpeg";
    }

    /* ---------- ابزار «تولید عکس»: ساخت از توضیح، ویرایش عکس، پوستر با متن فارسی ---------- */
    var IMG_EXAMPLES = ["گربه‌ی نارنجی روی پشت‌بام در غروب آفتاب", "لوگوی مینیمال برای یک کافه‌ی کتاب", "پس‌زمینه‌ی اسلاید با طرح هندسی آبی و سفید", "کوهستان برفی با دریاچه‌ی آینه‌ای در صبح"];
    function imgCard(t) {
      var I = S.i, d = el("details");
      d.appendChild(el("summary", null, "🎨 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }

      var modes = [["gen", "🎨 ساخت عکس"]];
      if (t.editEnabled) modes.push(["edit", "🖌 ویرایش عکس"]);
      if (t.posterEnabled) modes.push(["poster", "📣 پوستر با متن فارسی"]);
      if (modes.every(function (m) { return m[0] !== I.mode; })) I.mode = "gen";
      if (modes.length > 1) {
        var mr = el("div", "row"); mr.style.marginTop = "6px";
        modes.forEach(function (m) { var b = el("button", "seg" + (I.mode === m[0] ? " on" : ""), m[1]); b.onclick = function () { if (I.busy) return; I.mode = m[0]; I.result = null; I.err = null; draw(); }; mr.appendChild(b); });
        body.appendChild(mr);
      }
      var go = el("button", "btn");
      function canGo() {
        if (I.busy) return false;
        if (I.mode === "gen") return I.prompt.trim().length >= 3;
        if (I.mode === "edit") return !!I.file && (I.preset !== "custom" || I.editPrompt.trim().length >= 3);
        return !!I.tpl;
      }
      function refreshGo() { go.disabled = !canGo(); }

      if (I.mode === "gen") {
        body.appendChild(el("div", "lbl", "توضیح عکس"));
        var ta = el("textarea"); ta.value = I.prompt; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = I.busy; ta.style.minHeight = "110px";
        ta.placeholder = "مثلاً: گربه‌ی نارنجی روی پشت‌بام در غروب آفتاب";
        var cnt = el("div", "muted", fa(I.prompt.length) + " / " + fa(t.maxChars));
        ta.oninput = function () { I.prompt = ta.value; cnt.textContent = fa(I.prompt.length) + " / " + fa(t.maxChars); refreshGo(); };
        body.appendChild(ta); body.appendChild(cnt);
        var ex = el("div", "row"); ex.style.marginTop = "6px";
        IMG_EXAMPLES.forEach(function (x) { var b = el("button", "chip", x); b.onclick = function () { if (I.busy) return; I.prompt = x; draw(); }; ex.appendChild(b); });
        body.appendChild(ex);
        body.appendChild(el("div", "lbl", "سبک"));
        body.appendChild(sel(t.styles, I.style, function (v) { I.style = v; saveImg(); }, I.busy));
        body.appendChild(el("div", "lbl", "نسبت تصویر"));
        var ar = el("div", "row");
        t.aspects.forEach(function (x) { var b = el("button", "chip" + (I.aspect === x.id ? " on" : ""), x.title); b.onclick = function () { if (I.busy) return; I.aspect = x.id; saveImg(); draw(); }; ar.appendChild(b); });
        body.appendChild(ar);
        var er = el("div", "row"); er.style.marginTop = "10px";
        var eb = el("button", "chip" + (I.enhance ? " on" : ""), (I.enhance ? "✓ " : "") + "🧠 بهبود خودکار توضیح");
        eb.onclick = function () { if (I.busy) return; I.enhance = !I.enhance; saveImg(); draw(); };
        er.appendChild(eb); body.appendChild(er);
        body.appendChild(el("div", "muted", "توضیح فارسی شما به پرامپت انگلیسی دقیق‌تر تبدیل می‌شود. نوشتن متن فارسی داخل عکس قابل‌اعتماد نیست؛ برای پوستر و پست با متن فارسی از حالت «پوستر با متن فارسی» استفاده کن."));
        go.textContent = "ساخت عکس — ۱/۲ اعتبار";
      } else if (I.mode === "edit") {
        body.appendChild(el("div", "lbl", "عکس اصلی"));
        var drop = el("div", "drop"); body.appendChild(drop);
        var pr = el("div", "row"); pr.style.justifyContent = "center"; drop.appendChild(pr);
        var cam = document.createElement("input"); cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.hidden = true;
        var fil = document.createElement("input"); fil.type = "file"; fil.accept = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"; fil.hidden = true;
        function pick(f) {
          if (!f) return;
          shrinkImage(f, t.editMaxBytes - 100000).then(function (b) {
            if (!b || b.type === "application/pdf") { toast("این تصویر خوانده نشد یا بیش از حد بزرگ است؛ عکس دیگری را امتحان کن."); return; }
            if (I.thumb) URL.revokeObjectURL(I.thumb);
            I.file = b; I.thumb = URL.createObjectURL(b); I.result = null; I.err = null; draw();
          });
        }
        cam.onchange = function () { pick(cam.files && cam.files[0]); cam.value = ""; };
        fil.onchange = function () { pick(fil.files && fil.files[0]); fil.value = ""; };
        var cb = el("button", "btn ghost sm", "📷 دوربین"); cb.onclick = function () { if (!I.busy) cam.click(); };
        var fb = el("button", "btn ghost sm", "🖼 انتخاب عکس"); fb.onclick = function () { if (!I.busy) fil.click(); };
        pr.appendChild(cb); pr.appendChild(fb); drop.appendChild(cam); drop.appendChild(fil);
        if (I.file && I.thumb) { var im0 = document.createElement("img"); im0.src = I.thumb; im0.alt = "عکس اصلی"; im0.style.cssText = "max-width:100%;max-height:220px;margin-top:8px;border-radius:10px"; drop.appendChild(im0); }
        else drop.appendChild(el("div", "muted", "عکس محصول، اتاق خالی یا هر عکس دیگر (تا ۴ مگابایت؛ بزرگ‌تر خودکار کوچک می‌شود)"));
        body.appendChild(el("div", "lbl", "تغییر دلخواه"));
        body.appendChild(sel(t.editPresets, I.preset, function (v) { I.preset = v; draw(); }, I.busy));
        if (I.preset === "custom") {
          var ta2 = el("textarea"); ta2.value = I.editPrompt; ta2.maxLength = t.maxChars; ta2.dir = "auto"; ta2.disabled = I.busy; ta2.style.minHeight = "90px";
          ta2.placeholder = "مثلاً: پس‌زمینه را به یک کافه‌ی شلوغ تغییر بده و بقیه‌ی عکس همان بماند";
          ta2.oninput = function () { I.editPrompt = ta2.value; refreshGo(); };
          body.appendChild(ta2);
        }
        body.appendChild(el("div", "muted", "ویرایش با مدل FLUX.2 انجام می‌شود. تغییر چهره و بدن افراد، ساخت محتوای گمراه‌کننده از افراد واقعی و حذف واترمارک انجام نمی‌شود."));
        go.textContent = "ویرایش عکس — ۱/۲ اعتبار";
      } else {
        var tpls = t.posters;
        if (!I.tpl || !tpls.some(function (x) { return x.id === I.tpl; })) { I.tpl = tpls[0] && tpls[0].id; I.values = {}; }
        var tp = tpls.filter(function (x) { return x.id === I.tpl; })[0];
        body.appendChild(el("div", "lbl", "قالب"));
        body.appendChild(sel(tpls, I.tpl, function (v) { I.tpl = v; I.values = {}; draw(); }, I.busy));
        body.appendChild(el("div", "lbl", "متن فارسی روی پوستر"));
        tp.fields.forEach(function (f) {
          var row = el("div"); row.style.margin = "6px 0";
          row.appendChild(el("div", "muted", f.label));
          var inp = document.createElement("input"); inp.type = "text"; inp.maxLength = t.posterTextMax; inp.dir = "rtl"; inp.disabled = I.busy;
          inp.value = I.values[f.key] != null ? I.values[f.key] : f.def; inp.placeholder = f.def;
          inp.style.cssText = "width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line,#e3e8ee);background:var(--sec,#f1f3f6);color:var(--fg,#17212b)";
          inp.oninput = function () { I.values[f.key] = inp.value; };
          row.appendChild(inp); body.appendChild(row);
        });
        body.appendChild(el("div", "lbl", "توضیح اضافه برای پس‌زمینه (اختیاری)"));
        var ex2 = document.createElement("input"); ex2.type = "text"; ex2.maxLength = 200; ex2.dir = "auto"; ex2.value = I.extra; ex2.disabled = I.busy;
        ex2.placeholder = "مثلاً: رنگ‌ها آبی و طلایی باشد";
        ex2.style.cssText = "width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line,#e3e8ee);background:var(--sec,#f1f3f6);color:var(--fg,#17212b)";
        ex2.oninput = function () { I.extra = ex2.value; };
        body.appendChild(ex2);
        body.appendChild(el("div", "muted", "پس‌زمینه با هوش مصنوعی ساخته می‌شود (بدون متن) و متن فارسی با فونت وزیرمتن، درست و خوانا روی آن می‌نشیند؛ اندازه‌ی خروجی " + fa(tp.w) + "×" + fa(tp.h) + " است."));
        go.textContent = "ساخت پوستر — ۱/۲ اعتبار";
      }
      go.style.marginTop = "14px"; go.onclick = startImg; refreshGo(); body.appendChild(go);

      var out = el("div"); body.appendChild(out);
      if (I.busy) {
        var sp = el("div", "muted"); sp.style.cssText = "text-align:center;margin-top:14px";
        sp.appendChild(el("div", "spin")); sp.appendChild(el("div", null, "در حال ساخت… معمولاً چند ثانیه تا یک دقیقه."));
        out.appendChild(sp);
      } else if (I.err) {
        out.appendChild(el("div", "err", I.err.m));
        if (I.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.marginTop = "8px"; nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      } else if (I.result) {
        var r = I.result, c = el("div"); c.style.marginTop = "14px";
        c.appendChild(el("div", "lbl", "✅ آماده است"));
        var im = document.createElement("img"); im.src = I.url; im.alt = "نتیجه"; im.style.cssText = "max-width:100%;border-radius:12px;border:1px solid var(--line,#e3e8ee)"; c.appendChild(im);
        var row2 = el("div", "row"); row2.style.marginTop = "8px";
        var dl = el("button", "btn sm", dlLabel("⬇️ دانلود")); dl.onclick = function () { saveFile({ kind: "file", id: jobIdOf(r.fileUrl), name: r.name || "image.png" }, function () { anchorSave(I.url, r.name || "image.png"); }); };
        row2.appendChild(dl);
        if (r.prompt && I.resultMode !== "poster") { var cp = el("button", "btn ghost sm", "📋 کپی پرامپت نهایی"); cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(r.prompt) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { toast("کپی نشد"); }); }; row2.appendChild(cp); }
        c.appendChild(row2);
        if (r.prompt) { var dt = el("details"); dt.style.marginTop = "8px"; dt.appendChild(el("summary", null, "پرامپت نهایی")); var pp = el("div", "muted", r.prompt); pp.style.cssText = "padding:0 14px 10px;direction:ltr;text-align:left"; dt.appendChild(pp); c.appendChild(dt); }
        if (r.note) c.appendChild(el("div", "muted", r.note));
        out.appendChild(c);
      }
      return d;
    }

    async function startImg() { if (guestGate()) return;
      var I = S.i, mode = I.mode;
      if (I.busy) return;
      I.busy = true; I.result = null; I.err = null; if (I.url) { URL.revokeObjectURL(I.url); I.url = ""; } draw();
      try {
        var r;
        if (mode === "edit") {
          r = await req("/api/tools/img-edit?preset=" + encodeURIComponent(I.preset) + (I.preset === "custom" ? "&prompt=" + encodeURIComponent(I.editPrompt.trim().slice(0, 600)) : ""), { method: "POST", headers: { "content-type": I.file.type || "image/jpeg" }, body: I.file });
        } else if (mode === "poster") {
          var vals = {}; Object.keys(I.values).forEach(function (k) { if (String(I.values[k]).trim()) vals[k] = I.values[k]; });
          r = await req("/api/tools/img", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "poster", template: I.tpl, values: vals, extra: I.extra.trim() }) });
        } else {
          r = await req("/api/tools/img", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: I.prompt.trim(), style: I.style, aspect: I.aspect, enhance: I.enhance }) });
        }
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) I.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          I.err = { m: "پردازش بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر عکسی نرسید، اعتبارت برمی‌گردد." };
          var fin = null;
          for (var i = 0; i < 120; i++) {
            await sleep(Math.min(2000 + i * 100, 4000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { I.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { fin = j; I.err = null; break; }
            if (j.state === "error") { I.err = { m: j.message }; break; }
          }
          if (fin) {
            var fr = await req(fin.fileUrl + "?dl=0");
            if (!fr.ok) I.err = { m: "دریافت عکس ناموفق بود؛ دوباره امتحان کن." };
            else { I.url = URL.createObjectURL(await fr.blob()); I.result = fin; I.resultMode = mode; I.err = null; }
          }
        }
      } catch (e) { I.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      I.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    /* ---------- ابزار «OCR»: عکس، جزوه، دست‌نوشته، PDF اسکن ← متن؛ عکس جدول ← اکسل ---------- */
    // عکس‌های موبایل بزرگ‌اند: پیش از ارسال به حداکثر ۲۴۰۰ پیکسل و JPEG کوچک می‌شود (سقف سرور ۴ مگابایت)
    async function shrinkImage(file, maxBytes) {
      if (file.type === "application/pdf") return file;
      var bmp;
      try { bmp = await createImageBitmap(file); } catch (e) { return file.size <= maxBytes ? file : null; }
      var k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      if (k === 1 && file.size <= 1500000 && /jpeg|png|webp/.test(file.type)) return file;
      var cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      for (var q = 0.9; q >= 0.5; q -= 0.1) {
        var b = await new Promise(function (r) { cv.toBlob(r, "image/jpeg", q); });
        if (b && b.size <= maxBytes) return b;
      }
      return null;
    }
    function setOcrFile(f, info) {
      var O = S.o;
      shrinkImage(f, info.maxImageBytes - 100000).then(function (b) {
        if (!b) { toast("این تصویر بیش از حد بزرگ است یا خوانده نشد؛ عکس دیگری را امتحان کن."); return; }
        if (b.type !== "application/pdf" && b.size > info.maxImageBytes) { toast("حجم عکس بیش از ۴ مگابایت است."); return; }
        if (b.type === "application/pdf" && b.size > info.maxBytes) { toast("حجم PDF حداکثر " + mb(info.maxBytes) + " مگابایت می‌تواند باشد."); return; }
        if (O.thumb) URL.revokeObjectURL(O.thumb);
        O.blob = b; O.name = f.name || "عکس"; O.thumb = b.type === "application/pdf" ? "" : URL.createObjectURL(b); O.result = null; O.err = null; draw();
      });
    }
    function ocrCard(t) {
      var O = S.o, d = el("details");
      d.appendChild(el("summary", null, "📷 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }

      body.appendChild(el("div", "lbl", "نوع کار"));
      var mr = el("div", "row");
      t.modes.forEach(function (m) { var b = el("button", "seg" + (O.mode === m.id ? " on" : ""), m.title); b.onclick = function () { if (O.busy) return; O.mode = m.id; O.result = null; O.err = null; saveOcr(); draw(); }; mr.appendChild(b); });
      body.appendChild(mr);

      body.appendChild(el("div", "lbl", "تنظیمات خروجی"));
      var or = el("div", "row");
      [["keep", "ارقام: مثل اصل"], ["fa", "ارقام فارسی ۱۲۳"], ["en", "ارقام لاتین 123"]].forEach(function (x) {
        var b = el("button", "chip" + (O.digits === x[0] ? " on" : ""), x[1]); b.onclick = function () { if (O.busy) return; O.digits = x[0]; saveOcr(); draw(); }; or.appendChild(b);
      });
      if (O.mode === "table") {
        var nb = el("button", "chip" + (O.numbers ? " on" : ""), (O.numbers ? "✓ " : "") + "عدد اکسل"); nb.onclick = function () { if (O.busy) return; O.numbers = !O.numbers; saveOcr(); draw(); }; or.appendChild(nb);
      } else {
        var rb = el("button", "chip" + (O.reflow ? " on" : ""), (O.reflow ? "✓ " : "") + "یکپارچه‌سازی خط‌ها"); rb.onclick = function () { if (O.busy) return; O.reflow = !O.reflow; saveOcr(); draw(); }; or.appendChild(rb);
      }
      body.appendChild(or);
      body.appendChild(el("div", "muted", O.mode === "table"
        ? "«عدد اکسل»: سلول‌های عددی (با جداکننده‌ی هزارگان) عدد واقعی می‌شوند؛ کد و شماره‌ی با صفر اول و ارقام فارسی خواسته‌شده متن می‌مانند. فایل اکسل راست‌به‌چپ است."
        : O.mode === "handwriting" ? "کلمه‌ی ناخوانا به‌جای حدس، با [؟] مشخص می‌شود؛ متن را یک‌بار با عکس تطبیق بده."
        : "«یکپارچه‌سازی خط‌ها» خط‌های شکسته‌ی یک پاراگراف را به هم می‌چسباند؛ سرفصل و فهرست جدا می‌ماند."));

      body.appendChild(el("div", "lbl", "عکس یا PDF"));
      var drop = el("div", "drop"); body.appendChild(drop);
      var pr = el("div", "row"); pr.style.justifyContent = "center"; drop.appendChild(pr);
      var cam = document.createElement("input"); cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.hidden = true;
      var fil = document.createElement("input"); fil.type = "file"; fil.accept = "image/jpeg,image/png,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp"; fil.hidden = true;
      cam.onchange = function () { var f = cam.files && cam.files[0]; if (f) setOcrFile(f, t); cam.value = ""; };
      fil.onchange = function () { var f = fil.files && fil.files[0]; if (f) setOcrFile(f, t); fil.value = ""; };
      var cb = el("button", "btn ghost sm", "📷 دوربین"); cb.onclick = function () { if (!O.busy) cam.click(); };
      var fb = el("button", "btn ghost sm", "🖼 انتخاب عکس یا PDF"); fb.onclick = function () { if (!O.busy) fil.click(); };
      pr.appendChild(cb); pr.appendChild(fb); drop.appendChild(cam); drop.appendChild(fil);
      var info = el("div", "muted"); info.style.marginTop = "8px"; drop.appendChild(info);
      if (O.blob) {
        info.textContent = O.name + " · " + mb(O.blob.size) + " مگابایت";
        if (O.thumb) { var im = document.createElement("img"); im.src = O.thumb; im.alt = "پیش‌نمایش"; im.style.cssText = "max-width:100%;max-height:220px;margin-top:8px;border-radius:10px"; drop.appendChild(im); }
      } else info.textContent = "عکس (تا ۴ مگابایت؛ بزرگ‌تر خودکار کوچک می‌شود) یا PDF اسکن (تا " + mb(t.maxBytes) + " مگابایت)";

      var go = el("button", "btn", O.mode === "table" ? "تبدیل به اکسل — ۱/۲ اعتبار" : "تبدیل به متن — ۱/۲ اعتبار"); go.style.marginTop = "14px";
      go.disabled = !O.blob || O.busy; go.onclick = startOcr; body.appendChild(go);

      var out = el("div"); body.appendChild(out);
      if (O.busy) {
        var sp = el("div", "muted"); sp.style.cssText = "text-align:center;margin-top:14px";
        sp.appendChild(el("div", "spin")); sp.appendChild(el("div", null, "در حال خواندن… PDFهای چندصفحه‌ای چند دقیقه طول می‌کشند."));
        out.appendChild(sp);
      } else if (O.err) {
        out.appendChild(el("div", "err", O.err.m));
        if (O.err.noCredit && opts.onNeedCredit) { var nb2 = el("button", "btn sm", "خرید اعتبار"); nb2.style.marginTop = "8px"; nb2.onclick = opts.onNeedCredit; out.appendChild(nb2); }
      } else if (O.result) {
        var r = O.result, c = el("div"); c.style.marginTop = "14px";
        c.appendChild(el("div", "lbl", "✅ آماده است" + (r.pages > 1 ? " (" + fa(r.pages) + " صفحه)" : "")));
        var row = el("div", "row"); row.style.marginTop = "8px";
        if (r.table) {
          var wrap = el("div"); wrap.style.cssText = "overflow-x:auto;border:1px solid var(--line,#e3e8ee);border-radius:10px";
          var tb = document.createElement("table"); tb.style.cssText = "border-collapse:collapse;width:100%;font-size:.82rem";
          [r.table.headers].concat(r.table.rows).forEach(function (rw, i) {
            var tr = document.createElement("tr");
            rw.forEach(function (cell) { var td = document.createElement(i ? "td" : "th"); td.textContent = cell; td.style.cssText = "padding:6px 8px;border:1px solid var(--line,#e3e8ee);text-align:right;white-space:nowrap;" + (i ? "" : "background:var(--sec,#f1f3f6)"); tr.appendChild(td); });
            tb.appendChild(tr);
          });
          wrap.appendChild(tb); c.appendChild(wrap);
          c.appendChild(el("div", "muted", fa(r.table.count) + " سطر، " + fa(r.table.headers.length) + " ستون" + (r.table.count > r.table.rows.length ? " (پیش‌نمایش " + fa(r.table.rows.length) + " سطر اول)" : "")));
          var xb = el("button", "btn sm", dlLabel("⬇️ دانلود اکسل"));
          xb.onclick = function () {
            saveFile({ kind: "file", id: jobIdOf(r.fileUrl), name: r.name || "table.xlsx" }, async function () {
              try { var fr = await req(r.fileUrl); if (!fr.ok) throw 0; anchorSave(URL.createObjectURL(await fr.blob()), "table.xlsx", true); }
              catch (e) { toast("دریافت فایل اکسل ناموفق بود؛ دوباره امتحان کن."); }
            });
          };
          var cb2 = el("button", "btn ghost sm", "📋 کپی جدول (برای چسباندن در اکسل)");
          cb2.onclick = function () { var tsv = r.text.split("\n").map(function (l) { return l.split(" | ").join("\t"); }).join("\n"); (navigator.clipboard ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { toast("کپی نشد؛ فایل اکسل را دانلود کن."); }); };
          row.appendChild(xb); row.appendChild(cb2);
        } else {
          var ta = el("textarea"); ta.value = r.text; ta.readOnly = true; ta.dir = "auto"; c.appendChild(ta);
          var cp = el("button", "btn sm", "📋 کپی");
          cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(r.text) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { ta.select(); try { document.execCommand("copy"); toast("کپی شد"); } catch (e) { toast("انتخاب شد؛ کپی کن."); } }); };
          var dl = el("button", "btn ghost sm", dlLabel("⬇️ دانلود txt"));
          dl.onclick = function () { saveFile({ kind: "text", name: "ocr.txt", text: r.text }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + r.text], { type: "text/plain;charset=utf-8" })), "ocr.txt", true); }); };
          row.appendChild(cp); row.appendChild(dl);
        }
        c.appendChild(row);
        if (r.note) c.appendChild(el("div", "muted", r.note));
        out.appendChild(c);
      }
      return d;
    }

    async function startOcr() { if (guestGate()) return;
      var O = S.o; if (O.busy || !O.blob) return;
      O.busy = true; O.result = null; O.err = null; draw();
      var mode = O.mode;
      try {
        var qs = "?mode=" + mode + "&digits=" + O.digits + "&reflow=" + (O.reflow ? 1 : 0) + "&numbers=" + (O.numbers ? 1 : 0);
        var r = await req("/api/tools/ocr" + qs, { method: "POST", headers: { "content-type": O.blob.type || "image/jpeg" }, body: O.blob });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) O.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          O.err = { m: "پردازش بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد." };
          for (var i = 0; i < 200; i++) {
            await sleep(Math.min(2500 + i * 100, 5000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { O.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { O.err = null; O.result = j; break; }
            if (j.state === "error") { O.err = { m: j.message }; break; }
          }
        }
      } catch (e) { O.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      O.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    /* ---------- ابزار «پاورپوینت گاما»: موضوع ← فایل PPTX (تا ۳ صفحه همه؛ تا ۱۰ صفحه با پلن) ---------- */
    async function startGamma() { if (guestGate()) return;
      var G = S.g; var topic = G.topic.trim(); if (G.busy || topic.length < 3) return;
      G.busy = true; G.result = null; G.err = null; draw();
      try {
        var r = await req("/api/tools/gamma", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ topic: topic, pages: G.pages, lang: G.lang, engine: G.engine, themeId: G.mode === "manual" && G.themeId ? G.themeId : undefined }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) G.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          G.err = { m: "ساخت بیش از حد طول کشید؛ اگر آماده شود در «فایل‌ها» می‌آید و اگر ناموفق باشد اعتبارت برمی‌گردد." };
          for (var i = 0; i < 200; i++) {
            await sleep(Math.min(3000 + i * 100, 6000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { G.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { G.err = null; G.result = j; break; }
            if (j.state === "error") { G.err = { m: j.message }; break; }
          }
        }
      } catch (e) { G.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن. اگر ساخت شروع شده باشد، نتیجه در «فایل‌ها» می‌آید." }; }
      G.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    async function loadThemes() {
      var G = S.g; if (G.themes) return; G.themes = "loading";
      try { var r = await req("/api/tools/gamma/themes", { headers: { accept: "application/json" } }); var d = await r.json(); G.themes = r.ok && d.themes && d.themes.length ? d.themes : "none"; }
      catch (e) { G.themes = "none"; }
      draw();
    }

    function gammaCard(t) {
      var G = S.g, d = el("details");
      d.appendChild(el("summary", null, "📊 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }
      var guest = S.info.guest, locked = !guest && !t.hasPlan && G.pages > t.freePages;

      body.appendChild(el("div", "lbl", "موضوع یا متن ارائه"));
      var ta = el("textarea"); ta.value = G.topic; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = G.busy; ta.style.minHeight = "110px";
      ta.placeholder = "مثلاً «انرژی خورشیدی و کاربردهای آن در ایران»";
      body.appendChild(ta);

      body.appendChild(el("div", "lbl", "تعداد صفحه"));
      var pr = el("div", "row");
      for (var n = 1; n <= t.maxPages; n++) (function (n) {
        var need = n > t.freePages && !t.hasPlan;
        var b = el("button", "chip" + (n === G.pages ? " on" : ""), (need ? "🔒 " : "") + fa(n)); b.type = "button"; b.disabled = G.busy;
        b.setAttribute("aria-pressed", n === G.pages);
        b.onclick = function () { G.pages = n; G.err = null; draw(); };
        pr.appendChild(b);
      })(n);
      body.appendChild(pr);
      body.appendChild(el("div", "muted", "تا " + fa(t.freePages) + " صفحه مثل بقیه‌ی ابزارها پردازشی است (هر ۲ پردازش = ۱ اعتبار)؛ " + fa(t.freePages + 1) + " تا " + fa(t.maxPages) + " صفحه فقط با پلن، هر ساخت ۱ اعتبار."));

      body.appendChild(el("div", "lbl", "زبان"));
      var lr = el("div", "row");
      t.langs.forEach(function (l) { var b = el("button", "chip" + (l.id === G.lang ? " on" : ""), l.title); b.type = "button"; b.disabled = G.busy; b.onclick = function () { G.lang = l.id; draw(); }; lr.appendChild(b); });
      body.appendChild(lr);

      function chips(label, list, key) {
        body.appendChild(el("div", "lbl", label));
        var row = el("div", "row");
        list.forEach(function (x) { var b = el("button", "chip" + (x.id === G[key] ? " on" : ""), x.title); b.type = "button"; b.disabled = G.busy; b.setAttribute("aria-pressed", x.id === G[key]); b.onclick = function () { G[key] = x.id; draw(); }; row.appendChild(b); });
        body.appendChild(row);
        return row;
      }
      chips("موتور", [{ id: "classic", title: "Classic" }, { id: "g5", title: "Gamma 5" }], "engine");
      if (G.engine === "g5") body.appendChild(el("div", "muted", "Gamma 5: هر ساخت ۱ اعتبار؛ ممکن است تا ۲۰ دقیقه طول بکشد."));
      chips("تمپلیت", [{ id: "auto", title: "خودکار" }, { id: "manual", title: "دستی" }], "mode");
      if (G.mode === "manual") {
        if (!guest && !G.themes) loadThemes();
        if (Array.isArray(G.themes)) {
          var row = chips("یکی را انتخاب کن", G.themes.map(function (x) { return { id: x.id, title: x.name }; }), "themeId");
          row.style.maxHeight = "132px"; row.style.overflowY = "auto";
          row.onscroll = function () { G.themeScroll = row.scrollTop; }; setTimeout(function () { row.scrollTop = G.themeScroll; }, 0); // انتخاب تمپلیت، فهرست را به بالا برنگرداند
        } else body.appendChild(el("div", "muted", guest ? "فهرست تمپلیت‌ها بعد از ورود نشان داده می‌شود." : G.themes === "none" ? "فهرست تمپلیت‌ها فعلاً در دسترس نیست؛ تمپلیت خودکار انتخاب می‌شود." : "در حال دریافت تمپلیت‌ها…"));
      }

      var go = el("button", "btn", locked ? "خرید پلن برای " + fa(G.pages) + " صفحه" : "ساخت پاورپوینت — " + (G.pages > t.freePages || G.engine === "g5" ? "۱" : "۱/۲") + " اعتبار"); go.style.marginTop = "14px";
      function sync() { go.disabled = G.busy || (!locked && G.topic.trim().length < 3); }
      ta.oninput = function () { G.topic = ta.value; sync(); };
      go.onclick = function () { if (locked) { if (opts.onNeedCredit) opts.onNeedCredit(); else toast("برای بیش از " + fa(t.freePages) + " صفحه پلن لازم است."); return; } startGamma(); };
      sync(); body.appendChild(go);

      var out = el("div"); body.appendChild(out);
      if (G.busy) { out.appendChild(el("div", "spin")); var w = el("div", "muted", (G.engine === "g5" ? "در حال ساخت با Gamma 5… ممکن است تا ۲۰ دقیقه طول بکشد." : "در حال ساخت با گاما… معمولاً ۱ تا ۳ دقیقه.") + " می‌توانی صفحه را باز بگذاری."); w.style.textAlign = "center"; out.appendChild(w); }
      if (G.err && !G.busy) {
        out.appendChild(el("div", "err", G.err.m));
        if (G.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn ghost sm", "خرید اعتبار / پلن"); nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      }
      if (G.result && !G.busy) {
        var r = G.result, c = el("div", "card"); c.style.marginTop = "12px";
        c.appendChild(el("div", "lbl", "✅ " + (r.title || "پاورپوینت آماده شد")));
        c.appendChild(el("div", "muted", "فایل PowerPoint (" + mb(r.bytes || 0) + " مگابایت). در «فایل‌ها» هم تا ۲۴ ساعت می‌ماند."));
        var dl = el("button", "btn sm", dlLabel("⬇️ دانلود PPTX"));
        dl.onclick = function () { saveFile({ kind: "file", id: jobIdOf(r.fileUrl), name: "gamma.pptx" }, async function () {
          try { var fr = await req(r.fileUrl); if (!fr.ok) throw 0; anchorSave(URL.createObjectURL(await fr.blob()), "gamma.pptx", true); }
          catch (e) { toast("دانلود ناموفق بود؛ از «فایل‌ها» بردار."); }
        }); };
        c.appendChild(dl); if (r.note) c.appendChild(el("div", "muted", r.note)); out.appendChild(c);
      }
      return d;
    }

    /* ---------- ابزار «تصویرساز گاما»: توضیح ← تصویر (هر تصویر ۱ اعتبار) ---------- */
    async function startGammaImg() { if (guestGate()) return;
      var G = S.gi; var text = G.prompt.trim(); if (G.busy || text.length < 3) return;
      G.busy = true; G.result = null; G.err = null; if (G.url) { URL.revokeObjectURL(G.url); G.url = ""; } draw();
      try {
        var r = await req("/api/tools/gamma-image", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ prompt: text, kind: G.kind, style: G.style, size: G.size }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) G.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          G.err = { m: "ساخت بیش از حد طول کشید؛ اگر آماده شود در «فایل‌ها» می‌آید و اگر ناموفق باشد اعتبارت برمی‌گردد." };
          for (var i = 0; i < 150; i++) {
            await sleep(Math.min(2500 + i * 100, 6000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { G.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "error") { G.err = { m: j.message }; break; }
            if (j.state === "done") {
              var fr = await req(j.fileUrl);
              if (!fr.ok) { G.err = { m: "دریافت تصویر ناموفق بود؛ از «فایل‌ها» بردار." }; break; }
              G.url = URL.createObjectURL(await fr.blob()); G.err = null; G.result = j; break;
            }
          }
        }
      } catch (e) { G.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن. اگر ساخت شروع شده باشد، نتیجه در «فایل‌ها» می‌آید." }; }
      G.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    function gammaImgCard(t) {
      var G = S.gi, d = el("details");
      d.appendChild(el("summary", null, "🖌 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }
      function chips(label, list, key) {
        body.appendChild(el("div", "lbl", label));
        var row = el("div", "row");
        list.forEach(function (x) { var b = el("button", "chip" + (x.id === G[key] ? " on" : ""), x.title); b.type = "button"; b.disabled = G.busy; b.setAttribute("aria-pressed", x.id === G[key]); b.onclick = function () { G[key] = x.id; draw(); }; row.appendChild(b); });
        body.appendChild(row);
      }
      chips("نوع طرح", t.kinds, "kind");
      body.appendChild(el("div", "lbl", "چه تصویری می‌خواهی؟"));
      var ta = el("textarea"); ta.value = G.prompt; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = G.busy; ta.style.minHeight = "90px";
      ta.placeholder = "مثلاً «اینفوگرافیک مزایای پیاده‌روی روزانه»";
      body.appendChild(ta);
      chips("سبک", t.styles, "style");
      chips("اندازه", t.sizes, "size");
      body.appendChild(el("div", "muted", t.priceNote + "؛ ساخت ناموفق حساب نمی‌شود. متن فارسیِ داخل تصویر ممکن است غلط نوشته شود."));
      var go = el("button", "btn", "ساخت تصویر — ۱ اعتبار"); go.style.marginTop = "14px";
      function sync() { go.disabled = G.busy || G.prompt.trim().length < 3; }
      ta.oninput = function () { G.prompt = ta.value; sync(); };
      go.onclick = startGammaImg;
      sync(); body.appendChild(go);
      var out = el("div"); body.appendChild(out);
      if (G.busy) { out.appendChild(el("div", "spin")); var w = el("div", "muted", "در حال ساخت تصویر… معمولاً تا یک دقیقه."); w.style.textAlign = "center"; out.appendChild(w); }
      if (G.err && !G.busy) {
        out.appendChild(el("div", "err", G.err.m));
        if (G.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn ghost sm", "خرید اعتبار / پلن"); nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      }
      if (G.result && !G.busy) {
        var r = G.result, c = el("div", "card"); c.style.marginTop = "12px";
        c.appendChild(el("div", "lbl", "✅ تصویر آماده است"));
        var im = document.createElement("img"); im.src = G.url; im.alt = "تصویر ساخته‌شده"; im.style.cssText = "max-width:100%;border-radius:12px;display:block;margin-bottom:8px"; c.appendChild(im);
        var name = r.name || "image.png";
        var dl = el("button", "btn sm", dlLabel("⬇️ دانلود تصویر"));
        dl.onclick = function () { saveFile({ kind: "file", id: jobIdOf(r.fileUrl), name: name }, async function () { anchorSave(G.url, name, false); }); };
        c.appendChild(dl); if (r.note) c.appendChild(el("div", "muted", r.note)); out.appendChild(c);
      }
      return d;
    }

    /* ---------- ابزار «موتور جستجوی هوشمند» ---------- */
    // S.s.turns = پرسش و پاسخ‌های همین گفتگو؛ پرسش بعدی با follow=true در ادامه‌ی همان گفتگو فهمیده می‌شود
    function safeHttp(u) { return /^https?:\/\//i.test(String(u || "")); }
    function searchAsText(r) {
      return "پرسش: " + r.question + "\n\n" + r.answer + ((r.sources || []).length ? "\n\nمنابع:\n" + r.sources.map(function (s, i) { return (i + 1) + ". " + s.title + "\n" + s.url; }).join("\n") : "");
    }
    function searchCard(t) {
      var Q = S.s, d = el("details");
      d.appendChild(el("summary", null, "🔎 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }
      var live = Q.turns.length > 0;

      Q.turns.forEach(function (r) {
        var c = el("div"); c.style.marginTop = "14px";
        c.appendChild(el("div", "lbl", "❓ " + r.question));
        var ans = el("textarea"); ans.value = r.answer; ans.readOnly = true; ans.dir = "auto"; ans.rows = 10; c.appendChild(ans);
        var imgs = (r.images || []).filter(function (m) { return /^https:\/\//i.test(m.thumb || "") && safeHttp(m.page); });
        if (imgs.length) {
          c.appendChild(el("div", "lbl", "🖼 عکس‌ها"));
          var grid = el("div"); grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px";
          imgs.forEach(function (m) {
            var a = el("a"); a.href = m.page; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.title = m.title || "";
            var im = document.createElement("img"); im.src = m.thumb; im.alt = m.title || ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
            im.style.cssText = "width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;display:block";
            im.onerror = function () { a.remove(); };
            a.appendChild(im); grid.appendChild(a);
          });
          c.appendChild(grid);
        }
        var src = (r.sources || []).filter(function (s) { return safeHttp(s.url); });
        if (src.length) {
          c.appendChild(el("div", "lbl", "🔗 منابع"));
          src.forEach(function (s, i) {
            var line = el("div", "muted"); line.style.marginBottom = "4px";
            var a = el("a", null, fa(i + 1) + ". " + (s.title || s.domain));
            a.href = s.url; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.dir = "auto"; a.style.color = "var(--ptb)";
            line.appendChild(a); line.appendChild(document.createTextNode(" — " + s.domain)); c.appendChild(line);
          });
        }
        var row = el("div", "row"); row.style.marginTop = "8px";
        var cp = el("button", "btn sm", "📋 کپی");
        cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(searchAsText(r)) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { ans.select(); try { document.execCommand("copy"); toast("کپی شد"); } catch (e) { toast("انتخاب شد؛ کپی کن."); } }); };
        var dl = el("button", "btn ghost sm", dlLabel("⬇️ دانلود txt"));
        dl.onclick = function () { var full = searchAsText(r); saveFile({ kind: "text", name: "search.txt", text: full }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + full], { type: "text/plain;charset=utf-8" })), "search.txt", true); }); };
        row.appendChild(cp); row.appendChild(dl); c.appendChild(row);
        body.appendChild(c);
      });

      body.appendChild(el("div", "lbl", live ? "پرسش بعدی" : "پرسش"));
      var ta = el("textarea"); ta.value = Q.q; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = Q.busy; ta.rows = 3; ta.style.minHeight = "90px";
      ta.placeholder = live ? "در ادامه‌ی همین گفتگو بپرس…" : "هر چه می‌خواهی بپرس؛ مثلاً «بهترین روش یادگیری زبان در خانه»";
      var cnt = el("div", "muted", fa(Q.q.length) + " / " + fa(t.maxChars));
      ta.oninput = function () { Q.q = ta.value; cnt.textContent = fa(Q.q.length) + " / " + fa(t.maxChars); go.disabled = Q.busy || Q.q.trim().length < 2; };
      body.appendChild(ta); body.appendChild(cnt);
      body.appendChild(el("div", "muted", "هر پرسش یک پردازش است. پاسخ را هوش مصنوعی از منابع وب می‌نویسد؛ نکته‌های مهم را از خود منبع بررسی کن."));

      var go = el("button", "btn", "جستجو — ۱/۲ اعتبار"); go.style.marginTop = "14px";
      go.disabled = Q.busy || Q.q.trim().length < 2; go.onclick = function () { startSearch(); };
      var gr = el("div", "row"); gr.appendChild(go);
      if (live) {
        var nw = el("button", "btn ghost sm", "🆕 گفتگوی تازه"); nw.disabled = Q.busy; nw.style.marginTop = "14px";
        nw.onclick = function () { Q.turns = []; Q.q = ""; Q.note = ""; Q.err = null; draw(); };
        gr.appendChild(nw);
      }
      body.appendChild(gr);

      var out = el("div"); body.appendChild(out);
      if (Q.busy) {
        var sp = el("div", "muted"); sp.style.cssText = "text-align:center;margin-top:14px";
        sp.appendChild(el("div", "spin")); sp.appendChild(el("div", null, "در حال جستجو در وب… (تا یک دقیقه)"));
        out.appendChild(sp);
      } else if (Q.err) {
        out.appendChild(el("div", "err", Q.err.m));
        if (Q.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.marginTop = "8px"; nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      } else if (Q.turns.length && Q.note) out.appendChild(el("div", "muted", Q.note));
      return d;
    }

    // o.q = متن پرسش؛ o.fresh = جستجوی تازه (کادر بالای صفحه‌ی موتور جستجو)، وگرنه در ادامه‌ی گفتگو
    async function startSearch(o) { o = o || {}; if (o.q != null) Q0(o.q); if (guestGate()) return;
      var Q = S.s; var question = String(o.q != null ? o.q : Q.q).trim(); if (Q.busy || question.length < 2) return;
      var follow = !o.fresh && Q.turns.length > 0;
      Q.busy = true; Q.err = null; Q.asked = question; Q.tab = "all"; draw();
      try {
        var r = await req("/api/tools/search", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ q: question, follow: follow }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) Q.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          Q.err = { m: "جستجو بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد." };
          for (var i = 0; i < 120; i++) {
            await sleep(Math.min(2000 + i * 100, 5000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { Q.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { Q.err = null; if (!follow) Q.turns = []; Q.turns.push(j); Q.note = j.note || ""; Q.q = ""; Q.top = j.question; Q.f = ""; break; }
            if (j.state === "error") { Q.err = { m: j.message }; break; }
          }
        }
      } catch (e) { Q.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      Q.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    function Q0(v) { S.s.q = String(v); } // برای ماندن پرسش مهمان پس از ورود

    /* ---------- صفحه‌ی موتور جستجو (فقط /smart-search) ---------- */
    var SP_CSS =
      ".sp{max-width:720px;margin:0 auto}" +
      ".pt .sp button,.sp button{box-shadow:none}.sp-tabs button{border-radius:0}.sp-chips button{font-weight:400}" +
      ".sp-bar{display:flex;align-items:center;gap:6px;background:var(--card,#fff);border:1px solid var(--line,#dfe3e8);border-radius:999px;padding:5px 6px 5px 6px;padding-inline-start:18px;box-shadow:0 2px 10px rgba(32,33,36,.1)}" +
      ".sp-bar:focus-within{box-shadow:0 4px 18px rgba(32,33,36,.18);border-color:transparent}" +
      ".pt .sp-bar input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:16px;color:inherit;padding:8px 0}" +
      ".sp-bar input::-webkit-search-cancel-button{-webkit-appearance:none}" +
      ".sp-x,.sp-go{border:0;cursor:pointer;border-radius:50%;width:40px;height:40px;flex:none;display:grid;place-items:center;background:transparent;color:var(--hint,#6b7a8a)}" +
      ".sp-go{background:var(--ptb);color:var(--btn-fg,#fff)}.sp-go[disabled]{opacity:.55;cursor:default}" +
      ".sp-meta{text-align:center;font-size:.8rem;color:var(--hint,#6b7a8a);margin:8px 0}" +
      ".sp-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:10px 0}" +
      ".sp-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line,#e3e8ee);margin:14px 0}" +
      ".sp-tabs button{border:0;background:none;font:inherit;color:var(--hint,#6b7a8a);padding:8px 14px;cursor:pointer;border-bottom:3px solid transparent}" +
      ".sp-tabs button[aria-selected=true]{color:var(--ptb);border-bottom-color:var(--ptb);font-weight:700}" +
      ".sp-ans{background:var(--card,#fff);border:1px solid var(--line,#e3e8ee);border-radius:16px;padding:16px;margin-bottom:18px}" +
      ".sp-ans .t{white-space:pre-wrap;overflow-wrap:anywhere;line-height:2}" +
      ".sp-strip{display:flex;gap:8px;overflow-x:auto;margin-bottom:18px;padding-bottom:4px}.sp-strip a{flex:0 0 140px}" +
      ".sp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}" +
      ".sp-strip img,.sp-grid img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;display:block;background:var(--sec,#f1f3f6)}" +
      ".sp-cap{font-size:.76rem;color:var(--hint,#6b7a8a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".sp-res{margin-bottom:20px}.sp-site{display:flex;align-items:center;gap:8px;font-size:.8rem;color:var(--hint,#6b7a8a)}" +
      ".sp-ico{width:26px;height:26px;border-radius:50%;background:var(--sec,#f1f3f6);border:1px solid var(--line,#e3e8ee);display:grid;place-items:center;font-weight:700;text-transform:uppercase}" +
      ".sp-res a{display:block;color:var(--ptb);font-size:1.08rem;text-decoration:none;margin:2px 0;overflow-wrap:anywhere}.sp-res a:hover{text-decoration:underline}" +
      ".sp-res p{margin:0;font-size:.87rem;color:var(--hint,#5f6b7a);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}" +
      ".sp-sk{height:14px;border-radius:8px;background:var(--line,#e3e8ee);margin:12px 0;animation:spsk 1.1s ease-in-out infinite alternate}@keyframes spsk{to{opacity:.4}}";
    var ICON_SEARCH = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';
    var SAMPLES = ["تازه‌ترین دستاوردهای هوش مصنوعی", "بهترین روش یادگیری زبان در خانه", "تفاوت انرژی خورشیدی و بادی", "چطور یک ارائه‌ی خوب بدهم؟"];

    function searchBar(t, value, placeholder, busy, onInput, onGo) {
      var bar = el("div", "sp-bar"); bar.setAttribute("role", "search");
      var inp = document.createElement("input"); inp.type = "search"; inp.value = value; inp.maxLength = t.maxChars; inp.dir = value ? "auto" : "rtl";
      inp.placeholder = placeholder; inp.disabled = busy; inp.enterKeyHint = "search"; inp.autocomplete = "off"; inp.setAttribute("aria-label", placeholder);
      var clr = el("button", "sp-x", "✕"); clr.type = "button"; clr.setAttribute("aria-label", "پاک‌کردن"); clr.style.visibility = value ? "visible" : "hidden";
      var go = el("button", "sp-go"); go.type = "button"; go.innerHTML = ICON_SEARCH; go.setAttribute("aria-label", "جستجو"); go.disabled = busy || value.trim().length < 2;
      inp.oninput = function () { inp.dir = inp.value ? "auto" : "rtl"; onInput(inp.value); clr.style.visibility = inp.value ? "visible" : "hidden"; go.disabled = inp.value.trim().length < 2; };
      inp.onkeydown = function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); inp.blur(); onGo(inp.value); } };
      clr.onclick = function () { inp.value = ""; inp.oninput(); inp.focus(); };
      go.onclick = function () { onGo(inp.value); };
      bar.appendChild(inp); bar.appendChild(clr); bar.appendChild(go);
      return bar;
    }
    function thumbs(cls, images) {
      var wrap = el("div", cls);
      images.forEach(function (m) {
        var a = el("a"); a.href = m.page; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.title = m.title || "";
        var im = document.createElement("img"); im.src = m.thumb; im.alt = m.title || ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
        im.onerror = function () { a.remove(); };
        a.appendChild(im); if (cls === "sp-grid") a.appendChild(el("div", "sp-cap", m.title || ""));
        wrap.appendChild(a);
      });
      return wrap;
    }

    function searchPage(t) {
      if (!document.getElementById("spCss")) { var st = document.createElement("style"); st.id = "spCss"; st.textContent = SP_CSS; document.head.appendChild(st); }
      var Q = S.s, page = el("div", "sp");
      if (!t.enabled) { page.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return page; }
      var last = Q.turns[Q.turns.length - 1];
      if (Q.top == null) Q.top = Q.q;
      page.appendChild(searchBar(t, Q.top, "جستجو کن یا سؤالت را بپرس…", Q.busy, function (v) { Q.top = v; Q.q = v; }, function (v) { Q.top = v; startSearch({ q: v, fresh: true }); }));
      var i = S.info;
      page.appendChild(el("div", "sp-meta", (i.guest ? "برای جستجو وارد شو؛ جستجوی اول رایگان است." : "هر جستجو ۱/۲ اعتبار · " + (i.unlimited ? "اعتبار نامحدود" : "اعتبار: " + fa(i.credits))) + (Q.note && last ? " · " + Q.note : "")));

      if (Q.err && !Q.busy) {
        var er = el("div", "err", Q.err.m); er.style.textAlign = "center"; page.appendChild(er);
        if (Q.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.cssText = "display:block;margin:8px auto"; nb.onclick = opts.onNeedCredit; page.appendChild(nb); }
      }
      if (Q.busy) {
        var wait = el("div"); wait.setAttribute("aria-live", "polite");
        wait.appendChild(el("div", "sp-meta", "در حال جستجوی «" + Q.asked + "» در وب… (تا یک دقیقه)"));
        [40, 100, 92, 96, 60].forEach(function (w) { var s = el("div", "sp-sk"); s.style.width = w + "%"; wait.appendChild(s); });
        page.appendChild(wait);
        return page;
      }
      if (!last) {
        var chips = el("div", "sp-chips");
        SAMPLES.forEach(function (x) { var c = el("button", "chip", "🔎 " + x); c.type = "button"; c.onclick = function () { Q.top = x; startSearch({ q: x, fresh: true }); }; chips.appendChild(c); });
        page.appendChild(chips);
        return page;
      }

      var images = (last.images || []).filter(function (m) { return /^https:\/\//i.test(m.thumb || "") && safeHttp(m.page); });
      var sources = (last.sources || []).filter(function (s) { return safeHttp(s.url); });
      var tabs = el("div", "sp-tabs"); tabs.setAttribute("role", "tablist");
      var list = [["all", "همه"]]; if (images.length) list.push(["img", "عکس‌ها"]); if (sources.length) list.push(["src", "منابع"]);
      var tab = list.some(function (x) { return x[0] === Q.tab; }) ? Q.tab : "all";
      list.forEach(function (x) { var b = el("button", null, x[1]); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", x[0] === tab); b.onclick = function () { Q.tab = x[0]; draw(); }; tabs.appendChild(b); });
      page.appendChild(tabs);

      function results() {
        sources.forEach(function (s) {
          var r = el("div", "sp-res"), site = el("div", "sp-site");
          site.appendChild(el("span", "sp-ico", String(s.domain || "?").charAt(0)));
          var dm = el("span", null, s.domain); dm.dir = "ltr"; site.appendChild(dm); r.appendChild(site);
          var a = el("a", null, s.title || s.domain); a.href = s.url; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.dir = "auto"; r.appendChild(a);
          if (s.snippet) { var p = el("p", null, s.snippet); p.dir = "auto"; r.appendChild(p); }
          page.appendChild(r);
        });
      }
      if (tab === "img") page.appendChild(thumbs("sp-grid", images));
      else if (tab === "src") results();
      else {
        Q.turns.forEach(function (r) {
          var card = el("div", "sp-ans");
          card.appendChild(el("div", "lbl", Q.turns.length > 1 ? "❓ " + r.question : "✨ پاسخ هوش مصنوعی"));
          var tx = el("div", "t", String(r.answer).replace(/\*\*/g, "")); tx.dir = "auto"; card.appendChild(tx);
          var row = el("div", "row"); row.style.marginTop = "10px";
          var cp = el("button", "chip", "📋 کپی");
          cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(searchAsText(r)) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { toast("کپی ممکن نشد؛ متن را دستی انتخاب کن."); }); };
          var dl = el("button", "chip", dlLabel("⬇️ دانلود txt"));
          dl.onclick = function () { var full = searchAsText(r); saveFile({ kind: "text", name: "search.txt", text: full }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + full], { type: "text/plain;charset=utf-8" })), "search.txt", true); }); };
          row.appendChild(cp); row.appendChild(dl); card.appendChild(row);
          page.appendChild(card);
        });
        var follow = searchBar(t, Q.f || "", "پرسش دنباله‌دار در همین موضوع…", false, function (v) { Q.f = v; }, function (v) { startSearch({ q: v }); });
        follow.style.marginBottom = "22px"; page.appendChild(follow);
        if (images.length) page.appendChild(thumbs("sp-strip", images));
        results();
        page.appendChild(el("div", "sp-meta", "پاسخ را هوش مصنوعی از منابع وب می‌نویسد؛ نکته‌های مهم را از خود منبع بررسی کن."));
      }
      return page;
    }

    /* ---------- ابزار «چت با PDF» (سرویس PDF) ---------- */
    // PDF یک‌بار آپلود می‌شود و ۱ ساعت برای پرسش‌های بعدی روی سرویس می‌ماند (P.turns = پرسش و پاسخ‌های همین نشست)
    function pdfCard(t) {
      var P = S.p, d = el("details");
      d.appendChild(el("summary", null, "📄 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }
      var live = P.turns.length > 0; // نشست زنده: PDF روی سرویس است و پرسش بعدی بدون آپلود ممکن است

      if (!live) {
        body.appendChild(el("div", "lbl", "فایل PDF"));
        var drop = el("div", "drop"); body.appendChild(drop);
        var pr = el("div", "row"); pr.style.justifyContent = "center"; drop.appendChild(pr);
        var fil = document.createElement("input"); fil.type = "file"; fil.accept = "application/pdf,.pdf"; fil.hidden = true;
        fil.onchange = function () {
          var f = fil.files && fil.files[0]; fil.value = "";
          if (!f) return;
          if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) { toast("فقط فایل PDF پشتیبانی می‌شود."); return; }
          if (f.size > t.maxBytes) { toast("حجم PDF حداکثر " + mb(t.maxBytes) + " مگابایت می‌تواند باشد."); return; }
          P.blob = f; P.name = f.name; P.err = null; draw();
        };
        var fb = el("button", "btn ghost sm", "📄 انتخاب PDF"); fb.onclick = function () { if (!P.busy) fil.click(); };
        pr.appendChild(fb); drop.appendChild(fil);
        var info = el("div", "muted"); info.style.marginTop = "8px"; drop.appendChild(info);
        info.textContent = P.blob ? P.name + " · " + mb(P.blob.size) + " مگابایت" : "PDF تا " + mb(t.maxBytes) + " مگابایت و حداکثر " + fa(t.maxPages || 400) + " صفحه (جزوه، مقاله، کتاب، قرارداد …)";
        body.appendChild(el("div", "lbl", "یا لینک مستقیم PDF"));
        var ui = document.createElement("input"); ui.type = "url"; ui.dir = "ltr"; ui.value = P.url; ui.disabled = P.busy;
        ui.placeholder = "https://example.com/file.pdf";
        ui.oninput = function () { P.url = ui.value.trim(); go.disabled = P.busy || !(P.blob || /^https?:\/\/\S+$/i.test(P.url)); };
        body.appendChild(ui);
      } else {
        body.appendChild(el("div", "muted", "📄 " + (P.name || "PDF") + " — روی سرویس آماده است؛ هر چند پرسش که خواستی بپرس (بدون آپلود دوباره)."));
      }

      // پرسش‌ها و پاسخ‌های نشست
      P.turns.forEach(function (r) {
        var c = el("div"); c.style.marginTop = "14px";
        c.appendChild(el("div", "lbl", "❓ " + r.question));
        var ans = el("textarea"); ans.value = r.answer; ans.readOnly = true; ans.dir = "auto"; ans.rows = 8; c.appendChild(ans);
        if (r.pages && r.pages.length) c.appendChild(el("div", "muted", "📑 صفحه‌های مرتبط: " + r.pages.map(fa).join("، ")));
        var row = el("div", "row"); row.style.marginTop = "8px";
        var full = "پرسش: " + r.question + "\n\n" + r.answer + (r.pages && r.pages.length ? "\n\nصفحه‌های مرتبط: " + r.pages.map(fa).join("، ") : "");
        var cp = el("button", "btn sm", "📋 کپی");
        cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(r.answer) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { ans.select(); try { document.execCommand("copy"); toast("کپی شد"); } catch (e) { toast("انتخاب شد؛ کپی کن."); } }); };
        var dl = el("button", "btn ghost sm", dlLabel("⬇️ دانلود txt"));
        dl.onclick = function () { saveFile({ kind: "text", name: "pdf-answer.txt", text: full }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + full], { type: "text/plain;charset=utf-8" })), "pdf-answer.txt", true); }); };
        row.appendChild(cp); row.appendChild(dl); c.appendChild(row);
        body.appendChild(c);
      });

      if (t.presets && t.presets.length) {
        body.appendChild(el("div", "lbl", live ? "یک لمس، یک پرسش" : "پرسش آماده"));
        var chips = el("div", "row"); chips.style.flexWrap = "wrap"; chips.style.gap = "6px";
        t.presets.forEach(function (pr) {
          var cb = el("button", "btn ghost sm", pr.title); cb.disabled = P.busy;
          cb.onclick = function () { P.q = pr.prompt.slice(0, t.maxChars); if (live) startPdf(true); else draw(); };
          chips.appendChild(cb);
        });
        body.appendChild(chips);
      }
      if (live && P.turns.length > 1) {
        var ex = el("button", "btn ghost sm", dlLabel("⬇️ دانلود کل گفتگو")); ex.style.marginTop = "10px";
        ex.onclick = function () {
          var all = (P.name ? "PDF: " + P.name + "\n\n" : "") + P.turns.map(function (r, i) { return (i + 1) + ") پرسش: " + r.question + "\n\n" + r.answer + (r.pages && r.pages.length ? "\n\nصفحه‌های مرتبط: " + r.pages.map(fa).join("، ") : ""); }).join("\n\n----------------------------------------\n\n");
          saveFile({ kind: "text", name: "pdf-chat.txt", text: all }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + all], { type: "text/plain;charset=utf-8" })), "pdf-chat.txt", true); });
        };
        body.appendChild(ex);
      }
      body.appendChild(el("div", "lbl", live ? "پرسش بعدی" : "پرسش"));
      var ta = el("textarea"); ta.value = P.q; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = P.busy; ta.rows = 3;
      ta.placeholder = live ? "پرسش تازه‌ای درباره‌ی همین PDF بنویس…" : "درباره‌ی این PDF چه می‌خواهی بدانی؟ (خالی = خلاصه و نکات کلیدی سند)";
      var cnt = el("div", "muted", fa(P.q.length) + " / " + fa(t.maxChars));
      ta.oninput = function () { P.q = ta.value; cnt.textContent = fa(P.q.length) + " / " + fa(t.maxChars); if (live) go.disabled = P.busy || P.q.trim().length < 2; };
      body.appendChild(ta); body.appendChild(cnt);
      body.appendChild(el("div", "muted", "هر پرسش یک پردازش است. PDF یک ساعت روی سرویس می‌ماند و بعد خودکار پاک می‌شود؛ هر وقت خواستی خودت هم پاکش کن."));

      var go = el("button", "btn", (live ? "بپرس" : "بپرس") + " — ۱/۲ اعتبار"); go.style.marginTop = "14px";
      go.disabled = P.busy || (live ? P.q.trim().length < 2 : !(P.blob || /^https?:\/\/\S+$/i.test(P.url))); go.onclick = function () { startPdf(live); };
      var gr = el("div", "row"); gr.appendChild(go);
      if (live) {
        var en = el("button", "btn ghost sm", "🗑 پایان و پاک‌کردن PDF"); en.disabled = P.busy; en.style.marginTop = "14px";
        en.onclick = async function () { try { await req("/api/tools/pdf-end", { method: "POST" }); } catch (e) {} P.turns = []; P.q = ""; P.blob = null; P.url = ""; P.name = ""; P.err = null; draw(); };
        gr.appendChild(en);
      }
      body.appendChild(gr);

      var out = el("div"); body.appendChild(out);
      if (P.busy) {
        var sp = el("div", "muted"); sp.style.cssText = "text-align:center;margin-top:14px";
        sp.appendChild(el("div", "spin")); sp.appendChild(el("div", null, live ? "در حال پاسخ به پرسش…" : "در حال خواندن PDF و پاسخ به پرسش… PDFهای بزرگ چند دقیقه طول می‌کشند."));
        out.appendChild(sp);
      } else if (P.err) {
        out.appendChild(el("div", "err", P.err.m));
        if (P.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.marginTop = "8px"; nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      } else if (P.turns.length && P.note) out.appendChild(el("div", "muted", P.note));
      return d;
    }

    async function startPdf(follow) { if (guestGate()) return;
      var P = S.p; var useUrl = !follow && !P.blob && /^https?:\/\/\S+$/i.test(P.url); if (P.busy || (!follow && !P.blob && !useUrl)) return;
      var question = P.q.trim();
      P.busy = true; P.err = null; draw();
      try {
        var r = follow
          ? await req("/api/tools/pdf?follow=1&q=" + encodeURIComponent(question), { method: "POST" })
          : useUrl
            ? await req("/api/tools/pdf?url=" + encodeURIComponent(P.url) + "&q=" + encodeURIComponent(question), { method: "POST" })
            : await req("/api/tools/pdf?q=" + encodeURIComponent(question), { method: "POST", headers: { "content-type": "application/pdf" }, body: P.blob });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) {
          P.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
          if (d.sessionGone) { P.turns = []; } // نشست منقضی شده؛ فایل هنوز در مرورگر هست و با «بپرس» دوباره آپلود می‌شود
        } else {
          P.err = { m: "پردازش بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر نتیجه‌ای نرسید، اعتبارت برمی‌گردد." };
          for (var i = 0; i < 200; i++) {
            await sleep(Math.min(2500 + i * 100, 5000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { P.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { P.err = null; if (!follow) { P.turns = []; if (useUrl) { try { P.name = new URL(P.url).hostname; } catch (e) { P.name = "PDF"; } } } P.turns.push(j); P.note = j.note || ""; P.q = ""; break; }
            if (j.state === "error") { P.err = { m: j.message }; break; }
          }
        }
      } catch (e) { P.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      P.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    /* ---------- ابزار «متن به صدا» ---------- */
    function sel(items, cur, onch, disabled) {
      var s2 = document.createElement("select"); s2.disabled = !!disabled;
      s2.style.cssText = "width:100%;font:inherit;font-size:16px;padding:10px;border-radius:10px;border:1px solid var(--line,#e3e8ee);background:var(--sec,#f1f3f6);color:var(--fg,#17212b)";
      items.forEach(function (it) { var o = document.createElement("option"); o.value = it.id; o.textContent = it.label || it.title; if (it.id === cur) o.selected = true; s2.appendChild(o); });
      s2.onchange = function () { onch(s2.value); saveTts(); };
      return s2;
    }
    function ttsCard(t) {
      var T = S.t, d = el("details");
      d.appendChild(el("summary", null, "🗣 " + t.title));
      var body = el("div", "body"); d.appendChild(body);
      body.appendChild(el("div", "muted", t.desc));
      if (!t.enabled) { body.appendChild(el("div", "err", "این ابزار فعلاً فعال نیست.")); return d; }

      body.appendChild(el("div", "lbl", "متن"));
      var ta = el("textarea"); ta.value = T.text; ta.maxLength = t.maxChars; ta.dir = "auto"; ta.disabled = T.busy;
      ta.placeholder = "متنی که می‌خواهی خوانده شود را اینجا بنویس یا بچسبان…";
      var cnt = el("div", "muted", fa(T.text.length) + " / " + fa(t.maxChars));
      ta.oninput = function () { T.text = ta.value; cnt.textContent = fa(T.text.length) + " / " + fa(t.maxChars); go.disabled = T.busy || T.text.trim().length < 2; };
      body.appendChild(ta); body.appendChild(cnt);

      body.appendChild(el("div", "lbl", "صدا"));
      body.appendChild(sel(t.voices, T.voice, function (v) { T.voice = v; }, T.busy));
      body.appendChild(el("div", "lbl", "سبک گفتار"));
      body.appendChild(sel(t.styles, T.style, function (v) { T.style = v; }, T.busy));
      body.appendChild(el("div", "lbl", "سرعت"));
      var pr = el("div", "row");
      t.paces.forEach(function (x) { var b = el("button", "chip" + (T.pace === x.id ? " on" : ""), x.title); b.onclick = function () { if (T.busy) return; T.pace = x.id; saveTts(); draw(); }; pr.appendChild(b); });
      body.appendChild(pr);
      body.appendChild(el("div", "lbl", "زبان متن"));
      var lr2 = el("div", "row");
      t.langs.forEach(function (x) { var b = el("button", "chip" + (T.lang === x.id ? " on" : ""), x.title); b.onclick = function () { if (T.busy) return; T.lang = x.id; saveTts(); draw(); }; lr2.appendChild(b); });
      body.appendChild(lr2);

      var go = el("button", "btn", "ساخت صدا — ۱/۲ اعتبار"); go.style.marginTop = "14px";
      go.disabled = T.busy || T.text.trim().length < 2; go.onclick = startTts;
      body.appendChild(go);

      var out = el("div"); body.appendChild(out);
      if (T.busy) {
        var sp = el("div", "muted"); sp.style.cssText = "text-align:center;margin-top:14px";
        sp.appendChild(el("div", "spin")); sp.appendChild(el("div", null, "در حال ساخت صدا… متن‌های بلندتر چند دقیقه طول می‌کشند."));
        out.appendChild(sp);
      } else if (T.err) {
        out.appendChild(el("div", "err", T.err.m));
        if (T.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.marginTop = "8px"; nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
      } else if (T.result) {
        var c = el("div"); c.style.marginTop = "14px";
        c.appendChild(el("div", "lbl", "✅ صدا آماده است" + (T.result.seconds ? " (" + fa(Math.floor(T.result.seconds / 60)) + ":" + fa(String(T.result.seconds % 60).padStart(2, "0")) + ")" : "")));
        var au = document.createElement("audio"); au.controls = true; au.src = T.url; c.appendChild(au);
        var dl = el("button", "btn sm", dlLabel("⬇️ دانلود " + (T.result.name || "speech"))); dl.style.marginTop = "8px";
        dl.onclick = function () { saveFile({ kind: "audio", id: jobIdOf(T.result.audioUrl), name: T.result.name || "speech.mp3" }, function () { anchorSave(T.url, T.result.name || "speech.mp3"); }); };
        c.appendChild(dl);
        if (T.result.note) c.appendChild(el("div", "muted", T.result.note));
        out.appendChild(c);
      }
      return d;
    }

    async function startTts() { if (guestGate()) return;
      var T = S.t; if (T.busy || T.text.trim().length < 2) return;
      T.busy = true; T.result = null; T.err = null; if (T.url) { URL.revokeObjectURL(T.url); T.url = ""; } draw();
      try {
        var r = await req("/api/tools/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: T.text.trim(), voice: T.voice, style: T.style, pace: T.pace, lang: T.lang }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) T.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else {
          var fin = d.done ? d : null;
          if (!fin) {
            T.err = { m: "ساخت صدا بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر صدایی نرسید، اعتبارت برمی‌گردد." };
            for (var i = 0; i < 200; i++) {
              await sleep(Math.min(2500 + i * 100, 5000) * (document.hidden ? 2 : 1));
              var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
              var j = await jr.json().catch(function () { return {}; });
              if (!jr.ok) { T.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
              if (j.state === "done") { fin = j; T.err = null; break; }
              if (j.state === "error") { T.err = { m: j.message }; break; }
            }
          }
          if (fin) {
            var ar = await req(fin.audioUrl);
            if (!ar.ok) T.err = { m: "دریافت فایل صدا ناموفق بود؛ دوباره امتحان کن." };
            else { T.url = URL.createObjectURL(await ar.blob()); T.result = fin; T.err = null; }
          }
        }
      } catch (e) { T.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      T.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    /* ناحیه‌ی خروجی: بر اساس وضعیت (در حال پردازش / خطا / نتیجه) ساخته می‌شود، پس با هر draw() از بین نمی‌رود */
    function drawOut(out) {
      if (S.busy) {
        var sp = el("div", "muted"); sp.style.textAlign = "center"; sp.style.marginTop = "14px";
        sp.appendChild(el("div", "spin"));
        sp.appendChild(el("div", null, "در حال تبدیل صدا به متن… فایل‌های بلند چند دقیقه طول می‌کشند؛ می‌توانی صفحه را باز نگه داری."));
        out.appendChild(sp); return;
      }
      if (S.err) {
        out.appendChild(el("div", "err", S.err.m));
        if (S.err.noCredit && opts.onNeedCredit) { var nb = el("button", "btn sm", "خرید اعتبار"); nb.style.marginTop = "8px"; nb.onclick = opts.onNeedCredit; out.appendChild(nb); }
        return;
      }
      var d = S.result; if (!d) return;
      var c = el("div"); c.style.marginTop = "14px";
      var meta = [];
      if (d.seconds) meta.push(fa(Math.floor(d.seconds / 60)) + ":" + fa(String(d.seconds % 60).padStart(2, "0")) + " دقیقه");
      if (d.speakers) meta.push(fa(d.speakers) + " گوینده");
      c.appendChild(el("div", "lbl", "✅ آماده است" + (meta.length ? " (" + meta.join(" · ") + ")" : "")));
      var hasSum = !!d.summary, view = hasSum && S.view === "summary" ? "summary" : "text";
      if (hasSum) {
        var tr = el("div", "row"); tr.style.marginBottom = "8px";
        [["text", "📝 متن کامل"], ["summary", "🧠 خلاصه"]].forEach(function (v) {
          var tb = el("button", "chip" + (view === v[0] ? " on" : ""), v[1]);
          tb.onclick = function () { S.view = v[0]; draw(); };
          tr.appendChild(tb);
        });
        c.appendChild(tr);
      }
      var cur = view === "summary" ? d.summary : d.text;
      var ta = el("textarea"); ta.value = cur; ta.readOnly = true; ta.dir = "auto"; c.appendChild(ta);
      var r = el("div", "row"); r.style.marginTop = "8px";
      var cp = el("button", "btn sm", "📋 کپی");
      cp.onclick = function () {
        (navigator.clipboard ? navigator.clipboard.writeText(cur) : Promise.reject()).then(function () { toast("کپی شد"); }, function () { ta.select(); try { document.execCommand("copy"); toast("کپی شد"); } catch (e) { toast("انتخاب شد؛ کپی کن."); } });
      };
      r.appendChild(cp);
      function dlBtn(label, name, mime, content) {
        var b = el("button", "btn ghost sm", dlLabel(label));
        b.onclick = function () {
          saveFile({ kind: "text", name: name, text: content }, function () { anchorSave(URL.createObjectURL(new Blob(["\ufeff" + content], { type: mime + ";charset=utf-8" })), name, true); });
        };
        r.appendChild(b);
      }
      var base = d.kind === "meeting" ? "meeting" : "transcript";
      dlBtn("⬇️ txt", base + ".txt", "text/plain", cur);
      if (d.segments && d.segments.length) {
        dlBtn("🎬 SRT", base + ".srt", "application/x-subrip", toSub(d.segments, false));
        dlBtn("🎬 VTT", base + ".vtt", "text/vtt", "WEBVTT\n\n" + toSub(d.segments, true));
      }
      c.appendChild(r);
      if (d.note) c.appendChild(el("div", "muted", d.note));
      out.appendChild(c);
    }

    /* زیرنویس از بندهای زمان‌بندی‌شده؛ vtt با نقطه‌ی اعشار و srt با ویرگول */
    function stamp(x, vtt) {
      var ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s2 = Math.floor((ms % 60000) / 1000), z = ms % 1000;
      var p = function (n, l) { return String(n).padStart(l || 2, "0"); };
      return p(h) + ":" + p(m) + ":" + p(s2) + (vtt ? "." : ",") + p(z, 3);
    }
    function toSub(segs, vtt) {
      return segs.map(function (g, i) { return (vtt ? "" : (i + 1) + "\n") + stamp(g.s, vtt) + " --> " + stamp(Math.max(g.e, g.s + 0.5), vtt) + "\n" + g.t + "\n"; }).join("\n");
    }

    async function start() { if (guestGate()) return;
      if (S.busy || !S.blob) return;
      S.busy = true; S.result = null; S.err = null; draw();
      var kind = S.kind;
      try {
        var qs = "?kind=" + kind + "&lang=" + S.lang + "&timestamps=" + (tsOn() ? 1 : 0) + "&speakers=" + (spkOn() ? 1 : 0) + "&summary=" + (S.sum ? 1 : 0) + (S.terms.trim() ? "&terms=" + encodeURIComponent(S.terms.trim().slice(0, 600)) : "");
        var r = await req("/api/tools/stt" + qs, { method: "POST", headers: { "content-type": mimeOf(S.blob, S.name) }, body: S.blob });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) S.err = { m: d.error || "خطایی رخ داد؛ دوباره امتحان کن.", noCredit: !!d.noCredit };
        else if (d.done) S.result = Object.assign({ kind: kind }, d);
        else {
          S.err = { m: "پردازش بیش از حد طول کشید؛ بعداً دوباره امتحان کن. اگر متنی نرسید، اعتبارت برمی‌گردد." };
          for (var i = 0; i < 300; i++) { // حداکثر ~۲۰ دقیقه
            await sleep(Math.min(2500 + i * 100, 5000) * (document.hidden ? 2 : 1));
            var jr = await req("/api/tools/job/" + encodeURIComponent(d.jobId), { headers: { accept: "application/json" } });
            var j = await jr.json().catch(function () { return {}; });
            if (!jr.ok) { S.err = { m: j.error || "پیگیری کار ناموفق بود." }; break; }
            if (j.state === "done") { S.err = null; S.result = Object.assign({ kind: kind }, j); break; }
            if (j.state === "error") { S.err = { m: j.message }; break; }
          }
        }
      } catch (e) { S.err = { m: "ارتباط با سرور قطع شد؛ اینترنتت را بررسی کن و دوباره امتحان کن." }; }
      S.busy = false;
      try { var ri = await req("/api/tools", { headers: { accept: "application/json" } }); if (ri.ok) { S.info = await ri.json(); showBalance(); } } catch (e) {}
      draw();
    }

    load();
  }

  window.PPTools = { mount: mount };
})();
