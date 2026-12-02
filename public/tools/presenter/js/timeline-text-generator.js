/* ساخت جدول زمانی (Timeline) متنی: خط «تاریخ: رویداد» را به خط زمانی عمودی، زنجیره‌ی فلشی، جدول Markdown، فهرست شماره‌دار یا کد Mermaid تبدیل می‌کند؛ با مرتب‌سازی بر اساس تاریخ. */
(function () {
  "use strict";
  // خط ← {d: تاریخ, e: رویداد}؛ جداکننده‌ی اول از «:» «|» « - » « – » « — »
  function parseLine(l) {
    var best = -1, len = 0;
    [/[:：|]/, /\s[-–—]\s/, /[–—]/].forEach(function (re) { var m = re.exec(l); if (m && (best < 0 || m.index < best)) { best = m.index; len = m[0].length; } });
    if (best < 0) return { d: "", e: l.trim() };
    return { d: l.slice(0, best).trim(), e: l.slice(best + len).trim() };
  }
  function key(d) { var n = PX.en(d).match(/\d+/g); return n ? n.map(Number) : null; }
  function cmp(a, b) {
    var x = key(a.d), y = key(b.d);
    if (!x && !y) return 0; if (!x) return 1; if (!y) return -1;
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = x[i] === undefined ? -1 : x[i], q = y[i] === undefined ? -1 : y[i]; if (p !== q) return p - q; }
    return 0;
  }
  function parse(text, sort) {
    var items = PX.lines(text).filter(function (l) { return l.trim(); }).map(parseLine).filter(function (x) { return x.d || x.e; });
    items = items.map(function (x, i) { x.i = i; return x; });
    if (sort === "asc") items.sort(function (a, b) { return cmp(a, b) || a.i - b.i; });
    else if (sort === "desc") items.sort(function (a, b) { return cmp(b, a) || a.i - b.i; });
    return items;
  }
  function build(items, style, title) {
    var out = [], d = function (x) { return x.d || "—"; };
    if (style === "vertical") items.forEach(function (x, i) { out.push("● " + d(x)); out.push("│   " + x.e); out.push(i < items.length - 1 ? "│" : "╵"); });
    else if (style === "chain") out.push(items.map(function (x) { return x.d ? x.d + " (" + x.e + ")" : x.e; }).join(" ← ").split(" ← ").join(" → "));
    else if (style === "list") items.forEach(function (x, i) { out.push(PX.fa(i + 1) + ". " + (x.d ? x.d + " — " : "") + x.e); });
    else if (style === "table") { out.push("| تاریخ | رویداد |", "| --- | --- |"); items.forEach(function (x) { out.push("| " + d(x) + " | " + x.e.replace(/\|/g, "\\|") + " |"); }); }
    else if (style === "mermaid") {
      out.push("timeline"); if (title) out.push("    title " + title.replace(/:/g, "،"));
      var last = null; items.forEach(function (x) { var ev = x.e.replace(/:/g, "،"); if (x.d && x.d === last) out.push("         : " + ev); else { out.push("    " + (x.d || "—").replace(/:/g, "/") + " : " + ev); last = x.d; } });
    }
    return out.join("\n");
  }
  PX.logic.timeline = { parse: parse, build: build, parseLine: parseLine };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var items = parse($("src").value, $("sort").value), style = $("style").value;
    $("tw").hidden = style !== "mermaid";
    $("dst").value = items.length ? build(items, style, $("ttl").value.trim()) : ""; PX.msg("");
    PX.stats("stat", [["رویداد", PX.fa(items.length)], ["رویداد بدون تاریخ", PX.fa(items.filter(function (x) { return !x.d; }).length)]]);
  }
  PX.watch(["src", "sort", "style", "ttl"], go, 100);
  PX.std({ file: "timeline.txt", sample: "۱۳۹۸: تأسیس شرکت\n۱۴۰۰: عرضه‌ی نسخه‌ی اول\n۱۳۹۹: جذب سرمایه\n۱۴۰۲: ورود به بازار منطقه\n۱۴۰۲: رسیدن به ۱۰۰ هزار کاربر", clear: function () { $("dst").value = ""; } });
  go();
})();
