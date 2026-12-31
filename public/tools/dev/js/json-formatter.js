(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa;
  // تجزیه‌گر JSON که متن عددها و ترتیب کلیدها را دست‌نخورده نگه می‌دارد
  function parse(s) {
    var i = 0, depth = 0;
    function fail(m) { var e = new Error(m); e.at = i; throw e; }
    function ws() { while (i < s.length && " \t\r\n".indexOf(s[i]) >= 0) i++; }
    function str() {
      var st = i++;
      while (i < s.length) {
        var c = s[i];
        if (c === "\\") { if (!/^\\(["\\\/bfnrt]|u[0-9a-fA-F]{4})/.test(s.substr(i, 6))) fail("گریز (\\) نامعتبر داخل رشته"); i += s[i + 1] === "u" ? 6 : 2; continue; }
        if (c === '"') { i++; return JSON.parse(s.slice(st, i)); }
        if (c < " ") fail("خط تازه یا نویسه‌ی کنترلی داخل رشته");
        i++;
      }
      i = st; fail("رشته بسته نشده است");
    }
    function val() {
      ws();
      var c = s[i];
      if (c === '"') return { s: str() };
      if (c === "{" || c === "[") {
        var obj = c === "{", end = obj ? "}" : "]", items = [];
        if (++depth > 500) fail("تودرتویی بیش از حد");
        i++; ws();
        if (s[i] === end) { i++; depth--; return { o: obj, items: items }; }
        for (;;) {
          var k = null;
          if (obj) { ws(); if (s[i] !== '"') fail(s[i] === "'" ? "کلید باید با \" باشد، نه '" : s[i] === "}" ? "ویرگول اضافه پیش از }" : "نام کلید (داخل \" \") انتظار می‌رفت"); k = str(); ws(); if (s[i] !== ":") fail("دونقطه (:) انتظار می‌رفت"); i++; }
          else { ws(); if (s[i] === "]") fail("ویرگول اضافه پیش از ]"); }
          items.push([k, val()]); ws();
          if (s[i] === ",") { i++; continue; }
          if (s[i] === end) { i++; depth--; return { o: obj, items: items }; }
          fail(i >= s.length ? "متن ناتمام است؛ " + end + " بسته نشده" : "ویرگول یا " + end + " انتظار می‌رفت");
        }
      }
      var m = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+\-]?\d+)?|true|false|null)/.exec(s.substr(i, 400));
      if (m) { i += m[0].length; return { r: m[0] }; }
      fail(i >= s.length ? "متن ناتمام است" : c === "'" ? "رشته باید با \" باشد، نه '" : c === "/" ? "توضیح (comment) در JSON مجاز نیست" : "مقدار نامعتبر");
    }
    var v = val(); ws();
    if (i < s.length) fail("متن اضافه پس از پایان JSON");
    return v;
  }
  function print(n, ind, sort, depth) {
    if (n.r !== undefined) return n.r;
    if (n.s !== undefined) return JSON.stringify(n.s);
    var open = n.o ? "{" : "[", close = n.o ? "}" : "]", items = n.items;
    if (!items.length) return open + close;
    if (sort && n.o) items = items.slice().sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    var pad = ind ? "\n" + ind.repeat(depth + 1) : "", sep = ind ? ": " : ":";
    return open + items.map(function (x) { return pad + (n.o ? JSON.stringify(x[0]) + sep : "") + print(x[1], ind, sort, depth + 1); }).join(",") + (ind ? "\n" + ind.repeat(depth) : "") + close;
  }
  // حذف توضیح‌ها و ویرگول‌های اضافه، بیرون از رشته‌ها
  function relax(s) {
    var re = /("(?:\\.|[^"\\\n])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
    s = s.replace(re, function (m, str) { return str || " "; });
    return s.replace(/("(?:\\.|[^"\\\n])*")|,(?=\s*[}\]])/g, function (m, str) { return str || ""; });
  }
  PX.logic.json = { parse: parse, print: print, relax: relax };
  function count(n, st, d) { st.depth = Math.max(st.depth, d); if (n.items) { if (n.o) st.keys += n.items.length; var seen = {}; n.items.forEach(function (x) { if (n.o) { if (seen["$" + x[0]]) st.dup.push(x[0]); seen["$" + x[0]] = 1; } count(x[1], st, d + 1); }); } }
  function run() {
    var src = $("src").value.replace(/^\uFEFF/, ""); $("dst").value = "";
    if (!src.trim()) return V.note("state", "");
    try {
      var tree = parse(src), ind = { "2": "  ", "4": "    ", "t": "\t", "0": "" }[$("indent").value];
      var out = print(tree, ind, $("sort").checked, 0), st = { keys: 0, depth: 0, dup: [] };
      count(tree, st, 0); $("dst").value = out;
      V.note("state", "JSON معتبر است ✓ — " + fa(st.keys) + " کلید، عمق " + fa(st.depth) + "، خروجی " + V.size(V.utf8(out).length) + (st.dup.length ? " | کلید تکراری: " + st.dup.slice(0, 5).join("، ") : ""), st.dup.length ? "warn" : "good");
    } catch (e) {
      var at = e.at == null ? 0 : e.at, before = src.slice(0, at), line = before.split("\n").length, col = at - before.lastIndexOf("\n");
      var txt = src.split("\n")[line - 1] || "";
      V.note("state", "خطا در خط " + fa(line) + "، ستون " + fa(col) + ": " + e.message + "\n" + txt.slice(Math.max(0, col - 40), col + 30), "bad");
    }
  }
  PX.watch(["src", "indent", "sort"], run, 250);
  V.on("fix", function () { $("src").value = relax($("src").value); run(); });
  V.on("jump", function () { var s = $("src"); try { parse(s.value); } catch (e) { s.focus(); s.setSelectionRange(e.at, e.at + 1); } });
  V.on("smp", function () { $("src").value = '{"name":"علی","id":12345678901234567890,"tags":["a","b",],"ok":true // توضیح\n}'; run(); });
  V.on("clr", function () { $("src").value = ""; run(); });
  $("file").addEventListener("change", function () { var f = this.files[0]; if (f) f.text().then(function (t) { $("src").value = t; run(); }); });
  V.copy("cp", "dst"); V.dl("dl", "dst", "data.json", "application/json");
})();
