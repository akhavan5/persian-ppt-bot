/* حذف سطرهای تکراری: نگه‌داشتن اولین یا آخرین نمونه، فقط نمایش تکراری‌ها، فقط یکتاها یا شمارش تکرار؛ با گزینه‌ی یکسان‌سازی ی/ک، ارقام و اعراب هنگام مقایسه. ترتیب اصلی سطرها حفظ می‌شود. */
(function () {
  "use strict";
  function keyOf(line, o) {
    var k = o.trim ? line.trim() : line;
    if (o.nf) k = PX.norm(k).replace(/\u200c/g, " ");
    if (o.ic) k = k.toLowerCase();
    return k;
  }
  // o: {ic, trim, empty (حذف خط خالی), nf, keep: first|last, mode: dedupe|dups|uniq|count}
  function run(text, o) {
    var all = PX.lines(text), lines = all, emptyN = 0;
    if (text === "") lines = [];
    var items = [];
    lines.forEach(function (l) { if (!l.trim()) { emptyN++; if (o.empty) return; } items.push(o.trim ? l.trim() : l); });
    var map = {}, order = [], total = items.length;
    items.forEach(function (l, i) {
      var k = keyOf(l, o), e = map[k];
      if (!e) { e = map[k] = { first: i, last: i, n: 0, firstLine: l, lastLine: l }; order.push(k); }
      e.n++; e.last = i; e.lastLine = l;
    });
    var out = [], mode = o.mode || "dedupe", keepLast = o.keep === "last";
    var ent = order.map(function (k) { return map[k]; });
    if (keepLast) ent.sort(function (a, b) { return a.last - b.last; });
    if (mode === "dedupe") ent.forEach(function (e) { out.push(keepLast ? e.lastLine : e.firstLine); });
    else if (mode === "dups") ent.filter(function (e) { return e.n > 1; }).forEach(function (e) { out.push(keepLast ? e.lastLine : e.firstLine); });
    else if (mode === "uniq") ent.filter(function (e) { return e.n === 1; }).forEach(function (e) { out.push(e.firstLine); });
    else ent.slice().sort(function (a, b) { return b.n - a.n || a.first - b.first; }).forEach(function (e) { out.push((keepLast ? e.lastLine : e.firstLine) + "\t" + e.n); });
    var dupKinds = ent.filter(function (e) { return e.n > 1; }).length;
    return { text: out.join("\n"), total: total, unique: ent.length, removed: total - ent.length, dupKinds: dupKinds, emptyN: emptyN, shown: out.length };
  }
  // دو فهرست: مشترک، فقط در اولی، فقط در دومی
  function compare(a, b, o) {
    var set = function (text) {
      var map = new Map();
      PX.lines(text).forEach(function (l) { if (!l.trim()) return; var k = keyOf(l.trim(), o); if (!map.has(k)) map.set(k, l.trim()); });
      return map;
    };
    var A = set(a), B = set(b), both = [], onlyA = [], onlyB = [];
    A.forEach(function (v, k) { (B.has(k) ? both : onlyA).push(v); });
    B.forEach(function (v, k) { if (!A.has(k)) onlyB.push(v); });
    return { both: both, onlyA: onlyA, onlyB: onlyB };
  }
  PX.logic.dedupe = { run: run, compare: compare };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var o = { ic: $("ic").checked, trim: $("tr").checked, empty: $("ev").checked, nf: $("nf").checked, keep: $("keep").value, mode: $("mode").value };
    var cmp = /^(both|onlyA|onlyB)$/.test(o.mode);
    $("secondbox").hidden = !cmp;
    if (cmp) {
      var x = compare($("src").value, $("second").value, o); $("dst").value = x[o.mode].join("\n"); PX.msg("");
      return PX.stats("stat", [["مشترک", PX.fa(x.both.length)], ["فقط در فهرست اول", PX.fa(x.onlyA.length)], ["فقط در فهرست دوم", PX.fa(x.onlyB.length)]]);
    }
    var r = run($("src").value, o); $("dst").value = r.text; PX.msg("");
    PX.stats("stat", [["سطر ورودی", PX.fa(r.total)], ["سطر یکتا", PX.fa(r.unique)], ["سطر تکراری حذف‌شده", PX.fa(r.removed)], ["سطر دارای تکرار", PX.fa(r.dupKinds)], ["سطر خروجی", PX.fa(r.shown)]]);
    if ($("src").value && !r.removed && o.mode === "dedupe") PX.msg("سطر تکراری پیدا نشد.", "ok");
  }
  PX.watch(["src", "second", "ic", "tr", "ev", "nf", "keep", "mode"], go, 120);
  PX.std({ file: "unique-lines.txt", sample: "سیب\nموز\nسیب\nپرتقال\nموز\nسیب\n\nکیوی\nكیوی", clear: function () { $("dst").value = ""; $("second").value = ""; } });
  go();
})();
