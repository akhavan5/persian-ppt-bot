(function () {
  "use strict";
  var C = PX.cal, $ = PX.$, fa = PX.fa, last = "";
  function render() {
    var box = $("out"); box.textContent = ""; last = "";
    var o = { madd: $("madd").checked }, r = C.abjad($("t").value, o);
    if (r.n) {
      last = "ابجد کبیر «" + $("t").value.trim() + "»: " + fa(r.kabir);
      box.appendChild(C.big(fa(r.kabir), "ابجد کبیر"));
      box.appendChild(C.kv([["ابجد صغیر (جمع باقی‌مانده‌ی هر حرف بر ۱۲)", fa(r.saghir)], ["جمع ترتیبی (الف=۱ … غین=۲۸)", fa(r.ord)], ["جمع رقم‌های کبیر تا یک رقم", fa(r.root)], ["تعداد حرف", fa(r.n)]]));
      box.appendChild(C.table(["کلمه", "حرف‌به‌حرف", "جمع"], r.words.map(function (w) { return [w.word, w.letters.map(function (l) { return l[0] + "=" + fa(l[1]); }).join(" + "), fa(w.kabir)]; })));
    }
    var cmp = $("t2").value.trim(), box2 = $("out2"); box2.textContent = "";
    if (cmp && r.n) { var q = C.abjad(cmp, o); box2.appendChild(C.big(fa(q.kabir), "ابجد عبارت دوم — " + (q.kabir === r.kabir ? "برابر است ✓" : "اختلاف: " + fa(Math.abs(q.kabir - r.kabir))))); }
  }
  PX.watch(["t", "t2", "madd"], render, 100);
  C.on("cp", function () { last ? PX.copy(last) : PX.msg("اول عبارت را بنویس.", "err"); });
})();
