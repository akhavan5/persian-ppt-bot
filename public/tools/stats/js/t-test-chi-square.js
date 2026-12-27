/* t مستقل (استیودنت و ولچ، با آزمون لون) و کای‌دو‌ی استقلال. */
(function () {
  "use strict";
  function pooled(a, b) {
    var n = a.length, m = b.length, df = n + m - 2, sp2 = ((n - 1) * ST.variance(a) + (m - 1) * ST.variance(b)) / df, se = Math.sqrt(sp2 * (1 / n + 1 / m)), diff = ST.mean(a) - ST.mean(b), t = diff / se;
    return { t: t, df: df, p: ST.tP(t, df), se: se, diff: diff, sp: Math.sqrt(sp2) };
  }
  function welch(a, b) {
    var x = ST.variance(a) / a.length, y = ST.variance(b) / b.length, se = Math.sqrt(x + y), diff = ST.mean(a) - ST.mean(b), t = diff / se;
    var df = (x + y) * (x + y) / (x * x / (a.length - 1) + y * y / (b.length - 1));
    return { t: t, df: df, p: ST.tP(t, df), se: se, diff: diff };
  }
  function levene(a, b) {
    function dev(v) { var m = ST.mean(v); return v.map(function (x) { return Math.abs(x - m); }); }
    var r = pooled(dev(a), dev(b)); return { F: r.t * r.t, p: r.p };
  }
  function chi(table) {
    var rs = table.map(ST.sum), cs = table[0].map(function (_, j) { return ST.sum(table.map(function (r) { return r[j]; })); }), n = ST.sum(rs);
    var exp = table.map(function (r, i) { return r.map(function (_, j) { return rs[i] * cs[j] / n; }); });
    var x2 = 0, yates = 0, low = 0;
    table.forEach(function (r, i) { r.forEach(function (o, j) { var e = exp[i][j]; x2 += (o - e) * (o - e) / e; var d = Math.max(0, Math.abs(o - e) - 0.5); yates += d * d / e; if (e < 5) low++; }); });
    var df = (table.length - 1) * (cs.length - 1);
    return { x2: x2, df: df, p: ST.chiP(x2, df), yates: yates, yatesP: ST.chiP(yates, df), exp: exp, low: low, n: n, v: Math.sqrt(x2 / (n * (Math.min(table.length, cs.length) - 1))), rows: rs, cols: cs };
  }
  PX.logic.tests = { pooled: pooled, welch: welch, levene: levene, chi: chi };

  if (typeof document === "undefined" || !PX.$("g1")) return;
  var $ = PX.$;
  function sig(p) { return p < 0.05 ? "معنادار" : "معنادار نیست"; }
  function runT(out, errs) {
    if (!$("g1").value.trim() && !$("g2").value.trim()) return;
    var x = ST.numbers($("g1").value), y = ST.numbers($("g2").value), a = x.values, b = y.values;
    if (x.bad || y.bad) return errs.push("در داده‌ی گروه‌ها مقدار غیرعددی هست.");
    if (a.length < 2 || b.length < 2) return errs.push("هر گروه دست‌کم دو عدد لازم دارد.");
    var s = pooled(a, b), w = welch(a, b), l = levene(a, b);
    if (!isFinite(s.t)) return errs.push("پراکندگی هر دو گروه صفر است.");
    out.push({ title: "توصیف گروه‌ها", head: ["گروه", "n", "میانگین", "انحراف معیار"], rows: [["گروه ۱", PX.fa(a.length), ST.f(ST.mean(a)), ST.f(ST.sd(a))], ["گروه ۲", PX.fa(b.length), ST.f(ST.mean(b)), ST.f(ST.sd(b))]] });
    out.push({ title: "آزمون t مستقل", head: ["فرض", "t", "درجه‌ی آزادی", "p (دوطرفه)", "اختلاف میانگین", "فاصله‌ی اطمینان ۹۵٪", "نتیجه"],
      rows: [["واریانس برابر", s], ["واریانس نابرابر (ولچ)", w]].map(function (r) {
        var t = r[1], h = ST.tCrit(t.df, 0.05) * t.se;
        return [r[0], ST.f(t.t), ST.f(t.df, 2), ST.p(t.p), ST.f(t.diff), ST.f(t.diff - h) + " تا " + ST.f(t.diff + h), sig(t.p)];
      }),
      note: "آزمون لون: F = " + ST.f(l.F) + "، p = " + ST.p(l.p) + (l.p < 0.05 ? "؛ سطر «ولچ» را گزارش کن." : "؛ سطر «واریانس برابر» را گزارش کن.") + " اندازه‌ی اثر d کوهن = " + ST.f(s.diff / s.sp) + "." });
  }
  function runChi(out, errs) {
    var rows = ST.rows($("tab").value);
    if (!rows.length) return;
    var head = null, labels = null;
    if (rows[0].some(function (c) { return c !== "" && ST.num(c) === null; })) head = rows.shift();
    if (rows.length && rows.every(function (r) { return ST.num(r[0]) === null; })) labels = rows.map(function (r) { return r.shift(); });
    var t = rows.map(function (r) { return r.map(ST.num); });
    if (t.length < 2 || t[0].length < 2 || t.some(function (r) { return r.length !== t[0].length || r.some(function (v) { return v === null || v < 0 || v % 1; }); })) return errs.push("جدول توافقی باید دست‌کم ۲×۲ و همه‌ی خانه‌ها فراوانی (عدد صحیح) باشد.");
    var c = chi(t);
    if (c.rows.concat(c.cols).some(function (v) { return !v; })) return errs.push("سطر یا ستونی با مجموع صفر وجود دارد.");
    var colNames = c.cols.map(function (_, j) { var h = head && head[head.length - c.cols.length + j]; return h || "ستون " + PX.fa(j + 1); });
    out.push({ title: "فراوانی مشاهده‌شده (مورد انتظار)", head: [""].concat(colNames, ["جمع"]), rows: t.map(function (r, i) {
      return [(labels && labels[i]) || "سطر " + PX.fa(i + 1)].concat(r.map(function (v, j) { return PX.fa(v) + " (" + ST.f(c.exp[i][j], 1) + ")"; }), [PX.fa(c.rows[i])]);
    }).concat([["جمع"].concat(c.cols.map(PX.fa), [PX.fa(c.n)])]) });
    var res = [["کای‌دو پیرسون", ST.f(c.x2), PX.fa(c.df), ST.p(c.p), sig(c.p)]];
    if (t.length === 2 && t[0].length === 2) res.push(["با تصحیح یتس", ST.f(c.yates), PX.fa(c.df), ST.p(c.yatesP), sig(c.yatesP)]);
    out.push({ title: "آزمون کای‌دو‌ی استقلال", head: ["آزمون", "χ²", "درجه‌ی آزادی", "p", "نتیجه"], rows: res,
      note: "V کرامر = " + ST.f(c.v) + (c.low ? ". توجه: " + PX.fa(c.low) + " خانه فراوانی مورد انتظارِ کمتر از ۵ دارد؛ در این حالت آزمون دقیق فیشر یا ادغام طبقه‌ها را در نظر بگیر." : ".") });
  }
  function go() {
    var chiMode = $("mode").value === "chi", out = [], errs = [];
    $("tbox").hidden = chiMode; $("cbox").hidden = !chiMode;
    (chiMode ? runChi : runT)(out, errs);
    PX.msg(errs[0] || "", "err");
    ST.render(out);
  }
  PX.watch(["mode", "g1", "g2", "tab"], go, 250);
  ST.wire("test-result");
  $("smp").onclick = function () {
    if ($("mode").value === "chi") $("tab").value = "جنسیت\tموافق\tمخالف\nزن\t45\t15\nمرد\t30\t30";
    else { $("g1").value = "14 15 17 16 18 15 19 17"; $("g2").value = "12 14 13 15 11 14 12 13"; }
    go();
  };
  $("clr").onclick = function () { $("g1").value = $("g2").value = $("tab").value = ""; go(); };
  go();
})();
