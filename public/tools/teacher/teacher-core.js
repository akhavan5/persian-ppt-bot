/* هسته‌ی ابزارهای معلم: قرعه‌ی تصادفی، چاپ، ساخت Word.
   روی PX (persian-core) و PT (pdf-core) سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var TE = (window.TE = {});
  // عدد تصادفیِ بدون سوگیری در [0, n) با مولد امن مرورگر
  TE.rand = function (n) {
    var max = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do crypto.getRandomValues(a); while (a[0] >= max);
    return a[0] % n;
  };
  TE.shuffle = function (list, rand) {
    var a = list.slice(), r = rand || TE.rand;
    for (var i = a.length - 1; i > 0; i--) { var j = r(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  // مولد با «کد»: همان کد همان برگه را می‌سازد (mulberry32)
  TE.seeded = function (seed) {
    var s = seed >>> 0;
    return function (n) {
      s = (s + 0x6d2b79f5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
    };
  };
  TE.names = function (text) { return PX.lines(text).map(function (s) { return s.replace(/^\s*[\d۰-۹]+[.)\-]\s*/, "").trim(); }).filter(Boolean); };

  // فقط بخش خواسته‌شده چاپ می‌شود؛ «ذخیره به‌صورت PDF» در پنجره‌ی چاپ مرورگر است
  TE.print = function (nodes, landscape, paper) {
    var old = document.getElementById("printroot"); if (old) old.remove();
    var root = PX.el("div", { id: "printroot" });
    nodes.forEach(function (n, i) {
      var c = n.cloneNode(true);
      var from = n.querySelectorAll("input"), to = c.querySelectorAll("input");
      for (var k = 0; k < to.length; k++) to[k].replaceWith(document.createTextNode(from[k].value));
      c.removeAttribute("id"); c.hidden = false; if (i) c.classList.add("page-break"); root.appendChild(c);
    });
    var st = PX.el("style", { text: "@page{size:" + (paper || "A4") + " " + (landscape ? "landscape" : "portrait") + ";margin:12mm}" });
    root.appendChild(st); document.body.appendChild(root);
    window.print();
  };

  /* ---------- Word ---------- */
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function para(text, o) {
    o = o || {};
    return "<w:p><w:pPr>" + (o.br ? "<w:pageBreakBefore/>" : "") + '<w:bidi/><w:spacing w:after="' + (o.after || 0) + '"/>' + (o.indent ? '<w:ind w:start="' + o.indent + '"/>' : "") + (o.center ? '<w:jc w:val="center"/>' : "") + '</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' +
      (o.bold ? "<w:b/><w:bCs/>" : "") + '<w:rtl/><w:sz w:val="' + (o.size || 22) + '"/><w:szCs w:val="' + (o.size || 22) + '"/></w:rPr><w:t xml:space="preserve">' + esc(text) + "</w:t></w:r></w:p>";
  }
  // blocks: {title} | {p, bold, center, indent(twip از راست)} | {head, rows, widths(نسبی)}
  TE.documentXml = function (blocks, landscape) {
    var W = landscape ? 16838 : 11906, H = landscape ? 11906 : 16838, inner = W - 1440;
    var body = blocks.map(function (b) {
      if (b.title != null) return para(b.title, { size: 30, bold: true, center: true, after: 160, br: b.br });
      if (b.p != null) return para(b.p, { after: 80, bold: b.bold, center: b.center, indent: b.indent });
      var rel = b.widths || b.head.map(function () { return 1; }), sum = rel.reduce(function (s, x) { return s + x; }, 0);
      var w = rel.map(function (x) { return Math.floor(inner * x / sum); });
      var row = function (r, head) {
        return "<w:tr>" + (head ? "<w:trPr><w:tblHeader/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>") + r.map(function (c, i) {
          return '<w:tc><w:tcPr><w:tcW w:w="' + w[i] + '" w:type="dxa"/>' + (head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8EEF7"/>' : "") + '<w:vAlign w:val="center"/></w:tcPr>' + String(c).split("\n").map(function (l) { return para(l, { center: true, bold: head, size: b.head.length > 14 ? 16 : 22 }); }).join("") + "</w:tc>";
        }).join("") + "</w:tr>";
      };
      var borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) { return "<w:" + s + ' w:val="single" w:sz="4" w:space="0" w:color="555555"/>'; }).join("");
      return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + inner + '" w:type="dxa"/><w:tblBorders>' + borders + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
        w.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join("") + "</w:tblGrid>" + row(b.head, true) + b.rows.map(function (r) { return row(r, false); }).join("") + "</w:tbl>" + para("");
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="' + W + '" w:h="' + H + '"' + (landscape ? ' w:orient="landscape"' : "") + '/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>';
  };
  // کلاس‌های ذخیره‌شده: یک بار فهرست را وارد کن، در همه‌ی ابزارهای معلم انتخابش کن
  TE.classes = function (areaId) {
    var area = PX.$(areaId); if (!area) return;
    function all() { var x = TX.load("classes"); return x && typeof x === "object" ? x : {}; }
    var sel = PX.el("select", { "aria-label": "کلاس‌های ذخیره‌شده" });
    function fill(cur) {
      sel.textContent = "";
      sel.appendChild(PX.el("option", { value: "", text: "— کلاس‌های ذخیره‌شده —" }));
      Object.keys(all()).forEach(function (n) { sel.appendChild(PX.el("option", { value: n, text: n })); });
      sel.value = cur || "";
    }
    sel.addEventListener("change", function () { var t = all()[sel.value]; if (t != null) { area.value = t; PX.fire(area); } });
    var bar = PX.el("div", { "class": "classbar" }, [sel,
      TX.btn("💾 ذخیره‌ی کلاس", "این فهرست را با نام ذخیره کن", function () {
        if (!area.value.trim()) return PX.msg("اول نام‌ها را وارد کن.", "err");
        var name = (window.prompt("نام کلاس:", sel.value || "") || "").trim(); if (!name) return;
        var x = all(); x[name] = area.value; TX.save("classes", x); fill(name); PX.msg("کلاس «" + name + "» ذخیره شد ✓", "ok");
      }),
      TX.btn("حذف", "حذف کلاس انتخاب‌شده", function () {
        if (!sel.value || !window.confirm("کلاس «" + sel.value + "» حذف شود؟")) return;
        var x = all(); delete x[sel.value]; TX.save("classes", x); fill("");
      })]);
    area.parentNode.insertBefore(bar, area);
    fill("");
  };
  TE.save = function (name, blob) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  TE.docx = function (name, blocks, landscape) {
    return PT.zip().then(function (Z) {
      var z = new Z();
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file("word/document.xml", TE.documentXml(blocks, landscape));
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { TE.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };
})();
