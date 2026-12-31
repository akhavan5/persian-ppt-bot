(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa, cv = $("cv"), g = cv.getContext("2d", { willReadFrequently: true }), zoom = $("zoom"), z = zoom.getContext("2d"), list = [], has = false;
  function info(r, gg, b) { var h = M.hsl(r, gg, b); return [["HEX", M.hex(r, gg, b)], ["RGB", "rgb(" + r + ", " + gg + ", " + b + ")"], ["HSL", "hsl(" + h[0] + ", " + h[1] + "%, " + h[2] + "%)"]]; }
  function show(r, gg, b) {
    var box = $("cur"); box.textContent = "";
    var sw = PX.el("span", { "class": "sw" }); sw.style.background = M.hex(r, gg, b); box.appendChild(sw);
    info(r, gg, b).forEach(function (x) { var bt = PX.el("button", { type: "button", "class": "alt mini code", "data-nogate": "", title: "کپی " + x[0], text: x[1] }); bt.onclick = function () { PX.copy(x[1]); }; box.appendChild(bt); });
  }
  function add(r, gg, b) {
    var hex = M.hex(r, gg, b); show(r, gg, b);
    list = list.filter(function (c) { return c !== hex; }); list.unshift(hex); list = list.slice(0, 24); history();
  }
  function history() {
    var box = $("hist"); box.textContent = "";
    list.forEach(function (hex) { var b = PX.el("button", { type: "button", "class": "hchip", "data-nogate": "", title: "کپی", text: hex }); b.style.borderInlineStartColor = hex; b.onclick = function () { PX.copy(hex); }; box.appendChild(b); });
  }
  function at(e) { var r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width - 1, Math.floor((e.clientX - r.left) * cv.width / r.width))), Math.max(0, Math.min(cv.height - 1, Math.floor((e.clientY - r.top) * cv.height / r.height)))]; }
  function loupe(p) {
    z.imageSmoothingEnabled = false; z.clearRect(0, 0, 121, 121); z.drawImage(cv, p[0] - 5, p[1] - 5, 11, 11, 0, 0, 121, 121);
    z.strokeStyle = "#000"; z.strokeRect(55.5, 55.5, 10, 10); z.strokeStyle = "#fff"; z.strokeRect(54.5, 54.5, 12, 12);
  }
  cv.addEventListener("pointermove", function (e) { if (has) loupe(at(e)); });
  cv.addEventListener("click", function (e) { if (!has) return; var p = at(e), d = g.getImageData(p[0], p[1], 1, 1).data; loupe(p); if (d[3] === 0) return PX.msg("این نقطه شفاف است.", "err"); add(d[0], d[1], d[2]); });
  M.pickImage("file", function (im) {
    var k = Math.min(1, 2400 / Math.max(im.width, im.height)); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
    g.drawImage(im, 0, 0, cv.width, cv.height); has = true; $("imgbox").hidden = false;
    M.note("state", "روی تصویر بزن تا رنگ همان نقطه برداشته شود.");
  });
  var drop = $("drop");
  if (!window.EyeDropper) { drop.hidden = true; }
  drop.addEventListener("click", function () {
    new window.EyeDropper().open().then(function (r) { var n = parseInt(r.sRGBHex.slice(1), 16); add(n >> 16, (n >> 8) & 255, n & 255); }, function () {});
  });
  $("native").addEventListener("input", function () { var n = parseInt(this.value.slice(1), 16); show(n >> 16, (n >> 8) & 255, n & 255); });
  $("native").addEventListener("change", function () { var n = parseInt(this.value.slice(1), 16); add(n >> 16, (n >> 8) & 255, n & 255); });
  M.on("cpall", function () { list.length ? PX.copy(list.join("\n")) : PX.msg("هنوز رنگی برنداشته‌ای.", "err"); });
  M.on("cpcss", function () { list.length ? PX.copy(":root {\n" + list.map(function (c, i) { return "  --color-" + (i + 1) + ": " + c + ";"; }).join("\n") + "\n}") : PX.msg("هنوز رنگی برنداشته‌ای.", "err"); });
  show(37, 99, 235);
})();
