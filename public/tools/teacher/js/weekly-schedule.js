/* برنامه‌ی هفتگی قابل ویرایش؛ ذخیره در مرورگر و خروجی PNG، Word و چاپ. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("view")) return;
  var $ = PX.$, DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  var st = TX.load("schedule") || { cells: {}, times: [] };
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
      i.addEventListener("input", function () { set(i.value); TX.save("schedule", st); }); return i;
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
      r.forEach(function (v, j) { var w = j ? cw : fw; right -= w; cell(right, y, w, h, v, !i || !j, !i || !j ? "#e8eef7" : "#fff"); });
    });
    PT.canvasBlob(c, "image/png").then(function (b) { TE.save("schedule.png", b); PX.msg("تصویر PNG آماده شد ✓", "ok"); });
  }
  $("print").onclick = function () { TE.print([$("view")], true); };
  $("png").onclick = function () { (document.fonts ? document.fonts.load("16px Vazirmatn", "برنامه").catch(function () {}) : Promise.resolve()).then(png); };
  $("docx").onclick = function () { var t = table(); TE.docx("schedule.docx", [{ title: t.title }, { head: t.head, rows: t.rows }], true); };
  $("wipe").onclick = function () { if (window.confirm("همه‌ی خانه‌های برنامه پاک شود؟")) { st = { cells: {}, times: [] }; TX.save("schedule", st); draw(); } };
  TX.persist("schedule-opts", ["title", "days", "periods"]);
  PX.watch(["title", "days", "periods"], draw, 150);
  draw();
})();
