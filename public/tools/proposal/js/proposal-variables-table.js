/* جدول متغیرهای پژوهش: نقش، نوع، مقیاس، تعریف عملیاتی و ابزار سنجش. */
(function () {
  "use strict";
  var ROLES = ["مستقل", "وابسته", "تعدیل‌گر", "میانجی", "کنترل"];
  var COLS = [{ k: "name", label: "نام متغیر", type: "text", wide: true }, { k: "role", label: "نقش", type: "select", options: ROLES },
    { k: "type", label: "نوع", type: "select", options: ["کمی", "کیفی"] }, { k: "scale", label: "مقیاس", type: "select", options: ["اسمی", "ترتیبی", "فاصله‌ای", "نسبی"] },
    { k: "tool", label: "ابزار سنجش", type: "text", ph: "پرسش‌نامه، …" }, { k: "def", label: "تعریف عملیاتی", type: "area", wide: true }];
  function summary(rows) {
    var n = {}; ROLES.forEach(function (r) { n[r] = 0; });
    rows.forEach(function (x) { if (String(x.name).trim()) n[x.role]++; });
    return n;
  }
  PX.logic.variables = { summary: summary };

  if (typeof document === "undefined" || !PX.$("items")) return;
  var $ = PX.$, rows = TX.load("variables") || [{ name: "", role: "مستقل", type: "کمی", scale: "فاصله‌ای", tool: "", def: "" }, { name: "", role: "وابسته", type: "کمی", scale: "فاصله‌ای", tool: "", def: "" }];
  var HEAD = ["متغیر", "نقش", "نوع", "مقیاس", "ابزار سنجش", "تعریف عملیاتی"];
  function body() {
    return rows.filter(function (x) { return x.name.trim(); }).sort(function (a, b) { return ROLES.indexOf(a.role) - ROLES.indexOf(b.role); }).map(function (x) { return [x.name, x.role, x.type, x.scale, x.tool, x.def]; });
  }
  function go() {
    TX.save("variables", rows);
    var n = summary(rows), b = body();
    PX.stats("stat", ROLES.map(function (r) { return [r, PX.fa(n[r])]; }));
    TX.table("view", HEAD, b);
  }
  function has() { if (body().length) return true; PX.msg("دست‌کم نام یک متغیر را بنویس.", "err"); return false; }
  var ed = PR.grid("items", COLS, rows, go);
  $("add").onclick = function () { ed.add(); };
  $("docx").onclick = function () { if (has()) PR.docx("variables.docx", [{ title: "جدول متغیرهای پژوهش" }, { table: { head: HEAD, rows: body() } }], true); };
  $("dl").onclick = function () { if (has()) PX.download("variables.csv", TX.csv([HEAD].concat(body())), "text/csv", true); };
  go();
})();
