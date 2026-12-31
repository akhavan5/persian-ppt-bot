/* هسته‌ی مشترک ابزارهای تصویر و صدا (/tools/media/*). */
(function () {
  "use strict";
  var M = (PX.media = {}), $ = PX.$;
  M.on = function (id, fn) { var e = $(id); if (e) e.addEventListener("click", fn); };
  M.note = function (id, text, kind) { var e = $(id); e.textContent = text || ""; e.className = "note" + (kind ? " " + kind : ""); };
  M.save = function (blob, name) { var u = URL.createObjectURL(blob), a = PX.el("a", { href: u, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); };
  M.png = function (canvas, name) { canvas.toBlob(function (b) { if (!b) return PX.msg("ساخت تصویر ناموفق بود؛ اندازه را کوچک‌تر کن.", "err"); M.save(b, name); PX.msg("فایل آماده‌ی دانلود شد ✓", "ok"); }, "image/png"); };
  // خواندن فایل تصویر
  M.image = function (file, fn) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return PX.msg("این فایل تصویر نیست.", "err");
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () { URL.revokeObjectURL(u); PX.msg(""); fn(im); };
    im.onerror = function () { URL.revokeObjectURL(u); PX.msg("این تصویر خوانده نشد (فرمت HEIC پشتیبانی نمی‌شود).", "err"); };
    im.src = u;
  };
  // انتخاب، رها کردن و چسباندن تصویر
  M.pickImage = function (inputId, fn) {
    var input = $(inputId);
    input.addEventListener("change", function () { M.image(input.files[0], fn); });
    var card = input.closest(".maker") || document.body;
    card.addEventListener("dragover", function (e) { e.preventDefault(); });
    card.addEventListener("drop", function (e) { e.preventDefault(); if (e.dataTransfer.files[0]) M.image(e.dataTransfer.files[0], fn); });
    document.addEventListener("paste", function (e) {
      var items = (e.clipboardData && e.clipboardData.files) || [];
      if (items[0] && /^image\//.test(items[0].type)) { e.preventDefault(); M.image(items[0], fn); }
    });
  };
  M.font = function (px, bold) { return (bold ? "bold " : "") + px + "px Vazirmatn, Tahoma, sans-serif"; };
  M.whenFont = function (fn) { fn(); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("40px Vazirmatn"), document.fonts.load("bold 40px Vazirmatn")]).then(fn, function () {}); };
  M.wrap = function (g, text, max) {
    var out = [];
    String(text).split("\n").forEach(function (par) {
      var cur = "";
      par.split(/ +/).forEach(function (w) {
        var t = cur ? cur + " " + w : w;
        if (g.measureText(t).width <= max) { cur = t; return; }
        if (cur) out.push(cur);
        cur = w;
        while (g.measureText(cur).width > max && cur.length > 1) { var i = cur.length - 1; while (i > 1 && g.measureText(cur.slice(0, i)).width > max) i--; out.push(cur.slice(0, i)); cur = cur.slice(i); }
      });
      out.push(cur);
    });
    return out;
  };
  M.hex = function (r, g, b) { return "#" + [r, g, b].map(function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("").toUpperCase(); };
  M.hsl = function (r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  };
  // گرادیان خطی با زاویه‌ی CSS
  M.linear = function (g, w, h, deg, colors) {
    var a = deg * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), len = Math.abs(w * x) + Math.abs(h * y);
    var gr = g.createLinearGradient(w / 2 - x * len / 2, h / 2 - y * len / 2, w / 2 + x * len / 2, h / 2 + y * len / 2);
    colors.forEach(function (c, i) { gr.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, c); });
    return gr;
  };
})();
