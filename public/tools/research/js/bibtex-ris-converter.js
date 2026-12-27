/* تبدیل BibTeX و RIS به هم و به ارجاع آماده. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, records = [], refs = [];
  function go() {
    records = RF.parse($("src").value); refs = [];
    var out = $("out").value, style = !/^(bib|ris)$/.test(out);
    $("dst").hidden = style; $("view").hidden = !style; $("docx").hidden = !style;
    if (style) { refs = RF.bibliography(records, out); RF.show("view", refs); $("dst").value = refs.map(RF.plain).join("\n"); }
    else { $("view").textContent = ""; $("dst").value = out === "bib" ? RF.toBib(records) : RF.toRis(records); }
    PX.stats("stat", [["منبع شناسایی‌شده", PX.fa(records.length)]]);
    PX.msg($("src").value.trim() && !records.length ? "منبعی شناسایی نشد؛ متن باید BibTeX (با @) یا RIS (با TY  - ) باشد." : "", "err");
  }
  PX.watch(["src", "out"], go, 200);
  $("file").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 3e6) return PX.msg("فایل بزرگ‌تر از ۳ مگابایت است.", "err");
    f.text().then(function (t) { $("src").value = t; go(); });
    this.value = "";
  });
  var SAMPLE = "@article{smith2020,\n  author = {Smith, John and Doe, Jane},\n  title = {Writing well in the social sciences},\n  journal = {Journal of Writing},\n  year = {2020},\n  volume = {12},\n  number = {3},\n  pages = {45--67},\n  doi = {10.1000/example}\n}";
  $("smp").onclick = function () { $("src").value = SAMPLE; go(); };
  $("clr").onclick = function () { $("src").value = ""; go(); };
  function has() { if (records.length) return true; PX.msg("ابتدا متن BibTeX یا RIS را وارد کن.", "err"); return false; }
  $("cp").onclick = function () { if (!has()) return; refs.length ? RF.copy(refs) : PX.copy($("dst").value); };
  $("dl").onclick = function () {
    if (!has()) return;
    var out = $("out").value;
    PX.download(out === "bib" ? "references.bib" : out === "ris" ? "references.ris" : "references.txt", $("dst").value, "text/plain", !/^(bib|ris)$/.test(out));
  };
  $("docx").onclick = function () { if (has()) RF.docx("references.docx", refs); };
  go();
})();
