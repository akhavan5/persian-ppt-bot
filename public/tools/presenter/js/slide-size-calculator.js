/* ماشین‌حساب ابعاد اسلاید: از نسبت تصویر و یک بُعد، عرض و ارتفاع را به اینچ، سانتی‌متر، میلی‌متر، نقطه و پیکسل می‌دهد و رزولوشن‌های رایج همان نسبت را فهرست می‌کند. */
(function () {
  "use strict";
  var PER_IN = { "in": 1, cm: 1 / 2.54, mm: 1 / 25.4, pt: 1 / 72 }; // اینچ در هر واحد
  // opts: {rw, rh, fixed: "w"|"h", value, unit: in|cm|mm|pt|px, dpi}
  function calc(o) {
    var f = o.unit === "px" ? 1 / o.dpi : PER_IN[o.unit], inch = o.value * f, wIn, hIn;
    if (o.fixed === "h") { hIn = inch; wIn = inch * o.rw / o.rh; } else { wIn = inch; hIn = inch * o.rh / o.rw; }
    return { wIn: wIn, hIn: hIn, wCm: wIn * 2.54, hCm: hIn * 2.54, wMm: wIn * 25.4, hMm: hIn * 25.4, wPt: wIn * 72, hPt: hIn * 72, wPx: wIn * o.dpi, hPx: hIn * o.dpi, emuW: Math.round(wIn * 914400), emuH: Math.round(hIn * 914400) };
  }
  function resolutions(rw, rh) { return [1280, 1920, 2560, 3840].map(function (w) { return [w, Math.round(w * rh / rw)]; }); }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  PX.logic.slide = { calc: calc, resolutions: resolutions };

  if (typeof document === "undefined" || !PX.$("ratio")) return;
  var $ = PX.$, PRE = { "16:9": [16, 9], "4:3": [4, 3], "16:10": [16, 10], "1:1": [1, 1], "3:4": [3, 4], "9:16": [9, 16], "a4": [297, 210], "21:9": [21, 9] };
  // اندازه‌های آماده: [نسبت، مقدار عرض (سانتی‌متر)]
  var SIZES = { wide: ["16:9", 33.867], a4: ["a4", 29.7], a1p: ["custom", 59.4, 594, 841], a0p: ["custom", 84.1, 841, 1189], story: ["9:16", 19.05], post: ["1:1", 25.4] };
  $("preset").onchange = function () {
    var s = SIZES[$("preset").value]; if (!s) return;
    $("ratio").value = s[0]; if (s[0] === "custom") { $("rw").value = s[2]; $("rh").value = s[3]; }
    $("fixed").value = "w"; $("unit").value = "cm"; $("val").value = s[1]; run();
  };
  var fmt = function (n, d) { return PX.fa((Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toString().replace(".", "٫")); };
  function ratio() {
    var r = $("ratio").value; $("cr").hidden = r !== "custom";
    if (r === "custom") return [Math.max(0.1, +PX.en($("rw").value) || 16), Math.max(0.1, +PX.en($("rh").value) || 9)];
    return PRE[r];
  }
  function row(k, a, b) { return PX.el("tr", {}, [PX.el("td", { text: k }), PX.el("td", { "class": "n", text: a }), PX.el("td", { "class": "n", text: b })]); }
  function run() {
    var r = ratio(), v = +PX.en($("val").value.replace("٫", ".").replace(",", "."));
    if (!(v > 0)) { PX.msg("عدد مثبت وارد کن.", "err"); $("res").textContent = ""; return; }
    PX.msg("");
    var o = calc({ rw: r[0], rh: r[1], fixed: $("fixed").value, value: v, unit: $("unit").value, dpi: Math.max(1, +PX.en($("dpi").value) || 96) });
    var t = $("res"); t.textContent = "";
    [["اینچ (in)", o.wIn, o.hIn, 2], ["سانتی‌متر (cm)", o.wCm, o.hCm, 2], ["میلی‌متر (mm)", o.wMm, o.hMm, 1], ["نقطه (pt)", o.wPt, o.hPt, 1], ["پیکسل (px)", o.wPx, o.hPx, 0]].forEach(function (x) { t.appendChild(row(x[0], fmt(x[1], x[3]), fmt(x[2], x[3]))); });
    t.appendChild(row("EMU (واحد داخلی فایل PPTX)", PX.fa(o.emuW), PX.fa(o.emuH)));
    var g = gcd(Math.round(r[0] * 100), Math.round(r[1] * 100)), rr = $("rs"); rr.textContent = "";
    resolutions(r[0], r[1]).forEach(function (x) { rr.appendChild(PX.el("span", { "class": "chip", text: PX.fa(x[0]) + " × " + PX.fa(x[1]) })); });
    $("rtxt").textContent = "نسبت " + PX.fa(Math.round(r[0] * 100) / g) + " به " + PX.fa(Math.round(r[1] * 100) / g) + " (" + PX.fa((Math.round(r[0] / r[1] * 1000) / 1000).toString().replace(".", "٫")) + " : ۱)";
  }
  $("mk").onclick = function () {
    var r = ratio(), v = +PX.en($("val").value.replace("٫", ".").replace(",", "."));
    if (!(v > 0)) return PX.msg("عدد مثبت وارد کن.", "err");
    var o = calc({ rw: r[0], rh: r[1], fixed: $("fixed").value, value: v, unit: $("unit").value, dpi: Math.max(1, +PX.en($("dpi").value) || 96) });
    if (Math.min(o.wIn, o.hIn) < 1 || Math.max(o.wIn, o.hIn) > 56) return PX.msg("پاورپوینت فقط اسلاید با هر ضلع بین ۲٫۵۴ تا ۱۴۲ سانتی‌متر را می‌پذیرد. برای چاپ بزرگ‌تر (بنر)، نصف اندازه را بساز و هنگام چاپ ۲۰۰٪ کن.", "err");
    PX.office.save("slide-" + Math.round(o.wCm * 10) / 10 + "x" + Math.round(o.hCm * 10) / 10 + "cm.pptx", PX.office.pptx({ w: o.emuW, h: o.emuH, slides: [{ layout: 1, title: "عنوان ارائه", body: "نام ارائه‌دهنده" }] }));
  };
  PX.watch(["ratio", "rw", "rh", "val", "unit", "dpi", "fixed"], run, 60);
  run();
})();
