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
  // t تک‌نمونه‌ای؛ برای زوجی روی اختلاف‌ها با mu = 0
  function one(a, mu) {
    var n = a.length, sd = ST.sd(a), se = sd / Math.sqrt(n), diff = ST.mean(a) - mu, t = diff / se;
    return { t: t, df: n - 1, p: ST.tP(t, n - 1), se: se, diff: diff, d: diff / sd };
  }
  function anova(groups) {
    var all = [].concat.apply([], groups), gm = ST.mean(all), ssb = 0, ssw = 0;
    groups.forEach(function (g) { var m = ST.mean(g); ssb += g.length * (m - gm) * (m - gm); g.forEach(function (x) { ssw += (x - m) * (x - m); }); });
    var d1 = groups.length - 1, d2 = all.length - groups.length, F = (ssb / d1) / (ssw / d2);
    return { ssb: ssb, ssw: ssw, d1: d1, d2: d2, F: F, p: ST.fP(F, d1, d2), eta: ssb / (ssb + ssw), mse: ssw / d2 };
  }
  PX.logic.tests = { pooled: pooled, welch: welch, levene: levene, chi: chi, one: one, anova: anova };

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
    var r = l.p < 0.05 ? w : s;
    out.push(ST.report(["میانگین گروه ۱ برابر " + ST.f(ST.mean(a), 2) + " (انحراف معیار " + ST.f(ST.sd(a), 2) + ") و میانگین گروه ۲ برابر " + ST.f(ST.mean(b), 2) + " (انحراف معیار " + ST.f(ST.sd(b), 2) + ") بود. آزمون t مستقل " + (l.p < 0.05 ? "(با اصلاح ولچ) " : "") + "نشان داد تفاوت دو گروه " + (r.p < 0.05 ? "معنادار است" : "معنادار نیست") + " (t(" + ST.f(r.df, l.p < 0.05 ? 2 : 0) + ") = " + ST.f(r.t, 2) + "، " + ST.pText(r.p) + "، d کوهن = " + ST.f(s.diff / s.sp, 2) + ")."]));
  }
  function runOne(out, errs, paired) {
    if (!$("g1").value.trim()) return;
    var x = ST.numbers($("g1").value), y = ST.numbers(paired ? $("g2").value : ""), a = x.values, data = a, mu = 0;
    if (paired && !$("g2").value.trim()) return;
    if (x.bad || y.bad) return errs.push("در داده مقدار غیرعددی هست.");
    if (paired) {
      if (y.values.length !== a.length) return errs.push("در آزمون زوجی تعداد دو ستون باید برابر باشد (" + PX.fa(a.length) + " و " + PX.fa(y.values.length) + ").");
      data = a.map(function (v, i) { return v - y.values[i]; });
    } else { mu = ST.num($("mu").value); if (mu === null) return errs.push("مقدار ثابت مقایسه را بنویس (در طیف ۱ تا ۵ معمولاً ۳)."); }
    if (data.length < 2) return errs.push("دست‌کم دو عدد لازم است.");
    var r = one(data, mu);
    if (!isFinite(r.t)) return errs.push("پراکندگی داده (یا اختلاف‌ها) صفر است.");
    var row = function (name, v) { return [name, PX.fa(v.length), ST.f(ST.mean(v)), ST.f(ST.sd(v))]; };
    out.push({ title: "توصیف داده", head: ["متغیر", "n", "میانگین", "انحراف معیار"], rows: paired ? [row("مرحله‌ی ۱", a), row("مرحله‌ی ۲", y.values), row("اختلاف (۱ منهای ۲)", data)] : [row("داده", a)] });
    var h = ST.tCrit(r.df, 0.05) * r.se;
    out.push({ title: paired ? "آزمون t زوجی" : "آزمون t تک‌نمونه‌ای (مقدار ثابت " + ST.f(mu) + ")", head: ["t", "درجه‌ی آزادی", "p (دوطرفه)", "اختلاف میانگین", "فاصله‌ی اطمینان ۹۵٪", "d کوهن", "نتیجه"],
      rows: [[ST.f(r.t), PX.fa(r.df), ST.p(r.p), ST.f(r.diff), ST.f(r.diff - h) + " تا " + ST.f(r.diff + h), ST.f(r.d), sig(r.p)]] });
    var stats = " (t(" + PX.fa(r.df) + ") = " + ST.f(r.t, 2) + "، " + ST.pText(r.p) + ").";
    out.push(ST.report([paired
      ? "میانگین از " + ST.f(ST.mean(a), 2) + " در مرحله‌ی ۱ به " + ST.f(ST.mean(y.values), 2) + " در مرحله‌ی ۲ رسید. آزمون t زوجی نشان داد این تغییر " + (r.p < 0.05 ? "معنادار است" : "معنادار نیست") + stats
      : "میانگین نمره برابر " + ST.f(ST.mean(a), 2) + " (انحراف معیار " + ST.f(ST.sd(a), 2) + ") بود. آزمون t تک‌نمونه‌ای نشان داد این میانگین " + (r.p < 0.05 ? "به‌طور معنادار " + (r.diff > 0 ? "بالاتر" : "پایین‌تر") + " از " + ST.f(mu) + " است" : "تفاوت معناداری با " + ST.f(mu) + " ندارد") + stats]));
  }
  function runAnova(out, errs) {
    if (!$("groups").value.trim()) return;
    var m = ST.matrix($("groups").value, "گروه "), groups = [], names = [];
    if (m.bad) return errs.push("در داده‌ی گروه‌ها مقدار غیرعددی هست.");
    for (var j = 0; j < m.k; j++) { var g = m.rows.map(function (r) { return r[j]; }).filter(function (v) { return v !== null; }); if (g.length) { groups.push(g); names.push(m.names[j]); } }
    if (groups.length < 2 || groups.length > 12 || groups.some(function (g) { return g.length < 2; })) return errs.push("۲ تا ۱۲ ستون (گروه)، هر کدام دست‌کم با دو عدد، لازم است.");
    var r = anova(groups);
    if (!(r.ssw > 0)) return errs.push("پراکندگی درون گروه‌ها صفر است.");
    var lev = anova(groups.map(function (g) { var mean = ST.mean(g); return g.map(function (x) { return Math.abs(x - mean); }); }));
    out.push({ title: "توصیف گروه‌ها", head: ["گروه", "n", "میانگین", "انحراف معیار"], rows: groups.map(function (g, i) { return [names[i], PX.fa(g.length), ST.f(ST.mean(g)), ST.f(ST.sd(g))]; }) });
    out.push({ title: "تحلیل واریانس یک‌راهه (ANOVA)", head: ["منبع", "مجموع مربعات", "درجه‌ی آزادی", "میانگین مربعات", "F", "p"],
      rows: [["بین گروه‌ها", ST.f(r.ssb), PX.fa(r.d1), ST.f(r.ssb / r.d1), ST.f(r.F), ST.p(r.p)], ["درون گروه‌ها", ST.f(r.ssw), PX.fa(r.d2), ST.f(r.mse), "", ""], ["کل", ST.f(r.ssb + r.ssw), PX.fa(r.d1 + r.d2), "", "", ""]],
      note: "مجذور اتا = " + ST.f(r.eta) + ". آزمون لون: F = " + ST.f(lev.F) + "، p = " + ST.p(lev.p) + (lev.p < 0.05 ? "؛ واریانس‌ها برابر نیستند و ANOVA معمولی را با احتیاط گزارش کن (آزمون ولچ در SPSS)." : ".") });
    var pairs = [], diffs = [];
    for (var i = 0; i < groups.length; i++) for (var k = i + 1; k < groups.length; k++) pairs.push([i, k]);
    var rows = pairs.map(function (q) {
      var diff = ST.mean(groups[q[0]]) - ST.mean(groups[q[1]]), se = Math.sqrt(r.mse * (1 / groups[q[0]].length + 1 / groups[q[1]].length)), p = Math.min(1, ST.tP(diff / se, r.d2) * pairs.length), name = names[q[0]] + " و " + names[q[1]];
      if (p < 0.05) diffs.push(name);
      return [name, ST.f(diff), ST.p(p), sig(p)];
    });
    if (groups.length > 2) out.push({ title: "مقایسه‌ی دوبه‌دو (تصحیح بونفرونی)", head: ["گروه‌ها", "اختلاف میانگین", "p تصحیح‌شده", "نتیجه"], rows: rows });
    out.push(ST.report(["تحلیل واریانس یک‌راهه نشان داد تفاوت میانگین " + PX.fa(groups.length) + " گروه " + (r.p < 0.05 ? "معنادار است" : "معنادار نیست") + " (F(" + PX.fa(r.d1) + "، " + PX.fa(r.d2) + ") = " + ST.f(r.F, 2) + "، " + ST.pText(r.p) + "، مجذور اتا = " + ST.f(r.eta, 2) + ")."]
      .concat(groups.length > 2 && r.p < 0.05 ? [diffs.length ? "آزمون تعقیبی بونفرونی تفاوت معنادار را بین این گروه‌ها نشان داد: " + diffs.join("؛ ") + "." : "آزمون تعقیبی بونفرونی تفاوت دوبه‌دوی معناداری پیدا نکرد."] : [])));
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
    out.push(ST.report(["آزمون کای‌دو نشان داد بین دو متغیر رابطه‌ی " + (c.p < 0.05 ? "معناداری وجود دارد" : "معناداری مشاهده نشد") + " (χ²(" + PX.fa(c.df) + "، n = " + PX.fa(c.n) + ") = " + ST.f(c.x2, 2) + "، " + ST.pText(c.p) + "، V کرامر = " + ST.f(c.v, 2) + ")."]));
  }
  var SAMPLES = { t: { g1: "14 15 17 16 18 15 19 17", g2: "12 14 13 15 11 14 12 13" }, paired: { g1: "12 14 11 15 13 10 14 12", g2: "14 17 12 18 15 13 15 15" }, one: { g1: "4 3.5 4.2 3 4.5 3.8 2.9 4.1 3.6 4", mu: "3" },
    anova: { groups: "روش الف\tروش ب\tروش ج\n14\t12\t17\n15\t13\t18\n17\t14\t19\n16\t11\t16\n18\t15\t20" }, chi: { tab: "جنسیت\tموافق\tمخالف\nزن\t45\t15\nمرد\t30\t30" } };
  function go() {
    var mode = $("mode").value, out = [], errs = [];
    $("tbox").hidden = mode !== "t" && mode !== "paired" && mode !== "one";
    $("g2box").hidden = mode === "one"; $("mubox").hidden = mode !== "one";
    $("abox").hidden = mode !== "anova"; $("cbox").hidden = mode !== "chi";
    document.querySelector('label[for="g1"]').textContent = mode === "paired" ? "مرحله‌ی ۱ (مثلاً پیش‌آزمون)" : mode === "one" ? "داده" : "گروه ۱";
    document.querySelector('label[for="g2"]').textContent = mode === "paired" ? "مرحله‌ی ۲ (پس‌آزمون، به همان ترتیب افراد)" : "گروه ۲";
    if (mode === "chi") runChi(out, errs);
    else if (mode === "anova") runAnova(out, errs);
    else if (mode === "one" || mode === "paired") runOne(out, errs, mode === "paired");
    else runT(out, errs);
    PX.msg(errs[0] || "", "err");
    ST.render(out);
  }
  PX.watch(["mode", "g1", "g2", "mu", "groups", "tab"], go, 250);
  ST.wire("test-result");
  $("smp").onclick = function () { var x = SAMPLES[$("mode").value]; Object.keys(x).forEach(function (id) { $(id).value = x[id]; }); go(); };
  $("clr").onclick = function () { $("g1").value = $("g2").value = $("tab").value = $("groups").value = ""; go(); };
  go();
})();
