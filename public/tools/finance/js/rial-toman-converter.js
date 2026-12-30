/* تبدیل ریال و تومان (و ریال جدید پس از حذف چهار صفر): یک عدد، یک ستون کپی‌شده از اکسل یا همه‌ی عددهای یک متن. */
(function () {
  "use strict";
  var F = PX.fin;
  var DIR = { t2r: [10, "ریال"], r2t: [0.1, "تومان"], r2n: [0.0001, "ریال جدید"], t2n: [0.001, "ریال جدید"], n2t: [1000, "تومان"] };
  var NUM = /[0-9۰-۹٠-٩]+(?:[,٬][0-9۰-۹٠-٩]{3})*(?:[.٫][0-9۰-۹٠-٩]+)?/g;
  function group(v, fa) {
    var s = String(Math.round(v * 10000) / 10000).split(".");
    var t = PX.sep(s[0]) + (s[1] ? "." + s[1] : "");
    return fa ? PX.fa(t).replace(/,/g, "٬").replace(".", "٫") : t;
  }
  // scope: lines (هر خط یک مبلغ) | text (همه‌ی عددهای متن)
  function convert(text, dir, fa, scope) {
    var k = DIR[dir][0], values = [], bad = 0;
    function one(m) { var v = F.parse(m) * k; values.push([F.parse(m), v]); return group(v, fa); }
    var out = scope === "text" ? String(text).replace(NUM, one) : PX.lines(text).map(function (l) {
      if (!l.trim()) return "";
      var s = l.replace(/\s*(تومان|ریال)\s*$/, "").trim(), v = F.parse(s);
      if (isNaN(v)) { bad++; return l; }
      return one(s);
    }).join("\n");
    return { text: out, values: values, unit: DIR[dir][1], bad: bad };
  }
  PX.logic.rial = { convert: convert };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, res = null;
  function run() {
    res = convert($("src").value, $("dir").value, $("digits").value === "fa", $("scope").value);
    $("dst").value = res.values.length ? res.text : "";
    var st = [];
    if (res.values.length === 1) {
      var v = res.values[0][1], per = res.unit === "ریال جدید" ? 100 : 10, parts = Math.round(v * per), whole = Math.floor(parts / per), frac = parts % per;
      var readable = F.short(whole) + " " + res.unit + (frac ? " و " + PX.fa(frac) + " " + (res.unit === "ریال جدید" ? "قران" : "ریال") : "");
      st = [[res.unit, group(v, true)], ["خوانا", readable]];
    } else if (res.values.length > 1) {
      var sum = res.values.reduce(function (a, x) { return a + x[1]; }, 0);
      st = [["مبلغ تبدیل‌شده", PX.fa(res.values.length)]];
      if ($("scope").value === "lines") st.push(["جمع (" + res.unit + ")", group(sum, true)]);
    }
    PX.stats("stat", st);
    PX.msg(res.bad ? PX.fa(res.bad) + " خط عدد خالص نبود و دست‌نخورده ماند؛ برای متن‌دار، «همه‌ی عددهای متن» را انتخاب کن." : "", res.bad ? "err" : "");
  }
  F.init("rial", ["src", "dir", "digits", "scope"], run);
  PX.std({ file: "converted.txt", sample: "2500000\n۱۲٬۵۰۰٬۰۰۰\n98000", clear: function () { $("dst").value = ""; PX.stats("stat", []); PX.fire($("src")); } });
  F.on("csv", function () { F.csv("rial-toman.csv", [["مبلغ اولیه", "تبدیل‌شده (" + (res ? res.unit : "") + ")"]].concat(res ? res.values : [])); });
})();
