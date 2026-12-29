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
/* تطبیق ارجاع‌های داخل فایل Word با فهرست منابع. */
(function () {
  "use strict";
  var YEAR = "(?:1[34]\\d\\d|19\\d\\d|20\\d\\d)";
  function norm(s) { return PX.en(String(s)).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u200c\u200e\u200f]/g, "").toLowerCase(); }
  function split(paras) {
    var at = -1;
    paras.forEach(function (p, i) { var t = norm(p.text).trim(); if (!p.toc && t.length < 40 && /^[\d\s.\-–]*(فهرست )?(منابع|مراجع|references|bibliography)( و ماخذ| فارسی)?\s*:?$/.test(t)) at = i; });
    if (at < 0) return null;
    var body = paras.slice(0, at).filter(function (p) { return !p.toc; }), refs = [];
    paras.slice(at + 1).some(function (p) {
      var t = p.text.trim();
      if (t.length < 40 && /^(پیوست|ضمیمه|ضمائم|appendi|abstract)/i.test(t)) return true;
      if (t.length > 25) refs.push(t);
      return false;
    });
    return { body: body.map(function (p) { return p.text; }).join("\n"), refs: refs };
  }
  function check(paras) {
    var d = split(paras);
    if (!d) return { error: "عنوان «منابع» یا «References» پیدا نشد؛ فهرست منابع باید عنوان جداگانه داشته باشد." };
    if (!d.refs.length) return { error: "زیر عنوان منابع چیزی پیدا نشد." };
    var body = PX.en(d.body), keys = d.refs.map(norm);
    // ارجاع عددی: [۱]، [۲-۴]، [1, 5]
    var nums = {}, numeric = 0, m, re = /\[\s*(\d{1,3}(?:\s*[-–,،؛;]\s*\d{1,3})*)\s*\]/g;
    while ((m = re.exec(body))) {
      numeric++;
      m[1].split(/[,،؛;]/).forEach(function (part) {
        var r = part.split(/[-–]/).map(Number), lo = Math.min.apply(null, r), hi = Math.max.apply(null, r);
        for (var n = lo; n <= hi && n - lo < 100; n++) nums[n] = 1;
      });
    }
    // ارجاع نویسنده-سال
    var cites = {}, total = 0;
    function add(name, year, shown) {
      name = norm(name).trim();
      if (name.length < 2 || /^(سال|در|تا|از|و|in|the|of|since)$/.test(name)) return;
      var k = name + "|" + year;
      if (!cites[k]) { cites[k] = { name: name, year: year, shown: shown.trim() }; total++; }
    }
    var paren = /\(([^()]{2,200})\)/g;
    while ((m = paren.exec(body))) m[1].split(/[;؛]/).forEach(function (item) {
      var y = new RegExp("^(.*?\\D)[,،]\\s*(" + YEAR + ")[a-z]?(?!\\d)").exec(item.trim());
      if (!y) return;
      var first = y[1].replace(/^\s*(see|e\.g\.,?|به نقل از|ر\.ک\.?|نک\.?)\s+/i, "").split(/\s+et al|\s+و همکار|\s*[,،&]\s*|\s+and\s+|\s+و\s+/)[0];
      add(first.split(/\s+/).pop(), y[2], item);
    });
    var story = new RegExp("([\\p{L}'’\\-\\u200c]+)(?:\\s+(?:et al\\.?|و همکاران|و همکارانش|(?:and|&|و)\\s+[\\p{L}'’\\-\\u200c]+))?\\s*\\(\\s*(" + YEAR + ")\\s*\\)", "gu");
    while ((m = story.exec(body))) add(m[1], m[2], m[0]);

    if (numeric > total) {
      var used = Object.keys(nums).map(Number).sort(function (a, b) { return a - b; });
      return { style: "عددی", cited: used.length, refs: d.refs.length,
        missing: used.filter(function (n) { return n < 1 || n > d.refs.length; }).map(function (n) { return "[" + PX.fa(n) + "]"; }),
        unused: d.refs.map(function (r, i) { return nums[i + 1] ? "" : "[" + PX.fa(i + 1) + "] " + r; }).filter(Boolean) };
    }
    if (!total) return { error: "ارجاعی در متن شناخته نشد (نویسنده-سال در پرانتز یا عدد در کروشه). ارجاع پانویسی خوانده نمی‌شود." };
    var hit = d.refs.map(function () { return false; }), missing = [];
    Object.keys(cites).forEach(function (k) {
      var c = cites[k], found = false;
      keys.forEach(function (r, i) { if (r.indexOf(c.year) >= 0 && r.indexOf(c.name) >= 0) { hit[i] = found = true; } });
      if (!found) missing.push(c.shown);
    });
    return { style: "نویسنده-سال", cited: total, refs: d.refs.length, missing: missing, unused: d.refs.filter(function (_, i) { return !hit[i]; }) };
  }
  PX.logic.crosscheck = check;

  if (typeof document === "undefined" || !PX.$("docxfile")) return;
  var $ = PX.$;
  function block(title, items) {
    var box = $("cross");
    box.appendChild(PX.el("p", {}, [PX.el("strong", { text: title })]));
    if (items.length) box.appendChild(PX.el("ul", { "class": "checks" }, items.map(function (t) { return PX.el("li", { text: t, dir: "auto" }); })));
  }
  $("docxfile").addEventListener("change", function () {
    var f = this.files[0], input = this; if (!f) return;
    var box = $("cross"); box.textContent = "در حال بررسی…";
    TD.read(f).then(function (d) {
      var r = check(d.paras); box.textContent = "";
      if (r.error) return block("⚠️ " + r.error, []);
      block("شیوه‌ی ارجاع: " + r.style + " — " + PX.fa(r.cited) + " ارجاع متفاوت در متن، " + PX.fa(r.refs) + " منبع در فهرست.", []);
      block(r.missing.length ? "⚠️ در متن آمده ولی در فهرست پیدا نشد (" + PX.fa(r.missing.length) + "):" : "✅ همه‌ی ارجاع‌های متن در فهرست پیدا شد.", r.missing);
      block(r.unused.length ? "⚠️ در فهرست هست ولی ارجاعش در متن پیدا نشد (" + PX.fa(r.unused.length) + "):" : "✅ به همه‌ی منابع فهرست در متن ارجاع شده.", r.unused);
    }, function (e) { box.textContent = ""; PX.msg((e && e.message) || "فایل خوانده نشد.", "err"); }).then(function () { input.value = ""; });
  });
})();
