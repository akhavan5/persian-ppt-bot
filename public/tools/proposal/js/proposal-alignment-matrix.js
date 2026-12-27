/* ماتریس هم‌خوانی هدف، سؤال و فرضیه؛ هر ردیف یک زنجیره است و جاهای خالی گزارش می‌شود. */
(function () {
  "use strict";
  var COLS = [{ k: "level", label: "نوع", type: "select", options: ["اصلی", "فرعی"] }, { k: "goal", label: "هدف", type: "area", wide: true }, { k: "q", label: "سؤال", type: "area", wide: true }, { k: "h", label: "فرضیه", type: "area", wide: true }];
  var NAMES = { goal: "هدف", q: "سؤال", h: "فرضیه" };
  function check(rows, needH) {
    var issues = [], done = 0;
    rows.forEach(function (r, i) {
      var miss = ["goal", "q"].concat(needH ? ["h"] : []).filter(function (k) { return !String(r[k]).trim(); });
      if (miss.length) issues.push("ردیف " + PX.fa(i + 1) + ": " + miss.map(function (k) { return NAMES[k]; }).join(" و ") + " ندارد"); else done++;
    });
    if (rows.length && !rows.some(function (r) { return r.level === "اصلی"; })) issues.push("هیچ ردیف «اصلی» وجود ندارد");
    return { done: done, issues: issues };
  }
  PX.logic.matrix = { check: check };

  if (typeof document === "undefined" || !PX.$("items")) return;
  var $ = PX.$, rows = TX.load("matrix") || [{ level: "اصلی", goal: "", q: "", h: "" }];
  function table(needH) {
    var n = { "اصلی": 0, "فرعی": 0 };
    var head = ["ردیف", "هدف", "سؤال"].concat(needH ? ["فرضیه"] : []);
    return { head: head, rows: rows.map(function (r) { n[r.level]++; return [r.level + " " + PX.fa(n[r.level]), r.goal, r.q].concat(needH ? [r.h] : []); }) };
  }
  function go() {
    TX.save("matrix", rows);
    var needH = $("needh").checked, c = check(rows, needH), t = table(needH);
    PX.stats("stat", [["ردیف", PX.fa(rows.length)], ["ردیف کامل", PX.fa(c.done)], ["مورد ناهم‌خوان", PX.fa(c.issues.length)]]);
    var box = $("issues"); box.textContent = "";
    if (c.issues.length) box.appendChild(PX.el("div", { "class": "warnbox" }, [PX.el("ul", {}, c.issues.map(function (x) { return PX.el("li", { text: x }); }))]));
    TX.table("view", t.head, t.rows);
  }
  var ed = PR.grid("items", COLS, rows, go);
  $("add").onclick = function () { ed.add({ level: "فرعی", goal: "", q: "", h: "" }); };
  $("fill").onclick = function () {
    var f = TX.load("proposal-form") || {}, list = function (s) { return String(s || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean); };
    var g = list(f.goals), q = list(f.questions), h = list(f.hypo), n = Math.max(g.length, q.length, h.length);
    if (!n) return PX.msg("در «فرم پروپوزال» همین مرورگر هنوز هدف، سؤال یا فرضیه‌ای ننوشته‌ای.", "err");
    if (rows.some(function (r) { return r.goal || r.q || r.h; }) && !window.confirm("ردیف‌های فعلی با متن فرم جایگزین شود؟")) return;
    var next = []; for (var i = 0; i < n; i++) next.push({ level: i ? "فرعی" : "اصلی", goal: g[i] || "", q: q[i] || "", h: h[i] || "" });
    ed.set(next); PX.msg("از فرم پروپوزال پر شد ✓", "ok");
  };
  TX.persist("matrix-opt", ["needh"]);
  PX.watch(["needh"], go, 50);
  $("docx").onclick = function () { PR.docx("alignment-matrix.docx", [{ title: "ماتریس هم‌خوانی اهداف، سؤال‌ها و فرضیه‌ها" }, { table: table($("needh").checked) }], true); };
  $("dl").onclick = function () { var t = table($("needh").checked); PX.download("alignment-matrix.csv", TX.csv([t.head].concat(t.rows)), "text/csv", true); };
  go();
})();
