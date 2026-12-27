/* یکدست‌سازی نقل‌قول و نشانه‌گذاری فارسی. بخش‌های انگلیسی، عددها، نشانی‌ها و ایمیل‌ها دست‌نخورده می‌مانند. */
(function () {
  "use strict";
  var FA = "\u0621-\u063A\u0641-\u065F\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06C0\u06D5\u06F0-\u06F9\u200c";
  var isFa = new RegExp("[" + FA + "]");
  function fix(text, o) {
    var keep = [], changes = 0;
    function count(a, b) { if (a !== b) changes++; return b; }
    var s = String(text).replace(/(https?:\/\/|www\.)[^\s«»"،؛]+[^\s«»"،؛.,;?!)]|[\w.+-]+@[\w-]+(\.[\w-]+)+/g, function (m) { keep.push(m); return "\uE000" + (keep.length - 1) + "\uE001"; });
    if (o.quotes) s = s.replace(/["“]([^"“”\n]*)["”]|„([^“”\n]*)[“”]/g, function (m, a, b) { var x = a != null ? a : b; return isFa.test(x) ? count(m, "«" + x.trim() + "»") : m; });
    if (o.dots) s = s.replace(/\.{3,}|\. \. \./g, function (m) { return count(m, "…"); });
    if (o.marks) s = s.replace(/[,;?]/g, function (m, i, all) {
      var prev = all.slice(Math.max(0, i - 40), i).replace(/[\s»"'”)\]!.…?؟]+$/, "").slice(-1), next = all.slice(i + 1, i + 41).replace(/^[\s«"'“(\[]+/, "").charAt(0);
      if (/\d/.test(all.charAt(i - 1)) && /\d/.test(all.charAt(i + 1))) return m;
      if (/[۰-۹]/.test(all.charAt(i - 1)) && /[۰-۹]/.test(all.charAt(i + 1))) return m;
      var yes = isFa.test(prev) || (isFa.test(next) && !/[A-Za-z]/.test(prev));
      return yes ? count(m, m === "," ? "،" : m === ";" ? "؛" : "؟") : m;
    });
    if (o.spacing) {
      var rules = [
        [new RegExp("([^\\s])[ \\t]+([،؛؟»])", "g"), "$1$2"],
        [new RegExp("([" + FA + "»)])[ \\t]+([.!:…])", "g"), "$1$2"],
        [new RegExp("([،؛؟])(?=[^\\s»)\\]،؛؟.!\"'…\\n])", "g"), "$1 "],
        [new RegExp("([" + FA + "»][.!:])(?=[\u0621-\u063A\u0641-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC«])", "g"), "$1 "],
        [/([«(])[ \t]+/g, "$1"],
        [/[ \t]+\)/g, ")"],
        [new RegExp("([" + FA + "])([«(])", "g"), "$1 $2"],
        [new RegExp("([»)])(?=[" + FA.replace("\\u200c", "") + "])", "g"), "$1 "],
        [/([^\s\n])[ \t]{2,}(?=[^\s])/g, "$1 "],
      ];
      rules.forEach(function (r) { s = s.replace(r[0], function () { var m = arguments[0], args = arguments; return count(m, r[1].replace(/\$(\d)/g, function (_, n) { return args[+n] || ""; })); }); });
    }
    s = s.replace(/\uE000(\d+)\uE001/g, function (_, i) { return keep[+i]; });
    return { text: s, changes: changes };
  }
  PX.logic.punct = { fix: fix };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var r = fix($("src").value, { quotes: $("quotes").checked, marks: $("marks").checked, dots: $("dots").checked, spacing: $("spacing").checked });
    $("dst").value = r.text;
    PX.stats("stat", [["تغییر انجام‌شده", PX.fa(r.changes)]]);
  }
  PX.watch(["src", "quotes", "marks", "dots", "spacing"], go, 150);
  PX.std({ file: "text.txt", bom: true, clear: function () { $("dst").value = ""; }, sample: 'او گفت : "پژوهش تمام شد" , اما ... آیا نتایج معتبرند ? بله ; نشانی https://example.com/a,b دست نمی‌خورد و English text, stays as is.' });
  go();
})();
