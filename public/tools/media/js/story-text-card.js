(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa, photo = null, cv = $("cv"), g = cv.getContext("2d");
  var THEMES = { night: ["#0f1b33", "#2563eb", "#ffffff"], sunset: ["#7c2d12", "#f59e0b", "#ffffff"], forest: ["#052e2b", "#10b981", "#ffffff"], plum: ["#3b0764", "#db2777", "#ffffff"], paper: ["#fdf6e3", "#f3e5c0", "#3f2d17"], white: ["#ffffff", "#ffffff", "#111827"], black: ["#000000", "#000000", "#ffffff"] };
  function draw() {
    var s = $("size").value.split("x"), W = +s[0], H = +s[1]; cv.width = W; cv.height = H;
    var t = THEMES[$("theme").value], color = t[2];
    g.fillStyle = M.linear(g, W, H, 160, [t[0], t[1]]); g.fillRect(0, 0, W, H);
    if (photo) {
      var k = Math.max(W / photo.width, H / photo.height);
      g.drawImage(photo, (W - photo.width * k) / 2, (H - photo.height * k) / 2, photo.width * k, photo.height * k);
      g.fillStyle = "rgba(0,0,0," + $("dark").value / 100 + ")"; g.fillRect(0, 0, W, H); color = "#ffffff";
    }
    var text = $("text").value.trim() || "متن خودت را بنویس", by = $("by").value.trim(), align = $("align").value;
    var margin = Math.round(W * 0.09), maxW = W - margin * 2, top = H * 0.14, maxH = H * (by ? 0.66 : 0.72), size = +$("fs").value, lines, lh;
    g.direction = "rtl"; g.textBaseline = "middle";
    for (;;) { g.font = M.font(size, true); lines = M.wrap(g, text, maxW); lh = size * 1.7; if (lines.length * lh <= maxH || size <= 24) break; size -= 2; }
    var fit = Math.floor(maxH / lh), cut = lines.length > fit; if (cut) lines = lines.slice(0, fit);
    var x = align === "center" ? W / 2 : align === "right" ? W - margin : margin;
    g.textAlign = align; g.fillStyle = color;
    var y = top + (maxH - lines.length * lh) / 2 + lh / 2;
    lines.forEach(function (l) { g.fillText(l, x, y); y += lh; });
    if (by) { g.direction = /[\u0600-\u06ff]/.test(by) ? "rtl" : "ltr"; g.globalAlpha = 0.85; g.font = M.font(Math.round(W * 0.033)); g.textAlign = "center"; g.fillText(by, W / 2, H * 0.88, maxW); g.globalAlpha = 1; }
    M.note("state", cut ? "متن خیلی بلند است و همه‌اش جا نشد؛ کوتاهش کن." : "خروجی " + fa(W) + "×" + fa(H) + " — اندازه‌ی قلم " + fa(size), cut ? "bad" : "");
  }
  M.pickImage("file", function (im) { photo = im; draw(); });
  PX.watch(["text", "by", "size", "theme", "align", "fs", "dark"], draw, 120);
  M.on("nophoto", function () { photo = null; $("file").value = ""; draw(); });
  M.on("dl", function () { M.png(cv, "story.png"); });
  M.on("share", function () {
    cv.toBlob(function (b) {
      var f = new File([b], "story.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () {});
      else PX.msg("اشتراک مستقیم در این مرورگر نیست؛ تصویر را دانلود کن.", "err");
    }, "image/png");
  });
  M.whenFont(draw);
})();
