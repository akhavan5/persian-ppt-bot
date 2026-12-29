/* همبستگی پیرسون و اسپیرمن برای دو یا چند متغیر. */
(function () {
  "use strict";
  function ranks(a) {
    var idx = a.map(function (v, i) { return [v, i]; }).sort(function (x, y) { return x[0] - y[0]; }), out = [];
    for (var i = 0; i < idx.length;) {
      var j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (var k = i; k <= j; k++) out[idx[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return out;
  }
  function pearson(x, y) {
    var mx = ST.mean(x), my = ST.mean(y), s = 0, a = 0, b = 0;
    for (var i = 0; i < x.length; i++) { s += (x[i] - mx) * (y[i] - my); a += (x[i] - mx) * (x[i] - mx); b += (y[i] - my) * (y[i] - my); }
    var r = a && b ? Math.max(-1, Math.min(1, s / Math.sqrt(a * b))) : NaN, n = x.length, df = n - 2;
    var p = !isFinite(r) ? NaN : Math.abs(r) === 1 ? 0 : ST.tP(r * Math.sqrt(df / (1 - r * r)), df);
    return { r: r, p: p, n: n };
  }
  function spearman(x, y) { return pearson(ranks(x), ranks(y)); }
  // فاصله‌ی اطمینان ۹۵٪ با تبدیل فیشر
  function ci(r, n) { if (n < 4 || Math.abs(r) >= 1) return null; var z = Math.atanh(r), h = 1.959964 / Math.sqrt(n - 3); return [Math.tanh(z - h), Math.tanh(z + h)]; }
  function strength(r) { r = Math.abs(r); return r >= 0.7 ? "قوی" : r >= 0.4 ? "متوسط" : r >= 0.2 ? "ضعیف" : "بسیار ضعیف یا هیچ"; }
  PX.logic.corr = { pearson: pearson, spearman: spearman, ranks: ranks };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var m = ST.matrix($("src").value), rows = ST.complete(m);
    function fail(t) { ST.render([]); PX.msg(t, "err"); }
    if (!$("src").value.trim()) return fail("");
    if (m.bad) return fail(PX.fa(m.bad) + " خانه عدد نیست؛ داده را بررسی کن.");
    if (m.k < 2 || rows.length < 3) return fail("دست‌کم دو ستون و سه سطر کامل لازم است.");
    if (m.k > 30) return fail("حداکثر ۳۰ متغیر.");
    PX.msg("");
    var cols = m.names.map(function (_, j) { return rows.map(function (r) { return r[j]; }); }), pairs = [], out = [];
    for (var i = 0; i < m.k; i++) for (var j = i + 1; j < m.k; j++) pairs.push([i, j]);
    [["pearson", "پیرسون", pearson], ["spearman", "اسپیرمن", spearman]].forEach(function (t) {
      if ($("method").value !== "both" && $("method").value !== t[0]) return;
      out.push({ title: "همبستگی " + t[1], head: ["متغیرها", "ضریب r", "p (دوطرفه)", "n", "شدت", "معناداری در ۰٫۰۵"], rows: pairs.map(function (q) {
        var c = t[2](cols[q[0]], cols[q[1]]);
        return [m.names[q[0]] + " و " + m.names[q[1]], ST.f(c.r), ST.p(c.p), PX.fa(c.n), isFinite(c.r) ? strength(c.r) : "—", !isFinite(c.p) ? "—" : c.p < 0.05 ? "معنادار" : "معنادار نیست"];
      }) });
      if (m.k === 2 && t[0] === "pearson") {
        var c = pearson(cols[0], cols[1]), iv = ci(c.r, c.n);
        if (iv) out[out.length - 1].note = "فاصله‌ی اطمینان ۹۵٪ برای r: از " + ST.f(iv[0]) + " تا " + ST.f(iv[1]) + "؛ ضریب تعیین r² = " + ST.f(c.r * c.r) + ".";
      }
    });
    if (rows.length < m.rows.length) out.push({ note: PX.fa(m.rows.length - rows.length) + " سطرِ دارای خانه‌ی خالی کنار گذاشته شد." });
    var use = $("method").value === "spearman" ? spearman : pearson, label = use === spearman ? "اسپیرمن" : "پیرسون";
    out.push(ST.report(pairs.slice(0, 15).map(function (q) {
      var c = use(cols[q[0]], cols[q[1]]), a = "«" + m.names[q[0]] + "»", b = "«" + m.names[q[1]] + "»";
      if (!isFinite(c.r)) return "برای " + a + " و " + b + " ضریب همبستگی قابل محاسبه نیست.";
      var stats = " (r = " + ST.f(c.r) + "، " + ST.pText(c.p) + "، n = " + PX.fa(c.n) + ")";
      return c.p < 0.05 ? "بر اساس آزمون همبستگی " + label + "، بین " + a + " و " + b + " رابطه‌ی " + (c.r > 0 ? "مثبت" : "منفی") + "، " + strength(c.r) + " و معناداری وجود دارد" + stats + "."
        : "بر اساس آزمون همبستگی " + label + "، بین " + a + " و " + b + " رابطه‌ی معناداری مشاهده نشد" + stats + ".";
    })));
    ST.render(out);
  }
  PX.watch(["src", "method"], go, 250);
  ST.wire("correlation");
  ST.sample({ src: "ساعت مطالعه\tنمره\n2\t11\n4\t13\n5\t14\n3\t12.5\n8\t18\n7\t16\n6\t17\n1\t10" }, go);
  go();
})();
