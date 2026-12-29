/* مرتب‌سازی سطرها: الفبایی فارسی (آ تا ی)، عددی (با ارقام فارسی)، طبیعی، بر اساس طول، معکوس و تصادفی؛ با گزینه‌ی حذف خط خالی و تکراری و یکسان‌سازی ی/ک. */
(function () {
  "use strict";
  var NUM = /[-−]?\d[\d,٬]*(?:\.\d+)?/;
  function collator(o, numeric) { try { return new Intl.Collator("fa", { sensitivity: o.ic ? "base" : "variant", numeric: !!numeric }); } catch (e) { return { compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; } }; } }
  function rnd(n) { if (typeof crypto !== "undefined" && crypto.getRandomValues) { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } return Math.floor(Math.random() * n); }
  function numOf(s) { var m = PX.en(s).match(NUM); return m ? parseFloat(m[0].replace(/[,٬]/g, "").replace("−", "-")) : null; }
  // o: {mode, ic, nf, tr, empty, dd, col (شماره‌ی ستونِ داده‌ی جداشده با Tab), head}
  function run(text, o) {
    var arr = text === "" ? [] : PX.lines(text);
    var head = o.head && arr.length ? arr.shift() : null;
    // با داده‌ی ستونی، Tabهای ابتدای سطر (خانه‌ی خالی) حذف نمی‌شوند
    if (o.tr) arr = arr.map(function (l) { return o.col ? l.replace(/^ +| +$/g, "") : l.trim(); });
    var part = function (l) { return o.col ? String(l.split("\t")[o.col - 1] || "").trim() : l; };
    if (o.empty) arr = arr.filter(function (l) { return l.trim(); });
    var key = function (l) { return o.nf ? PX.norm(l).replace(/\u200c/g, " ") : l; };
    if (o.dd) { var seen = {}; arr = arr.filter(function (l) { var k = key(l); if (o.ic) k = k.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }); }
    var mode = o.mode, c = collator(o, false), cn = collator(o, true), items = arr.map(function (l, i) { return { l: l, p: part(l), k: key(part(l)), i: i }; });
    if (mode === "az" || mode === "za") { items.sort(function (a, b) { return c.compare(a.k, b.k) || a.i - b.i; }); if (mode === "za") items.reverse(); }
    else if (mode === "nat") items.sort(function (a, b) { return cn.compare(PX.en(a.k), PX.en(b.k)) || a.i - b.i; });
    else if (mode === "num9" || mode === "num0") {
      items.forEach(function (x) { x.n = numOf(x.p); });
      var hasN = items.filter(function (x) { return x.n !== null; }), noN = items.filter(function (x) { return x.n === null; });
      hasN.sort(function (a, b) { return (mode === "num0" ? a.n - b.n : b.n - a.n) || a.i - b.i; });
      noN.sort(function (a, b) { return c.compare(a.k, b.k) || a.i - b.i; });
      items = hasN.concat(noN);
    }
    else if (mode === "len0" || mode === "len9") items.sort(function (a, b) { var x = Array.from(a.p).length, y = Array.from(b.p).length; return (mode === "len0" ? x - y : y - x) || a.i - b.i; });
    else if (mode === "rev") items.reverse();
    else if (mode === "rnd") { for (var i = items.length - 1; i > 0; i--) { var j = rnd(i + 1), t = items[i]; items[i] = items[j]; items[j] = t; } }
    var out = items.map(function (x) { return x.l; });
    if (head !== null) out.unshift(head);
    return { text: out.join("\n"), n: items.length, removed: PX.lines(text).length - out.length };
  }
  PX.logic.sort = { run: run, numOf: numOf };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var o = { mode: $("mode").value, ic: $("ic").checked, nf: $("nf").checked, tr: $("tr").checked, empty: $("ev").checked, dd: $("dd").checked, col: Math.max(0, parseInt(PX.en($("col").value), 10) || 0), head: $("head").checked };
    $("again").hidden = o.mode !== "rnd";
    var r = run($("src").value, o); $("dst").value = r.text; PX.msg("");
    PX.stats("stat", [["سطر خروجی", PX.fa(r.n)], ["سطر حذف‌شده", PX.fa($("src").value === "" ? 0 : r.removed)]]);
  }
  PX.watch(["src", "mode", "ic", "nf", "tr", "ev", "dd", "col", "head"], go, 120);
  $("again").onclick = go;
  PX.std({ file: "sorted-lines.txt", sample: "یاسمن\nآبان\nپرنیا\nبهار\nاحسان\nتینا\nیاسمن\nسارا\nکیان\nگلاره", clear: function () { $("dst").value = ""; } });
  go();
})();
