/* محاسبه‌ی مالیات بر ارزش افزوده: افزودن به مبلغ یا جداکردن از مبلغ کل، چند قلم کالا و تسویه‌ی مالیات فروش و خرید. */
(function () {
  "use strict";
  var F = PX.fin;
  // mode: add (مبلغ بدون مالیات) | extract (مبلغ با مالیات) ← {base, tax, total}
  function split(amount, rate, mode) {
    var base = mode === "extract" ? Math.round(amount * 100 / (100 + rate)) : Math.round(amount);
    var tax = mode === "extract" ? Math.round(amount) - base : Math.round(base * rate / 100);
    return { base: base, tax: tax, total: base + tax };
  }
  // «شرح | تعداد | قیمت واحد» یا «شرح: مبلغ» یا فقط مبلغ
  function parse(text) {
    return PX.lines(text).map(function (l) {
      var p = l.split(/[|\t]/).map(function (s) { return s.trim(); });
      if (p.length >= 3) { var q = F.parse(p[p.length - 2]), u = F.parse(p[p.length - 1]); return q >= 0 && u >= 0 ? { name: p.slice(0, -2).join(" "), v: q * u } : null; }
      return F.items(l)[0] || null;
    }).filter(Boolean);
  }
  PX.logic.vat = { split: split, parse: parse };

  if (typeof document === "undefined" || !PX.$("lines")) return;
  var $ = PX.$, out = [];
  function run() {
    var rate = F.val("rate"), mode = $("mode").value, items = parse($("lines").value); out = [];
    if (!(rate >= 0 && rate <= 100) || !items.length) { PX.stats("stat", []); F.table("tbl", []); $("words").textContent = ""; PX.msg(items.length ? "نرخ را بین ۰ تا ۱۰۰ وارد کن." : "مبلغ یا قلم‌ها را بنویس.", items.length ? "err" : ""); }
    else {
      PX.msg("");
      var rows = items.map(function (x) { var s = split(x.v, rate, mode); return [x.name, s.base, s.tax, s.total]; });
      var sum = rows.reduce(function (a, r) { return [a[0] + r[1], a[1] + r[2], a[2] + r[3]]; }, [0, 0, 0]);
      PX.stats("stat", [["مبلغ بدون مالیات (تومان)", F.fmt(sum[0])], ["ارزش افزوده " + F.fmt(rate, 2) + "٪", F.fmt(sum[1])], ["قابل پرداخت", F.fmt(sum[2])]]);
      F.table("tbl", rows.map(function (r) { return [r[0], F.fmt(r[1]), F.fmt(r[2]), F.fmt(r[3])]; }));
      var w = ""; try { w = "قابل پرداخت به حروف: " + PX.logic.n2w.toWords(String(sum[2])) + " تومان"; } catch (e) {}
      $("words").textContent = w;
      out = [["شرح", "مبلغ بدون مالیات", "مالیات", "جمع"]].concat(rows, [["جمع کل", sum[0], sum[1], sum[2]]]);
    }
    var s = F.val("sales"), b = F.val("buys") || 0;
    if (s >= 0 && rate >= 0) {
      var d = Math.round(s * rate / 100) - Math.round(b * rate / 100);
      $("settle").textContent = "مالیات فروش " + F.fmt(s * rate / 100) + " و اعتبار خرید " + F.fmt(b * rate / 100) + " تومان؛ " + (d >= 0 ? "مبلغ قابل پرداخت: " : "اعتبار منتقل‌شده به دوره‌ی بعد: ") + F.fmt(Math.abs(d)) + " تومان";
    } else $("settle").textContent = "";
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-rate]"), function (b) { b.onclick = function () { $("rate").value = b.getAttribute("data-rate"); PX.fire($("rate")); }; });
  F.init("vat", ["rate", "mode", "lines", "sales", "buys"], run);
  F.on("csv", function () { F.csv("vat.csv", out); });
})();
