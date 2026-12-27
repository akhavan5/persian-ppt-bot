/* آلفای کرونباخ از ماتریس داده: هر سطر یک پاسخ‌دهنده، هر ستون یک گویه. */
(function () {
  "use strict";
  function alpha(rows) {
    var k = rows[0].length, sumVar = 0;
    for (var j = 0; j < k; j++) sumVar += ST.variance(rows.map(function (r) { return r[j]; }));
    var total = ST.variance(rows.map(ST.sum));
    return total > 0 ? k / (k - 1) * (1 - sumVar / total) : NaN;
  }
  function corr(a, b) {
    var ma = ST.mean(a), mb = ST.mean(b), s = 0, x = 0, y = 0;
    for (var i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) * (a[i] - ma); y += (b[i] - mb) * (b[i] - mb); }
    return s / Math.sqrt(x * y);
  }
  function items(rows) {
    return rows[0].map(function (_, j) {
      var col = rows.map(function (r) { return r[j]; }), rest = rows.map(function (r) { return ST.sum(r) - r[j]; });
      return { mean: ST.mean(col), sd: ST.sd(col), r: corr(col, rest), without: rows[0].length > 2 ? alpha(rows.map(function (r) { return r.filter(function (_, i) { return i !== j; }); })) : NaN };
    });
  }
  function level(a) { return a >= 0.9 ? "عالی" : a >= 0.8 ? "خوب" : a >= 0.7 ? "قابل قبول" : a >= 0.6 ? "مرزی" : "ضعیف"; }
  PX.logic.cronbach = { alpha: alpha, items: items };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var m = ST.matrix($("src").value, "گویه "), rows = ST.complete(m).map(function (r) { return r.slice(); });
    function fail(t) { $("big").textContent = ""; ST.render([]); PX.msg(t, "err"); }
    if (!$("src").value.trim()) { fail(""); return; }
    if (m.bad) return fail(PX.fa(m.bad) + " خانه عدد نیست؛ داده را بررسی کن.");
    if (m.k < 2 || rows.length < 2) return fail("دست‌کم دو گویه (ستون) و دو پاسخ‌دهنده (سطر) لازم است.");
    var rev = PX.en($("rev").value).match(/\d+/g) || [], lo = ST.num($("lo").value), hi = ST.num($("hi").value);
    if (rev.length) {
      if (lo === null || hi === null || hi <= lo) return fail("برای گویه‌های معکوس، کمترین و بیشترین نمره را درست وارد کن.");
      rev.forEach(function (n) { var j = n - 1; if (j >= 0 && j < m.k) rows.forEach(function (r) { r[j] = lo + hi - r[j]; }); });
    }
    var a = alpha(rows);
    if (!isFinite(a)) return fail("واریانس نمره‌ی کل صفر است؛ آلفا قابل محاسبه نیست.");
    PX.msg(a < 0 ? "آلفای منفی معمولاً یعنی گویه‌ی معکوس‌نشده دارید." : "", "err");
    $("big").textContent = "α = " + ST.f(a);
    var dropped = m.rows.length - rows.length;
    ST.render([
      { title: "آلفای کرونباخ", head: ["تعداد گویه", "تعداد پاسخ‌دهنده", "آلفا", "تفسیر رایج"], rows: [[PX.fa(m.k), PX.fa(rows.length), ST.f(a), level(a)]], note: dropped ? PX.fa(dropped) + " سطر به‌دلیل داده‌ی خالی کنار گذاشته شد." : "" },
      { title: "تحلیل گویه‌ها", head: ["گویه", "میانگین", "انحراف معیار", "همبستگی با جمع سایر گویه‌ها", "آلفا در صورت حذف"], rows: items(rows).map(function (it, j) { return [m.names[j], ST.f(it.mean), ST.f(it.sd), ST.f(it.r), ST.f(it.without)]; }) },
    ]);
  }
  PX.watch(["src", "rev", "lo", "hi"], go, 250);
  ST.wire("cronbach-alpha");
  ST.sample({ src: "q1\tq2\tq3\tq4\n4\t5\t4\t4\n3\t3\t2\t3\n5\t5\t5\t4\n2\t2\t3\t2\n4\t4\t4\t5\n3\t4\t3\t3\n5\t4\t5\t5\n1\t2\t1\t2", rev: "" }, go);
  go();
})();
