/* یکدست‌سازی نقل‌قول و نشانه‌گذاری فارسی. بخش‌های انگلیسی، عددها، نشانی‌ها و ایمیل‌ها دست‌نخورده می‌مانند. */
(function () {
  "use strict";
  var FA = "\u0621-\u063A\u0641-\u065F\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06C0\u06D5\u06F0-\u06F9\u200c";
  var isFa = new RegExp("[" + FA + "]");
  function fix(text, o) {
    var keep = [], changes = 0;
    function count(a, b) { if (a !== b) changes++; return b; }
    var s = String(text).replace(/(https?:\/\/|www\.)[^\s«»"،؛]+[^\s«»"،؛.,;?!)]|[\w.+-]+@[\w-]+(\.[\w-]+)+/g, function (m) { keep.push(m); return "\uE000" + (keep.length - 1) + "\uE001"; });
    if (o.quotes) s = s.replace(/["“]([^"“”\n]*)["”]|„([^“”\n]*)[“”]/g, function (m, a, b) { var x = a != null ? a : b; return isFa.test(x) ? count(m, "«" + x.trim() + "»") : m; });
    if (o.letters) s = s.replace(/[يىك]/g, function (m) { return count(m, m === "ك" ? "ک" : "ی"); });
    if (o.zwnj) {
      s = s.replace(/(^|[\s«(])(ن?می) (?=[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC])/g, function (m, a, b) { return count(m, a + b + "\u200c"); });
      s = s.replace(/([\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]) (ها|های|هایی|تر|ترین)(?=$|[\s.،؛:!؟?)»])/g, function (m, a, b) { return count(m, a + "\u200c" + b); });
    }
    if (o.dots) s = s.replace(/\.{3,}|\. \. \./g, function (m) { return count(m, "…"); });
    if (o.marks) s = s.replace(/[,;?]/g, function (m, i, all) {
      var prev = all.slice(Math.max(0, i - 40), i).replace(/[\s»"'”)\]!.…?؟]+$/, "").slice(-1), next = all.slice(i + 1, i + 41).replace(/^[\s«"'“(\[]+/, "").charAt(0);
      if (/\d/.test(all.charAt(i - 1)) && /\d/.test(all.charAt(i + 1))) return m;
      if (/[۰-۹]/.test(all.charAt(i - 1)) && /[۰-۹]/.test(all.charAt(i + 1))) return m;
      var yes = isFa.test(prev) || (isFa.test(next) && !/[A-Za-z]/.test(prev));
      return yes ? count(m, m === "," ? "،" : m === ";" ? "؛" : "؟") : m;
    });
    if (o.spacing) {
      var rules = [
        [new RegExp("([^\\s])[ \\t]+([،؛؟»])", "g"), "$1$2"],
        [new RegExp("([" + FA + "»)])[ \\t]+([.!:…])", "g"), "$1$2"],
        [new RegExp("([،؛؟])(?=[^\\s»)\\]،؛؟.!\"'…\\n])", "g"), "$1 "],
        [new RegExp("([" + FA + "»][.!:])(?=[\u0621-\u063A\u0641-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC«])", "g"), "$1 "],
        [/([«(])[ \t]+/g, "$1"],
        [/[ \t]+\)/g, ")"],
        [new RegExp("([" + FA + "])([«(])", "g"), "$1 $2"],
        [new RegExp("([»)])(?=[" + FA.replace("\\u200c", "") + "])", "g"), "$1 "],
        [/([^\s\n])[ \t]{2,}(?=[^\s])/g, "$1 "],
      ];
      rules.forEach(function (r) { s = s.replace(r[0], function () { var m = arguments[0], args = arguments; return count(m, r[1].replace(/\$(\d)/g, function (_, n) { return args[+n] || ""; })); }); });
    }
    s = s.replace(/\uE000(\d+)\uE001/g, function (_, i) { return keep[+i]; });
    return { text: s, changes: changes };
  }
  // نگاشت هر نویسه‌ی متن تازه به نویسه‌ی متن قبلی (بلندترین زیررشته‌ی مشترک)
  function align(a, b) {
    var s = 0, e = 0, owner = new Array(b.length);
    while (s < a.length && s < b.length && a[s] === b[s]) { owner[s] = s; s++; }
    while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) { owner[b.length - 1 - e] = a.length - 1 - e; e++; }
    var x = a.slice(s, a.length - e), y = b.slice(s, b.length - e), n = x.length, m = y.length;
    if (n * m > 4e7) return null;
    var t = [], i, j;
    for (i = 0; i <= n; i++) t.push(new Uint16Array(m + 1));
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    i = 0; j = 0;
    while (j < m) {
      if (i < n && x[i] === y[j]) { owner[s + j] = s + i; i++; j++; }
      else if (i < n && t[i + 1][j] >= t[i][j + 1]) i++;
      else { owner[s + j] = Math.max(0, Math.min(a.length - 1, s + i)); j++; }
    }
    return owner;
  }
  // parts: متن تکه‌های پشت‌سرهم یک بند؛ خروجی همان تعداد تکه با متن اصلاح‌شده (قالب‌بندی هر تکه می‌ماند)
  function fixParts(parts, o) {
    var old = parts.join(""), r = fix(old, o);
    if (r.text === old) return { parts: parts, changes: 0 };
    var owner = align(old, r.text);
    if (!owner) return { parts: parts, changes: 0 };
    var at = [];
    parts.forEach(function (p, k) { for (var i = 0; i < p.length; i++) at.push(k); });
    var out = parts.map(function () { return ""; });
    for (var j = 0; j < r.text.length; j++) out[at[owner[j]]] += r.text[j];
    return { parts: out, changes: r.changes };
  }
  // متن فیلدها (ارجاع خودکار، فهرست) و متن حذف‌شده دست نمی‌خورد
  function fixXml(xml, o) {
    var doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("ساختار فایل Word خوانده نشد.");
    var W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", changes = 0, depth = 0;
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(W, "p"), function (p) {
      var segs = [[]];
      function cut() { if (segs[segs.length - 1].length) segs.push([]); }
      (function walk(e) {
        Array.prototype.forEach.call(e.childNodes, function (c) {
          var n = c.localName;
          if (!n || n === "p" || n === "del" || n === "moveFrom" || n === "pPr" || n === "rPr") return;
          if (n === "fldChar") { var type = c.getAttributeNS(W, "fldCharType"); depth += type === "begin" ? 1 : type === "end" ? -1 : 0; cut(); }
          else if (n === "fldSimple" || n === "tab" || n === "br" || n === "sym" || n === "drawing") cut();
          else if (n === "t") { if (depth <= 0) segs[segs.length - 1].push(c); }
          else walk(c);
        });
      })(p);
      segs.forEach(function (nodes) {
        if (!nodes.length) return;
        var r = fixParts(nodes.map(function (t) { return t.textContent; }), o);
        if (!r.changes) return;
        changes += r.changes;
        nodes.forEach(function (t, i) { t.textContent = r.parts[i]; t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve"); });
      });
    });
    return { xml: new XMLSerializer().serializeToString(doc), changes: changes };
  }
  PX.logic.punct = { fix: fix, fixParts: fixParts };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, IDS = ["quotes", "marks", "dots", "spacing", "letters", "zwnj"];
  function options() { var o = {}; IDS.forEach(function (k) { o[k] = $(k).checked; }); return o; }
  function go() {
    var r = fix($("src").value, options());
    $("dst").value = r.text;
    PX.stats("stat", [["تغییر انجام‌شده", PX.fa(r.changes)]]);
  }
  PX.watch(["src"].concat(IDS), go, 150);
  $("docxfile").addEventListener("change", function () {
    var f = this.files[0], input = this; if (!f) return;
    var zip, total = 0, o = options();
    PX.msg("در حال اصلاح فایل…");
    PT.zip().then(function (Z) { return PT.readBuf(f).then(function (b) { return Z.loadAsync(b); }); }).then(function (z) {
      zip = z;
      if (!zip.file("word/document.xml")) throw new Error("این فایل سند Word (docx) نیست.");
      return Promise.all(["word/document.xml", "word/footnotes.xml", "word/endnotes.xml"].filter(function (n) { return zip.file(n); }).map(function (n) {
        return zip.file(n).async("string").then(function (x) { var r = fixXml(x, o); if (r.changes) { total += r.changes; zip.file(n, r.xml, { createFolders: false }); } });
      }));
    }).then(function () {
      if (!total) return PX.msg("موردی برای اصلاح در این فایل پیدا نشد ✓", "ok");
      return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }).then(function (b) {
        RF.save(f.name.replace(/\.docx$/i, "") + "-fixed.docx", b); PX.msg(PX.fa(total) + " مورد اصلاح شد ✓ فایل اصلی دست‌نخورده است.", "ok");
      });
    }).catch(function (e) { PX.msg(/zip|central directory/i.test(e.message) ? "این فایل یک docx سالم نیست." : e.message, "err"); }).then(function () { input.value = ""; });
  });
  PX.std({ file: "text.txt", bom: true, clear: function () { $("dst").value = ""; }, sample: 'او گفت : "پژوهش تمام شد" , اما ... آیا نتایج معتبرند ? بله ; نشانی https://example.com/a,b دست نمی‌خورد و English text, stays as is.' });
  go();
})();
