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
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  // مدل مفهومی: مستقل‌ها راست، وابسته‌ها چپ، میانجی وسط، تعدیل‌گر بالا و کنترل پایین
  function model(rows, font) {
    var by = {}; ROLES.forEach(function (r) { by[r] = rows.filter(function (x) { return x.role === r && String(x.name).trim(); }).map(function (x) { return x.name.trim(); }); });
    var iv = by["مستقل"], dv = by["وابسته"], mod = by["تعدیل‌گر"], med = by["میانجی"], ctl = by["کنترل"];
    if (!iv.length || !dv.length) return "";
    var W = 1100, BW = 260, BH = 64, GAP = 24, mid = Math.max(iv.length, dv.length, med.length) * (BH + GAP);
    var top = mod.length ? mod.length * (BH + GAP) + 60 : 30, H = top + mid + (ctl.length ? ctl.length * (BH + GAP) + 60 : 20), cy = top + mid / 2;
    var lines = "", boxes = "";
    function box(cx, y, name, dash) {
      boxes += '<rect x="' + (cx - BW / 2) + '" y="' + y + '" width="' + BW + '" height="' + BH + '" rx="10" fill="#fff" stroke="#1f2937" stroke-width="2"' + (dash ? ' stroke-dasharray="7 5"' : "") + "/>" +
        '<text x="' + cx + '" y="' + (y + BH / 2) + '" font-size="' + (name.length > 30 ? 14 : 19) + '" text-anchor="middle" dominant-baseline="middle" direction="rtl" fill="#111">' + esc(name.length > 44 ? name.slice(0, 43) + "…" : name) + "</text>";
    }
    function column(names, cx) { var y = cy - (names.length * (BH + GAP) - GAP) / 2; return names.map(function (n, i) { var p = y + i * (BH + GAP); box(cx, p, n); return p + BH / 2; }); }
    function arrow(x1, y1, x2, y2, dash) { lines += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#1f2937" stroke-width="1.8" marker-end="url(#a)"' + (dash ? ' stroke-dasharray="7 5"' : "") + "/>"; }
    var R = W - 20 - BW / 2, L = 20 + BW / 2, C = W / 2;
    var yi = column(iv, R), yd = column(dv, L), ym = med.length ? column(med, C) : [];
    // با میانجی، مسیر مستقیم از بالای ستون میانی رد می‌شود تا از روی جعبه‌ها نگذرد
    yi.forEach(function (a) {
      ym.forEach(function (m) { arrow(R - BW / 2, a, C + BW / 2, m); });
      yd.forEach(function (d) {
        if (!med.length) return arrow(R - BW / 2, a, L + BW / 2, d);
        lines += '<path d="M' + (R - BW / 2) + " " + a + " C " + C + " " + (top - 40) + ", " + C + " " + (top - 40) + ", " + (L + BW / 2) + " " + d + '" fill="none" stroke="#1f2937" stroke-width="1.2" marker-end="url(#a)"/>';
      });
    });
    ym.forEach(function (m) { yd.forEach(function (d) { arrow(C - BW / 2, m, L + BW / 2, d); }); });
    mod.forEach(function (n, i) { box(C, 20 + i * (BH + GAP), n); });
    if (mod.length) arrow(C, 20 + mod.length * (BH + GAP) - GAP, C, med.length ? top - 14 : (yi[0] + yd[0]) / 2 - 3, true);
    ctl.forEach(function (n, i) { box(C, top + mid + 40 + i * (BH + GAP), n, true); });
    if (ctl.length) arrow(C - BW / 2, top + mid + 40 + BH / 2, L, yd[yd.length - 1] + BH / 2 + 2, true);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" font-family="GV,Vazirmatn,Tahoma,sans-serif">' + (font ? "<style>" + font + "</style>" : "") +
      '<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1f2937"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>' + lines + boxes + "</svg>";
  }
  PX.logic.variables = { summary: summary, model: model };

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
    var m = model(rows, "");
    if (m) $("model").innerHTML = m; else $("model").innerHTML = '<p class="muted" style="padding:12px">برای رسم مدل، دست‌کم نام یک متغیر مستقل و یک وابسته را بنویس.</p>';
  }
  function has() { if (body().length) return true; PX.msg("دست‌کم نام یک متغیر را بنویس.", "err"); return false; }
  var ed = PR.grid("items", COLS, rows, go);
  $("add").onclick = function () { ed.add(); };
  $("docx").onclick = function () { if (has()) PR.docx("variables.docx", [{ title: "جدول متغیرهای پژوهش" }, { table: { head: HEAD, rows: body() } }], true); };
  $("dl").onclick = function () { if (has()) PX.download("variables.csv", TX.csv([HEAD].concat(body())), "text/csv", true); };
  $("png").onclick = function () {
    if (!model(rows, "")) return PX.msg("دست‌کم یک متغیر مستقل و یک وابسته لازم است.", "err");
    PR.font().then(function (f) { return PR.svgPng(model(rows, f)); }).then(function (b) { PR.save("conceptual-model.png", b); PX.msg("تصویر مدل آماده‌ی دانلود شد ✓", "ok"); })
      .catch(function (e) { PX.msg((e && e.message) || "ساخت تصویر ناموفق بود.", "err"); });
  };
  go();
})();
