/* آمار توصیفی برای یک یا چند ستون. */
(function () {
  "use strict";
  // چارک با درون‌یابی خطی (مانند QUARTILE.INC اکسل)
  function quantile(s, q) { var h = (s.length - 1) * q, i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] === undefined ? s[i] : s[i + 1]) - s[i]); }
  function describe(a) {
    var s = a.slice().sort(function (x, y) { return x - y; }), n = a.length, m = ST.mean(a), v = n > 1 ? ST.variance(a) : NaN, sd = Math.sqrt(v);
    var freq = new Map(), top = 0;
    s.forEach(function (x) { var c = (freq.get(x) || 0) + 1; freq.set(x, c); if (c > top) top = c; });
    var mode = top > 1 ? Array.from(freq).filter(function (e) { return e[1] === top; }).map(function (e) { return e[0]; }) : [];
    var m2 = 0, m3 = 0, m4 = 0;
    a.forEach(function (x) { var d = x - m; m2 += d * d / n; m3 += d * d * d / n; m4 += d * d * d * d / n; });
    return { n: n, sum: ST.sum(a), mean: m, median: quantile(s, 0.5), mode: mode, sd: sd, variance: v, min: s[0], max: s[n - 1], range: s[n - 1] - s[0],
      q1: quantile(s, 0.25), q3: quantile(s, 0.75), se: sd / Math.sqrt(n), cv: m ? sd / Math.abs(m) * 100 : NaN,
      skew: n > 2 && m2 ? Math.sqrt(n * (n - 1)) / (n - 2) * m3 / Math.pow(m2, 1.5) : NaN,
      kurt: n > 3 && m2 ? (n - 1) / ((n - 2) * (n - 3)) * ((n + 1) * (m4 / (m2 * m2) - 3) + 6) : NaN };
  }
  PX.logic.describe = describe;

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var m = ST.matrix($("src").value);
    // یک سطرِ تنها یعنی فهرست اعداد یک متغیر
    if (m.rows.length === 1 && m.k > 1) m = { names: ["متغیر ۱"], rows: m.rows[0].map(function (v) { return [v]; }), k: 1, bad: m.bad };
    var cols = [], names = [], raw = [];
    for (var j = 0; j < m.k; j++) {
      var c = m.rows.map(function (r) { return r[j]; }).filter(function (v) { return v !== null; });
      if (c.length) { cols.push(describe(c)); names.push(m.names[j]); raw.push(c); }
    }
    PX.msg(m.bad ? PX.fa(m.bad) + " خانه عدد نبود و کنار گذاشته شد." : "", "err");
    if (!cols.length) return ST.render([]);
    var list = [["تعداد", "n", 0], ["مجموع", "sum"], ["میانگین", "mean"], ["میانه", "median"], ["مد", "mode"], ["انحراف معیار", "sd"], ["واریانس", "variance"], ["کمینه", "min"], ["بیشینه", "max"], ["دامنه‌ی تغییرات", "range"], ["چارک اول", "q1"], ["چارک سوم", "q3"], ["خطای معیار میانگین", "se"], ["ضریب تغییرات (٪)", "cv"], ["چولگی", "skew"], ["کشیدگی", "kurt"]];
    var out = [{ title: "آمار توصیفی", head: ["شاخص"].concat(names), rows: list.map(function (l) {
      return [l[0]].concat(cols.map(function (d) {
        if (l[1] !== "mode") return ST.f(d[l[1]], l[2]);
        return !d.mode.length ? "ندارد" : d.mode.slice(0, 5).map(function (x) { return ST.f(x); }).join(" ، ") + (d.mode.length > 5 ? " …" : "");
      }));
    }), note: "واریانس و انحراف معیار نمونه‌ای (n−1) است؛ چولگی و کشیدگی مانند SPSS محاسبه می‌شوند." }];
    var tests = raw.map(function (v) { return ST.shapiro(v); });
    out.push({ title: "آزمون نرمال‌بودن (شاپیرو–ویلک)", head: ["متغیر", "n", "W", "p", "نتیجه در ۰٫۰۵"], rows: tests.map(function (t, i) {
      return t ? [names[i], PX.fa(t.n), ST.f(t.W), ST.p(t.p), t.p >= 0.05 ? "انحراف معنادار از نرمال دیده نشد" : "نرمال نیست"] : [names[i], PX.fa(raw[i].length), "—", "—", "۳ تا ۵۰۰۰ داده‌ی غیرثابت لازم است"];
    }), note: "در نمونه‌ی بزرگ این آزمون به انحراف‌های کوچک هم حساس است؛ چولگی، کشیدگی و نمودار را هم ببین." });
    var text = [];
    cols.slice(0, 15).forEach(function (d, i) {
      var t = tests[i];
      text.push("میانگین «" + names[i] + "» برابر " + ST.f(d.mean, 2) + " با انحراف معیار " + ST.f(d.sd, 2) + " بود (کمینه " + ST.f(d.min, 2) + "، بیشینه " + ST.f(d.max, 2) + "، n = " + PX.fa(d.n) + ").");
      if (t) text.push("آزمون شاپیرو–ویلک " + (t.p >= 0.05 ? "انحراف معناداری از توزیع نرمال نشان نداد" : "نشان داد توزیع این متغیر نرمال نیست") + " (W = " + ST.f(t.W) + "، " + ST.pText(t.p) + ").");
    });
    out.push(ST.report(text));
    ST.render(out);
  }
  PX.watch(["src"], go, 200);
  ST.wire("descriptive-statistics");
  ST.sample({ src: "سن\tنمره\n22\t15\n25\t17.5\n23\t14\n30\t19\n27\t17.5\n22\t12\n35\t18" }, go);
  go();
})();
