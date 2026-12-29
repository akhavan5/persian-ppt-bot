/* ساخت کلاژ عکس: چند چیدمان، اندازه‌ی آماده برای شبکه‌های اجتماعی، فاصله، گوشه‌ی گرد و رنگ زمینه؛ پیش‌نمایش زنده و خروجی PNG/JPG. */
(function () {
  var $ = PT.$, MAXN = 12, SIZES = { sq: [1080, 1080], p45: [1080, 1350], st: [1080, 1920], ls: [1920, 1080], a4: [1654, 2339] };
  var L = IT.files({ list: "list", info: "info", multiple: true, reorder: true, max: MAXN, noun: "عکس", onChange: update, onAdd: function (it) { IT.load(it.file).then(function (o) { it.o = o; draw(); }, function (e) { PT.msg(e.message, "err"); }); } });
  function items() { return L.items(); }
  // چیدمان‌ها: نرمال‌شده در [0,1]؛ هر کدام آرایه‌ی [x,y,w,h]
  function grid(n, ar) {
    var cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * ar)))), rows = Math.ceil(n / cols), out = [], i = 0;
    for (var r = 0; r < rows; r++) { var k = r === rows - 1 ? n - cols * (rows - 1) : cols; for (var c = 0; c < k; c++) out.push([c / k, r / rows, 1 / k, 1 / rows]); }
    return out;
  }
  var LAYOUTS = {
    grid: { n: "شبکه‌ای (خودکار)", f: function (n, ar) { return grid(n, ar); }, min: 2 },
    cols: { n: "کنار هم (ستونی)", f: function (n) { var o = []; for (var i = 0; i < n; i++) o.push([i / n, 0, 1 / n, 1]); return o; }, min: 2 },
    rows: { n: "زیر هم (ردیفی)", f: function (n) { var o = []; for (var i = 0; i < n; i++) o.push([0, i / n, 1, 1 / n]); return o; }, min: 2 },
    heroL: { n: "یک عکس بزرگ در کنار بقیه", f: function (n) { var o = [[0, 0, 0.6, 1]], m = n - 1; for (var i = 0; i < m; i++) o.push([0.6, i / m, 0.4, 1 / m]); return o; }, min: 2 },
    heroT: { n: "یک عکس بزرگ بالا، بقیه پایین", f: function (n) { var o = [[0, 0, 1, 0.62]], m = n - 1; for (var i = 0; i < m; i++) o.push([i / m, 0.62, 1 / m, 0.38]); return o; }, min: 2 },
  };
  function fill() {
    var s = $("layout"), cur = s.value, n = items().length; s.textContent = "";
    Object.keys(LAYOUTS).forEach(function (k) { if (n >= LAYOUTS[k].min || n < 2) s.appendChild(PT.el("option", { value: k, text: LAYOUTS[k].n })); });
    if (cur && LAYOUTS[cur]) s.value = cur;
  }
  function dims() { var v = $("size").value; if (v === "custom") return [Math.round(IT.num("cw", 1080, 200, 4000)), Math.round(IT.num("ch", 1080, 200, 4000))]; return SIZES[v]; }
  // رسم روی بوم c با مقیاس s نسبت به اندازه‌ی نهایی
  function paint(c, s) {
    var d = dims(), W = c.width, H = c.height, x = c.getContext("2d"), list = items().filter(function (i) { return i.o; });
    x.fillStyle = $("bg").value; x.fillRect(0, 0, W, H); if (!list.length) return;
    var gap = IT.num("gap", 12, 0, 80) * s, m = IT.num("margin", 12, 0, 120) * s, rad = IT.num("rad", 0, 0, 200) * s;
    var cells = (list.length === 1 ? [[0, 0, 1, 1]] : LAYOUTS[$("layout").value].f(list.length, d[0] / d[1])), cx = m - gap / 2, cy = m - gap / 2, cw = W - 2 * m + gap, ch = H - 2 * m + gap, cover = $("fit").value === "cover";
    cells.forEach(function (r, i) {
      var px = cx + r[0] * cw + gap / 2, py = cy + r[1] * ch + gap / 2, w = r[2] * cw - gap, h = r[3] * ch - gap, im = list[i].o; if (w <= 1 || h <= 1) return;
      var k = (cover ? Math.max : Math.min)(w / im.w, h / im.h), dw = im.w * k, dh = im.h * k;
      x.save(); IT.rr(x, c, px, py, w, h, rad); x.clip(); x.imageSmoothingQuality = "high";
      x.drawImage(im.img, px + (w - dw) / 2, py + (h - dh) / 2, dw, dh);
      var tag = $("tags").value;
      if (tag) {
        var txt = tag === "fa" ? ["الف", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ی", "ک", "ل"][i] : tag === "num" ? PT.fa(i + 1) : "abcdefghijkl"[i];
        var fs = Math.max(10, Math.min(W, H) * 0.035);
        x.font = "700 " + fs + "px Vazirmatn,Tahoma,Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "rtl";
        var tw = Math.max(fs * 1.6, x.measureText(txt).width + fs * 0.8);
        x.fillStyle = "rgba(255,255,255,.9)"; x.fillRect(px + w - tw, py, tw, fs * 1.6); x.fillStyle = "#000"; x.fillText(txt, px + w - tw / 2, py + fs * 0.85);
      }
      x.restore();
    });
  }
  function draw() {
    var d = dims(), k = Math.min(1, 640 / Math.max(d[0], d[1])), c = $("pv"); c.width = Math.round(d[0] * k); c.height = Math.round(d[1] * k); paint(c, k);
  }
  function update() { fill(); $("pvbox").hidden = !items().length; draw(); }
  function ui() { $("g-custom").hidden = $("size").value !== "custom"; $("g-q").hidden = $("fmt").value === "png"; draw(); }
  ["tags", "layout", "size", "fit", "bg", "gap", "margin", "rad", "cw", "ch", "fmt"].forEach(function (id) { $(id).addEventListener("input", ui); $(id).addEventListener("change", ui); });
  IT.slider("gap", "gapv", " پیکسل"); IT.slider("margin", "marv", " پیکسل"); IT.slider("rad", "radv", " پیکسل"); IT.slider("q", "qv", "٪");
  $("run").addEventListener("click", function () {
    if (!items().length) return;
    PT.run(async function () {
      for (var i = 0; i < items().length; i++) if (!items()[i].o) items()[i].o = await IT.load(items()[i].file);
      var d = dims(), c = IT.canvas(d[0], d[1]), fmt = $("fmt").value; paint(c, 1);
      var out = fmt === "jpg" ? IT.flat(c, $("bg").value) : c, b = await IT.encode(out, fmt, +$("q").value / 100);
      PT.done([{ blob: b, name: IT.fname($("outname").value, "collage") + "." + IT.ext(fmt) }], PT.fa(d[0]) + "×" + PT.fa(d[1]));
    });
  });
  $("clear").addEventListener("click", L.clear);
  fill(); ui();
})();
