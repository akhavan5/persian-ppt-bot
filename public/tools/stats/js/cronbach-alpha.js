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
  // هر سطر «نام بُعد: 1-5, 8»
  function dims(text, k) {
    var out = [], bad = false;
    PX.lines(String(text)).forEach(function (line) {
      if (!line.trim()) return;
      var m = /^(.*?)[:=：]([^:=]+)$/.exec(line.trim()), list = [];
      if (!m) { bad = true; return; }
      PX.en(m[2]).replace(/تا/g, "-").replace(/\s*[-–]\s*/g, "-").split(/[,،;؛\s]+(?![-–])/).forEach(function (part) {
        if (!part) return;
        var r = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim());
        if (!r) { bad = true; return; }
        for (var i = +r[1]; i <= +(r[2] || r[1]) && i - r[1] < 500; i++) { if (i < 1 || i > k) bad = true; else if (list.indexOf(i - 1) < 0) list.push(i - 1); }
      });
      if (list.length < 2) bad = true; else out.push({ name: m[1].trim() || "بُعد " + PX.fa(out.length + 1), items: list });
    });
    return { list: out, bad: bad };
  }
  PX.logic.cronbach = { alpha: alpha, items: items, dims: dims };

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
    var out = [
      { title: "آلفای کرونباخ", head: ["تعداد گویه", "تعداد پاسخ‌دهنده", "آلفا", "تفسیر رایج"], rows: [[PX.fa(m.k), PX.fa(rows.length), ST.f(a), level(a)]], note: dropped ? PX.fa(dropped) + " سطر به‌دلیل داده‌ی خالی کنار گذاشته شد." : "" },
      { title: "تحلیل گویه‌ها", head: ["گویه", "میانگین", "انحراف معیار", "همبستگی با جمع سایر گویه‌ها", "آلفا در صورت حذف"], rows: items(rows).map(function (it, j) { return [m.names[j], ST.f(it.mean), ST.f(it.sd), ST.f(it.r), ST.f(it.without)]; }) },
    ];
    var text = ["پایایی پرسش‌نامه با آلفای کرونباخ بررسی شد. ضریب آلفا برای " + PX.fa(m.k) + " گویه و " + PX.fa(rows.length) + " پاسخ‌دهنده برابر " + ST.f(a) + " به دست آمد" + (a >= 0.7 ? " که از مرز رایج ۰٫۷ بیشتر است و پایایی قابل قبولی را نشان می‌دهد." : " که از مرز رایج ۰٫۷ کمتر است.")];
    var d = dims($("dims").value, m.k);
    if (d.bad) PX.msg("تعریف ابعاد را بررسی کن؛ هر سطر مثل «رضایت: 1-5» و دست‌کم دو گویه.", "err");
    if (d.list.length) {
      var table = d.list.map(function (x) {
        var sub = rows.map(function (r) { return x.items.map(function (j) { return r[j]; }); }), v = alpha(sub), scores = sub.map(ST.mean);
        text.push("آلفای بُعد «" + x.name + "» (" + PX.fa(x.items.length) + " گویه) برابر " + ST.f(v) + " بود.");
        return [x.name, PX.fa(x.items.length), ST.f(v), isFinite(v) ? level(v) : "—", ST.f(ST.mean(scores)), ST.f(ST.sd(scores))];
      });
      out.splice(1, 0, { title: "آلفای هر بُعد", head: ["بُعد", "تعداد گویه", "آلفا", "تفسیر رایج", "میانگین نمره‌ی بُعد", "انحراف معیار"], rows: table });
    }
    out.push(ST.report(text));
    ST.render(out);
  }
  PX.watch(["src", "rev", "lo", "hi", "dims"], go, 250);
  ST.wire("cronbach-alpha");
  ST.sample({ src: "q1\tq2\tq3\tq4\n4\t5\t4\t4\n3\t3\t2\t3\n5\t5\t5\t4\n2\t2\t3\t2\n4\t4\t4\t5\n3\t4\t3\t3\n5\t4\t5\t5\n1\t2\t1\t2", rev: "", dims: "" }, go);
  go();
})();
