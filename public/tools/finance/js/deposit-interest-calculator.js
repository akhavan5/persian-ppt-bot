/* محاسبه‌ی سود سپرده: سود روزشمار ماه‌های شمسی، پرداخت ماهانه یا سپرده‌کردن دوباره‌ی سود، اثر تورم و برداشت زودتر از سررسید. */
(function () {
  "use strict";
  var F = PX.fin;
  // o: {P, rate, start:{y,m,d}, months, reinvest, rate2}
  function calc(o) {
    var rows = [], paid = 0, side = 0, days = 0, d = o.start;
    for (var i = 1; i <= o.months; i++) {
      var next = F.addMonths(o.start, i), n = F.monthDays(d.y, d.m);
      var profit = o.P * o.rate / 100 * n / 365, extra = o.reinvest ? side * o.rate2 / 100 * n / 365 : 0;
      paid += profit; side += o.reinvest ? profit + extra : 0; days += n;
      rows.push({ i: i, date: next, days: n, profit: profit, extra: extra, total: o.P + (o.reinvest ? side : paid) });
      d = next;
    }
    var earned = o.reinvest ? side : paid;
    return { rows: rows, earned: earned, paid: paid, days: days, end: o.P + earned };
  }
  // برداشت زودهنگام: سود با نرخ شکست دوباره حساب می‌شود و اضافه‌ی پرداختی از اصل کم می‌شود
  function early(res, P, breakRate, month) {
    var rows = res.rows.slice(0, month), got = rows.reduce(function (a, x) { return a + x.profit; }, 0), days = rows.reduce(function (a, x) { return a + x.days; }, 0), due = P * breakRate / 100 * days / 365;
    return { got: got, due: due, back: P - Math.max(0, got - due) };
  }
  PX.logic.deposit = { calc: calc, early: early };

  if (typeof document === "undefined" || !PX.$("amount")) return;
  var $ = PX.$, out = [];
  if (!$("start").value) $("start").value = F.dstr(F.today());
  function run() {
    var P = F.val("amount"), rate = F.val("rate"), months = Math.round(F.val("months")), start = F.date($("start").value), re = $("mode").value === "re", rate2 = F.val("rate2");
    $("w2").hidden = !re; out = [];
    if (!(P > 0) || !(rate >= 0 && rate <= 200) || !(months >= 1 && months <= 360) || !start || (re && !(rate2 >= 0))) { PX.stats("stat", []); F.table("sched", []); $("early").textContent = ""; PX.msg("مبلغ، نرخ، مدت و تاریخ (مثل ۱۴۰۵/۱۰/۱۰) را درست وارد کن.", "err"); return; }
    PX.msg("");
    var r = calc({ P: P, rate: rate, start: start, months: months, reinvest: re, rate2: rate2 });
    var st = [["سود هر ماهِ ۳۰ روزه (تومان)", F.fmt(P * rate / 100 * 30 / 365)], ["کل سود", F.fmt(r.earned)], ["اصل و سود در پایان", F.fmt(r.end)], ["سررسید", F.dstr(r.rows[months - 1].date)]];
    var inf = F.val("inflation");
    if (inf > 0) { var real = r.end / Math.pow(1 + inf / 100, r.days / 365); st.push(["ارزش پایان به پول امروز", F.fmt(real)], [real >= P ? "سود واقعی" : "کاهش قدرت خرید", F.fmt(Math.abs(real - P))]); }
    PX.stats("stat", st);
    out = [["ماه", "تاریخ واریز", "روز", "سود اصل", "سود سودها", "جمع دارایی"]].concat(r.rows.map(function (x) { return [x.i, F.dstr(x.date), x.days, Math.round(x.profit), Math.round(x.extra), Math.round(x.total)]; }));
    F.table("sched", out.slice(1).map(function (x) { return [PX.fa(x[0]), x[1], PX.fa(x[2]), F.fmt(x[3]), F.fmt(x[4]), F.fmt(x[5])]; }), 0);
    var br = F.val("brate"), bm = Math.round(F.val("bmonth"));
    if (br >= 0 && bm >= 1 && bm < months && !re) {
      var e = early(r, P, br, bm);
      $("early").textContent = "اگر بعد از " + PX.fa(bm) + " ماه برداشت کنی: تا آن زمان " + F.fmt(e.got) + " تومان سود گرفته‌ای، ولی حق تو با نرخ " + F.fmt(br, 1) + "٪ برابر " + F.fmt(e.due) + " است؛ پس از اصل پول " + F.fmt(P - e.back) + " تومان کم می‌شود و " + F.fmt(e.back) + " تومان پس می‌گیری.";
    } else $("early").textContent = re ? "محاسبه‌ی برداشت زودتر فقط برای حالت «دریافت ماهانه‌ی سود» است." : "";
  }
  F.init("deposit", ["amount", "rate", "months", "start", "mode", "rate2", "inflation", "brate", "bmonth"], run);
  F.on("csv", function () { F.csv("deposit.csv", out); });
})();
