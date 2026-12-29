/* تبدیل CSV/TSV به جدول LaTeX، Word و Markdown. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, t = null;
  function go() {
    var rows = CH.parse($("src").value, { auto: "", tab: "\t", comma: ",", semi: ";" }[$("delim").value]);
    var out = $("out").value, grid = $("grid").checked;
    t = rows.length ? CH.table(rows, { header: $("header").checked, caption: $("caption").value.trim(), fa: false }) : null;
    $("dst").value = !t ? "" : out === "latex" ? CH.latex(t, { grid: grid }) : out === "md" ? CH.markdown(t) : CH.html(t, true);
    $("view").hidden = !t;
    $("view").innerHTML = t ? CH.html({ head: t.head, rows: t.rows.slice(0, 100), caption: t.caption, note: "" }) : "";
    PX.stats("stat", t ? [["سطر", PX.fa(t.rows.length)], ["ستون", PX.fa(rows[0].length)]] : []);
    PX.msg("");
  }
  PX.watch(["src", "delim", "out", "header", "grid", "caption"], go, 200);
  var picker = CH.filePicker($("file"), "all", function () { $("delim").value = "auto"; go(); });
  function has() { if (t) return true; PX.msg("اول داده را وارد کن.", "err"); return false; }
  $("cp").onclick = function () { if (has()) PX.copy($("dst").value); };
  $("dl").onclick = function () {
    if (!has()) return;
    var out = $("out").value;
    PX.download(out === "latex" ? "table.tex" : out === "md" ? "table.md" : "table.html", $("dst").value, "text/plain");
  };
  $("docx").onclick = function () { if (has()) CH.docx("table.docx", t, { grid: $("grid").checked }); };
  $("smp").onclick = function () { picker.clear(); $("src").value = 'گروه,تعداد,درصد,توضیح\nزن,212,55.2,"شاغل، تمام‌وقت"\nمرد,172,44.8,-'; go(); };
  $("clr").onclick = function () { picker.clear(); $("src").value = ""; go(); };
  go();
})();
