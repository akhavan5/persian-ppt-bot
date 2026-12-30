/* هسته‌ی مشترک ابزارهای کسب‌وکار و مالی (/tools/finance/*): خواندن مبلغ با ارقام فارسی، نوشتن خوانا، تاریخ شمسی، جدول، CSV و به‌خاطرسپاری ورودی‌ها.
   روی /tools/persian/persian-core.js (PX) سوار است؛ همه‌چیز در مرورگر کاربر اجرا می‌شود. */
(function () {
  "use strict";
  var FN = (PX.fin = {});
  // «۱۲٬۵۰۰٫۵» یا "12,500.5" ← عدد؛ نامعتبر ← NaN
  FN.parse = function (s) {
    s = PX.en(String(s == null ? "" : s)).replace(/[\s,٬،\u200c_]/g, "").replace(/[٫\/]/g, ".");
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN;
  };
  // عدد ← «۱۲٬۵۰۰»
  FN.fmt = function (n, d) {
    if (!isFinite(n)) return "—";
    var p = Math.pow(10, d || 0), r = Math.round(Math.abs(n) * p) / p, s = String(r).split(".");
    return (n < 0 && r ? "−" : "") + PX.fa(PX.sep(s[0], "٬") + (s[1] ? "٫" + s[1] : ""));
  };
  // خلاصه‌ی خوانا: «۲ میلیارد و ۵۰۰ میلیون»
  FN.short = function (n) {
    if (!isFinite(n)) return "—";
    var v = Math.round(Math.abs(n)), out = [];
    [[1e12, "هزار میلیارد"], [1e9, "میلیارد"], [1e6, "میلیون"], [1e3, "هزار"], [1, ""]].forEach(function (u) {
      var q = Math.floor(v / u[0]); v -= q * u[0];
      if (q) out.push(PX.fa(q) + (u[1] ? " " + u[1] : ""));
    });
    return (n < 0 ? "منفی " : "") + (out.join(" و ") || "۰");
  };
  FN.val = function (id) { var e = PX.$(id); return e ? FN.parse(e.value) : NaN; };
  // خط‌های «عنوان: مبلغ» (یا | یا Tab) ← [{name, v}]
  FN.items = function (text) {
    return PX.lines(text).map(function (l) {
      var m = /^(.*?)[\s:：|\t=]*([\d۰-۹٠-٩][\d۰-۹٠-٩,٬.٫]*)\s*(تومان|ریال)?\s*$/.exec(l.trim());
      if (!m) return null;
      var v = FN.parse(m[2]);
      return isNaN(v) ? null : { name: m[1].trim() || "مورد", v: v };
    }).filter(Boolean);
  };
  // تعداد خط‌های پرشده‌ای که مبلغشان خوانده نشد (مثلاً «۲۰ میلیون»)
  FN.skipped = function (text) { return PX.lines(text).filter(function (l) { return l.trim() && !FN.items(l).length; }).length; };
  FN.skipNote = function (text) { var n = FN.skipped(text); return n ? " — " + PX.fa(n) + " خط خوانده نشد؛ مبلغ را کامل با رقم بنویس (مثلاً ۲۰۰۰۰۰۰۰)." : ""; };
  /* تاریخ شمسی (محاسبه‌ی ساده: نیمه‌ی اول ۳۱ روز، دوم ۳۰ روز، اسفند ۲۹ یا ۳۰) */
  FN.MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  FN.leap = function (y) { return [1, 5, 9, 13, 17, 22, 26, 30].indexOf(((y % 33) + 33) % 33) >= 0; };
  FN.monthDays = function (y, m) { return m <= 6 ? 31 : m <= 11 ? 30 : FN.leap(y) ? 30 : 29; };
  FN.date = function (s) {
    var m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(PX.en(String(s || "")).trim());
    if (!m) return null;
    var d = { y: +m[1], m: +m[2], d: +m[3] };
    return d.y > 1200 && d.y < 1600 && d.m >= 1 && d.m <= 12 && d.d >= 1 && d.d <= FN.monthDays(d.y, d.m) ? d : null;
  };
  FN.addMonths = function (d, n) {
    var t = d.y * 12 + d.m - 1 + n, y = Math.floor(t / 12), m = t % 12 + 1;
    return { y: y, m: m, d: Math.min(d.d, FN.monthDays(y, m)) };
  };
  FN.dstr = function (d) { return PX.fa(d.y + "/" + PX.pad2(d.m) + "/" + PX.pad2(d.d)); };
  FN.today = function () {
    var o = {};
    new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date()).forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
    return { y: o.year, m: o.month, d: o.day };
  };
  /* جدول و خروجی */
  FN.table = function (id, rows, textCols) {
    var t = PX.$(id); t.textContent = "";
    rows.forEach(function (r) { t.appendChild(PX.el("tr", {}, r.map(function (c, i) { return PX.el("td", { "class": i < (textCols == null ? 1 : textCols) ? "" : "n", text: String(c) }); }))); });
  };
  FN.csvText = function (rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c); if (/^[=+@]|^-(?![\d.]+$)/.test(s)) s = "'" + s; // جلوگیری از اجرای فرمول در اکسل
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\r\n");
  };
  FN.csv = function (name, rows) {
    if (!rows || rows.length < 2) return PX.msg("هنوز نتیجه‌ای برای دانلود نیست.", "err");
    PX.download(name, FN.csvText(rows), "text/csv", true); PX.msg("فایل اکسل (CSV) آماده شد ✓", "ok");
  };
  FN.on = function (id, fn) { var b = PX.$(id); if (b) b.addEventListener("click", fn); };
  // کادرهای مبلغ: جداکننده‌ی هزارگان پس از خروج از کادر و نوشتن مقدار خوانا زیر آن
  function money(e) {
    var h = document.createElement("p"); h.className = "muted mh"; e.parentNode.appendChild(h);
    function hint() { var v = FN.parse(e.value); h.textContent = isFinite(v) && v >= 1000 ? FN.short(v) + " " + (e.getAttribute("data-unit") || "تومان") : ""; }
    function pretty() { var v = FN.parse(e.value); if (isFinite(v)) e.value = String(v).replace(/^(-?\d+)/, function (x) { return PX.sep(x); }); }
    e.addEventListener("input", hint); e.addEventListener("change", function () { pretty(); hint(); }); e.addEventListener("refresh", function () { pretty(); hint(); });
    pretty(); hint();
  }
  // مقدارها در همین مرورگر می‌مانند و دکمه‌ی «پاک کردن» آن‌ها را به حالت اول برمی‌گرداند
  FN.init = function (key, ids, run) {
    var def = {};
    ids.forEach(function (id) { var e = PX.$(id); def[id] = e.value; });
    try { var s = JSON.parse(localStorage.getItem("fin_" + key) || "{}"); ids.forEach(function (id) { if (typeof s[id] === "string") PX.$(id).value = s[id]; }); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll("input.money"), money);
    PX.watch(ids, function () {
      run();
      try { var o = {}; ids.forEach(function (id) { o[id] = PX.$(id).value; }); localStorage.setItem("fin_" + key, JSON.stringify(o)); } catch (e) {}
    }, 120);
    FN.on("reset", function () {
      ids.forEach(function (id) { var e = PX.$(id); e.value = def[id]; if (e.classList.contains("money")) e.dispatchEvent(new Event("refresh")); });
      try { localStorage.removeItem("fin_" + key); } catch (e) {}
      run(); PX.msg("");
    });
    run();
  };
})();
