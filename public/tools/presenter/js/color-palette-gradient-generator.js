/* مولد پالت رنگ و گرادیان: از یک رنگ پایه، پالت مکمل، مشابه، سه‌تایی، چهارتایی، مکمل شکافته، تک‌رنگ یا روشن‌شده می‌سازد و کد CSS گرادیان خطی یا دایره‌ای می‌دهد. */
(function () {
  "use strict";
  var C = PX.color;
  var SCHEMES = {
    comp: function (h, s, l) { return [[h, s, l], [h, s, Math.min(.9, l + .25)], [h + 180, s, l], [h + 180, s, Math.max(.12, l - .25)], [h, 0.08, .96]]; },
    ana: function (h, s, l) { return [-60, -30, 0, 30, 60].map(function (d) { return [h + d, s, l]; }); },
    tri: function (h, s, l) { return [[h, s, l], [h + 120, s, l], [h + 240, s, l], [h, s, Math.min(.92, l + .3)], [h + 120, s, Math.min(.92, l + .3)]]; },
    tet: function (h, s, l) { return [0, 90, 180, 270].map(function (d) { return [h + d, s, l]; }).concat([[h, 0.08, .96]]); },
    split: function (h, s, l) { return [[h, s, l], [h + 150, s, l], [h + 210, s, l], [h, s, Math.min(.92, l + .28)], [h, s, Math.max(.1, l - .28)]]; },
    mono: function (h, s, l) { return [.15, .3, .5, .7, .88].map(function (x) { return [h, s, x]; }); },
    tint: function (h, s, l) { return [0, 1, 2, 3, 4].map(function (i) { return [h, s, l + (0.96 - l) * i / 4]; }); },
  };
  function palette(hex, scheme) {
    var c = C.parse(hex); if (!c) return null;
    var h = C.toHsl(c), arr = SCHEMES[scheme](h[0], h[1], h[2]);
    if (scheme === "comp" || scheme === "tint") arr[0] = h; // رنگ پایه عیناً می‌ماند
    return arr.map(function (x, i) { return (i === 0 && (scheme === "comp" || scheme === "tint")) ? C.hex(c) : C.hex(C.fromHsl(x[0], x[1], x[2])); });
  }
  function gradient(cols, type, angle) {
    var list = cols.join(", ");
    return type === "radial" ? "radial-gradient(circle, " + list + ")" : "linear-gradient(" + angle + "deg, " + list + ")";
  }
  // پالت ← رنگ‌های تم پاورپوینت: متن تیره و پس‌زمینه‌ی روشن خوانا + ۶ رنگ تأکیدی که روی سفید دیده می‌شوند
  function themeColors(p, base) {
    var h = C.toHsl(C.parse(base)), acc = [];
    function add(c) {
      var x = C.toHsl(c), l = x[2]; while (C.ratio(C.fromHsl(x[0], x[1], l), [255, 255, 255]) < 3 && l > .05) l -= .02;
      var hex = C.hex(C.fromHsl(x[0], x[1], l)); var rgb = C.parse(hex), near = acc.some(function (a) { return C.parse(a).reduce(function (s, v, i) { return s + Math.abs(v - rgb[i]); }, 0) < 40; });
      if (!near && acc.length < 6) acc.push(hex);
    }
    [base].concat(p).forEach(function (hex) { var c = C.parse(hex), x = C.toHsl(c); if (x[2] < .9) add(c); });
    for (var i = 1; acc.length < 6 && i < 20; i++) add(C.fromHsl(h[0] + i * 47, Math.max(.45, h[1]), .42));
    var o = { dk1: "#111827", lt1: "#FFFFFF", dk2: C.hex(C.fromHsl(h[0], Math.min(.5, h[1]), .2)), lt2: C.hex(C.fromHsl(h[0], Math.min(.4, h[1]), .96)) };
    acc.forEach(function (c, i) { o["accent" + (i + 1)] = c; });
    return o;
  }
  PX.logic.palette = { palette: palette, gradient: gradient, themeColors: themeColors };

  if (typeof document === "undefined" || !PX.$("base")) return;
  var $ = PX.$, cur = [];
  function render() {
    var p = palette($("base").value, $("scheme").value), box = $("sws"); box.textContent = "";
    if (!p) { PX.msg("کد رنگ پایه را به شکل HEX بنویس؛ مثل #2563EB.", "err"); return; }
    PX.msg(""); cur = p;
    p.forEach(function (h) {
      var b = PX.el("button", { type: "button", "class": "sw", "data-nogate": "", title: "کپی " + h }, [PX.el("i", { style: "background:" + h }), PX.el("b", { text: h })]);
      b.onclick = function () { PX.copy(h, "رنگ " + h + " کپی شد ✓"); }; box.appendChild(b);
    });
    $("hexes").value = p.join("\n");
    var tc = themeColors(p, C.hex(C.parse($("base").value))), tb = $("theme"); tb.textContent = "";
    [["dk2", "متن ۲ (تیره)"], ["lt2", "پس‌زمینه‌ی ۲"], ["accent1", "تأکید ۱"], ["accent2", "تأکید ۲"], ["accent3", "تأکید ۳"], ["accent4", "تأکید ۴"], ["accent5", "تأکید ۵"], ["accent6", "تأکید ۶"]].forEach(function (x) {
      var b = PX.el("button", { type: "button", "class": "sw", "data-nogate": "", title: "کپی " + tc[x[0]] }, [PX.el("i", { style: "background:" + tc[x[0]] }), PX.el("b", { text: tc[x[0]] }), PX.el("span", { "class": "muted", text: x[1] })]);
      b.onclick = function () { PX.copy(tc[x[0]], "رنگ " + tc[x[0]] + " کپی شد ✓"); }; tb.appendChild(b);
    });
    var cols = $("gmode").value === "all" ? p : [p[0], p[p.length - 1]], ang = Math.max(0, Math.min(360, +$("ang").value || 0));
    $("ang").disabled = $("gtype").value === "radial";
    var g = gradient(cols, $("gtype").value, ang); $("gprev").style.background = g; $("css").value = "background: " + g + ";";
  }
  function rand() { var h = Math.floor(Math.random() * 360), c = C.fromHsl(h, .55 + Math.random() * .3, .4 + Math.random() * .15); $("base").value = C.hex(c); $("basec").value = C.hex(c).toLowerCase(); render(); }
  $("basec").addEventListener("input", function () { $("base").value = $("basec").value.toUpperCase(); render(); });
  $("base").addEventListener("input", function () { var c = C.parse($("base").value); if (c) $("basec").value = C.hex(c).toLowerCase(); render(); });
  PX.watch(["scheme", "gtype", "gmode", "ang"], render, 40);
  $("mk").onclick = function () {
    var p = palette($("base").value, $("scheme").value); if (!p) return PX.msg("کد رنگ پایه معتبر نیست.", "err");
    var tc = themeColors(p, C.hex(C.parse($("base").value))), W = 12192000, sh = [], on = function (h) { return C.ratio(C.parse(h), [255, 255, 255]) >= 4.5 ? "#FFFFFF" : "#111827"; };
    for (var i = 1; i <= 6; i++) sh.push({ x: 500000 + (6 - i) * 1890000, y: 2600000, w: 1700000, h: 2200000, geom: "roundRect", fill: "accent" + i, text: [{ t: "تأکید " + PX.fa(i), size: 18, bold: true, color: on(tc["accent" + i]) }, { t: tc["accent" + i], size: 14, color: on(tc["accent" + i]) }] });
    sh.push({ x: 500000, y: 5300000, w: W - 1000000, h: 800000, fill: "bg2", text: [{ t: "نمونه‌ی متن روی پس‌زمینه‌ی روشن تم", size: 20, color: "tx2" }] });
    PX.office.save("theme-palette.pptx", PX.office.pptx({ colors: tc, slides: [{ layout: 1, title: "عنوان ارائه", body: "این فایل با رنگ‌های پالت تو تنظیم شده است" }, { layout: 2, title: "رنگ‌های تم", body: " ", shapes: sh }] }));
  };
  $("rnd").onclick = rand;
  $("cph").onclick = function () { PX.copy(cur.join(", ")); };
  $("cpc").onclick = function () { PX.copy($("css").value); };
  render();
})();
