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
  // کمترین لایه‌ی نیمه‌شفاف (سیاه یا سفید) روی عکس که متن در دست‌کم ۹۵٪ پیکسل‌ها به نسبت target برسد
  function overlay(fg, pixels, target) {
    var ov = C.lum(fg) > 0.18 ? [0, 0, 0] : [255, 255, 255], need = Math.ceil(pixels.length * .95);
    for (var a = 0; a <= 100; a += 5) {
      var ok = 0;
      for (var i = 0; i < pixels.length; i++) if (C.ratio(fg, pixels[i].map(function (v, k) { return ov[k] * a / 100 + v * (1 - a / 100); })) >= target) ok++;
      if (ok >= need) return { color: C.hex(ov), alpha: a };
    }
    return null;
  }
  // درصد پیکسل‌هایی که متن روی آن‌ها خوانا است
  function share(fg, pixels, target) { return pixels.filter(function (p) { return C.ratio(fg, p) >= target; }).length / pixels.length * 100; }
  PX.logic.contrast = { check: check, suggest: suggest, overlay: overlay, share: share };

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
  /* انتخاب رنگ از عکس اسلاید و بررسی متن روی عکس */
  var cv = $("pcv"), g = null, img = null, down = null, sel = null;
  function redraw() {
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    if (sel) { g.lineWidth = 2; g.strokeStyle = "#fff"; g.strokeRect(sel[0], sel[1], sel[2], sel[3]); g.setLineDash([6, 4]); g.strokeStyle = "#000"; g.strokeRect(sel[0], sel[1], sel[2], sel[3]); g.setLineDash([]); }
  }
  function load(file) {
    if (!file || !/^image\//.test(file.type)) return PX.msg("یک فایل تصویر انتخاب کن.", "err");
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, 1000 / im.width); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      g = cv.getContext("2d", { willReadFrequently: true }); img = im; sel = null; cv.hidden = false; $("pres").textContent = ""; redraw(); PX.msg("");
    };
    im.onerror = function () { PX.msg("این تصویر باز نشد.", "err"); };
    im.src = u;
  }
  $("pimg").addEventListener("change", function () { load(this.files[0]); });
  document.addEventListener("paste", function (e) { var f = e.clipboardData && e.clipboardData.files[0]; if (f) load(f); });
  function pos(e) { var r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width - 1, (e.clientX - r.left) * cv.width / r.width)), Math.max(0, Math.min(cv.height - 1, (e.clientY - r.top) * cv.height / r.height))]; }
  cv.addEventListener("pointerdown", function (e) { down = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointerup", function (e) {
    if (!down || !img) return;
    var p = pos(e), x = Math.min(down[0], p[0]), y = Math.min(down[1], p[1]), w = Math.abs(p[0] - down[0]), h = Math.abs(p[1] - down[1]); down = null;
    var box = $("pres"); box.textContent = "";
    if (w < 8 || h < 8) {
      sel = null; redraw();
      var d = g.getImageData(Math.round(p[0]), Math.round(p[1]), 1, 1).data, hex = C.hex([d[0], d[1], d[2]]), id = $("pick").value;
      $(id).value = hex; sync(id, id === "fgt" ? "fgc" : "bgc"); run(); PX.msg("رنگ " + hex + " برداشته شد ✓", "ok"); return;
    }
    sel = null; redraw();
    var data = g.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data, px = [], step = Math.max(1, Math.floor(data.length / 4 / 1500)) * 4;
    for (var i = 0; i < data.length; i += step) px.push([data[i], data[i + 1], data[i + 2]]);
    sel = [x, y, w, h]; redraw();
    var fg = read("fgt", [0, 0, 0]), sh = share(fg, px, 4.5), o = overlay(fg, px, 4.5);
    box.appendChild(PX.el("p", { text: "متن با رنگ " + C.hex(fg) + " روی " + PX.fa(Math.floor(sh)) + "٪ از این ناحیه خوانا است (نسبت ۴٫۵ : ۱)." }));
    if (o && o.alpha === 0) box.appendChild(PX.el("p", { "class": "badge ok", text: "✓ لایه‌ی کمکی لازم نیست" }));
    else if (o) box.appendChild(PX.el("p", { text: "راه حل: زیر متن یک مستطیل " + (o.color === "#000000" ? "سیاه" : "سفید") + " با شفافیت (Transparency) " + PX.fa(100 - o.alpha) + "٪ بگذار." }));
    else box.appendChild(PX.el("p", { text: "با این رنگ متن، لایه‌ی سیاه یا سفید هم کافی نیست؛ رنگ متن را سفید یا سیاه کن و دوباره بکش." }));
  });
  $("swap").onclick = function () { var a = $("fgt").value; $("fgt").value = $("bgt").value; $("bgt").value = a; sync("fgt", "fgc"); sync("bgt", "bgc"); run(); };
  run();
})();
