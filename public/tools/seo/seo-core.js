/* هسته‌ی مشترک ابزارهای وب‌مستر و سئو (/tools/seo/*). */
(function () {
  "use strict";
  var S = (PX.seo = {}), $ = PX.$, fa = PX.fa;
  S.esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  // اندازه‌ی متن به پیکسل با قلمی نزدیک به نتایج گوگل
  var cv;
  S.width = function (text, px) { cv = cv || document.createElement("canvas").getContext("2d"); cv.font = px + "px Arial, Tahoma, sans-serif"; return cv.measureText(text).width; };
  // برش در مرز کلمه تا سقف پیکسل
  S.cut = function (text, px, max) {
    if (S.width(text, px) <= max) return text;
    var w = text.split(/\s+/);
    while (w.length > 1 && S.width(w.join(" ") + " …", px) > max) w.pop();
    var t = w.join(" ");
    while (t.length > 1 && S.width(t + " …", px) > max) t = t.slice(0, -1);
    return t + " …";
  };
  // آدرس کامل و معتبر http(s) یا null
  S.url = function (s) {
    s = String(s).trim();
    if (!s || /\s/.test(s)) return null;
    if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(s)) s = "https://" + s;
    try { var u = new URL(s); return /^https?:$/.test(u.protocol) && /\./.test(u.hostname) ? u : null; } catch (e) { return null; }
  };
  // یکسان‌سازی متن فارسی برای شمارش و مقایسه
  S.norm = function (s) {
    return PX.norm(String(s)).toLowerCase().replace(/[أإ]/g, "ا").replace(/ۀ|ة/g, "ه").replace(/\u200c+/g, "\u200c").replace(/[\u200e\u200f\u202a-\u202e]/g, "");
  };
  S.msg = function (t, k) { PX.msg(t, k); };
  S.on = function (id, fn) { var e = $(id); if (e) e.addEventListener("click", fn); };
  S.copyVal = function (btn, src) { S.on(btn, function () { var v = $(src).value; v ? PX.copy(v) : PX.msg("هنوز چیزی ساخته نشده است.", "err"); }); };
  S.dl = function (btn, src, name, mime) { S.on(btn, function () { var v = $(src).value; if (!v) return PX.msg("هنوز چیزی ساخته نشده است.", "err"); PX.download(name, v, mime); PX.msg("فایل آماده‌ی دانلود شد ✓", "ok"); }); };
  S.table = function (head, rows) {
    return PX.el("div", { "class": "tablewrap scroll" }, [PX.el("table", {}, [PX.el("thead", {}, [PX.el("tr", {}, head.map(function (h) { return PX.el("th", { text: h }); }))]),
      PX.el("tbody", {}, rows.map(function (r) { return PX.el("tr", {}, r.map(function (v) { return PX.el("td", { text: v, dir: "auto" }); })); }))])]);
  };
  S.notes = function (id, list) { var b = $(id); b.textContent = ""; list.forEach(function (n) { b.appendChild(PX.el("li", { "class": n[0], text: n[1] })); }); };
  S.csv = function (rows) { return rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n"); };
})();
