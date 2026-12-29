/* پالت سازگار با چاپ سیاه‌وسفید و بررسی تفکیک‌پذیری رنگ‌های دلخواه. */
(function () {
  "use strict";
  function close(colors) {
    var out = [];
    for (var i = 0; i < colors.length; i++) for (var j = i + 1; j < colors.length; j++) {
      var d = Math.abs(CH.lstar(colors[i]) - CH.lstar(colors[j]));
      if (d < 15) out.push([i, j, d]);
    }
    return out;
  }
  PX.logic.palette = { close: close };

  if (typeof document === "undefined" || !PX.$("n")) return;
  var $ = PX.$, colors = [], sheet = "";
  function swatch(i, color, pattern) {
    var id = "s" + i + (pattern ? "p" : "c");
    return '<svg viewBox="0 0 130 60" preserveAspectRatio="none" aria-hidden="true">' + (pattern ? "<defs>" + CH.pattern(id, i, color) + "</defs>" : "") + '<rect width="130" height="60" fill="' + (pattern ? "url(#" + id + ")" : color) + '"/></svg>';
  }
  function draw() {
    var own = $("own").value.split(/[\s,،;]+/).filter(Boolean), bad = own.filter(function (c) { return !CH.hex(c); });
    var pattern = $("pattern").checked, custom = own.length > 0;
    colors = custom ? own.filter(CH.hex).map(CH.hex).slice(0, 12) : CH.grays(+$("n").value);
    $("view").innerHTML = colors.map(function (c, i) {
      var L = CH.lstar(c);
      return "<figure>" + swatch(i, c, pattern && !custom) + (custom ? swatch(i, CH.gray(L), false) : "") + '<figcaption><bdi>' + c + "</bdi><br>روشنایی " + PX.fa(Math.round(L)) + (pattern && !custom ? "<br>" + CH.PATTERNS[i % 8] : "") + "</figcaption></figure>";
    }).join("");
    var w = close(colors), box = $("warn"); box.textContent = "";
    if (w.length) box.appendChild(PX.el("div", { "class": "warnbox" }, [PX.el("strong", { text: "در چاپ سیاه‌وسفید سخت تفکیک می‌شوند:" }), PX.el("ul", {}, w.slice(0, 15).map(function (p) { return PX.el("li", {}, [PX.el("bdi", { text: colors[p[0]] + " و " + colors[p[1]] }), " (اختلاف روشنایی " + PX.fa(Math.round(p[2])) + ")"]); }))]));
    PX.msg(bad.length ? "کد رنگ نامعتبر: " + bad.join(" ") : custom && colors.length > 1 && !w.length ? "رنگ‌ها در چاپ سیاه‌وسفید قابل تفکیک‌اند ✓" : "", bad.length ? "err" : "ok");
    var cols = 4, rows = Math.ceil(colors.length / cols) || 1, defs = "", body = "";
    colors.forEach(function (c, i) {
      var x = 10 + (i % cols) * 160, y = 10 + Math.floor(i / cols) * 120, usePattern = pattern && !custom;
      if (usePattern) defs += CH.pattern("q" + i, i, c);
      body += '<rect x="' + x + '" y="' + y + '" width="150" height="80" fill="' + (usePattern ? "url(#q" + i + ")" : c) + '" stroke="#333"/><text x="' + (x + 75) + '" y="' + (y + 102) + '" text-anchor="middle" font-family="Tahoma,sans-serif" font-size="14">' + c + "</text>";
    });
    sheet = { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="650" height="' + (rows * 120 + 10) + '" viewBox="0 0 650 ' + (rows * 120 + 10) + '"><rect width="100%" height="100%" fill="#fff"/><defs>' + defs + "</defs>" + body + "</svg>", h: rows * 120 + 10 };
  }
  PX.watch(["n", "own", "pattern"], draw, 200);
  var gray = null;
  $("img").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var k = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      var d = x.getImageData(0, 0, c.width, c.height), p = d.data, lut = {};
      for (var i = 0; i < p.length; i += 4) {
        var key = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2];
        if (lut[key] === undefined) lut[key] = parseInt(CH.gray(CH.lstar("#" + (0x1000000 + key).toString(16).slice(1))).slice(1, 3), 16);
        p[i] = p[i + 1] = p[i + 2] = lut[key];
      }
      x.putImageData(d, 0, 0); gray = c; URL.revokeObjectURL(url);
      c.className = "bwimg"; c.setAttribute("aria-label", "پیش‌نمایش سیاه‌وسفید");
      $("bwview").textContent = ""; $("bwview").appendChild(c); $("bwdl").hidden = false; PX.msg("");
    };
    img.onerror = function () { URL.revokeObjectURL(url); PX.msg("این فایل تصویر قابل‌خواندن نیست.", "err"); };
    img.src = url;
  });
  $("bwdl").onclick = function () { if (gray) PT.canvasBlob(gray, "image/png").then(function (b) { CH.save("grayscale.png", b); }); };
  function copy(text) { colors.length ? PX.copy(text) : PX.msg("رنگی برای کپی نیست.", "err"); }
  $("cp").onclick = function () { copy(colors.join(", ")); };
  $("mpl").onclick = function () { copy("colors = [" + colors.map(function (c) { return '"' + c + '"'; }).join(", ") + ']\nhatches = ["", "//", "..", "--", "xx", "\\\\\\\\", "||", "++"]'); };
  $("png").onclick = function () { CH.png("bw-palette.png", sheet.svg, 650, sheet.h, 3); };
  $("svg").onclick = function () { CH.save("bw-palette.svg", new Blob([sheet.svg], { type: "image/svg+xml" })); };
  draw();
})();
