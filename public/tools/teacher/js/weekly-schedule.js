/* برنامه‌ی هفتگی قابل ویرایش؛ ذخیره در مرورگر و خروجی PNG، Word و چاپ. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("view")) return;
  var $ = PX.$, DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  var st = TX.load("schedule") || { cells: {}, times: [] };
  var TINTS = ["#dbeafe", "#fef3c7", "#d1fae5", "#fee2e2", "#ede9fe", "#cffafe", "#fce7f3", "#ecfccb"];
  // هر درس همیشه یک رنگ
  function tint(text) {
    var t = String(text || "").trim(); if (!t || !$("color").checked) return "";
    var subjects = []; Object.keys(st.cells).sort().forEach(function (k) { var v = String(st.cells[k]).trim(); if (v && subjects.indexOf(v) < 0) subjects.push(v); });
    return TINTS[Math.max(0, subjects.indexOf(t)) % TINTS.length];
  }
  function paint() { Array.prototype.forEach.call($("view").querySelectorAll("td"), function (td) { td.style.background = tint(td.firstChild.value); }); }
  function hm(m) { return PX.fa(Math.floor(m / 60) % 24 + ":" + PX.pad2(m % 60)); }
  // ساعت همه‌ی زنگ‌ها از ساعت آغاز، طول زنگ و زنگ تفریح
  function times(start, len, rest, n) { var out = []; for (var i = 0; i < n; i++) { var a = start + i * (len + rest); out.push(hm(a) + " تا " + hm(a + len)); } return out; }
  function saved() { var x = TX.load("schedules"); return x && typeof x === "object" ? x : {}; }
  function fillSaved(cur) {
    var sel = $("saved"); sel.textContent = "";
    sel.appendChild(PX.el("option", { value: "", text: "—" }));
    Object.keys(saved()).forEach(function (n) { sel.appendChild(PX.el("option", { value: n, text: n })); });
    sel.value = cur || "";
  }
  function days() { return DAYS.slice(0, +$("days").value); }
  function periods() { return +$("periods").value; }
  function table() {
    var head = ["روز"], rows;
    for (var p = 0; p < periods(); p++) head.push("زنگ " + PX.fa(p + 1) + (st.times[p] ? "\n" + st.times[p] : ""));
    rows = days().map(function (d, i) { var r = [d]; for (var p = 0; p < periods(); p++) r.push(st.cells[i + "-" + p] || ""); return r; });
    return { title: $("title").value.trim() || "برنامه‌ی هفتگی", head: head, rows: rows };
  }
  function draw() {
    var view = $("view"); view.textContent = "";
    function input(label, value, set) {
      var i = PX.el("input", { type: "text", "aria-label": label, autocomplete: "off" }); i.value = value;
      i.addEventListener("input", function () { set(i.value); TX.save("schedule", st); }); i.addEventListener("change", paint); return i;
    }
    var head = [PX.el("th", { text: "روز" })];
    for (var p = 0; p < periods(); p++) (function (p) {
      var t = input("ساعت زنگ " + (p + 1), st.times[p] || "", function (v) { st.times[p] = v; }); t.placeholder = "ساعت";
      head.push(PX.el("th", {}, [PX.el("div", { text: "زنگ " + PX.fa(p + 1) }), t]));
    })(p);
    var body = days().map(function (d, i) {
      var cells = [PX.el("th", { text: d })];
      for (var p = 0; p < periods(); p++) (function (key, p) { cells.push(PX.el("td", {}, [input(d + "، زنگ " + (p + 1), st.cells[key] || "", function (v) { st.cells[key] = v; })])); })(i + "-" + p, p);
      return PX.el("tr", {}, cells);
    });
    view.append(PX.el("h3", { text: $("title").value.trim() || "برنامه‌ی هفتگی" }), PX.el("table", { "class": "sched" }, [PX.el("thead", {}, [PX.el("tr", {}, head)]), PX.el("tbody", {}, body)]));
    paint();
  }
  function png() {
    var t = table(), S = 2, cw = 150, fw = 110, th = 62, rh = 68, top = 70, m = 24;
    var W = fw + cw * periods() + m * 2, H = top + th + rh * t.rows.length + m, c = document.createElement("canvas");
    c.width = W * S; c.height = H * S; var x = c.getContext("2d"); x.scale(S, S);
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#111";
    x.font = "700 24px Vazirmatn,Tahoma,sans-serif"; x.fillText(t.title, W / 2, 36, W - 40);
    function cell(cx, cy, w, h, text, bold, bg) {
      x.fillStyle = bg || "#fff"; x.fillRect(cx, cy, w, h); x.strokeStyle = "#555"; x.strokeRect(cx, cy, w, h); x.fillStyle = "#111";
      var lines = String(text).split("\n"); x.font = (bold ? "700 " : "") + "16px Vazirmatn,Tahoma,sans-serif";
      lines.forEach(function (l, i) { x.fillText(l, cx + w / 2, cy + h / 2 + (i - (lines.length - 1) / 2) * 22, w - 10); });
    }
    [t.head].concat(t.rows).forEach(function (r, i) {
      var y = i ? top + th + (i - 1) * rh : top, h = i ? rh : th, right = W - m;
      r.forEach(function (v, j) { var w = j ? cw : fw; right -= w; cell(right, y, w, h, v, !i || !j, !i || !j ? "#e8eef7" : tint(v) || "#fff"); });
    });
    PT.canvasBlob(c, "image/png").then(function (b) { TE.save("schedule.png", b); PX.msg("تصویر PNG آماده شد ✓", "ok"); });
  }
  $("print").onclick = function () { TE.print([$("view")], true); };
  $("png").onclick = function () { (document.fonts ? document.fonts.load("16px Vazirmatn", "برنامه").catch(function () {}) : Promise.resolve()).then(png); };
  $("docx").onclick = function () { var t = table(); TE.docx("schedule.docx", [{ title: t.title }, { head: t.head, rows: t.rows }], true); };
  $("wipe").onclick = function () { if (window.confirm("همه‌ی خانه‌های برنامه پاک شود؟")) { st = { cells: {}, times: [] }; TX.save("schedule", st); draw(); } };
  $("auto").onclick = function () {
    var m = /^(\d{1,2})(?::(\d{2}))?$/.exec(PX.en($("start").value).trim()), len = Math.floor(TX.num($("len").value, 0)), rest = Math.floor(TX.num($("brk").value, 0));
    if (!m || +m[1] > 23 || !(len > 0 && len <= 300) || !(rest >= 0 && rest <= 120)) return PX.msg("ساعت آغاز (مثل ۷:۴۵) و طول زنگ را درست وارد کن.", "err");
    st.times = times(+m[1] * 60 + +(m[2] || 0), len, rest, periods()); TX.save("schedule", st); draw(); PX.msg("ساعت زنگ‌ها چیده شد ✓", "ok");
  };
  $("keep").onclick = function () {
    var name = (window.prompt("نام برنامه:", $("saved").value || $("title").value) || "").trim(); if (!name) return;
    var x = saved(); x[name] = { st: st, title: $("title").value, days: $("days").value, periods: $("periods").value }; TX.save("schedules", x); fillSaved(name); PX.msg("برنامه ذخیره شد ✓", "ok");
  };
  $("saved").addEventListener("change", function () {
    var p = saved()[$("saved").value]; if (!p) return;
    st = JSON.parse(JSON.stringify(p.st)); TX.save("schedule", st);
    ["title", "days", "periods"].forEach(function (k) { $(k).value = p[k]; PX.fire($(k)); }); draw();
  });
  $("drop").onclick = function () {
    var n = $("saved").value; if (!n || !window.confirm("برنامه‌ی «" + n + "» حذف شود؟")) return;
    var x = saved(); delete x[n]; TX.save("schedules", x); fillSaved("");
  };
  fillSaved("");
  TX.persist("schedule-opts", ["title", "days", "periods", "color", "start", "len", "brk"]);
  $("color").addEventListener("change", paint);
  PX.watch(["title", "days", "periods"], draw, 150);
  draw();
})();
