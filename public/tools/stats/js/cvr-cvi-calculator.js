/* روایی محتوا: CVR لاوشه و CVI (ربط). هر سطر یک گویه، هر ستون نظر یک متخصص. */
(function () {
  "use strict";
  var TABLE = [[5, 0.99], [6, 0.99], [7, 0.99], [8, 0.75], [9, 0.78], [10, 0.62], [11, 0.59], [12, 0.56], [13, 0.54], [14, 0.51], [15, 0.49], [20, 0.42], [25, 0.37], [30, 0.33], [35, 0.31], [40, 0.29]];
  // برای تعدادهایی که در جدول نیست، ردیف پایین‌تر (سخت‌گیرانه‌تر) برداشته می‌شود
  function critical(n) { var v = null; TABLE.forEach(function (r) { if (r[0] <= n) v = r[1]; }); return v; }
  function cvr(ne, n) { return (ne - n / 2) / (n / 2); }
  PX.logic.cvr = { cvr: cvr, critical: critical };

  if (typeof document === "undefined" || !PX.$("cvrsrc")) return;
  var $ = PX.$;
  function read(id, ok, label, errs) {
    var rows = ST.rows($(id).value);
    if (rows.length && rows[0].some(function (c) { return c !== "" && ST.num(c) === null; })) rows.shift();
    return rows.map(function (r, i) {
      var v = r.map(ST.num);
      if (v.some(function (x) { return x === null || ok.indexOf(x) < 0; })) errs.push(label + "، گویه‌ی " + PX.fa(i + 1) + ": فقط عددهای " + ok.map(PX.fa).join("، ") + " مجاز است.");
      return v;
    });
  }
  function go() {
    var errs = [], out = [], ess = +$("ess").value;
    var a = read("cvrsrc", [1, 2, 3], "CVR", errs), b = read("cvisrc", [1, 2, 3, 4], "CVI", errs);
    if (errs.length) { ST.render([]); return PX.msg(errs[0], "err"); }
    PX.msg("");
    if (a.length) {
      var rows = a.map(function (r, i) {
        var n = r.length, ne = r.filter(function (x) { return x === ess; }).length, v = cvr(ne, n), c = critical(n);
        return [PX.fa(i + 1), PX.fa(n), PX.fa(ne), ST.f(v, 2), c === null ? "—" : ST.f(c, 2), c === null ? "کمتر از ۵ متخصص" : v >= c ? "می‌ماند" : "حذف / بازنگری"];
      });
      out.push({ title: "CVR (لاوشه)", head: ["گویه", "متخصص", "«ضروری»", "CVR", "حداقل لازم", "نتیجه"], rows: rows, note: "CVR = (nₑ − N/2) ÷ (N/2). حداقل‌ها از جدول لاوشه است." });
    }
    if (b.length) {
      var sum = 0, rows2 = b.map(function (r, i) {
        var v = r.filter(function (x) { return x >= 3; }).length / r.length; sum += v;
        return [PX.fa(i + 1), PX.fa(r.length), ST.f(v, 2), v >= 0.79 ? "مناسب" : v >= 0.7 ? "نیازمند بازنگری" : "حذف"];
      });
      out.push({ title: "CVI (ربط گویه)", head: ["گویه", "متخصص", "I-CVI", "نتیجه"], rows: rows2,
        note: "S-CVI/Ave = " + ST.f(sum / b.length, 2) + " (مطلوب: ۰٫۹۰ یا بیشتر). I-CVI = نسبت متخصصانی که نمره‌ی ۳ یا ۴ داده‌اند." });
    }
    ST.render(out);
  }
  PX.watch(["cvrsrc", "cvisrc", "ess"], go, 250);
  ST.wire("cvr-cvi");
  ST.sample({ cvrsrc: "1 1 1 1 1 1 1 1 1 1\n1 1 1 1 1 1 1 1 1 2\n1 1 2 1 3 1 2 1 1 2", cvisrc: "4 4 3 4 4 3 4 4 4 4\n4 3 3 4 2 3 4 4 3 4\n2 3 4 2 3 3 2 4 3 2" }, go);
  go();
})();
