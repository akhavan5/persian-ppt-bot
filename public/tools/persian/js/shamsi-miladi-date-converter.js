/* تبدیل تاریخ شمسی و میلادی: دوطرفه، با تشخیص خودکار، روز هفته، سال کبیسه و فاصله تا امروز. الگوریتم سال کبیسه‌ی تقویم ایران (جدول نقطه‌های شکست ۳۳ساله). */
(function () {
  "use strict";
  var JM = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var GMF = ["ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن", "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"];
  var GME = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WDF = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
  var WDE = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var BR = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }

  function jalCal(jy, noLeap) {
    var bl = BR.length, gy = jy + 621, leapJ = -14, jp = BR[0], jm, jump = 0, leap, leapG, march, n, i;
    if (jy < jp || jy >= BR[bl - 1]) throw new Error("سال شمسی باید بین ۱ و ۳۱۷۷ باشد.");
    for (i = 1; i < bl; i += 1) {
      jm = BR[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (noLeap) return { gy: gy, march: march };
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308, gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
    return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) { var r = jalCal(jy, true); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  function d2j(jdn) {
    var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy, false), jdn1f = g2d(gy, 3, r.march), jd, jm, k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
      k -= 186;
    } else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }
  function isLeapJ(jy) { return jalCal(jy).leap === 0; }
  function jLen(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : isLeapJ(jy) ? 30 : 29; }
  function isLeapG(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function gLen(y, m) { return [31, isLeapG(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  function weekday(gy, gm, gd) { return new Date(Date.UTC(gy, gm - 1, gd, 12)).getUTCDay(); } // ۰ = یکشنبه
  function dayNum(gy, gm, gd) { return Math.round(Date.UTC(gy, gm - 1, gd, 12) / 864e5); }

  // متن ← {type:"j"|"g", y, m, d} یا {error}
  function parse(text, mode) {
    var nums = (PX.en(text).match(/\d+/g) || []).map(Number), y, m, d;
    if (nums.length !== 3) return { error: "تاریخ را به شکل «سال/ماه/روز» بنویس؛ مثل ۱۴۰۵/۰۳/۱۵ یا 2026-06-05." };
    if (nums[0] > 31) { y = nums[0]; m = nums[1]; d = nums[2]; }
    else if (nums[2] > 31) { d = nums[0]; m = nums[1]; y = nums[2]; }
    else return { error: "سال را کامل و چهار رقمی بنویس (مثلاً ۱۴۰۵ یا 2026)." };
    var type = mode === "j2g" ? "j" : mode === "g2j" ? "g" : y < 1700 ? "j" : "g";
    if (m < 1 || m > 12) return { error: "ماه باید بین ۱ و ۱۲ باشد." };
    if (type === "j") {
      if (y < 1 || y > 3177) return { error: "سال شمسی باید بین ۱ و ۳۱۷۷ باشد." };
      if (d < 1 || d > jLen(y, m)) return { error: "ماه " + JM[m - 1] + " " + PX.fa(y) + " فقط " + PX.fa(jLen(y, m)) + " روز دارد." };
    } else {
      if (y < 622 || y > 3798) return { error: "سال میلادی باید بین ۶۲۲ و ۳۷۹۸ باشد." };
      if (d < 1 || d > gLen(y, m)) return { error: GME[m - 1] + " " + y + " فقط " + gLen(y, m) + " روز دارد." };
    }
    return { type: type, y: y, m: m, d: d };
  }
  function convert(p) {
    var j, g;
    if (p.type === "j") { j = { jy: p.y, jm: p.m, jd: p.d }; g = d2g(j2d(p.y, p.m, p.d)); }
    else { g = { gy: p.y, gm: p.m, gd: p.d }; j = d2j(g2d(p.y, p.m, p.d)); }
    var wd = weekday(g.gy, g.gm, g.gd), doy = (j.jm <= 6 ? (j.jm - 1) * 31 : 186 + (j.jm - 7) * 30) + j.jd, len = isLeapJ(j.jy) ? 366 : 365;
    return { j: j, g: g, wd: wd, doy: doy, len: len, leap: isLeapJ(j.jy), gleap: isLeapG(g.gy), num: dayNum(g.gy, g.gm, g.gd) };
  }
  function fmtJ(j, fa) { var s = j.jy + "/" + PX.pad2(j.jm) + "/" + PX.pad2(j.jd); return fa ? PX.fa(s) : s; }
  function fmtG(g) { return g.gy + "-" + PX.pad2(g.gm) + "-" + PX.pad2(g.gd); }
  PX.logic.date = { j2g: function (y, m, d) { var g = d2g(j2d(y, m, d)); return [g.gy, g.gm, g.gd]; }, g2j: function (y, m, d) { var j = d2j(g2d(y, m, d)); return [j.jy, j.jm, j.jd]; }, isLeapJ: isLeapJ, parse: parse, convert: convert, jLen: jLen };

  if (typeof document === "undefined" || !PX.$("dt")) return;
  var $ = PX.$, last = null;
  function todayG() { var n = new Date(); return { gy: n.getFullYear(), gm: n.getMonth() + 1, gd: n.getDate() }; }
  function row(k, v) { return PX.el("tr", {}, [PX.el("td", { text: k }), PX.el("td", { text: v })]); }
  function copyBtn(label, text) { var b = PX.el("button", { type: "button", "class": "alt mini copy", "data-nogate": "", text: "📋 " + label }); b.onclick = function () { PX.copy(text); }; return b; }
  function render() {
    var box = $("res"); box.textContent = ""; last = null; PX.msg("");
    var raw = $("dt").value.trim();
    if (!raw) return;
    var p = parse(raw, $("mode").value);
    if (p.error) { box.appendChild(PX.el("p", { "class": "msg err", text: p.error })); return; }
    var c = convert(p); last = c;
    var jt = c.j.jd + " " + JM[c.j.jm - 1] + " " + c.j.jy, gt = c.g.gd + " " + GMF[c.g.gm - 1] + " " + c.g.gy;
    var jFull = WDF[c.wd] + " " + PX.fa(jt), gFull = WDE[c.wd] + ", " + GME[c.g.gm - 1] + " " + c.g.gd + ", " + c.g.gy;
    var main = p.type === "j" ? PX.fa(fmtJ(c.j)) + " شمسی = " + fmtG(c.g) + " میلادی" : fmtG(c.g) + " میلادی = " + PX.fa(fmtJ(c.j)) + " شمسی";
    box.appendChild(PX.el("div", { "class": "out" }, [PX.el("div", { "class": "big bigline", text: main }), PX.el("p", { "class": "muted", text: jFull + "  ·  " + gFull })]));
    var diff = c.num - dayNum(todayG().gy, todayG().gm, todayG().gd), rel = diff === 0 ? "امروز" : diff > 0 ? PX.fa(diff) + " روز بعد از امروز" : PX.fa(-diff) + " روز قبل از امروز";
    var t = PX.el("table", { "class": "kv" }, [PX.el("tbody", {}, [
      row("تاریخ شمسی", PX.fa(fmtJ(c.j)) + " (" + jFull + ")"), row("تاریخ میلادی", fmtG(c.g) + " (" + gFull + ")"), row("میلادی به فارسی", WDF[c.wd] + " " + PX.fa(gt)),
      row("روز هفته", WDF[c.wd]), row("روز از سال شمسی", PX.fa(c.doy) + " از " + PX.fa(c.len) + " (" + PX.fa(c.len - c.doy) + " روز تا پایان سال)"),
      row("سال " + PX.fa(c.j.jy) + " شمسی", c.leap ? "کبیسه (۳۶۶ روز)" : "عادی (۳۶۵ روز)"), row("سال " + PX.fa(c.g.gy) + " میلادی", c.gleap ? "کبیسه (۳۶۶ روز)" : "عادی (۳۶۵ روز)"), row("فاصله تا امروز", rel)])]);
    var w = PX.el("div", { "class": "tablewrap", style: "margin-top:10px" }, [t]); box.appendChild(w);
    box.appendChild(PX.el("div", { "class": "btns" }, [copyBtn("شمسی", PX.fa(fmtJ(c.j))), copyBtn("میلادی", fmtG(c.g)), copyBtn("متن کامل", jFull + " = " + gFull)]));
  }
  function fillToday() {
    var g = todayG();
    $("dt").value = $("mode").value === "g2j" ? fmtG(g) : fmtJ(d2j(g2d(g.gy, g.gm, g.gd)));
    render();
  }
  PX.watch(["dt", "mode"], render, 80);
  $("today").onclick = fillToday;
  $("swap").onclick = function () {
    if (!last) return PX.msg("ابتدا یک تاریخ معتبر بنویس.", "err");
    var m = $("mode").value, p = parse($("dt").value, m), toG = p.type === "j";
    $("dt").value = toG ? fmtG(last.g) : fmtJ(last.j);
    if (m !== "auto") $("mode").value = toG ? "g2j" : "j2g";
    render();
  };
  fillToday();
})();
