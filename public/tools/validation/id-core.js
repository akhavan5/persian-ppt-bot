/* هسته‌ی ابزارهای هویت و اعتبارسنجی ایرانی: کد ملی، شناسه‌ی ملی، کارت بانکی، شبا و بررسی گروهی.
   شماره‌ها در هیچ‌جا ذخیره نمی‌شوند (localStorage هم استفاده نمی‌شود) و این کد چیزی ارسال نمی‌کند. روی persian-core.js (PX) سوار است. */
(function () {
  "use strict";
  var V = (PX.id = {});
  V.digits = function (s) { return PX.en(String(s == null ? "" : s)).replace(/[\s\-_.\u200c\u200e\u200f٬,]/g, ""); };
  function same(s) { return /^(\d)\1+$/.test(s); }
  // کد ملی ۱۰ رقمی؛ ۸ یا ۹ رقم = صفرهای ابتدایی افتاده (مثلاً در اکسل)
  V.national = function (raw) {
    var s = V.digits(raw), r = { value: s, ok: false, note: "" };
    if (!/^\d+$/.test(s)) r.note = "فقط رقم باید باشد";
    else if (s.length < 8 || s.length > 10) r.note = "کد ملی ۱۰ رقم است (" + PX.fa(s.length) + " رقم وارد شده)";
    else {
      var p = ("00" + s).slice(-10), sum = 0;
      for (var i = 0; i < 9; i++) sum += +p[i] * (10 - i);
      var m = sum % 11, c = m < 2 ? m : 11 - m;
      r.value = p;
      if (same(p) || p.slice(3, 9) === "000000") r.note = "الگوی نامعتبر";
      else if (+p[9] !== c) r.note = "رقم کنترل نمی‌خواند؛ احتمالاً یک رقم اشتباه یا جابه‌جا شده";
      else {
        r.ok = true;
        if (p !== s) r.note = "صفر ابتدایی اضافه شد";
        var city = PX.idData.cities[p.slice(0, 3)];
        r.city = city ? city[0] : ""; r.province = city ? PX.idData.provinces[city[1]] || "" : "";
      }
    }
    return r;
  };
  // شناسه‌ی ملی اشخاص حقوقی (۱۱ رقم)
  V.legal = function (raw) {
    var s = V.digits(raw), r = { value: s, ok: false, note: "" };
    if (!/^\d{11}$/.test(s)) r.note = "شناسه‌ی ملی شرکت ۱۱ رقم است";
    else {
      var d = +s[9] + 2, k = [29, 27, 23, 19, 17, 29, 27, 23, 19, 17], sum = 0;
      for (var i = 0; i < 10; i++) sum += (+s[i] + d) * k[i];
      var m = sum % 11; if (m === 10) m = 0;
      if (same(s) || s.slice(3, 9) === "000000") r.note = "الگوی نامعتبر";
      else if (m !== +s[10]) r.note = "رقم کنترل نمی‌خواند";
      else r.ok = true;
    }
    return r;
  };
  V.card = function (raw) {
    var s = V.digits(raw), r = { value: s, ok: false, note: "", bank: PX.idData.cards[s.slice(0, 6)] || "" };
    if (!/^\d+$/.test(s)) r.note = "فقط رقم باید باشد";
    else if (s.length !== 16) r.note = "شماره‌ی کارت ۱۶ رقم است (" + PX.fa(s.length) + " رقم وارد شده)";
    else {
      var sum = 0;
      for (var i = 0; i < 16; i++) { var x = +s[i] * (i % 2 ? 1 : 2); sum += x > 9 ? x - 9 : x; }
      if (sum % 10 || same(s)) r.note = "رقم کنترل نمی‌خواند؛ شماره را دوباره ببین";
      else r.ok = true;
    }
    return r;
  };
  var MERGED = { "052": "بانک سپه", "063": "بانک سپه", "065": "بانک سپه", "073": "بانک سپه", "079": "بانک سپه", "062": "بانک ملی ایران" };
  V.sheba = function (raw) {
    var s = V.digits(raw).toUpperCase().replace(/^IR/, ""), r = { value: s, ok: false, note: "", bank: "" };
    if (!/^\d+$/.test(s)) r.note = "بعد از IR فقط رقم باید باشد";
    else if (s.length !== 24) r.note = "شبا IR و ۲۴ رقم است (" + PX.fa(s.length) + " رقم وارد شده)";
    else {
      var code = s.slice(2, 5), t = s.slice(2) + "1827" + s.slice(0, 2), m = 0; // I=18 ، R=27
      for (var i = 0; i < t.length; i++) m = (m * 10 + +t[i]) % 97;
      r.value = "IR" + s; r.code = code; r.bank = PX.idData.sheba[code] || "";
      r.merged = MERGED[code] || "";
      if (m !== 1) r.note = "رقم‌های کنترل نمی‌خوانند؛ شبا اشتباه وارد شده";
      else r.ok = true;
    }
    return r;
  };
  V.group = function (s, n) { return s.replace(new RegExp("(.{" + n + "})(?=.)", "g"), "$1 "); };
  // هر خط: شماره، با یا بدون نام ← {label, num}
  V.rows = function (text) {
    return PX.lines(text).filter(function (l) { return l.trim(); }).map(function (l) {
      var en = PX.en(l), best = null, re = /(IR[ \-]?)?\d(?:[ \-]?\d)*/gi, m;
      while ((m = re.exec(en))) if (!best || m[0].replace(/\D/g, "").length > best[0].replace(/\D/g, "").length) best = m;
      if (!best) return { label: l.trim(), num: "" };
      return { label: (en.slice(0, best.index) + " " + en.slice(best.index + best[0].length)).replace(/^[\s,;:|\t]+|[\s,;:|\t]+$/g, "").replace(/\s+/g, " "), num: best[0].trim() };
    });
  };
  // بررسی گروهی: جدول، خلاصه، شماره‌های تکراری و CSV
  V.bulk = function (check, extra) {
    var $ = PX.$, out = [];
    function run() {
      var seen = {}, rows = V.rows($("bulk").value), bad = 0, dup = 0;
      var res = rows.map(function (x) {
        var r = check(x.num || x.label), st = r.ok ? "درست" : "نادرست", note = r.note;
        if (!r.ok) bad++;
        else if (seen[r.value]) { dup++; note = (note ? note + "؛ " : "") + "تکراری"; }
        seen[r.value] = 1;
        return [x.num ? x.label : "", x.num ? r.value : x.label, st].concat(extra ? [r.bank || r.city || ""] : [], [note]);
      });
      $("bsum").textContent = res.length ? PX.fa(res.length) + " ردیف: " + PX.fa(res.length - bad) + " درست، " + PX.fa(bad) + " نادرست" + (dup ? "، " + PX.fa(dup) + " تکراری" : "") : "";
      PX.$("bwrap").hidden = !res.length;
      var tb = $("btbl"); tb.textContent = "";
      res.forEach(function (row) { tb.appendChild(PX.el("tr", row[2] === "درست" ? {} : { "class": "badrow" }, row.map(function (c, i) { return PX.el("td", i === 1 ? { "class": "num", text: c } : { text: c }); }))); });
      var head = ["نام / توضیح", "شماره", "وضعیت"].concat(extra ? [extra] : [], ["یادداشت"]);
      // ="..." تا اکسل صفر ابتدایی و رقم‌های آخر شماره‌های بلند را خراب نکند
      out = [head].concat(res.map(function (row) { return row.map(function (c, i) { return i === 1 && /^\d+$/.test(c) ? '="' + c + '"' : c; }); }));
    }
    PX.watch(["bulk"], run, 200);
    $("bcsv").addEventListener("click", function () {
      if (out.length < 2) return PX.msg("اول فهرست را در کادر بررسی گروهی بچسبان.", "err");
      var csv = out.map(function (r) {
        return r.map(function (c) {
          var s = String(c); if (/^[=+\-@]/.test(s) && !/^="\d+"$/.test(s)) s = "'" + s;
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        }).join(",");
      }).join("\r\n");
      PX.download("check-result.csv", csv, "text/csv", true); PX.msg("فایل نتیجه آماده شد ✓", "ok");
    });
    $("bclr").addEventListener("click", function () { $("bulk").value = ""; run(); PX.msg(""); });
    run();
  };
  // نمایش نتیجه‌ی تکی
  V.show = function (r, rows, typed) {
    var box = PX.$("out"); box.textContent = "";
    if (!typed) return;
    box.appendChild(PX.el("p", { "class": "verdict " + (r.ok ? "good" : "bad"), text: r.ok ? "✓ ساختار شماره درست است" : "✗ " + r.note }));
    rows.forEach(function (x) {
      if (!x[1]) return;
      var kids = [PX.el("div", {}, [PX.el("b", { text: x[0] }), PX.el("span", { "class": x[3] ? "num" : "", text: x[1] })])];
      if (x[2]) { var b = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", text: "کپی", "aria-label": "کپی " + x[0] }); b.onclick = function () { PX.copy(x[2]); }; kids.push(b); }
      box.appendChild(PX.el("div", { "class": "copyrow" }, kids));
    });
  };
  V.single = function (render) {
    var i = PX.$("num");
    function run() { render(i.value.trim()); }
    i.addEventListener("input", run);
    PX.$("clr").addEventListener("click", function () { i.value = ""; run(); i.focus(); PX.msg(""); });
    run();
  };
})();
