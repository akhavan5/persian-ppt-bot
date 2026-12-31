(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa, last = "";
  function render() {
    var box = $("out"); box.textContent = ""; last = "";
    var a = C.read($("a").value), b = C.read($("b").value);
    if (!a || !b) return;
    if (a.error || b.error) return box.appendChild(C.err(a.error || b.error));
    a = a.c; b = b.c;
    var d = D.between(a, b), x = a.num <= b.num ? a : b, y = x === a ? b : a, inc = $("inc").checked;
    var ex = C.extra($("extra").value), o = { thu: $("thu").checked, hol: $("hol").checked, lunar: $("lunar").checked, adj: +$("adj").value, extra: ex.map };
    var total = d.days + (inc ? 1 : 0);
    if (total > 40000) return box.appendChild(C.err("فاصله‌ی بیش از ۱۰۰ سال: روزهای کاری حساب نمی‌شود. " + fa(d.days) + " روز."));
    var work = 0, fri = 0, thu = 0, hols = [];
    for (var n = x.num + (inc ? 0 : 1); n <= y.num; n++) {
      var c = C.byNum(n), why = C.off(c, o);
      if (!why) work++; else if (why === "جمعه") fri++; else if (why === "پنجشنبه") thu++; else hols.push([C.long(c), why]);
    }
    last = "از " + C.long(x) + " تا " + C.long(y) + ": " + fa(total) + " روز (" + C.ymd(d) + ")، روز کاری: " + fa(work);
    box.appendChild(C.big(fa(total) + " روز", C.ymd(d) + (inc ? " (+ خود روز اول)" : "") + (d.backwards ? " — تاریخ دوم قبل از اولی است" : "")));
    box.appendChild(C.kv([["از", C.long(x) + " · " + C.fg(x)], ["تا", C.long(y) + " · " + C.fg(y)],
      ["هفته", fa(Math.floor(total / 7)) + " هفته و " + fa(total % 7) + " روز"], ["ساعت", PX.fa(PX.sep(total * 24))],
      ["روز کاری", fa(work)], ["جمعه", fa(fri)], o.thu && ["پنجشنبه", fa(thu)], o.hol && ["تعطیل رسمیِ غیرآخرهفته", fa(hols.length)]]));
    if (hols.length) { box.appendChild(PX.el("h3", { text: "تعطیلاتی که کم شده‌اند (با تقویم رسمی تطبیق بده)" })); box.appendChild(C.table(["تاریخ", "مناسبت"], hols)); }
    if (ex.bad.length) box.appendChild(C.err("این خط‌ها تاریخ معتبر نداشتند: " + ex.bad.join("، ")));
  }
  PX.watch(["a", "b", "inc", "thu", "hol", "lunar", "adj", "extra"], render, 150);
  C.on("tod", function () { $("b").value = C.fj(C.today()); render(); });
  C.on("swp", function () { var t = $("a").value; $("a").value = $("b").value; $("b").value = t; render(); });
  C.on("cp", function () { last ? PX.copy(last) : PX.msg("اول دو تاریخ را بنویس.", "err"); });
  $("b").value = C.fj(C.today());
})();
