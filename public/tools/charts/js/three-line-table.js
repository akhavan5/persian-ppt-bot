/* جدول آماری سه‌خطی (به سبک APA): پیش‌نمایش، کپی، Word، LaTeX. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, t = null;
  function go() {
    var rows = CH.parse($("src").value);
    t = rows.length ? CH.table(rows, { header: $("header").checked, caption: $("caption").value.trim(), note: $("note").value.trim(), fa: $("fa").checked, decimals: $("decimals").value, pfix: $("pfix").checked }) : null;
    PX.msg("");
    if (t && rows[0].length > 12) { t = null; PX.msg("جدول بیش از ۱۲ ستون در صفحه جا نمی‌شود.", "err"); }
    $("view").hidden = !t;
    $("view").innerHTML = t ? CH.html(t) : ""; // متن خانه‌ها در CH.html ایمن‌سازی می‌شود
  }
  TX.persist("table3", ["caption", "note", "header", "fa", "decimals", "pfix"]);
  var picker = CH.filePicker($("file"), "all", function () { go(); });
  PX.watch(["src", "caption", "note", "header", "fa", "decimals", "pfix"], go, 200);
  function has() { if (t) return true; PX.msg("اول داده را وارد کن.", "err"); return false; }
  $("cp").onclick = function () { if (has()) CH.copyHtml(CH.html(t, true), (t.head ? [t.head] : []).concat(t.rows).map(function (r) { return r.join("\t"); }).join("\n")); };
  $("docx").onclick = function () { if (has()) CH.docx("table.docx", t); };
  $("tex").onclick = function () { if (has()) PX.download("table.tex", CH.latex(t), "application/x-tex"); };
  var SAMPLE = "متغیر,میانگین,انحراف معیار,کمینه,بیشینه\nرضایت شغلی,3.84,0.71,1.6,5\nتعهد سازمانی,3.52,0.83,1.2,4.9\nقصد ترک خدمت,2.17,0.95,1,4.6";
  $("smp").onclick = function () { picker.clear(); $("src").value = SAMPLE; if (!$("caption").value) $("caption").value = "جدول ۴-۱. آماره‌های توصیفی متغیرهای پژوهش"; go(); };
  $("clr").onclick = function () { picker.clear(); $("src").value = $("caption").value = $("note").value = ""; ["caption", "note"].forEach(function (i) { PX.fire($(i)); }); go(); };
  if (!$("src").value) $("src").value = SAMPLE;
  go();
})();
