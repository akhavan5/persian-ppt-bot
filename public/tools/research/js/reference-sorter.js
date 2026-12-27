/* مرتب‌سازی الفبایی فهرست منابع و حذف تکراری‌ها؛ موارد «خیلی شبیه» فقط گزارش می‌شوند و حذف نمی‌شوند. */
(function () {
  "use strict";
  function norm(s) {
    return PX.en(s.toLowerCase()).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u200c\u200f\u200e]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  function strip(s) { return s.replace(/^\s*(\[\s*[0-9۰-۹]+\s*\]|[0-9۰-۹]{1,3}\s*[.)\-](?=\s)|[•*▪–-](?=\s))\s*/, "").trim(); }
  function split(text, blank) {
    var parts = blank ? text.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map(function (p) { return p.replace(/\s*\n\s*/g, " "); }) : PX.lines(text);
    return parts.map(strip).filter(Boolean);
  }
  function similar(a, b) {
    var x = new Set(a.split(" ")), y = new Set(b.split(" ")), n = 0;
    x.forEach(function (w) { if (y.has(w)) n++; });
    return n / (x.size + y.size - n);
  }
  // o: {blank, dedupe, order: "fa"|"en"|"keep", number}
  function run(text, o) {
    var items = split(text, o.blank), total = items.length, seen = {}, out = [], removed = [];
    items.forEach(function (s) {
      var k = norm(s);
      if (o.dedupe && k && seen[k]) removed.push(s); else { seen[k] = 1; out.push(s); }
    });
    if (o.order !== "keep") {
      var fa = function (s) { return /^[^\p{L}]*[\u0600-\u06FF]/u.test(s); }, coll = new Intl.Collator("fa", { numeric: true, sensitivity: "base" });
      out.sort(function (a, b) {
        var x = fa(a), y = fa(b);
        if (x !== y) return (x ? -1 : 1) * (o.order === "fa" ? 1 : -1);
        return coll.compare(a.replace(/^[^\p{L}\p{N}]+/u, ""), b.replace(/^[^\p{L}\p{N}]+/u, ""));
      });
    }
    var warn = [];
    if (out.length <= 600) {
      var keys = out.map(norm);
      for (var i = 0; i < out.length; i++) for (var j = i + 1; j < out.length; j++) if (similar(keys[i], keys[j]) >= 0.8) warn.push([i, j]);
    }
    var lines = out.map(function (s, i) { return o.number ? (i + 1) + ". " + s : s; });
    return { total: total, out: lines, removed: removed, similar: warn };
  }
  PX.logic.sorter = { run: run };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var r = run($("src").value, { blank: $("blank").checked, dedupe: $("dedupe").checked, order: $("order").value, number: $("number").checked });
    $("dst").value = r.out.join($("blank").checked ? "\n\n" : "\n");
    PX.stats("stat", [["منبع ورودی", PX.fa(r.total)], ["تکراری حذف‌شده", PX.fa(r.removed.length)], ["منبع خروجی", PX.fa(r.out.length)]]);
    var box = $("warn"); box.textContent = "";
    if (r.similar.length) box.appendChild(PX.el("div", { "class": "warnbox" }, [PX.el("strong", { text: "این‌ها خیلی شبیه‌اند؛ خودت بررسی کن:" }), PX.el("ul", {}, r.similar.slice(0, 20).map(function (p) { return PX.el("li", { text: "سطرهای " + PX.fa(p[0] + 1) + " و " + PX.fa(p[1] + 1) + " خروجی" }); }))]));
  }
  PX.watch(["src", "blank", "dedupe", "order", "number"], go, 200);
  PX.std({ file: "references.txt", bom: true, sample: "[1] Smith, J. (2020). Writing well. Academic Press.\nرضایی، علی (۱۴۰۰). روش تحقیق. تهران: سمت.\n2. Brown, A. (2018). Research design. Sage.\nSmith, J. (2020). Writing Well. Academic press\nاحمدی، مریم (۱۴۰۲). آمار کاربردی. تهران: نی.", clear: function () { $("dst").value = ""; } });
  go();
})();
