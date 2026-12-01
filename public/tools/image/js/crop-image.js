/* برش عکس: کادر قابل‌کشیدن با دستگیره، نسبت‌های آماده، چرخاندن ۹۰ درجه و ورودی دقیق پیکسلی. */
(function () {
  var $ = PT.$, src = null, base = "image", R = { x: 0, y: 0, w: 1, h: 1 }, scale = 1, drag = null, MIN = 8;
  var stage = $("stage"), sin = $("sin"), sel = $("sel");
  var L = IT.files({ list: "list", info: "info", multiple: false, onChange: function (it) { if (it.length) open(it[0].file); else close(); } });
  IT.slider("q", "qv", "٪");
  function ratio() { var v = $("ratio").value; if (v === "free") return 0; var a = v.split(":"); return a[0] / a[1]; }
  function close() { src = null; $("opts").hidden = true; PT.runOff(true); }
  async function open(f) {
    try {
      var im = await IT.load(f); src = IT.toCanvas(im); IT.release(im); base = IT.base(f.name);
      var old = sin.querySelector("canvas"); if (old) sin.removeChild(old); sin.insertBefore(src, sel);
      $("opts").hidden = false; PT.runOff(false); resetRect(); layout();
    } catch (e) { PT.msg(e.message, "err"); close(); }
  }
  function layout() { if (!src) return; scale = src.clientWidth / src.width || 1; draw(); }
  function resetRect() {
    var W = src.width, H = src.height, r = ratio();
    if (!r) R = { x: 0, y: 0, w: W, h: H };
    else { var w = Math.min(W, H * r), h = w / r; R = { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h }; }
    draw();
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function draw() {
    sel.style.left = R.x * scale + "px"; sel.style.top = R.y * scale + "px"; sel.style.width = R.w * scale + "px"; sel.style.height = R.h * scale + "px";
    ["x", "y", "w", "h"].forEach(function (k) { if (document.activeElement !== $("in-" + k)) $("in-" + k).value = PT.fa(Math.round(R[k])); });
    $("info2").textContent = "اندازه‌ی خروجی: " + PT.fa(Math.round(R.w)) + "×" + PT.fa(Math.round(R.h)) + " پیکسل (عکس اصلی " + PT.fa(src.width) + "×" + PT.fa(src.height) + ")";
  }
  // تغییر اندازه با دستگیره؛ o = کادر ابتدای درگ
  function resize(hd, dx, dy, o) {
    var W = src.width, H = src.height, r = ratio(), x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
    var hw = hd.indexOf("w") >= 0, he = hd.indexOf("e") >= 0, hn = hd.indexOf("n") >= 0, hs = hd.indexOf("s") >= 0;
    if (hw) x1 = clamp(o.x + dx, 0, x2 - MIN); if (he) x2 = clamp(o.x + o.w + dx, x1 + MIN, W);
    if (hn) y1 = clamp(o.y + dy, 0, y2 - MIN); if (hs) y2 = clamp(o.y + o.h + dy, y1 + MIN, H);
    if (r) {
      var w = x2 - x1, h = y2 - y1, cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      if (hd.length === 2) { // گوشه
        h = w / r; var maxH = hn ? y2 : H - y1; if (h > maxH) { h = maxH; w = h * r; }
        if (hw) x1 = x2 - w; else x2 = x1 + w; if (hn) y1 = y2 - h; else y2 = y1 + h;
      } else if (hd === "e" || hd === "w") {
        h = w / r; var mh = 2 * Math.min(cy, H - cy); if (h > mh) { h = mh; w = h * r; if (hw) x1 = x2 - w; else x2 = x1 + w; }
        y1 = cy - h / 2; y2 = cy + h / 2;
      } else {
        w = h * r; var mw = 2 * Math.min(cx, W - cx); if (w > mw) { w = mw; h = w / r; if (hn) y1 = y2 - h; else y2 = y1 + h; }
        x1 = cx - w / 2; x2 = cx + w / 2;
      }
    }
    R = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; draw();
  }
  stage.addEventListener("pointerdown", function (e) {
    if (!src) return;
    var hd = e.target.getAttribute && e.target.getAttribute("data-h");
    if (!hd && e.target !== sel) return;
    e.preventDefault(); drag = { hd: hd || "move", sx: e.clientX, sy: e.clientY, o: { x: R.x, y: R.y, w: R.w, h: R.h } };
    try { stage.setPointerCapture(e.pointerId); } catch (x) {}
  });
  stage.addEventListener("pointermove", function (e) {
    if (!drag) return; var dx = (e.clientX - drag.sx) / scale, dy = (e.clientY - drag.sy) / scale;
    if (drag.hd === "move") { R = { x: clamp(drag.o.x + dx, 0, src.width - drag.o.w), y: clamp(drag.o.y + dy, 0, src.height - drag.o.h), w: drag.o.w, h: drag.o.h }; draw(); }
    else resize(drag.hd, dx, dy, drag.o);
  });
  function up() { drag = null; }
  stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  window.addEventListener("resize", layout);
  $("ratio").addEventListener("change", resetRect);
  ["x", "y", "w", "h"].forEach(function (k) {
    $("in-" + k).addEventListener("change", function () {
      var W = src.width, H = src.height, v = Math.round(IT.num("in-" + k, R[k], 0, 100000)), r = ratio();
      if (k === "w") { R.w = clamp(v, MIN, W); if (r) R.h = R.w / r; } else if (k === "h") { R.h = clamp(v, MIN, H); if (r) R.w = R.h * r; } else R[k] = v;
      R.w = Math.min(R.w, W); R.h = Math.min(R.h, H); R.x = clamp(R.x, 0, W - R.w); R.y = clamp(R.y, 0, H - R.h); draw();
    });
  });
  function rot(dir) {
    if (!src) return; var c = IT.canvas(src.height, src.width), x = c.getContext("2d");
    x.translate(c.width / 2, c.height / 2); x.rotate(dir * Math.PI / 2); x.drawImage(src, -src.width / 2, -src.height / 2);
    sin.replaceChild(c, src); PT.free(src); src = c; resetRect(); layout();
  }
  $("rl").addEventListener("click", function () { rot(-1); }); $("rr").addEventListener("click", function () { rot(1); });
  $("all").addEventListener("click", resetRect);
  $("run").addEventListener("click", function () {
    if (!src) return;
    PT.run(async function () {
      var fmt = $("fmt").value, w = Math.round(R.w), h = Math.round(R.h), c = IT.canvas(w, h), x = c.getContext("2d");
      if (fmt === "jpg") { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }
      x.drawImage(src, Math.round(R.x), Math.round(R.y), w, h, 0, 0, w, h);
      var b = await IT.encode(c, fmt, +$("q").value / 100); PT.free(c);
      PT.done([{ blob: b, name: IT.fname($("outname").value, base + "-crop") + "." + IT.ext(fmt) }], PT.fa(w) + "×" + PT.fa(h));
    });
  });
})();
