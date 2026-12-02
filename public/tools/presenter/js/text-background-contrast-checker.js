/* بررسی کنتراست رنگ متن و پس‌زمینه بر اساس WCAG 2.1: نسبت کنتراست، قبول‌شدن AA و AAA برای متن عادی، متن درشت و اجزای رابط، و پیشنهاد رنگ نزدیک که کنتراست کافی دارد. */
(function () {
  "use strict";
  var C = PX.color;
  function check(fg, bg) {
    var r = C.ratio(fg, bg), t = Math.floor(r * 100) / 100; // WCAG: رُند به بالا ممنوع است
    return { ratio: t, normalAA: t >= 4.5, normalAAA: t >= 7, largeAA: t >= 3, largeAAA: t >= 4.5, ui: t >= 3 };
  }
  // نزدیک‌ترین رنگ با همان فام که کنتراست ≥ target دارد (تغییر روشنایی)
  function suggest(fg, bg, target) {
    var h = C.toHsl(fg), best = null, dirs = [-1, 1];
    dirs.forEach(function (d) {
      for (var i = 0; i <= 200; i++) {
        var l = h[2] + d * i * 0.005; if (l < 0 || l > 1) break;
        var c = C.fromHsl(h[0], h[1], l).map(Math.round);
        if (C.ratio(c, bg) >= target) { if (!best || i < best.i) best = { c: c, i: i }; break; }
      }
    });
    return best ? best.c : null;
  }
  PX.logic.contrast = { check: check, suggest: suggest };

  if (typeof document === "undefined" || !PX.$("fgt")) return;
  var $ = PX.$;
  function read(id, fb) { return C.parse($(id).value) || fb; }
  function badge(ok) { return PX.el("span", { "class": "badge " + (ok ? "ok" : "no"), text: ok ? "✓ قبول" : "✗ رد" }); }
  function sync(from, to) { var c = C.parse($(from).value); if (c) $(to).value = C.hex(c).toLowerCase(); }
  function run() {
    var fg = read("fgt", [0, 0, 0]), bg = read("bgt", [255, 255, 255]), ok = C.parse($("fgt").value) && C.parse($("bgt").value);
    PX.msg(ok ? "" : "کد رنگ را به شکل HEX بنویس؛ مثل #1F2937 یا #fff.", ok ? "" : "err");
    var r = check(fg, bg), pv = $("prev"); pv.style.background = C.hex(bg); pv.style.color = C.hex(fg);
    $("big").textContent = PX.fa(r.ratio.toFixed(2)) + " : ۱";
    var t = $("tbl"); t.textContent = "";
    [["متن عادی (زیر ۱۸ نقطه)", r.normalAA, r.normalAAA], ["متن درشت (۱۸ نقطه یا ۱۴ نقطه‌ی توپر به بالا)", r.largeAA, r.largeAAA]].forEach(function (x) {
      t.appendChild(PX.el("tr", {}, [PX.el("td", { text: x[0] }), PX.el("td", { "class": "n" }, [badge(x[1])]), PX.el("td", { "class": "n" }, [badge(x[2])])]));
    });
    t.appendChild(PX.el("tr", {}, [PX.el("td", { text: "اجزای رابط و نمودار (حداقل ۳ : ۱)" }), PX.el("td", { "class": "n" }, [badge(r.ui)]), PX.el("td", { "class": "n", text: "—" })]));
    var sg = $("sug"); sg.textContent = "";
    if (!r.normalAAA) {
      [[4.5, "AA"], [7, "AAA"]].forEach(function (g) {
        if (r.ratio >= g[0]) return;
        var c = suggest(fg, bg, g[0]);
        if (!c) { sg.appendChild(PX.el("p", { "class": "muted", text: "برای رسیدن به " + g[1] + " با این پس‌زمینه، رنگ متن را باید کاملاً عوض کنی." })); return; }
        var b = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", text: "استفاده" }); b.onclick = function () { $("fgt").value = C.hex(c); sync("fgt", "fgc"); run(); };
        sg.appendChild(PX.el("p", {}, [PX.el("span", { "class": "badge", style: "background:" + C.hex(c) + ";color:" + (C.lum(c) > .4 ? "#000" : "#fff"), text: C.hex(c) }), " رنگ متن نزدیک برای " + g[1] + " (" + PX.fa((Math.floor(C.ratio(c, bg) * 100) / 100).toFixed(2)) + " : ۱) ", b]));
      });
    }
  }
  [["fgt", "fgc"], ["bgt", "bgc"]].forEach(function (p) {
    $(p[1]).addEventListener("input", function () { $(p[0]).value = $(p[1]).value.toUpperCase(); run(); });
    $(p[0]).addEventListener("input", function () { sync(p[0], p[1]); run(); });
  });
  $("swap").onclick = function () { var a = $("fgt").value; $("fgt").value = $("bgt").value; $("bgt").value = a; sync("fgt", "fgc"); sync("bgt", "bgc"); run(); };
  run();
})();
