/* نقطه‌ی سربه‌سر: هزینه‌های ثابت قلم‌به‌قلم، حاشیه‌ی فروش، تعداد و مبلغ سربه‌سر، سود هدف، حاشیه‌ی ایمنی، حساسیت به قیمت و هزینه و نمودار. */
(function () {
  "use strict";
  var F = PX.fin;
  function calc(fixed, price, variable, target) {
    var cm = price - variable;
    if (!(cm > 0)) return null;
    var units = Math.ceil(fixed / cm - 1e-9), t = Math.ceil((fixed + (target || 0)) / cm - 1e-9);
    return { cm: cm, ratio: cm / price * 100, units: units, revenue: units * price, targetUnits: t };
  }
  PX.logic.breakeven = { calc: calc };

  if (typeof document === "undefined" || !PX.$("fixed")) return;
  var $ = PX.$, out = [];
  function chart(fixed, price, variable, be, sales) {
    var cv = $("chart"), g = cv.getContext("2d"), W = cv.width, H = cv.height, max = Math.max(be * 2, sales || 0, 10), top = Math.max(price * max, fixed + variable * max);
    var x = function (u) { return 60 + u / max * (W - 90); }, y = function (v) { return H - 50 - v / top * (H - 100); };
    g.clearRect(0, 0, W, H); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.font = "16px Vazirmatn, Tahoma, sans-serif"; g.direction = "rtl";
    g.strokeStyle = "#cbd5e1"; g.lineWidth = 1; g.beginPath(); g.moveTo(60, 30); g.lineTo(60, H - 50); g.lineTo(W - 20, H - 50); g.stroke();
    function line(a, b, c) { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(x(0), y(a)); g.lineTo(x(max), y(b)); g.stroke(); }
    line(fixed, fixed, "#94a3b8"); line(fixed, fixed + variable * max, "#dc2626"); line(0, price * max, "#16a34a");
    g.setLineDash([6, 5]); g.strokeStyle = "#111827"; g.lineWidth = 1; g.beginPath(); g.moveTo(x(be), y(0)); g.lineTo(x(be), y(be * price)); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#111827"; g.beginPath(); g.arc(x(be), y(be * price), 6, 0, 7); g.fill();
    g.textAlign = "center"; g.fillText("سربه‌سر: " + F.fmt(be) + " واحد", Math.max(100, Math.min(W - 100, x(be))), H - 28);
    g.textAlign = "right";
    [["درآمد", "#16a34a"], ["هزینه‌ی کل", "#dc2626"], ["هزینه‌ی ثابت", "#64748b"]].forEach(function (l, i) { g.fillStyle = l[1]; g.fillText("● " + l[0], W - 20 - i * 130, 22); });
    g.fillStyle = "#64748b"; g.fillText("تعداد فروش", W - 20, H - 8);
  }
  function run() {
    var items = F.items($("fixed").value), fixed = items.reduce(function (a, x) { return a + x.v; }, 0), price = F.val("price"), variable = F.val("variable"), target = F.val("target") || 0, sales = F.val("sales");
    var r = calc(fixed, price, variable, target); out = [];
    $("fsum").textContent = items.length ? "جمع هزینه‌ی ثابت ماهانه: " + F.fmt(fixed) + " تومان (" + PX.fa(items.length) + " قلم)" + F.skipNote($("fixed").value) : F.skipNote($("fixed").value);
    $("chart").hidden = !r || !(fixed > 0);
    if (!r || !(fixed > 0) || !(variable >= 0)) { PX.stats("stat", []); F.table("sens", []); $("verdict").textContent = ""; PX.msg(price <= variable ? "قیمت فروش باید از هزینه‌ی متغیر هر واحد بیشتر باشد؛ وگرنه با هیچ تعدادی سربه‌سر نمی‌شوی." : "هزینه‌های ثابت، قیمت و هزینه‌ی متغیر را وارد کن.", "err"); return; }
    PX.msg("");
    var st = [["تعداد فروش سربه‌سر در ماه", F.fmt(r.units)], ["در روز (۲۶ روز کاری)", F.fmt(Math.ceil(r.units / 26))], ["فروش سربه‌سر (تومان)", F.fmt(r.revenue)], ["سود هر واحد پس از هزینه‌ی متغیر", F.fmt(r.cm)]];
    if (target > 0) st.push(["تعداد لازم برای سود هدف", F.fmt(r.targetUnits)]);
    PX.stats("stat", st);
    var v = "";
    if (sales > 0) { var profit = sales * r.cm - fixed; v = "با فروش " + F.fmt(sales) + " واحد در ماه، " + (profit >= 0 ? "سود " : "زیان ") + F.fmt(Math.abs(profit)) + " تومان است" + (profit >= 0 ? "؛ فروش تا " + F.fmt((sales - r.units) / sales * 100) + "٪ می‌تواند کم شود و هنوز زیان ندهی." : "؛ " + F.fmt(r.units - sales) + " واحد دیگر لازم است."); }
    $("verdict").textContent = v;
    var cases = [["وضع فعلی", price, variable, fixed], ["قیمت ۱۰٪ کمتر", price * .9, variable, fixed], ["قیمت ۱۰٪ بیشتر", price * 1.1, variable, fixed], ["هزینه‌ی متغیر ۱۰٪ بیشتر", price, variable * 1.1, fixed], ["هزینه‌ی ثابت ۲۰٪ بیشتر", price, variable, fixed * 1.2]];
    var sens = cases.map(function (c) { var x = calc(c[3], c[1], c[2]); return [c[0], x ? x.units : "هرگز", x ? x.revenue : "—"]; });
    F.table("sens", sens.map(function (s) { return [s[0], typeof s[1] === "number" ? F.fmt(s[1]) : s[1], typeof s[2] === "number" ? F.fmt(s[2]) : s[2]]; }));
    out = [["عنوان", "مقدار"]].concat(items.map(function (x) { return ["هزینه‌ی ثابت: " + x.name, x.v]; }), [["جمع هزینه‌ی ثابت", fixed], ["قیمت فروش واحد", price], ["هزینه‌ی متغیر واحد", variable], ["تعداد سربه‌سر", r.units], ["فروش سربه‌سر", Math.round(r.revenue)]], sens.map(function (s) { return ["حساسیت: " + s[0], s[1]]; }));
    chart(fixed, price, variable, r.units, sales);
  }
  F.init("breakeven", ["fixed", "price", "variable", "target", "sales"], run);
  F.on("csv", function () { F.csv("break-even.csv", out); });
  F.on("png", function () {
    if ($("chart").hidden) return PX.msg("ابتدا عددها را وارد کن.", "err");
    var a = document.createElement("a"); a.href = $("chart").toDataURL("image/png"); a.download = "break-even.png"; document.body.appendChild(a); a.click(); a.remove();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
})();
