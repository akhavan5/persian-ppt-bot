/* هسته‌ی مشترک ابزارهای توسعه‌دهنده و امنیت (/tools/dev/*). */
(function () {
  "use strict";
  var V = (PX.dev = {}), $ = PX.$;
  V.on = function (id, fn) { var e = $(id); if (e) e.addEventListener("click", fn); };
  V.copy = function (btn, src) { V.on(btn, function () { var v = $(src).value; v ? PX.copy(v) : PX.msg("هنوز نتیجه‌ای ساخته نشده است.", "err"); }); };
  V.dl = function (btn, src, name, mime, bom) { V.on(btn, function () { var v = $(src).value; if (!v) return PX.msg("هنوز نتیجه‌ای ساخته نشده است.", "err"); PX.download(typeof name === "function" ? name() : name, v, mime, bom); PX.msg("فایل آماده‌ی دانلود شد ✓", "ok"); }); };
  V.note = function (id, text, kind) { var e = $(id); e.textContent = text || ""; e.className = "note" + (kind ? " " + kind : ""); };
  // عدد تصادفی امن و بدون سوگیری در بازه‌ی ۰ تا n-1
  V.rand = function (n) { var a = new Uint32Array(1), lim = 4294967296 - (4294967296 % n); do { crypto.getRandomValues(a); } while (a[0] >= lim); return a[0] % n; };
  V.utf8 = function (s) { return new TextEncoder().encode(s); };
  V.size = function (n) { return n < 1024 ? PX.fa(n) + " بایت" : n < 1048576 ? PX.fa((n / 1024).toFixed(1)) + " کیلوبایت" : PX.fa((n / 1048576).toFixed(1)) + " مگابایت"; };
})();
