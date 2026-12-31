(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa;
  var pad = $("pad"), g = pad.getContext("2d"), strokes = [], cur = null, photo = null, out = $("result");
  function paint() {
    g.clearRect(0, 0, pad.width, pad.height); g.lineCap = g.lineJoin = "round";
    strokes.forEach(function (s) {
      g.strokeStyle = g.fillStyle = $("ink").value; g.lineWidth = s.w;
      var p = s.p;
      if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], s.w / 2, 0, 7); g.fill(); return; }
      g.beginPath(); g.moveTo(p[0][0], p[0][1]);
      for (var i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke();
    });
  }
  function pos(e) { var r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; }
  pad.addEventListener("pointerdown", function (e) { e.preventDefault(); pad.setPointerCapture(e.pointerId); photo = null; $("file").value = ""; cur = { w: +$("pen").value, p: [pos(e)] }; strokes.push(cur); paint(); });
  pad.addEventListener("pointermove", function (e) { if (!cur) return; cur.p.push(pos(e)); paint(); });
  ["pointerup", "pointercancel"].forEach(function (n) { pad.addEventListener(n, function () { if (cur) { cur = null; build(); } }); });
  // فقط جوهر را نگه می‌دارد و دور آن را می‌برد
  function build() {
    var src, w, h;
    if (photo) {
      var k = Math.min(1, 2000 / Math.max(photo.width, photo.height)); w = Math.round(photo.width * k); h = Math.round(photo.height * k);
      src = document.createElement("canvas"); src.width = w; src.height = h; src.getContext("2d").drawImage(photo, 0, 0, w, h);
    } else { src = pad; w = pad.width; h = pad.height; }
    var d = src.getContext("2d").getImageData(0, 0, w, h), a = d.data, x, y, i;
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    if (photo) {
      // روشنایی کاغذ به‌صورت محلی برآورد می‌شود تا سایه‌ی گوشه‌ها حذف شود
      var B = 40, bw = Math.ceil(w / B), bh = Math.ceil(h / B), bg = new Float32Array(bw * bh), lum = new Float32Array(w * h);
      for (i = 0; i < w * h; i++) lum[i] = a[i * 4 + 3] < 10 ? 255 : 0.299 * a[i * 4] + 0.587 * a[i * 4 + 1] + 0.114 * a[i * 4 + 2];
      for (var by = 0; by < bh; by++) for (var bx = 0; bx < bw; bx++) {
        var hist = new Uint32Array(256), n = 0, acc = 0, v;
        for (y = by * B; y < Math.min(h, (by + 1) * B); y++) for (x = bx * B; x < Math.min(w, (bx + 1) * B); x++) { hist[lum[y * w + x] | 0]++; n++; }
        for (v = 255; v > 0; v--) { acc += hist[v]; if (acc > n * 0.3) break; }
        bg[by * bw + bx] = v;
      }
      var cut = +$("level").value;
      var rgb = parseInt($("ink").value.slice(1), 16), keep = $("keep").checked;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        i = y * w + x;
        var diff = bg[((y / B) | 0) * bw + ((x / B) | 0)] - lum[i], al = Math.max(0, Math.min(1, (diff - cut) / 40));
        if (!keep) { a[i * 4] = rgb >> 16; a[i * 4 + 1] = (rgb >> 8) & 255; a[i * 4 + 2] = rgb & 255; }
        a[i * 4 + 3] = al * 255;
      }
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { out.width = out.height = 0; return M.note("state", photo ? "امضایی پیدا نشد؛ لغزنده‌ی حذف زمینه را کم کن." : ""); }
    var m = 12; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext("2d").putImageData(d, -x0, -y0, x0, y0, out.width, out.height);
    M.note("state", "خروجی " + fa(out.width) + "×" + fa(out.height) + " پیکسل با زمینه‌ی شفاف", "good");
  }
  M.pickImage("file", function (im) { photo = im; strokes = []; paint(); build(); });
  PX.watch(["level", "keep"], function () { if (photo) build(); }, 120);
  PX.watch(["ink"], function () { paint(); if (photo || strokes.length) build(); }, 80);
  M.on("undo", function () { strokes.pop(); paint(); build(); });
  M.on("clr", function () { strokes = []; photo = null; $("file").value = ""; paint(); out.width = out.height = 0; M.note("state", ""); });
  M.on("dl", function () { out.width ? M.png(out, "signature.png") : PX.msg("اول امضا بکش یا عکس امضا را انتخاب کن.", "err"); });
  out.width = out.height = 0;
})();
