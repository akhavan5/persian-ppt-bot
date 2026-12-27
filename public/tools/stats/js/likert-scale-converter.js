/* تبدیل مقیاس لیکرت: برچسب فارسی به عدد، تغییر طیف (۱–۵ به ۱–۷ یا ۰–۱۰۰) و نمره‌گذاری معکوس. */
(function () {
  "use strict";
  var SETS = {
    agree: ["کاملاً مخالفم", "مخالفم", "نظری ندارم", "موافقم", "کاملاً موافقم"],
    amount: ["خیلی کم", "کم", "متوسط", "زیاد", "خیلی زیاد"],
    often: ["هرگز", "به‌ندرت", "گاهی", "اغلب", "همیشه"],
    satisfy: ["کاملاً ناراضی", "ناراضی", "متوسط", "راضی", "کاملاً راضی"],
  };
  function key(s) { return String(s).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u200c\s]/g, ""); }
  var LABELS = {};
  Object.keys(SETS).forEach(function (k) { SETS[k].forEach(function (l, i) { LABELS[key(l)] = i + 1; }); });
  [["کاملا مخالف", 1], ["مخالف", 2], ["ممتنع", 3], ["بی‌نظر", 3], ["تاحدی", 3], ["موافق", 4], ["کاملا موافق", 5], ["بسیار کم", 1], ["بسیار زیاد", 5]].forEach(function (x) { LABELS[key(x[0])] = x[1]; });
  function convert(v, o) { if (o.reverse) v = o.a + o.b - v; return (v - o.a) / (o.b - o.a) * (o.d - o.c) + o.c; }
  PX.logic.likert = { convert: convert, label: function (s) { return LABELS[key(s)] || null; } };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var raw = PX.lines($("src").value).filter(function (l) { return l.trim(); }).map(function (l) {
      // برچسب‌ها فاصله دارند؛ پس فقط با تب، ویرگول یا نقطه‌ویرگول جدا می‌شوند
      if (/[\t,;،؛]/.test(l)) return l.split(/[\t,;،؛]/).map(function (c) { return c.trim(); });
      var t = l.trim(); return LABELS[key(t)] ? [t] : t.split(/\s+/);
    });
    var src = $("from").value.split("-").map(Number), dst = $("to").value.split("-").map(Number), o = { a: src[0], b: src[1], c: dst[0], d: dst[1], reverse: $("reverse").checked };
    var cols = (PX.en($("cols").value).match(/\d+/g) || []).map(Number), bad = 0, out = [], head = null;
    if (raw.length > 1 && raw[0].every(function (c) { return ST.num(c) === null && !LABELS[key(c)]; })) head = raw.shift();
    var rows = raw.map(function (r) {
      return r.map(function (c, j) {
        if (c === "") return "";
        var v = ST.num(c), l = LABELS[key(c)];
        if (v === null && l && o.b - o.a === 4) v = o.a + l - 1;
        if (v === null || v < o.a || v > o.b) { bad++; return "؟"; }
        var only = cols.length && cols.indexOf(j + 1) < 0;
        var x = convert(v, { a: o.a, b: o.b, c: o.c, d: o.d, reverse: o.reverse && !only });
        return String(Math.round(x * 100) / 100);
      });
    });
    var k = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    PX.msg(bad ? PX.fa(bad) + " مقدار خارج از طیف مبدأ یا ناشناخته بود و با «؟» مشخص شد." : "", "err");
    $("dst").value = (head ? [head] : []).concat(rows).map(function (r) { return r.join("\t"); }).join("\n");
    if (rows.length) {
      var names = []; for (var j = 0; j < k; j++) names.push((head && head[j]) || "گویه " + PX.fa(j + 1));
      out.push({ title: "داده‌ی تبدیل‌شده", head: names, rows: rows.slice(0, 500).map(function (r) { return names.map(function (_, j) { return r[j] === undefined ? "" : r[j]; }); }), note: rows.length > 500 ? "فقط ۵۰۰ سطر اول در جدول آمده؛ کادر نتیجه کامل است." : "" });
    }
    ST.render(out);
  }
  PX.watch(["src", "from", "to", "reverse", "cols"], go, 250);
  ST.wire("likert");
  // کپی و CSV این ابزار همه‌ی سطرها را از کادر نتیجه برمی‌دارند
  $("cp").onclick = function () { $("dst").value ? PX.copy($("dst").value) : PX.msg("داده‌ای نیست.", "err"); };
  $("csv").onclick = function () { $("dst").value ? PX.download("likert.csv", TX.csv($("dst").value.split("\n").map(function (l) { return l.split("\t"); })), "text/csv", true) : PX.msg("داده‌ای نیست.", "err"); };
  ST.sample({ src: "کاملاً موافقم\tموافقم\tمخالفم\nموافقم\tنظری ندارم\tکاملاً مخالفم\n5\t4\t2" }, go);
  go();
})();
