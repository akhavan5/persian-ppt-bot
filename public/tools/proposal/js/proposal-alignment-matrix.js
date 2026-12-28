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
  // از روی هدف، پیش‌نویس سؤال و فرضیه می‌سازد؛ null یعنی الگو شناخته نشد
  function draft(goal) {
    var g = String(goal).replace(/\s+/g, " ").replace(/^[0-9۰-۹]+\s*[.)\-–]\s*/, "").replace(/[.؟?]+$/, "").trim(), m;
    g = g.replace(/^(هدف (اصلی|کلی|پژوهش)\s*[:：]\s*)/, "").replace(/^(بررسی|تعیین|مطالعه|شناخت|تحلیل|سنجش|ارزیابی)(‌ی|ی)? (?=(رابطه|ارتباط|تأثیر|تاثیر|اثر|نقش|مقایسه|پیش‌بینی))/, "");
    var R = "(?:‌ی|ی|ٔ)?";
    if ((m = new RegExp("^(?:رابطه|ارتباط)" + R + " (بین|میان) (.+)$").exec(g))) return { q: "چه رابطه‌ای " + m[1] + " " + m[2] + " وجود دارد؟", h: m[1] + " " + m[2] + " رابطه‌ی معناداری وجود دارد." };
    if ((m = new RegExp("^(?:رابطه|ارتباط)" + R + " (.+ با .+)$").exec(g))) return { q: "آیا رابطه‌ی " + m[1] + " معنادار است؟", h: "رابطه‌ی " + m[1] + " معنادار است." };
    if ((m = new RegExp("^(?:تأثیر|تاثیر|اثر)(?:‌بخشی| بخشی)?" + R + " (.+?) بر (.+)$").exec(g))) return { q: m[1] + " چه تأثیری بر " + m[2] + " دارد؟", h: m[1] + " بر " + m[2] + " تأثیر معناداری دارد." };
    if ((m = new RegExp("^نقش (.+?) در (.+)$").exec(g))) return { q: m[1] + " چه نقشی در " + m[2] + " دارد؟", h: m[1] + " در " + m[2] + " نقش معناداری دارد." };
    if ((m = new RegExp("^پیش‌بینی (.+?) (?:بر ?اساس|بر پایه‌ی|از روی) (.+)$").exec(g))) return { q: "آیا " + m[2] + " می‌تواند " + m[1] + " را پیش‌بینی کند؟", h: m[2] + " به‌طور معناداری " + m[1] + " را پیش‌بینی می‌کند." };
    if ((m = new RegExp("^مقایسه" + R + " (.+?) (?:در|بین|میان) (.+)$").exec(g))) return { q: "آیا " + m[1] + " در " + m[2] + " تفاوت دارد؟", h: m[1] + " در " + m[2] + " تفاوت معناداری دارد." };
    if ((m = /^شناسایی (.+)$/.exec(g))) return { q: m[1] + " کدام‌اند؟", h: "" };
    return null;
  }
  function hints(rows) {
    var out = [];
    if (rows.filter(function (r) { return r.level === "اصلی"; }).length > 1) out.push("بیش از یک هدف «اصلی» هست؛ معمولاً یکی کافی است.");
    rows.forEach(function (r, i) {
      var n = "ردیف " + PX.fa(i + 1) + ": ", g = String(r.goal).trim(), q = String(r.q).trim(), h = String(r.h).trim();
      if (q && !/[؟?]$/.test(q)) out.push(n + "سؤال علامت «؟» ندارد.");
      if (h && /[؟?]$/.test(h)) out.push(n + "فرضیه باید جمله‌ی خبری باشد، نه پرسشی.");
      if (g && !/^(بررسی|تعیین|شناسایی|مقایسه|تبیین|طراحی|ارائه|ارزیابی|تحلیل|سنجش|مطالعه|پیش‌بینی|کشف|توصیف|ساخت|تدوین|اعتباریابی|اولویت‌بندی|رتبه‌بندی)/.test(g)) out.push(n + "هدف معمولاً با واژه‌ای مثل «بررسی»، «تعیین» یا «شناسایی» شروع می‌شود.");
    });
    return out;
  }
  PX.logic.matrix = { check: check, draft: draft, hints: hints };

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
    var tips = hints(rows);
    if (tips.length) box.appendChild(PX.el("div", { "class": "tipbox" }, [PX.el("strong", { text: "پیشنهاد نگارشی" }), PX.el("ul", {}, tips.map(function (x) { return PX.el("li", { text: x }); }))]));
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
  $("draft").onclick = function () {
    var made = 0, unknown = 0, needH = $("needh").checked;
    rows.forEach(function (r) {
      if (!String(r.goal).trim()) return;
      var d = draft(r.goal), did = false;
      if (!d) { if (!r.q.trim()) unknown++; return; }
      if (!r.q.trim()) { r.q = d.q; did = true; }
      if (needH && !r.h.trim() && d.h) { r.h = d.h; did = true; }
      if (did) made++;
    });
    if (made) { ed.set(rows.slice()); PX.msg("برای " + PX.fa(made) + " ردیف پیش‌نویس ساخته شد؛ حتماً بازخوانی و اصلاح کن." + (unknown ? " (" + PX.fa(unknown) + " هدف الگوی آشنا نداشت.)" : ""), "ok"); }
    else PX.msg(unknown ? "الگوی هدف شناخته نشد؛ مثلاً بنویس «بررسی تأثیر … بر …» یا «تعیین رابطه‌ی بین … و …»." : "خانه‌ی خالیِ قابل‌پرکردنی نیست؛ اول هدف‌ها را بنویس.", "err");
  };
  TX.persist("matrix-opt", ["needh"]);
  PX.watch(["needh"], go, 50);
  $("docx").onclick = function () { PR.docx("alignment-matrix.docx", [{ title: "ماتریس هم‌خوانی اهداف، سؤال‌ها و فرضیه‌ها" }, { table: table($("needh").checked) }], true); };
  $("dl").onclick = function () { var t = table($("needh").checked); PX.download("alignment-matrix.csv", TX.csv([t.head].concat(t.rows)), "text/csv", true); };
  go();
})();
