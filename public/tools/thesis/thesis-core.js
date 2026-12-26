/* هسته‌ی مشترک ابزارهای پایان‌نامه (/tools/thesis/*): ذخیره‌ی محلی، ردیف‌های قابل‌ویرایش و تاریخ شمسی.
   روی /tools/persian/persian-core.js (PX) سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var TX = (window.TX = {});
  var KEY = "thesis:";
  TX.load = function (k) { try { return JSON.parse(localStorage.getItem(KEY + k) || "null"); } catch (e) { return null; } };
  TX.save = function (k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} };
  TX.num = function (v, def) { var n = parseFloat(PX.en(String(v)).replace("٫", ".")); return isFinite(n) ? n : def; };
  TX.btn = function (text, title, fn) {
    var b = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", title: title || text, "aria-label": title || text, text: text });
    b.addEventListener("click", fn); return b;
  };
  TX.input = function (value, label, cls, onInput) {
    var i = PX.el("input", { type: "text", "aria-label": label, placeholder: label, autocomplete: "off" });
    if (cls) i.className = cls;
    i.value = value; i.addEventListener("input", function () { onInput(i.value); }); return i;
  };
  // فیلدهای ثابت فرم را ذخیره و بازیابی می‌کند
  TX.persist = function (key, ids) {
    var saved = TX.load(key) || {};
    ids.forEach(function (id) {
      var e = PX.$(id); if (!e) return;
      if (saved[id] != null) { if (e.type === "checkbox") e.checked = !!saved[id]; else e.value = saved[id]; }
      var f = function () { saved[id] = e.type === "checkbox" ? e.checked : e.value; TX.save(key, saved); };
      e.addEventListener("input", f); e.addEventListener("change", f);
    });
  };
  // فهرست ردیف‌های «نام + عدد» با افزودن و حذف
  TX.pairs = function (boxId, items, numLabel, onChange) {
    var box = PX.$(boxId);
    function draw() {
      box.textContent = "";
      items.forEach(function (it, i) {
        box.appendChild(PX.el("div", { "class": "lrow" }, [
          TX.input(it[0], "نام بخش", "", function (v) { it[0] = v; onChange(); }),
          TX.input(PX.fa(it[1]), numLabel, "num", function (v) { it[1] = Math.max(0, TX.num(v, 0)); onChange(); }),
          TX.btn("✕", "حذف ردیف", function () { items.splice(i, 1); draw(); onChange(); }),
        ]));
      });
    }
    draw();
    return {
      add: function () { items.push(["", 10]); draw(); onChange(); },
      set: function (next) { items.length = 0; next.forEach(function (x) { items.push(x.slice()); }); draw(); onChange(); },
    };
  };

  /* ---------- تاریخ (تبدیل‌ها از js/shamsi-miladi-date-converter.js) ---------- */
  var DAY = 864e5;
  TX.dayFromG = function (y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / DAY); };
  TX.today = function () { var n = new Date(); return TX.dayFromG(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
  TX.fmtDay = function (day) {
    var t = new Date(day * DAY), j = PX.logic.date.g2j(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    return PX.fa(j[0] + "/" + PX.pad2(j[1]) + "/" + PX.pad2(j[2]));
  };
  // «۱۴۰۵/۱۰/۰۵» ← شماره‌ی روز، یا null
  TX.parseJ = function (s) {
    var n = (PX.en(s).match(/\d+/g) || []).map(Number);
    if (n.length !== 3 || n[0] < 1300 || n[0] > 1600 || n[1] < 1 || n[1] > 12 || n[2] < 1 || n[2] > PX.logic.date.jLen(n[0], n[1])) return null;
    var g = PX.logic.date.j2g(n[0], n[1], n[2]); return TX.dayFromG(g[0], g[1], g[2]);
  };
  TX.csv = function (rows) {
    return rows.map(function (r) { return r.map(function (c) { c = String(c); if (/^[=+\-@]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
  };
  TX.table = function (boxId, head, rows) {
    var box = PX.$(boxId); box.textContent = "";
    if (!rows.length) return;
    var tr = function (cells, tag) { return PX.el("tr", {}, cells.map(function (c) { return PX.el(tag, { text: c }); })); };
    box.appendChild(PX.el("table", {}, [PX.el("thead", {}, [tr(head, "th")]), PX.el("tbody", {}, rows.map(function (r) { return tr(r, "td"); }))]));
  };
})();
