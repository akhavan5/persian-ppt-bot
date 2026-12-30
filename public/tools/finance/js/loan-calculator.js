/* ماشین‌حساب وام: اقساط بانکی، قرض‌الحسنه (کارمزد) و اصل ثابت؛ محاسبه‌ی مبلغ وام از روی قسط؛ هزینه‌ی واقعی با سپرده‌ی مسدودی و کارمزد؛ جدول اقساط. */
(function () {
  "use strict";
  var F = PX.fin;
  // method: bank | gharz | equal
  function schedule(P, rate, n, method) {
    var r = rate / 1200, rows = [], bal = P, i, pay, int;
    var fee = P * rate * (n + 1) / 2400, fixed = method === "gharz" ? (P + fee) / n : r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
    for (i = 1; i <= n; i++) {
      if (method === "gharz") { int = fee / n; pay = fixed; }
      else { int = bal * r; pay = method === "equal" ? P / n + int : fixed; }
      var pr = pay - int; bal -= pr;
      rows.push({ i: i, pay: pay, principal: pr, interest: int, balance: Math.max(0, bal) });
    }
    return rows;
  }
  // نرخ سالانه‌ی واقعی (ماهانه × ۱۲) با در نظر گرفتن سپرده‌ی مسدودی و هزینه‌ی اولیه
  function realRate(P, rows, deposit, cost) {
    function npv(m) {
      var v = P - deposit - cost, d = 1;
      rows.forEach(function (x) { d /= 1 + m; v -= x.pay * d; });
      return v + deposit * d;
    }
    if (P - deposit - cost <= 0) return NaN;
    var lo = -0.05, hi = 1;
    if (npv(lo) > 0 || npv(hi) < 0) return NaN;
    for (var i = 0; i < 100; i++) { var mid = (lo + hi) / 2; if (npv(mid) < 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2 * 1200;
  }
  // مبلغ وامی که قسط (اول) آن برابر pay شود
  function amountFor(pay, rate, n, method) { return pay / schedule(1, rate, n, method)[0].pay; }
  PX.logic.loan = { schedule: schedule, realRate: realRate, amountFor: amountFor };

  if (typeof document === "undefined" || !PX.$("amount")) return;
  var $ = PX.$, out = [];
  function run() {
    var find = $("find").value, method = $("method").value, n = Math.round(F.val("months")), rate = F.val("rate"), dep = F.val("deposit") || 0, cost = F.val("cost") || 0;
    $("wa").hidden = find !== "pay"; $("wp").hidden = find !== "amount";
    var P = find === "pay" ? F.val("amount") : amountFor(F.val("pay"), rate, n, method);
    out = [];
    if (!(n >= 1 && n <= 480) || !(rate >= 0 && rate <= 200) || !(P > 0)) { PX.stats("stat", []); F.table("sched", []); F.table("cmp", []); PX.msg("مبلغ، نرخ و تعداد اقساط (۱ تا ۴۸۰) را درست وارد کن.", "err"); return; }
    PX.msg("");
    var rows = schedule(P, rate, n, method), total = rows.reduce(function (a, x) { return a + x.pay; }, 0), real = realRate(P, rows, dep, cost);
    var st = [[find === "pay" ? (method === "equal" ? "قسط اول (تومان)" : "قسط ماهانه (تومان)") : "مبلغ وام ممکن (تومان)", F.fmt(find === "pay" ? rows[0].pay : P)], [method === "gharz" ? "کل کارمزد" : "کل سود", F.fmt(total - P)], ["کل بازپرداخت", F.fmt(total)]];
    if (method === "equal") st.push(["قسط آخر", F.fmt(rows[n - 1].pay)]);
    if (dep || cost) st.push(["نرخ واقعی سالانه", isNaN(real) ? "—" : F.fmt(real, 1) + "٪"], ["پولی که عملاً دستت می‌رسد", F.fmt(P - dep - cost)]);
    PX.stats("stat", st);
    var first = F.date($("first").value);
    out = [["ردیف", "سررسید", "قسط", "اصل", method === "gharz" ? "کارمزد" : "سود", "مانده"]].concat(rows.map(function (x) { return [x.i, first ? F.dstr(F.addMonths(first, x.i - 1)) : "", Math.round(x.pay), Math.round(x.principal), Math.round(x.interest), Math.round(x.balance)]; }));
    F.table("sched", out.slice(1).map(function (r) { return [PX.fa(r[0]), r[1] || "—", F.fmt(r[2]), F.fmt(r[3]), F.fmt(r[4]), F.fmt(r[5])]; }), 0);
    F.table("cmp", [12, 24, 36, 48, 60].map(function (m) {
      var x = schedule(P, rate, m, method), t = x.reduce(function (a, y) { return a + y.pay; }, 0);
      return [PX.fa(m) + " ماه", F.fmt(x[0].pay), F.fmt(t - P)];
    }));
  }
  $("method").addEventListener("change", function () { var g = this.value === "gharz", v = F.val("rate"); if (g && v > 10) $("rate").value = "4"; else if (!g && v <= 10) $("rate").value = "23"; });
  F.init("loan", ["find", "method", "amount", "pay", "rate", "months", "first", "deposit", "cost"], run);
  F.on("csv", function () { F.csv("loan-schedule.csv", out); });
})();
