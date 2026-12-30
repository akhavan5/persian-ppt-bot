/* ساخت جدول زمانی (Timeline) متنی: خط «تاریخ: رویداد» را به خط زمانی عمودی، زنجیره‌ی فلشی، جدول Markdown، فهرست شماره‌دار یا کد Mermaid تبدیل می‌کند؛ با مرتب‌سازی بر اساس تاریخ. */
(function () {
  "use strict";
  // خط ← {d: تاریخ, e: رویداد}؛ جداکننده‌ی اول از «:» «|» « - » « – » « — »
  function parseLine(l) {
    var best = -1, len = 0;
    [/[:：|]/, /\s[-–—]\s/, /[–—]/].forEach(function (re) { var m = re.exec(l); if (m && (best < 0 || m.index < best)) { best = m.index; len = m[0].length; } });
    if (best < 0) return { d: "", e: l.trim() };
    return { d: l.slice(0, best).trim(), e: l.slice(best + len).trim() };
  }
  function key(d) { var n = PX.en(d).match(/\d+/g); return n ? n.map(Number) : null; }
  function cmp(a, b) {
    var x = key(a.d), y = key(b.d);
    if (!x && !y) return 0; if (!x) return 1; if (!y) return -1;
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = x[i] === undefined ? -1 : x[i], q = y[i] === undefined ? -1 : y[i]; if (p !== q) return p - q; }
    return 0;
  }
  function parse(text, sort) {
    var items = PX.lines(text).filter(function (l) { return l.trim(); }).map(parseLine).filter(function (x) { return x.d || x.e; });
    items = items.map(function (x, i) { x.i = i; return x; });
    if (sort === "asc") items.sort(function (a, b) { return cmp(a, b) || a.i - b.i; });
    else if (sort === "desc") items.sort(function (a, b) { return cmp(b, a) || a.i - b.i; });
    return items;
  }
  function build(items, style, title) {
    var out = [], d = function (x) { return x.d || "—"; };
    if (style === "vertical") items.forEach(function (x, i) { out.push("● " + d(x)); out.push("│   " + x.e); out.push(i < items.length - 1 ? "│" : "╵"); });
    else if (style === "chain") out.push(items.map(function (x) { return x.d ? x.d + " (" + x.e + ")" : x.e; }).join(" ← ").split(" ← ").join(" → "));
    else if (style === "list") items.forEach(function (x, i) { out.push(PX.fa(i + 1) + ". " + (x.d ? x.d + " — " : "") + x.e); });
    else if (style === "table") { out.push("| تاریخ | رویداد |", "| --- | --- |"); items.forEach(function (x) { out.push("| " + d(x) + " | " + x.e.replace(/\|/g, "\\|") + " |"); }); }
    else if (style === "mermaid") {
      out.push("timeline"); if (title) out.push("    title " + title.replace(/:/g, "،"));
      var last = null; items.forEach(function (x) { var ev = x.e.replace(/:/g, "،"); if (x.d && x.d === last) out.push("         : " + ev); else { out.push("    " + (x.d || "—").replace(/:/g, "/") + " : " + ev); last = x.d; } });
    }
    return out.join("\n");
  }
  PX.logic.timeline = { parse: parse, build: build, parseLine: parseLine };

  // چیدمان گرافیکی روی اسلاید ۹۶۰×۵۴۰ نقطه؛ خروجی: فهرست اسلایدها، هر کدام فهرست شکل‌ها. یک مدل برای پیش‌نمایش، PNG و PPTX.
  function layout(items, opt) {
    var vert = opt.dir === "v", per = vert ? 5 : 7, pages = Math.max(1, Math.ceil(items.length / per)), out = [];
    var size = items.length ? Math.ceil(items.length / pages) : 0;
    for (var p = 0; p < pages; p++) {
      var list = items.slice(p * size, (p + 1) * size), n = list.length, s = [], top = opt.title ? 80 : 20;
      if (!n) break;
      var longest = Math.max.apply(null, list.map(function (x) { return x.e.length; }));
      if (opt.title) s.push({ x: 30, y: 18, w: 900, h: 52, text: [{ t: opt.title + (pages > 1 ? " (" + PX.fa(p + 1) + "/" + PX.fa(pages) + ")" : ""), size: 28, bold: true, color: "tx1" }] });
      if (vert) {
        var lineX = opt.rtl ? 850 : 110, slot = (525 - top) / n;
        if (n > 1) s.push({ x: lineX - 2, y: top + slot / 2, w: 4, h: slot * (n - 1), fill: "accent1" });
        var fs = longest > 160 ? 14 : longest > 90 ? 17 : 21;
        list.forEach(function (x, i) {
          var cy = top + slot * (i + .5);
          s.push({ x: lineX - 9, y: cy - 9, w: 18, h: 18, geom: "ellipse", fill: "accent1" });
          s.push({ x: opt.rtl ? 868 : 10, y: cy - 20, w: 82, h: 40, text: [{ t: x.d || "—", size: (x.d || "").length > 9 ? 14 : 21, bold: true, color: "accent1" }] });
          s.push({ x: opt.rtl ? 40 : 130, y: cy - slot / 2 + 4, w: 790, h: slot - 8, geom: "roundRect", fill: "bg2", text: [{ t: x.e, size: fs, color: "tx1" }] });
        });
      } else {
        var w = 900 / n, mid = (top + 540) / 2, cw = Math.min(280, n === 1 ? 400 : w * 1.85), ch = Math.min(170, mid - top - 45);
        var fsz = longest > 90 ? 14 : longest > 45 ? 16 : 20;
        if (n > 5) fsz -= 2;
        s.push({ x: 30, y: mid - 2, w: 900, h: 4, fill: "accent1" });
        list.forEach(function (x, i) {
          var k = opt.rtl ? n - 1 - i : i, cx = 30 + w * (k + .5), up = i % 2 === 0, bx = Math.max(10, Math.min(950 - cw, cx - cw / 2)), by = up ? mid - 36 - ch : mid + 36;
          s.push({ x: cx - 1, y: up ? mid - 36 : mid, w: 2, h: 36, fill: "accent1" });
          s.push({ x: cx - 9, y: mid - 9, w: 18, h: 18, geom: "ellipse", fill: "accent1" });
          s.push({ x: bx, y: by, w: cw, h: ch, geom: "roundRect", fill: "bg2", line: "accent1", text: [{ t: x.d || "—", size: fsz + 4, bold: true, color: "accent1" }, { t: x.e, size: fsz, color: "tx1" }] });
        });
      }
      out.push(s);
    }
    return out;
  }
  PX.logic.timeline.layout = layout;

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var items = parse($("src").value, $("sort").value), style = $("style").value;
    
    $("dst").value = items.length ? build(items, style, $("ttl").value.trim()) : ""; PX.msg("");
    PX.stats("stat", [["رویداد", PX.fa(items.length)], ["رویداد بدون تاریخ", PX.fa(items.filter(function (x) { return !x.d; }).length)]]);
  }
  var COL = { tx1: "#111827", bg2: "#F3F4F6" }, pages = [];
  function color(c) { return c === "accent1" ? $("tcol").value : COL[c] || c; }
  function wrap(g, text, max) {
    var out = [], line = "";
    text.split(/\s+/).forEach(function (word) { var t = line ? line + " " + word : word; if (line && g.measureText(t).width > max) { out.push(line); line = word; } else line = t; });
    if (line) out.push(line);
    return out;
  }
  function draw(shapes, cv) {
    var g = cv.getContext("2d"); g.setTransform(cv.width / 960, 0, 0, cv.height / 540, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, 960, 540);
    shapes.forEach(function (o) {
      g.beginPath();
      if (o.geom === "ellipse") g.arc(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, 0, 7);
      else if (o.geom === "roundRect" && g.roundRect) g.roundRect(o.x, o.y, o.w, o.h, 10);
      else g.rect(o.x, o.y, o.w, o.h);
      if (o.fill) { g.fillStyle = color(o.fill); g.fill(); }
      if (o.line) { g.strokeStyle = color(o.line); g.lineWidth = 1.5; g.stroke(); }
      if (!o.text) return;
      var scale = 1, lines, total;
      do {
        lines = []; total = 0;
        o.text.forEach(function (t) {
          var px = t.size * scale, font = (t.bold ? "bold " : "") + px + "px Vazirmatn, Tahoma, sans-serif"; g.font = font;
          wrap(g, t.t, o.w - 12).forEach(function (l) { lines.push({ l: l, font: font, c: t.color, h: px * 1.45 }); total += px * 1.45; });
        });
        scale -= .08;
      } while (total > o.h - 6 && scale > .4);
      var y = o.y + (o.h - total) / 2;
      lines.forEach(function (l) { g.font = l.font; g.fillStyle = color(l.c || "tx1"); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = /[\u0590-\u08ff]/.test(l.l) ? "rtl" : "ltr"; g.fillText(l.l, o.x + o.w / 2, y + l.h / 2); y += l.h; });
    });
  }
  function graphic() {
    var items = parse($("src").value, $("sort").value);
    pages = layout(items, { dir: $("gdir").value, rtl: $("gorder").value === "rtl", title: $("ttl").value.trim() });
    var box = $("gbox"); box.textContent = "";
    pages.forEach(function (s, i) { var cv = PX.el("canvas", { width: 960, height: 540, "class": "slidecv", "aria-label": "پیش‌نمایش اسلاید " + PX.fa(i + 1) }); box.appendChild(cv); draw(s, cv); });
    $("gorder").disabled = false;
  }
  PX.watch(["src", "sort", "gdir", "gorder", "tcol", "ttl"], graphic, 150);
  $("pptx").onclick = function () {
    if (!pages.length) return PX.msg("ابتدا رویدادها را بنویس.", "err");
    var E = 12700;
    PX.office.save("timeline.pptx", PX.office.pptx({ colors: { accent1: $("tcol").value }, slides: pages.map(function (s) {
      return { layout: 3, shapes: s.map(function (o) { return { x: o.x * E, y: o.y * E, w: o.w * E, h: o.h * E, geom: o.geom, fill: o.fill, line: o.line, text: o.text }; }) };
    }) }));
  };
  $("png").onclick = function () {
    if (!pages.length) return PX.msg("ابتدا رویدادها را بنویس.", "err");
    pages.forEach(function (s, i) {
      var cv = document.createElement("canvas"); cv.width = 1920; cv.height = 1080; draw(s, cv);
      cv.toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "timeline" + (pages.length > 1 ? "-" + (i + 1) : "") + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); });
    });
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(graphic);
  PX.watch(["src", "sort", "style", "ttl"], go, 100);
  PX.std({ file: "timeline.txt", sample: "۱۳۹۸: تأسیس شرکت\n۱۴۰۰: عرضه‌ی نسخه‌ی اول\n۱۳۹۹: جذب سرمایه\n۱۴۰۲: ورود به بازار منطقه\n۱۴۰۲: رسیدن به ۱۰۰ هزار کاربر", clear: function () { $("dst").value = ""; graphic(); } });
  go(); graphic();
})();
