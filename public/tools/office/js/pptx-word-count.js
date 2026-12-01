/* شمار کلمه‌ی هر اسلاید PPTX: کلمه و نویسه‌ی هر اسلاید، یادداشت، زمان تقریبی صحبت و هشدار اسلایدهای شلوغ. خروجی CSV (سازگار با اکسل) یا کپی جدول. */
(function () {
  var $ = PT.$, data = null, name = "slides", rows = [];
  var L = OT.files({ list: "list", info: "info", multiple: false, icon: "📊", accept: /\.pptx$/i, bad: "فقط فایل PPTX قابل‌قبول است (فایل قدیمی PPT را در پاورپوینت با Save As به PPTX تبدیل کن).", onChange: function (it) { it.length ? load(it[0]) : (data = null, $("opts").hidden = true, $("res").textContent = "", $("stat").textContent = ""); } });
  function load(f) {
    name = PT.base(f.name);
    PT.run(async function () { PT.msg("در حال خواندن فایل…"); var zip = await OT.open(f); data = await OT.slideTexts(zip, true, function (i, n) { PT.progress(i, n); }); $("opts").hidden = false; render(); PT.msg(""); });
  }
  var mmss = function (sec) { sec = Math.round(sec); var m = Math.floor(sec / 60), s = sec % 60; return PT.fa(m + ":" + (s < 10 ? "0" : "") + s); };
  function render() {
    if (!data) return;
    var useN = $("notes").checked, spd = +$("spd").value, lim = IT.num("lim", 50, 1, 1000), tw = 0, tn = 0, tc = 0, ts = 0, mx = { w: -1 }, flagged = 0;
    rows = data.map(function (s) {
      var txt = (s.title ? s.title + "\n" : "") + OT.joined(s.lines), w = OT.words(txt), nw = OT.words(OT.joined(s.notes)), ch = txt.replace(/\s/g, "").length;
      var sec = ((useN && nw ? nw : w) / spd) * 60; tw += w; tn += nw; tc += ch; ts += sec; if (w > mx.w) mx = { w: w, n: s.num }; if (w > lim) flagged++;
      return { n: s.num, title: s.title || (s.lines[0] ? s.lines[0].t.split("\n")[0].slice(0, 60) : "—"), w: w, nw: nw, ch: ch, sec: sec, hidden: s.hidden, flag: w > lim };
    });
    var st = $("stat"); st.textContent = "";
    [["اسلاید", PT.fa(rows.length)], ["کلمه‌ی کل", PT.fa(tw)], ["میانگین هر اسلاید", PT.fa(rows.length ? Math.round(tw / rows.length) : 0)], ["پرکلام‌ترین", mx.w >= 0 ? "اسلاید " + PT.fa(mx.n) + " (" + PT.fa(mx.w) + ")" : "—"], ["زمان تقریبی ارائه", mmss(ts)]].forEach(function (x) { st.appendChild(PT.el("div", {}, [PT.el("b", { text: x[1] }), document.createTextNode(x[0])])); });
    var head = ["#", "عنوان", "کلمه", "نویسه (بدون فاصله)"].concat(useN ? ["کلمه‌ی یادداشت"] : []).concat(["زمان تقریبی"]);
    var t = PT.el("table", {}, [PT.el("thead", {}, [PT.el("tr", {}, head.map(function (h, i) { return PT.el("th", { "class": i !== 1 ? "n" : "", text: h }); }))]),
      PT.el("tbody", {}, rows.map(function (r) {
        var cells = [PT.fa(r.n), r.title + (r.hidden ? " (مخفی)" : ""), PT.fa(r.w) + (r.flag ? " ⚠" : ""), PT.fa(r.ch)].concat(useN ? [PT.fa(r.nw)] : []).concat([mmss(r.sec)]);
        return PT.el("tr", r.flag ? { "class": "flag" } : {}, cells.map(function (c, i) { return PT.el("td", { "class": i !== 1 ? "n" : "", text: c }); }));
      }).concat([PT.el("tr", { "class": "tot" }, ["", "جمع", PT.fa(tw), PT.fa(tc)].concat(useN ? [PT.fa(tn)] : []).concat([mmss(ts)]).map(function (c, i) { return PT.el("td", { "class": i !== 1 ? "n" : "", text: c }); }))]))]);
    var w = $("res"); w.textContent = ""; w.appendChild(t);
    $("hint").textContent = flagged ? "⚠ " + PT.fa(flagged) + " اسلاید بیش از " + PT.fa(lim) + " کلمه دارد؛ اسلاید شلوغ را به دو اسلاید تقسیم یا خلاصه کن." : "";
    $("hint").className = flagged ? "warn" : "muted";
  }
  ["notes", "spd", "lim"].forEach(function (id) { $(id).addEventListener("input", render); $(id).addEventListener("change", render); });
  function table() { var useN = $("notes").checked; return [["شماره", "عنوان", "کلمه", "نویسه"].concat(useN ? ["کلمه یادداشت"] : []).concat(["ثانیه تقریبی"])].concat(rows.map(function (r) { return [r.n, r.title, r.w, r.ch].concat(useN ? [r.nw] : []).concat([Math.round(r.sec)]); })); }
  $("dl").addEventListener("click", function () { if (rows.length) OT.saveText(OT.csv(table()), name + "-word-count.csv", true); });
  $("cp").addEventListener("click", function () { if (!rows.length) return; IT.copy(table().map(function (r) { return r.join("\t"); }).join("\n")).then(function (ok) { PT.msg(ok ? "✅ جدول کپی شد؛ در اکسل یا ورد بچسبان." : "کپی انجام نشد.", ok ? "ok" : "err"); }); });
})();
