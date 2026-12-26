/* ساخت فهرست مطالب، جدول‌ها و شکل‌ها از عنوان‌های چسبانده‌شده؛ خروجی متن یا Word (.docx) راست‌به‌چپ با نقطه‌چین. */
(function () {
  "use strict";
  var TITLES = { toc: "فهرست مطالب", tables: "فهرست جدول‌ها", figures: "فهرست شکل‌ها" };
  function parseLine(raw, lastNum) {
    var indent = /^[\t ]*/.exec(raw)[0].replace(/\t/g, "  ").length, s = raw.trim(), level = 0, page = "";
    if (!s) return null;
    var h = /^(#{1,4})\s+/.exec(s); if (h) { level = h[1].length; s = s.slice(h[0].length); }
    var m = /^(.*?)(?:\s*\t\s*|\s*\|\s*|\s*(?:\.{2,}|…+)[.…\s]*)([0-9۰-۹٠-٩]+|[اآب-ی]{1,3})$/.exec(s);
    if (!m && lastNum) m = /^(.*?\S)\s+([0-9۰-۹٠-٩]+)$/.exec(s);
    // «فصل ۲» خودش عنوان است، نه عنوان «فصل» در صفحه‌ی ۲
    if (m && !/^(فصل|بخش|جدول|شکل|نمودار|تصویر|پیوست)$/.test(m[1].trim())) { s = m[1].trim(); page = m[2]; }
    var type = /^جدول(\s|‌|[0-9۰-۹(])/.test(s) ? "tables" : /^(شکل|نمودار|تصویر)(\s|‌|[0-9۰-۹(])/.test(s) ? "figures" : "toc";
    if (type !== "toc") level = 1;
    else if (!level) {
      var num = /^[0-9۰-۹٠-٩]+(?:\s*[-–.]\s*[0-9۰-۹٠-٩]+)+/.exec(s);
      level = num ? num[0].split(/[-–.]/).length : /^فصل(\s|‌)/.test(s) ? 1 : Math.floor(indent / 2) + 1;
    }
    return { type: type, level: Math.min(4, level), text: s, page: page };
  }
  function parse(text, lastNum) {
    var out = { toc: [], tables: [], figures: [] };
    PX.lines(text).forEach(function (l) { var x = parseLine(l, lastNum); if (x) out[x.type].push(x); });
    return out;
  }
  function plain(d, fa) {
    return Object.keys(TITLES).filter(function (k) { return d[k].length; }).map(function (k) {
      return TITLES[k] + "\n\n" + d[k].map(function (x) {
        var t = new Array(x.level).join("    ") + x.text; if (x.page) t += "\t" + x.page; return fa ? PX.fa(t) : t;
      }).join("\n");
    }).join("\n\n\n");
  }
  function xml(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function run(text, size, bold) {
    return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + (bold ? "<w:b/><w:bCs/>" : "") + '<w:rtl/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/><w:lang w:bidi="fa-IR"/></w:rPr><w:t xml:space="preserve">' + xml(text) + "</w:t></w:r>";
  }
  function documentXml(d, fa) {
    var body = "", first = true;
    Object.keys(TITLES).forEach(function (k) {
      if (!d[k].length) return;
      body += '<w:p><w:pPr>' + (first ? "" : "<w:pageBreakBefore/>") + '<w:bidi/><w:spacing w:after="240"/><w:jc w:val="center"/></w:pPr>' + run(TITLES[k], 32, true) + "</w:p>";
      first = false;
      d[k].forEach(function (x) {
        var t = fa ? PX.fa(x.text) : x.text, p = fa ? PX.fa(x.page) : x.page, b = x.type === "toc" && x.level === 1;
        body += '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="8900"/></w:tabs><w:bidi/><w:spacing w:after="60"/><w:ind w:start="' + (x.level - 1) * 340 + '"/></w:pPr>' +
          run(t, 28, b) + (p ? "<w:r><w:rPr><w:rtl/></w:rPr><w:tab/></w:r>" + run(p, 28, b) : "") + "</w:p>";
      });
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1701" w:bottom="1417" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>';
  }
  function fillZip(zip, d, fa) {
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file("word/document.xml", documentXml(d, fa));
    return zip;
  }
  PX.logic.toc = { parse: parse, plain: plain, documentXml: documentXml, fillZip: fillZip };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, data = null;
  function go() {
    data = parse($("src").value, $("lastnum").checked);
    var fa = $("fa").checked, box = $("view"); box.textContent = "";
    Object.keys(TITLES).forEach(function (k) {
      if (!data[k].length) return;
      box.appendChild(PX.el("h3", { "class": "sub", text: TITLES[k] }));
      box.appendChild(PX.el("ul", { "class": "toclist" }, data[k].map(function (x) {
        return PX.el("li", { "class": "l" + x.level }, [PX.el("span", { text: fa ? PX.fa(x.text) : x.text }), PX.el("i", {}), PX.el("span", { text: x.page ? (fa ? PX.fa(x.page) : x.page) : "؟" })]);
      })));
    });
    $("dst").value = plain(data, fa); PX.msg("");
    PX.stats("stat", [["عنوان", PX.fa(data.toc.length)], ["جدول", PX.fa(data.tables.length)], ["شکل و نمودار", PX.fa(data.figures.length)]]);
  }
  PX.watch(["src", "lastnum", "fa"], go, 150);
  PX.std({ file: "fehrest.txt", sample: "فصل اول: کلیات پژوهش\t۱\n۱-۱ مقدمه\t۲\n۱-۲ بیان مسئله\t۴\n۱-۲-۱ ضرورت پژوهش\t۶\nفصل دوم: ادبیات پژوهش\t۱۲\n۲-۱ مبانی نظری\t۱۳\nجدول ۲-۱ خلاصه‌ی پیشینه‌ی پژوهش\t۲۱\nشکل ۲-۱ مدل مفهومی پژوهش\t۲۴", clear: function () { $("dst").value = ""; } });
  $("docx").onclick = function () {
    if (!$("dst").value) return PX.msg("ابتدا عنوان‌ها را بچسبان.", "err");
    PT.zip().then(function (Z) { return fillZip(new Z(), data, $("fa").checked).generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }); })
      .then(function (b) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "fehrest.docx"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok");
      }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };
  go();
})();
