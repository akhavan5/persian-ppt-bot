/* حجم نمونه: کوکران و کرجسی–مورگان. */
(function () {
  "use strict";
  var Z = { "90": 1.644854, "95": 1.959964, "99": 2.575829 };
  function cochran(z, p, d, N) {
    var n0 = z * z * p * (1 - p) / (d * d), n = N ? n0 / (1 + (n0 - 1) / N) : n0;
    return { n0: n0, n: Math.ceil(n - 1e-9) };
  }
  // فرمولی که جدول مورگان از آن ساخته شده: χ²=۳٫۸۴۱، P=۰٫۵، d=۰٫۰۵
  function morgan(N) { return Math.round(3.841 * N * 0.25 / (0.0025 * (N - 1) + 3.841 * 0.25)); }
  PX.logic.sample = { cochran: cochran, morgan: morgan };

  if (typeof document === "undefined" || !PX.$("pop")) return;
  var $ = PX.$;
  function go() {
    var raw = $("pop").value.trim(), N = raw ? ST.num(raw) : 0, p = ST.num($("p").value), d = ST.num($("d").value), drop = ST.num($("drop").value) || 0;
    function fail(m) { $("big").textContent = ""; ST.render([]); PX.msg(m, "err"); }
    if (N === null || (raw && (N < 2 || N % 1))) return fail("حجم جامعه باید عدد صحیح بزرگ‌تر از ۱ باشد (یا خالی برای جامعه‌ی نامحدود).");
    if (!(p > 0 && p < 1)) return fail("p باید بین ۰ و ۱ باشد (معمولاً ۰٫۵).");
    if (!(d > 0 && d < 1)) return fail("خطای مجاز باید بین ۰ و ۱ باشد (معمولاً ۰٫۰۵).");
    if (!(drop >= 0 && drop < 90)) return fail("درصد ریزش باید بین ۰ تا ۹۰ باشد.");
    PX.msg("");
    var c = cochran(Z[$("conf").value], p, d, N), give = function (n) { return Math.ceil(n / (1 - drop / 100) - 1e-9); };
    $("big").textContent = PX.fa(c.n) + " نفر";
    var rows = [["کوکران", ST.f(c.n, 0), ST.f(give(c.n), 0)]];
    if (N) rows.push(["کرجسی و مورگان", ST.f(morgan(N), 0), ST.f(give(morgan(N)), 0)]);
    var common = [100, 200, 300, 500, 700, 1000, 2000, 5000, 10000, 50000, 100000];
    ST.render([
      { title: "نتیجه", head: ["روش", "حجم نمونه", "تعداد پرسش‌نامه با احتساب ریزش"], rows: rows,
        note: "مقادیر: N = " + (N ? PX.fa(N) : "نامحدود") + "، سطح اطمینان " + PX.fa($("conf").value) + "٪، p = " + ST.f(p) + "، d = " + ST.f(d) + ". ستون مورگان همیشه با اطمینان ۹۵٪، p = ۰٫۵ و d = ۰٫۰۵ است." },
      { title: "جدول مورگان (چند حجم جامعه‌ی رایج)", head: ["حجم جامعه", "حجم نمونه"], rows: common.map(function (n) { return [PX.fa(n), PX.fa(morgan(n))]; }) },
      ST.report([(N ? "حجم جامعه‌ی آماری " + PX.fa(N) + " نفر است. " : "حجم جامعه‌ی آماری نامحدود در نظر گرفته شد. ") + "با استفاده از فرمول کوکران در سطح اطمینان " + PX.fa($("conf").value) + " درصد، p = " + ST.f(p) + " و خطای " + ST.f(d) + "، حجم نمونه " + PX.fa(c.n) + " نفر به دست آمد." + (drop ? " با در نظر گرفتن " + PX.fa(drop) + " درصد ریزش، " + PX.fa(give(c.n)) + " پرسش‌نامه توزیع می‌شود." : "")]),
    ]);
  }
  PX.watch(["pop", "conf", "p", "d", "drop"], go, 120);
  ST.wire("sample-size");
  go();
})();
