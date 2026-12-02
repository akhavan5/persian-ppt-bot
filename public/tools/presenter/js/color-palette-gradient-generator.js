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
  PX.logic.palette = { palette: palette, gradient: gradient };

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
    var cols = $("gmode").value === "all" ? p : [p[0], p[p.length - 1]], ang = Math.max(0, Math.min(360, +$("ang").value || 0));
    $("ang").disabled = $("gtype").value === "radial";
    var g = gradient(cols, $("gtype").value, ang); $("gprev").style.background = g; $("css").value = "background: " + g + ";";
  }
  function rand() { var h = Math.floor(Math.random() * 360), c = C.fromHsl(h, .55 + Math.random() * .3, .4 + Math.random() * .15); $("base").value = C.hex(c); $("basec").value = C.hex(c).toLowerCase(); render(); }
  $("basec").addEventListener("input", function () { $("base").value = $("basec").value.toUpperCase(); render(); });
  $("base").addEventListener("input", function () { var c = C.parse($("base").value); if (c) $("basec").value = C.hex(c).toLowerCase(); render(); });
  PX.watch(["scheme", "gtype", "gmode", "ang"], render, 40);
  $("rnd").onclick = rand;
  $("cph").onclick = function () { PX.copy(cur.join(", ")); };
  $("cpc").onclick = function () { PX.copy($("css").value); };
  render();
})();
