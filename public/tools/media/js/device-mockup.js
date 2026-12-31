(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa, shot = null, cv = $("cv"), g = cv.getContext("2d");
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function screen(x, y, w, h, r) {
    g.save(); rr(x, y, w, h, r); g.clip();
    g.fillStyle = "#fff"; g.fillRect(x, y, w, h);
    if (shot) {
      var fit = $("fit").value, k = fit === "contain" ? Math.min(w / shot.width, h / shot.height) : Math.max(w / shot.width, h / shot.height);
      var dw = shot.width * k, dh = shot.height * k;
      g.drawImage(shot, x + (w - dw) / 2, fit === "contain" ? y + (h - dh) / 2 : y, dw, dh);
    } else { g.fillStyle = "#e8edf7"; g.fillRect(x, y, w, h); g.fillStyle = "#64748b"; g.font = M.font(Math.max(22, w / 16), true); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl"; g.fillText("اسکرین‌شات", x + w / 2, y + h / 2); }
    g.restore();
  }
  function shadow(on) { g.shadowColor = on ? "rgba(0,0,0,.35)" : "transparent"; g.shadowBlur = on ? 50 : 0; g.shadowOffsetY = on ? 22 : 0; }
  function body(x, y, w, h, r, color) { shadow($("shadow").checked); g.fillStyle = color; rr(x, y, w, h, r); g.fill(); shadow(false); }
  var DEV = {
    phone: { w: 430, h: 880, draw: function (c) { body(0, 0, 430, 880, 62, c); screen(14, 14, 402, 852, 50); g.fillStyle = c; rr(155, 26, 120, 32, 16); g.fill(); } },
    tablet: { w: 820, h: 1100, draw: function (c) { body(0, 0, 820, 1100, 48, c); screen(26, 26, 768, 1048, 24); } },
    laptop: { w: 1200, h: 740, draw: function (c) { body(100, 0, 1000, 660, 28, c); screen(118, 18, 964, 610, 8); body(0, 660, 1200, 46, 18, "#c9ced8"); g.fillStyle = "#a9b0bd"; rr(515, 660, 170, 14, 7); g.fill(); } },
    browser: { w: 1200, h: 800, draw: function (c) { body(0, 0, 1200, 800, 16, c); ["#ff5f57", "#febc2e", "#28c840"].forEach(function (col, i) { g.fillStyle = col; g.beginPath(); g.arc(30 + i * 26, 28, 8, 0, 7); g.fill(); }); g.fillStyle = "rgba(255,255,255,.9)"; rr(150, 12, 900, 32, 10); g.fill(); g.fillStyle = "#475569"; g.font = "18px Tahoma, sans-serif"; g.direction = "ltr"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText($("addr").value, 600, 29, 860); screen(4, 56, 1192, 740, 10); } },
    plain: { w: 0, h: 0, draw: function () {} }
  };
  function draw() {
    var type = $("device").value, d = DEV[type], pad = +$("pad").value, cap = $("cap").value.trim(), capH = cap ? 110 : 0, w = d.w, h = d.h;
    if (type === "plain") { var k = shot ? Math.min(1, 1600 / shot.width, 1600 / shot.height) : 1; w = shot ? Math.round(shot.width * k) : 1000; h = shot ? Math.round(shot.height * k) : 650; }
    cv.width = w + pad * 2; cv.height = h + pad * 2 + capH;
    var bg = $("bg").value;
    if (bg !== "none") { g.fillStyle = bg === "solid" ? $("c1").value : M.linear(g, cv.width, cv.height, 135, [$("c1").value, $("c2").value]); g.fillRect(0, 0, cv.width, cv.height); }
    if (cap) { g.fillStyle = $("tc").value; g.font = M.font(46, true); g.direction = "rtl"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(cap, cv.width / 2, pad / 2 + 56, cv.width - 40); }
    g.save(); g.translate(pad, pad + capH);
    if (type === "plain") { body(0, 0, w, h, 26, "#fff"); screen(0, 0, w, h, 26); } else d.draw($("frame").value);
    g.restore();
    M.note("state", "خروجی " + fa(cv.width) + "×" + fa(cv.height) + " پیکسل" + (shot && type !== "plain" && type !== "browser" && type !== "laptop" && shot.width > shot.height ? " — تصویر افقی است؛ برای آن قاب لپ‌تاپ یا مرورگر مناسب‌تر است." : ""));
  }
  M.pickImage("file", function (im) { shot = im; draw(); });
  PX.watch(["device", "bg", "c1", "c2", "tc", "frame", "cap", "addr", "pad", "fit", "shadow"], draw, 80);
  M.on("dl", function () { shot ? M.png(cv, "mockup.png") : PX.msg("اول اسکرین‌شات را انتخاب کن.", "err"); });
  M.whenFont(draw);
})();
