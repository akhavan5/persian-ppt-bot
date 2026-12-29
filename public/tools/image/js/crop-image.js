/* برش عکس: کادر قابل‌کشیدن با دستگیره، نسبت‌های آماده، چرخاندن ۹۰ درجه و ورودی دقیق پیکسلی. */
(function () {
  var $ = PT.$, src = null, base = "image", R = { x: 0, y: 0, w: 1, h: 1 }, scale = 1, drag = null, MIN = 8;
  var stage = $("stage"), sin = $("sin"), sel = $("sel");
  var L = IT.files({ list: "list", info: "info", multiple: false, onChange: function (it) { if (it.length) open(it[0].file); else close(); } });
  IT.slider("q", "qv", "٪");
  function ratio() { var o = outSize(); if (o) return o[0] / o[1]; var v = $("ratio").value; if (v === "free") return 0; var a = v.split(":"); return a[0] / a[1]; }
  function outSize() { var w = Math.round(IT.num("ow", 0, 0, 8000)), h = Math.round(IT.num("oh", 0, 0, 8000)); return w >= 10 && h >= 10 ? [w, h] : null; }
  var hist = [], flat = null; // hist: برای بازگشت؛ flat: نسخه‌ی پیش از صاف‌کردن
  function forget() { hist = []; flat = null; $("angle").value = 0; $("anglev").textContent = PT.fa(0) + "°"; $("undo").disabled = true; }
  function show(c) { sin.replaceChild(c, src); src = c; layout(); }
  function clone(c) { var n = IT.canvas(c.width, c.height); n.getContext("2d").drawImage(c, 0, 0); return n; }
  function push() { hist.push(clone(src)); if (hist.length > 6) hist.shift(); flat = null; $("angle").value = 0; $("anglev").textContent = PT.fa(0) + "°"; $("undo").disabled = false; }
  function redact(blur) {
    if (!src) return;
    var x0 = Math.round(R.x), y0 = Math.round(R.y), w = Math.round(R.w), h = Math.round(R.h);
    if (w >= src.width && h >= src.height) return PT.msg("اول کادر را روی بخشی که باید پوشانده شود کوچک کن.", "err");
    push(); var x = src.getContext("2d");
    if (blur) { // کاشی درشت: جزئیات از بین می‌رود، نه فقط تار
      var s = Math.max(8, Math.round(Math.max(w, h) / 10)), t = IT.canvas(Math.max(1, Math.ceil(w / s)), Math.max(1, Math.ceil(h / s)));
      t.getContext("2d").drawImage(src, x0, y0, w, h, 0, 0, t.width, t.height); x.imageSmoothingEnabled = false; x.drawImage(t, x0, y0, w, h); x.imageSmoothingEnabled = true; PT.free(t);
    } else { x.fillStyle = "#000"; x.fillRect(x0, y0, w, h); }
    PT.msg("پوشانده شد. بخش بعدی را انتخاب کن یا «انتخاب کل عکس» و بعد دانلود.", "ok");
  }
  function close() { src = null; $("opts").hidden = true; PT.runOff(true); }
  async function open(f) {
    try {
      var im = await IT.load(f); src = IT.toCanvas(im); IT.release(im); base = IT.base(f.name);
      var old = sin.querySelector("canvas"); if (old) sin.removeChild(old); sin.insertBefore(src, sel);
      $("opts").hidden = false; PT.runOff(false); forget(); resetRect(); layout();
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
    sin.replaceChild(c, src); PT.free(src); src = c; forget(); resetRect(); layout();
  }
  $("rl").addEventListener("click", function () { rot(-1); }); $("rr").addEventListener("click", function () { rot(1); });
  $("all").addEventListener("click", resetRect);
  $("cover").addEventListener("click", function () { redact(false); });
  $("pixel").addEventListener("click", function () { redact(true); });
  $("undo").addEventListener("click", function () { var c = hist.pop(); if (!c) return; show(c); flat = null; $("undo").disabled = !hist.length; });
  $("angle").addEventListener("input", function () { $("anglev").textContent = PT.fa(this.value) + "°"; });
  $("angle").addEventListener("change", function () {
    if (!src) return; if (!flat) flat = clone(src);
    var a = +this.value * Math.PI / 180, c = IT.canvas(flat.width, flat.height), x = c.getContext("2d");
    // کمی بزرگ‌نمایی تا گوشه‌ی خالی نماند
    var k = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * Math.max(c.width / c.height, c.height / c.width);
    x.translate(c.width / 2, c.height / 2); x.rotate(a); x.scale(k, k); x.imageSmoothingQuality = "high"; x.drawImage(flat, -c.width / 2, -c.height / 2); show(c); draw();
  });
  $("preset").addEventListener("change", function () {
    var p = this.value.split("x");
    $("ow").value = p[0] || ""; $("oh").value = p[1] || ""; $("maxkb").value = p[0] ? "100" : ""; if (p[0]) $("fmt").value = "jpg"; if (src) resetRect();
  });
  ["ow", "oh"].forEach(function (k) { $(k).addEventListener("change", function () { if (src) resetRect(); }); });
  function cut(w, h, fmt) {
    var c = IT.canvas(Math.round(R.w), Math.round(R.h)), x = c.getContext("2d");
    if (fmt === "jpg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(src, Math.round(R.x), Math.round(R.y), c.width, c.height, 0, 0, c.width, c.height);
    if (w === c.width && h === c.height) return c;
    var out = IT.resample(c, c.width, c.height, w, h, fmt === "jpg" ? "#ffffff" : null); PT.free(c); return out;
  }
  // برگه‌ی ۱۰×۱۵ سانتی‌متر (۳۰۰ DPI) با چند عکس پرسنلی و خط برش
  $("sheet").addEventListener("click", function () {
    if (!src) return;
    PT.run(async function () {
      var sz = $("psize").value.split("x"), pw = Math.round(sz[0] / 2.54 * 300), ph = Math.round(sz[1] / 2.54 * 300);
      var one = cut(Math.round(R.w), Math.round(R.h), "jpg"), W = 1181, H = 1772, gap = 24;
      var cols = Math.floor((W + gap) / (pw + gap)), rows = Math.floor((H + gap) / (ph + gap)), c = IT.canvas(W, H), x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
      var ox = (W - cols * pw - (cols - 1) * gap) / 2, oy = (H - rows * ph - (rows - 1) * gap) / 2;
      var k = Math.max(pw / one.width, ph / one.height), sw = pw / k, sh = ph / k;
      for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
        var px = ox + q * (pw + gap), py = oy + r * (ph + gap);
        x.imageSmoothingQuality = "high"; x.drawImage(one, (one.width - sw) / 2, (one.height - sh) / 2, sw, sh, px, py, pw, ph);
        x.strokeStyle = "#999"; x.lineWidth = 1; x.strokeRect(px - 0.5, py - 0.5, pw + 1, ph + 1);
      }
      var b = await IT.dpi(await IT.encode(c, "jpg", 0.95), 300); PT.free(c); PT.free(one);
      PT.done([{ blob: b, name: base + "-print-10x15.jpg" }], PT.fa(cols * rows) + " عکس " + PT.fa(sz[0]) + "×" + PT.fa(sz[1]) + " روی برگه‌ی ۱۰×۱۵" + (Math.round(R.w) < pw ? " — ⚠ عکس اصلی کم‌وضوح است" : ""));
    });
  });
  $("run").addEventListener("click", function () {
    if (!src) return;
    PT.run(async function () {
      var fmt = $("fmt").value, o = outSize(), w = o ? o[0] : Math.round(R.w), h = o ? o[1] : Math.round(R.h), c = cut(w, h, fmt);
      var r = await IT.under(c, fmt, +$("q").value / 100, IT.num("maxkb", 0, 0, 100000) * 1024); PT.free(c);
      var box = PT.done([{ blob: r.blob, name: IT.fname($("outname").value, base + "-crop") + "." + IT.ext(fmt) }], PT.fa(r.w) + "×" + PT.fa(r.h) + " · " + PT.bytes(r.blob.size));
      if (!r.ok) box.appendChild(PT.el("p", { "class": "msg err", text: "به سقف حجم نرسید؛ JPG را انتخاب کن." }));
      else if (r.w !== w) box.appendChild(PT.el("p", { "class": "msg err", text: "⚠ برای رسیدن به سقف حجم، ابعاد هم کوچک شد؛ سقف را بیشتر کن." }));
      if (o && R.w < w) box.appendChild(PT.el("p", { "class": "muted", text: "⚠ بخش انتخاب‌شده از اندازه‌ی خروجی کوچک‌تر است و عکس بزرگ‌نمایی شد؛ اگر می‌توانی عکس باکیفیت‌تری بده." }));
    });
  });
})();
