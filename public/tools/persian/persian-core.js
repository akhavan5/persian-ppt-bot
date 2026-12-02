/* هسته‌ی مشترک ابزارهای متن فارسی (/tools/persian/*): کمک‌تابع‌های ارقام، یکسان‌سازی حروف، کپی، دانلود و اتصال دکمه‌ها.
   همه‌چیز در مرورگر کاربر اجرا می‌شود؛ متن به هیچ سروری فرستاده یا ذخیره نمی‌شود. منطق هر ابزار در js/<slug>.js است. */
(function () {
  "use strict";
  var PX = (window.PX = { logic: {} });
  var FAD = "۰۱۲۳۴۵۶۷۸۹", ARD = "٠١٢٣٤٥٦٧٨٩";
  var $ = (PX.$ = function (id) { return document.getElementById(id); });

  /* ---------- ارقام ---------- */
  PX.fa = function (v) { return String(v).replace(/\d/g, function (d) { return FAD.charAt(+d); }); };
  PX.en = function (s) { return String(s).replace(/[۰-۹٠-٩]/g, function (c) { var i = FAD.indexOf(c); return i < 0 ? ARD.indexOf(c) : i; }); };
  PX.sep = function (digits, ch) { return String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, ch || ","); };
  PX.pad2 = function (n) { return (n < 10 ? "0" : "") + n; };

  /* ---------- یکسان‌سازی حروف فارسی برای مقایسه ---------- */
  // ي، ى ← ی؛ ك ← ک؛ حذف اعراب و کشیده؛ ارقام فارسی و عربی ← لاتین
  PX.norm = function (s) {
    return PX.en(String(s)).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u0670\u0640]/g, "");
  };
  PX.lines = function (s) { return String(s).replace(/\r\n?/g, "\n").split("\n"); };
  PX.hasLetter = function (s) { try { return /[\p{L}\p{N}]/u.test(s); } catch (e) { return /\S/.test(s); } };

  /* ---------- زمان ---------- */
  PX.dur = function (sec) {
    sec = Math.round(sec);
    if (sec < 1) return "کمتر از یک ثانیه";
    var m = Math.floor(sec / 60), s = sec % 60, p = [];
    if (m) p.push(PX.fa(m) + " دقیقه");
    if (s) p.push(PX.fa(s) + " ثانیه");
    return p.join(" و ");
  };

  /* ---------- پیام و آمار ---------- */
  PX.msg = function (t, kind) { var m = $("msg"); if (!m) return; m.textContent = t || ""; m.className = "msg" + (kind ? " " + kind : ""); };
  PX.stats = function (id, pairs) {
    var box = $(id); if (!box) return; box.textContent = "";
    pairs.forEach(function (p) {
      var d = document.createElement("div"), b = document.createElement("b");
      b.textContent = p[1]; d.appendChild(b); d.appendChild(document.createTextNode(p[0])); box.appendChild(d);
    });
  };
  PX.el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  };

  /* ---------- کپی، دانلود، چسباندن ---------- */
  PX.copy = function (text, ok) {
    function done() { PX.msg(ok || "کپی شد ✓", "ok"); }
    function fallback() {
      var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0";
      document.body.appendChild(t); t.select(); var r = false;
      try { r = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(t);
      r ? done() : PX.msg("کپی خودکار انجام نشد؛ متن را انتخاب و دستی کپی کن.", "err");
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  };
  PX.download = function (name, text, mime, bom) {
    var b = new Blob([bom ? "\uFEFF" : "", text], { type: (mime || "text/plain") + ";charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };

  /* ---------- اتصال ---------- */
  PX.debounce = function (fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; };
  PX.watch = function (ids, fn, ms) {
    var run = PX.debounce(fn, ms == null ? 120 : ms);
    ids.forEach(function (id) { var e = $(id); if (e) { e.addEventListener("input", run); e.addEventListener("change", run); } });
  };
  PX.fire = function (e) { e.dispatchEvent(new Event("input", { bubbles: true })); };
  // دکمه‌های استاندارد: cp کپی نتیجه، dl دانلود، clr پاک‌کردن، smp نمونه، pst چسباندن، use نتیجه را متن ورودی کن
  PX.std = function (o) {
    var src = $(o.src || "src"), dst = $(o.dst || "dst");
    function on(id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); }
    on("cp", function () { if (!dst.value) return PX.msg("ابتدا متنی بنویس تا نتیجه ساخته شود.", "err"); PX.copy(dst.value); });
    on("dl", function () { if (!dst.value) return PX.msg("ابتدا متنی بنویس تا نتیجه ساخته شود.", "err"); PX.download(o.file || "result.txt", dst.value, o.mime, o.bom); PX.msg("فایل آماده‌ی دانلود شد ✓", "ok"); });
    on("clr", function () { src.value = ""; if (o.clear) o.clear(); PX.fire(src); src.focus(); PX.msg(""); });
    on("smp", function () { src.value = o.sample; PX.fire(src); src.focus(); });
    on("use", function () { if (!dst.value) return; src.value = dst.value; PX.fire(src); PX.msg("نتیجه به‌عنوان متن ورودی گذاشته شد ✓", "ok"); });
    on("pst", function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) return PX.msg("مرورگر اجازه‌ی چسباندن خودکار نمی‌دهد؛ با Ctrl+V بچسبان.", "err");
      navigator.clipboard.readText().then(function (t) { src.value = t; PX.fire(src); PX.msg(""); }, function () { PX.msg("اجازه‌ی خواندن کلیپ‌بورد داده نشد؛ با Ctrl+V بچسبان.", "err"); });
    });
  };
})();
