(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa;
  function maps() {
    var en = "qwertyuiop[]asdfghjkl;'zxcvbnm,", p = "ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو", old = $("layout").value === "old", to = {}, back = {}, i;
    for (i = 0; i < en.length; i++) to[en[i]] = p[i];
    if (old) { to.m = "ئ"; to["\\"] = "پ"; }
    for (var k in to) back[to[k]] = k;
    // کلیدهای همراه Shift
    var sh = { H: "آ", C: "ژ", M: "ء", "?": "؟" };
    if (!old) sh.S = "ئ";
    for (var s in sh) { to[s] = sh[s]; back[sh[s]] = s; }
    back["ي"] = back["ی"]; back["ك"] = back["ک"];
    return { to: to, back: back };
  }
  function toFa(t) { var m = maps().to; return Array.prototype.map.call(t, function (c) { return m[c] || (c !== c.toLowerCase() && m[c.toLowerCase()]) || c; }).join(""); }
  function toEn(t) { var m = maps().back; return Array.prototype.map.call(t, function (c) { return m[c] || c; }).join(""); }
  PX.logic.kbd = { toFa: toFa, toEn: toEn };
  function run() {
    var t = $("src").value, dir = $("dir").value;
    if (dir === "auto") dir = (t.match(/[A-Za-z]/g) || []).length >= (t.match(/[\u0621-\u06cc]/g) || []).length ? "fa" : "en";
    $("dst").value = t ? (dir === "fa" ? toFa(t) : toEn(t)) : "";
    M.note("state", t ? (dir === "fa" ? "انگلیسی ← فارسی" : "فارسی ← انگلیسی") : "");
  }
  PX.watch(["src", "dir", "layout"], run, 80);
  M.on("cp", function () { $("dst").value ? PX.copy($("dst").value) : PX.msg("اول متن را بنویس.", "err"); });
  M.on("clr", function () { $("src").value = ""; run(); $("src").focus(); });
  M.on("smp", function () { $("src").value = "sghl o,fd?"; run(); });
})();
