/* استخراج متن و یادداشت‌های سخنران از PPTX: به ترتیب واقعی اسلایدها؛ عنوان، متن، جدول و یادداشت. خروجی متن ساده یا Markdown. */
(function () {
  var $ = PT.$, data = null, name = "slides";
  var L = OT.files({ list: "list", info: "info", multiple: false, icon: "📊", accept: /\.pptx$/i, bad: "فقط فایل PPTX قابل‌قبول است (فایل قدیمی PPT را در پاورپوینت با Save As به PPTX تبدیل کن).", onChange: function (it) { it.length ? load(it[0]) : (data = null, $("res").value = "", $("opts").hidden = true, $("stat").textContent = ""); } });
  function load(f) {
    name = PT.base(f.name);
    PT.run(async function () {
      PT.msg("در حال خواندن فایل…"); var zip = await OT.open(f);
      data = await OT.slideTexts(zip, true, function (i, n) { PT.progress(i, n); });
      $("opts").hidden = false; render(); PT.msg("");
    });
  }
  function build() {
    var md = $("fmt").value === "md", notes = $("notes").checked, hid = $("hid").checked, out = [], sl = 0, nw = 0, wc = 0;
    data.forEach(function (s) {
      if (s.hidden && !hid) return; sl++;
      var head = "اسلاید " + s.num + (s.title ? ": " + s.title : "") + (s.hidden ? " (مخفی)" : ""), b = [];
      if (md) b.push("## " + head, ""); else b.push("═══ " + head + " ═══");
      var prevRow = false;
      s.lines.forEach(function (l) {
        if (md && l.row) { b.push("| " + l.t.replace(/ \| /g, " | ") + " |"); if (!prevRow) b.push("| " + l.t.split(" | ").map(function () { return "---"; }).join(" | ") + " |"); }
        else if (md) { if (prevRow) b.push(""); b.push("  ".repeat(Math.min(l.lvl, 5)) + "- " + l.t.replace(/\n/g, "  \n" + "  ".repeat(Math.min(l.lvl, 5) + 1))); }
        else b.push("  ".repeat(Math.min(l.lvl, 5)) + l.t);
        prevRow = !!l.row; wc += OT.words(l.t);
      });
      wc += OT.words(s.title);
      if (notes && s.notes.length) { nw++; b.push(""); if (md) { b.push("> **یادداشت سخنران:**"); s.notes.forEach(function (l) { b.push("> " + l.t.replace(/\n/g, "\n> ")); }); } else { b.push("— یادداشت سخنران —"); s.notes.forEach(function (l) { b.push(l.t); }); } }
      out.push(b.join("\n"));
    });
    return { text: out.join("\n\n") + "\n", sl: sl, nw: nw, wc: wc };
  }
  function render() {
    if (!data) return; var r = build(); $("res").value = r.text;
    $("stat").innerHTML = ""; [["اسلاید", r.sl], ["اسلاید دارای یادداشت", r.nw], ["کلمه‌ی متن اسلایدها", r.wc]].forEach(function (x) { var d = PT.el("div", {}, [PT.el("b", { text: PT.fa(x[1]) }), document.createTextNode(x[0])]); $("stat").appendChild(d); });
    if (!r.text.trim()) PT.msg("متنی در این فایل پیدا نشد (ممکن است اسلایدها فقط تصویر باشند).");
  }
  ["fmt", "notes", "hid"].forEach(function (id) { $(id).addEventListener("change", render); });
  $("cp").addEventListener("click", function () { if (!data) return; IT.copy($("res").value).then(function (ok) { PT.msg(ok ? "✅ متن کپی شد." : "کپی خودکار انجام نشد؛ متن را انتخاب و کپی کن.", ok ? "ok" : "err"); }); });
  $("dl").addEventListener("click", function () { if (!data) return; OT.saveText($("res").value, name + "-text." + ($("fmt").value === "md" ? "md" : "txt")); });
})();
