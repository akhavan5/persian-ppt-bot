/* مبلغ و تاریخ چک به حروف: مبلغ به ریال و تومان با عدد و حروف، تاریخ سررسید به حروف و جمله‌ی آماده برای قرارداد و رسید. */
(function () {
  "use strict";
  var F = PX.fin;
  function words(n, o) { return PX.logic.n2w.toWords(String(n), o || {}); }
  function dateWords(d) { return words(d.d, { ord: true }) + " " + F.MONTHS[d.m - 1] + " ماه " + words(d.y, { oneK: false }); }
  // amount عدد صحیح؛ unit: toman | rial
  function build(amount, unit) {
    var rial = unit === "toman" ? amount * 10 : amount, toman = rial / 10;
    var tomanWords = words(Math.floor(toman)) + " تومان" + (rial % 10 ? " و " + words(rial % 10) + " ریال" : "");
    return { rial: rial, toman: toman, rialWords: words(rial) + " ریال", tomanWords: tomanWords };
  }
  PX.logic.cheque = { build: build, dateWords: dateWords };

  if (typeof document === "undefined" || !PX.$("amount")) return;
  var $ = PX.$;
  if (!$("date").value) $("date").value = F.dstr(F.today());
  function row(box, label, value) {
    var b = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", text: "کپی", "aria-label": "کپی " + label });
    b.onclick = function () { PX.copy(value); };
    box.appendChild(PX.el("div", { "class": "copyrow" }, [PX.el("div", {}, [PX.el("b", { text: label }), PX.el("span", { text: value })]), b]));
  }
  function run() {
    var box = $("out"); box.textContent = "";
    var a = F.val("amount"), unit = $("unit").value;
    $("amount").setAttribute("data-unit", unit === "toman" ? "تومان" : "ریال");
    if (!(a > 0) || a !== Math.floor(a) || a > 1e14) { PX.msg(a ? "مبلغ را به‌صورت عدد صحیح و مثبت وارد کن." : "", a ? "err" : ""); return; }
    PX.msg("");
    var r = build(a, unit), d = F.date($("date").value), payee = $("payee").value.trim(), why = $("why").value.trim();
    row(box, "مبلغ به حروف (ریال) — برای چک", r.rialWords);
    row(box, "مبلغ به عدد (ریال)", F.fmt(r.rial));
    row(box, "مبلغ به حروف (تومان)", r.tomanWords);
    if (d) { row(box, "تاریخ به حروف", dateWords(d)); row(box, "تاریخ به عدد", F.dstr(d)); }
    else PX.msg("تاریخ را به شکل ۱۴۰۵/۱۰/۱۰ بنویس.", "err");
    var s = "مبلغ " + F.fmt(r.rial) + " ریال (" + r.rialWords + ")، معادل " + F.fmt(r.toman, 1) + " تومان" + (payee ? "، در وجه " + payee : "") + (why ? "، بابت " + why : "") + (d ? "، به تاریخ سررسید " + F.dstr(d) : "") + ".";
    row(box, "جمله‌ی آماده برای قرارداد و رسید", s);
  }
  F.init("cheque", ["amount", "unit", "date", "payee", "why"], run);
})();
