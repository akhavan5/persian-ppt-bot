/* خواندن فایل Word (.docx) و ساخت قالب کامل پایان‌نامه؛ همه‌چیز در مرورگر، بدون آپلود. */
(function () {
  "use strict";
  var TD = (window.TD = {});
  var W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

  /* ---------- خواندن ---------- */
  function kids(e, name) { return e ? Array.prototype.filter.call(e.childNodes, function (c) { return c.localName === name; }) : []; }
  function kid(e, name) { return kids(e, name)[0] || null; }
  function at(e, name) { return e ? e.getAttributeNS(W, name) || e.getAttribute("w:" + name) || "" : ""; }
  function all(e, name) { return e ? Array.prototype.slice.call(e.getElementsByTagNameNS(W, name)) : []; }
  function runProps(rpr) {
    var o = {}; if (!rpr) return o;
    var f = kid(rpr, "rFonts"); if (f) { if (at(f, "cs")) o.cs = at(f, "cs"); else if (at(f, "cstheme")) o.cs = "(قلم پیش‌فرض پوسته‌ی Word)"; if (at(f, "ascii")) o.ascii = at(f, "ascii"); }
    var s = kid(rpr, "szCs"); if (s) o.szCs = +at(s, "val") / 2;
    return o;
  }
  function lineOf(ppr) { var s = kid(ppr, "spacing"); if (!s || !at(s, "line") || (at(s, "lineRule") && at(s, "lineRule") !== "auto")) return null; return +at(s, "line") / 240; }
  function assign(a) { for (var i = 1; i < arguments.length; i++) for (var k in arguments[i]) if (arguments[i][k] != null) a[k] = arguments[i][k]; return a; }
  function xml(text) {
    var d = new DOMParser().parseFromString(text, "application/xml");
    if (d.getElementsByTagName("parsererror").length) throw new Error("ساختار فایل Word خوانده نشد.");
    return d;
  }
  TD.read = async function (file) {
    var Z = await PT.zip(), zip;
    try { zip = await Z.loadAsync(await PT.readBuf(file)); } catch (e) { throw new Error("این فایل یک docx سالم نیست. اگر .doc است، آن را با Word به .docx ذخیره کن."); }
    var main = zip.file("word/document.xml");
    if (!main) throw new Error("این فایل سند Word نیست.");
    var doc = xml(await main.async("string"));
    var styles = {}, defaults = {}, defLine = null, defStyle = "";
    var sf = zip.file("word/styles.xml");
    if (sf) {
      var sx = xml(await sf.async("string"));
      var dd = all(sx, "docDefaults")[0];
      if (dd) { defaults = runProps(all(dd, "rPr")[0]); defLine = lineOf(all(dd, "pPr")[0]); }
      all(sx, "style").forEach(function (s) {
        var ppr = kid(s, "pPr"), ol = kid(ppr, "outlineLvl"), id = at(s, "styleId");
        styles[id] = { name: at(kid(s, "name"), "val"), base: at(kid(s, "basedOn"), "val"), rpr: runProps(kid(s, "rPr")), line: lineOf(ppr), outline: ol ? +at(ol, "val") : null };
        if (at(s, "type") === "paragraph" && at(s, "default") === "1") defStyle = id;
      });
    }
    function chain(id) { var out = [], seen = {}; while (id && styles[id] && !seen[id]) { seen[id] = 1; out.unshift(styles[id]); id = styles[id].base; } return out; }
    var body = all(doc, "body")[0], paras = [], sections = [], fields = [];
    all(body, "p").forEach(function (p) {
      var ppr = kid(p, "pPr"), id = at(kid(ppr, "pStyle"), "val") || defStyle, ch = chain(id), name = styles[id] ? styles[id].name : "";
      var level = 0, h = /^heading\s*(\d)$/i.exec(name), ol = kid(ppr, "outlineLvl");
      var outline = ol ? +at(ol, "val") : ch.reduce(function (a, s) { return s.outline != null ? s.outline : a; }, null);
      if (h) level = +h[1]; else if (outline != null && outline < 9) level = outline + 1;
      var line = ch.reduce(function (a, s) { return s.line != null ? s.line : a; }, defLine);
      if (lineOf(ppr) != null) line = lineOf(ppr);
      var text = "", runs = [];
      all(p, "r").forEach(function (r) {
        for (var up = r.parentNode; up && up !== p; up = up.parentNode) if (up.localName === "del" || up.localName === "moveFrom") return;
        var t = "";
        Array.prototype.forEach.call(r.childNodes, function (c) { if (c.localName === "t") t += c.textContent; else if (c.localName === "tab") t += "\t"; else if (c.localName === "br") t += " "; else if (c.localName === "instrText") fields.push(c.textContent); });
        if (!t) return;
        text += t;
        var rpr = kid(r, "rPr"), rs = at(kid(rpr, "rStyle"), "val");
        var eff = assign({}, defaults); ch.forEach(function (s) { assign(eff, s.rpr); }); chain(rs).forEach(function (s) { assign(eff, s.rpr); }); assign(eff, runProps(rpr));
        runs.push({ t: t, cs: eff.cs || "", size: eff.szCs || 10 });
      });
      all(p, "fldSimple").forEach(function (f) { fields.push(at(f, "instr")); });
      var inTable = false; for (var up = p.parentNode; up && up !== body; up = up.parentNode) if (up.localName === "tc") inTable = true;
      paras.push({ text: text, runs: runs, level: level, style: name, line: line == null ? 1 : line, table: inTable, toc: /^(toc|table of figures)/i.test(name) });
    });
    all(body, "sectPr").forEach(function (s) {
      if (s.parentNode.localName === "sectPrChange") return;
      var size = kid(s, "pgSz"), mar = kid(s, "pgMar"), num = kid(s, "pgNumType");
      sections.push({ w: +at(size, "w"), h: +at(size, "h"), top: +at(mar, "top") / 567, right: +at(mar, "right") / 567, bottom: +at(mar, "bottom") / 567, left: +at(mar, "left") / 567, gutter: +at(mar, "gutter") / 567, fmt: at(num, "fmt") || "decimal", start: at(num, "start") });
    });
    var pageField = false;
    var parts = zip.file(/^word\/(header|footer)\d*\.xml$/);
    for (var i = 0; i < parts.length; i++) if (/(instrText[^>]*>|w:instr=")\s*PAGE\b/.test(await parts[i].async("string"))) pageField = true;
    var comments = zip.file("word/comments.xml");
    return {
      paras: paras, sections: sections, fields: fields, pageField: pageField,
      comments: comments ? all(xml(await comments.async("string")), "comment").length : 0,
      changes: all(body, "ins").length + all(body, "del").length,
    };
  };

  /* ---------- ساخت قالب ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function run(text, o) {
    o = o || {};
    return "<w:r><w:rPr>" + (o.bold ? "<w:b/><w:bCs/>" : "") + (o.size ? '<w:sz w:val="' + o.size * 2 + '"/><w:szCs w:val="' + o.size * 2 + '"/>' : "") + (o.ltr ? "" : "<w:rtl/>") + '</w:rPr><w:t xml:space="preserve">' + esc(text) + "</w:t></w:r>";
  }
  // o: {style, center, bold, size, ltr, before, sect}
  function p(text, o) {
    o = o || {};
    return "<w:p><w:pPr>" + (o.style ? '<w:pStyle w:val="' + o.style + '"/>' : "") + (o.ltr ? '<w:bidi w:val="0"/>' : "") +
      (o.before ? '<w:spacing w:before="' + o.before + '"/>' : "") + (o.center ? '<w:jc w:val="center"/>' : "") + (o.sect || "") + "</w:pPr>" + (text ? run(text, o) : "") + "</w:p>";
  }
  function field(instr, placeholder) {
    return '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> ' + esc(instr) + ' </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' + run(placeholder) + '<w:r><w:fldChar w:fldCharType="end"/></w:r>';
  }
  function toc(instr, note) { return '<w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr>' + field(instr, note) + "</w:p>"; }
  function caption(word, seq, title) {
    return '<w:p><w:pPr><w:pStyle w:val="Caption"/></w:pPr>' + run(word + " ") + field("STYLEREF 1 \\n \\t", "۱") + run("-") + field("SEQ " + seq + " \\* ARABIC \\s 1", "۱") + run(": " + title) + "</w:p>";
  }
  function table() {
    var cell = function (t) { return '<w:tc><w:tcPr><w:tcW w:w="2800" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:pStyle w:val="TableText"/></w:pPr>' + run(t) + "</w:p></w:tc>"; };
    var b = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) { return "<w:" + s + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>'; }).join("");
    return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="0" w:type="auto"/><w:jc w:val="center"/><w:tblBorders>' + b + '</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="2800"/><w:gridCol w:w="2800"/><w:gridCol w:w="2800"/></w:tblGrid>' +
      ["عنوان ستون", "متن", "متن"].map(function (t) { return "<w:tr>" + cell(t) + cell("متن") + cell("متن") + "</w:tr>"; }).join("") + "</w:tbl>";
  }
  function sect(m, o) {
    var tw = function (cm) { return Math.round(cm * 567); };
    return "<w:sectPr>" + (o.footer ? '<w:footerReference w:type="default" r:id="' + o.footer + '"/>' : "") + '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + tw(m.top) + '" w:right="' + tw(m.right) + '" w:bottom="' + tw(m.bottom) + '" w:left="' + tw(m.left) + '" w:header="708" w:footer="708" w:gutter="0"/>' +
      (o.fmt ? '<w:pgNumType w:fmt="' + o.fmt + '" w:start="1"/>' : "") + (o.ltr ? "" : "<w:bidi/>") + "</w:sectPr>";
  }
  // info: {uni, fac, dep, deg, major, branch, title, sup:[], adv:[], author, date, en:{title, author, sup, uni, fac, major, date}, m:{top,right,bottom,left}}
  TD.documentXml = function (info) {
    var m = info.m, d = info.deg === "دکتری تخصصی", work = d ? "رساله" : "پایان‌نامه", en = info.en || {};
    var titlePage = function () {
      var line = work + " برای دریافت درجه‌ی " + (info.deg || "کارشناسی ارشد") + (info.major ? " در رشته‌ی " + info.major : "") + (info.branch ? " گرایش " + info.branch : "");
      var o = p("بسم الله الرحمن الرحیم", { center: true }) + p(info.uni || "نام دانشگاه", { center: true, bold: true, size: 18, before: 240 }) + p(info.fac, { center: true, bold: true }) + p(info.dep, { center: true }) +
        p(line, { center: true, before: 480 }) + p("عنوان:", { center: true, before: 360 }) + p(info.title || "عنوان پایان‌نامه", { style: "Title" });
      [["استاد راهنما", info.sup], ["استاد مشاور", info.adv]].forEach(function (g) {
        if (g[1] && g[1].length) o += p(g[0] + ":", { center: true, bold: true, before: 360 }) + g[1].map(function (n) { return p(n, { center: true }); }).join("");
      });
      return o + p("نگارش:", { center: true, bold: true, before: 360 }) + p(info.author || "نام و نام خانوادگی", { center: true, bold: true }) + p(info.date, { center: true, before: 600 });
    };
    var front = function (title, lines) { return p(title, { style: "FrontTitle" }) + lines.map(function (t) { return p(t); }).join(""); };
    var x = titlePage() + p("", { sect: sect(m, {}) });
    x += front("صفحه‌ی تصویب هیأت داوران", ["این صفحه را دانشکده پس از دفاع صادر می‌کند؛ نسخه‌ی امضاشده را این‌جا بگذار."]);
    x += front("تعهدنامه‌ی اصالت اثر", ["متن تعهدنامه‌ی دانشگاه خودت را این‌جا قرار بده."]);
    x += front("تقدیم و سپاسگزاری", ["متن تقدیم و سپاسگزاری."]);
    x += front("چکیده", ["زمینه و هدف، روش، یافته‌ها و نتیجه‌گیری را در یک تا سه بند بنویس."]) + p("کلیدواژه‌ها: …، …، …", { bold: true });
    x += p("فهرست مطالب", { style: "FrontTitle" }) + toc('TOC \\o "1-3" \\h \\z \\u', "برای ساخت فهرست: روی همین نوشته کلیک راست کن و Update Field را بزن.");
    x += p("فهرست جدول‌ها", { style: "FrontTitle" }) + toc('TOC \\h \\z \\c "Table"', "برای ساخت فهرست جدول‌ها: کلیک راست و Update Field.");
    x += p("فهرست شکل‌ها", { style: "FrontTitle" }) + toc('TOC \\h \\z \\c "Figure"', "برای ساخت فهرست شکل‌ها: کلیک راست و Update Field.");
    x += p("", { sect: sect(m, { footer: "rIdF", fmt: "arabicAbjad" }) });
    var ch = [["کلیات پژوهش", ["مقدمه", "بیان مسئله", "اهمیت و ضرورت", "اهداف", "پرسش‌ها و فرضیه‌ها", "تعریف اصطلاحات"]], ["ادبیات و پیشینه‌ی پژوهش", ["مبانی نظری", "پیشینه‌ی داخلی", "پیشینه‌ی خارجی", "جمع‌بندی"]], ["روش پژوهش", ["نوع پژوهش", "جامعه و نمونه", "ابزار گردآوری داده‌ها", "روایی و پایایی", "روش تحلیل داده‌ها"]], ["یافته‌ها", ["یافته‌های توصیفی", "یافته‌های استنباطی"]], ["بحث و نتیجه‌گیری", ["خلاصه‌ی یافته‌ها", "بحث", "محدودیت‌ها", "پیشنهادها"]]];
    ch.forEach(function (c, i) {
      x += p(c[0], { style: "Heading1" });
      c[1].forEach(function (s) { x += p(s, { style: "Heading2" }) + p("متن این بخش."); });
      if (i === 1) x += caption("جدول", "Table", "خلاصه‌ی پیشینه‌ی پژوهش") + table() + p("");
      if (i === 2) x += p("[تصویر مدل مفهومی]", { center: true }) + caption("شکل", "Figure", "مدل مفهومی پژوهش");
    });
    x += p("منابع", { style: "Heading0" }) + p("منابع را با شیوه‌ی ارجاع دانشگاه (مثلاً APA) بنویس.") + p("پیوست‌ها", { style: "Heading0" }) + p("پرسشنامه و خروجی‌های تکمیلی.");
    x += p("", { sect: sect(m, { footer: "rIdF", fmt: "decimal" }) });
    // انگلیسی: چکیده و صفحه‌ی عنوان
    var e = function (t, o) { o = o || {}; o.ltr = true; o.center = o.center !== false; return p(t, o); };
    x += e("Abstract", { bold: true, size: 16 }) + e("Write the English abstract here.", { center: false }) + e("Keywords: …, …, …", { center: false });
    x += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    x += e(en.uni || "University Name", { bold: true, size: 16 }) + e(en.fac || "") + e((d ? "A Dissertation" : "A Thesis") + " Submitted in Partial Fulfillment of the Requirements for the Degree of " + ({ "کارشناسی": "Bachelor of Science", "دکتری تخصصی": "Doctor of Philosophy" }[info.deg] || "Master of Science") + (en.major ? " in " + en.major : ""), { before: 480 }) +
      e(en.title || "Thesis Title", { bold: true, size: 18, before: 720 }) + e("By", { before: 720 }) + e(en.author || "Author Name", { bold: true }) + e("Supervisor", { before: 480 }) + e(en.sup || "Dr. …", { bold: true }) + e(en.date || "", { before: 960 });
    x += sect(m, { footer: "rIdE" });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="' + W + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + x + "</w:body></w:document>";
  };
  function style(id, name, o) {
    var f = o.font || "B Nazanin";
    return '<w:style w:type="paragraph" w:styleId="' + id + '"' + (id === "Normal" ? ' w:default="1"' : "") + '><w:name w:val="' + name + '"/>' + (id !== "Normal" ? '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>' : "") + "<w:qFormat/><w:pPr>" + (o.ppr || "") + "</w:pPr><w:rPr>" +
      (o.font ? '<w:rFonts w:cs="' + f + '"/>' : "") + (o.bold ? "<w:b/><w:bCs/>" : "") + (o.size ? '<w:sz w:val="' + (o.size - 1) * 2 + '"/><w:szCs w:val="' + o.size * 2 + '"/>' : "") + "</w:rPr></w:style>";
  }
  function styles() {
    var c = '<w:jc w:val="center"/>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="' + W + '"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/><w:sz w:val="24"/><w:szCs w:val="28"/><w:lang w:val="en-US" w:bidi="fa-IR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:bidi/><w:spacing w:line="360" w:lineRule="auto" w:after="60"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      style("Normal", "Normal", { ppr: '<w:jc w:val="both"/>' }) +
      style("Heading1", "heading 1", { font: "B Titr", size: 16, bold: true, ppr: '<w:keepNext/><w:pageBreakBefore/><w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="360"/>' + c + '<w:outlineLvl w:val="0"/>' }) +
      style("Heading2", "heading 2", { size: 15, bold: true, ppr: '<w:keepNext/><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr><w:spacing w:before="240"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/>' }) +
      style("Heading3", "heading 3", { size: 14, bold: true, ppr: '<w:keepNext/><w:numPr><w:ilvl w:val="2"/><w:numId w:val="1"/></w:numPr><w:spacing w:before="120"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/>' }) +
      // عنوان‌های بی‌شماره‌ای که در فهرست می‌آیند (منابع، پیوست)
      style("Heading0", "Unnumbered heading", { font: "B Titr", size: 16, bold: true, ppr: '<w:keepNext/><w:pageBreakBefore/><w:spacing w:after="360"/>' + c + '<w:outlineLvl w:val="0"/>' }) +
      style("FrontTitle", "Front title", { font: "B Titr", size: 16, bold: true, ppr: '<w:keepNext/><w:pageBreakBefore/><w:spacing w:after="360"/>' + c }) +
      style("Title", "Title", { font: "B Titr", size: 20, bold: true, ppr: c }) +
      style("Caption", "caption", { size: 12, bold: true, ppr: '<w:keepNext/>' + c }) +
      style("TableText", "Table text", { size: 12, ppr: '<w:spacing w:line="240" w:lineRule="auto" w:after="0"/>' + c }) +
      [1, 2, 3].map(function (n) { return style("TOC" + n, "toc " + n, { bold: n === 1, ppr: '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="8500"/></w:tabs><w:spacing w:after="0"/><w:ind w:left="' + (n - 1) * 340 + '"/>' }); }).join("") +
      style("TableofFigures", "table of figures", { ppr: '<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="8500"/></w:tabs><w:spacing w:after="0"/>' }) + "</w:styles>";
  }
  function numbering() {
    var lvl = function (i, text) { return '<w:lvl w:ilvl="' + i + '"><w:start w:val="1"/><w:numFmt w:val="decimal"/>' + (i ? "<w:isLgl/>" : "") + '<w:lvlText w:val="' + text + '"/><w:lvlJc w:val="left"/><w:pPr/></w:lvl>'; };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="' + W + '"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/>' + lvl(0, "فصل %1") + lvl(1, "%1-%2") + lvl(2, "%1-%2-%3") + '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  }
  function footer(withPage) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="' + W + '"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + (withPage ? field("PAGE", "۱") : "") + "</w:p></w:ftr>";
  }
  TD.fill = function (zip, info) {
    // بدون ورودی پوشه در فایل فشرده
    var put = function (n, t) { zip.file(n, t, { createFolders: false }); };
    var head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
    var part = function (n, t) { return '<Override PartName="/word/' + n + '.xml" ContentType="' + CT + t + '+xml"/>'; };
    put("[Content_Types].xml", head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + part("document", "document.main") + part("styles", "styles") + part("numbering", "numbering") + part("settings", "settings") + part("footer1", "footer") + part("footer2", "footer") + "</Types>");
    put("_rels/.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + 'officeDocument" Target="word/document.xml"/></Relationships>');
    put("word/_rels/document.xml.rels", head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + [["rId1", "styles", "styles"], ["rId2", "numbering", "numbering"], ["rId3", "settings", "settings"], ["rIdF", "footer", "footer1"], ["rIdE", "footer", "footer2"]].map(function (r) { return '<Relationship Id="' + r[0] + '" Type="' + REL + r[1] + '" Target="' + r[2] + '.xml"/>'; }).join("") + "</Relationships>");
    put("word/document.xml", TD.documentXml(info));
    put("word/styles.xml", styles());
    put("word/numbering.xml", numbering());
    put("word/settings.xml", head + '<w:settings xmlns:w="' + W + '"><w:updateFields w:val="true"/></w:settings>');
    put("word/footer1.xml", footer(true));
    put("word/footer2.xml", footer(false));
    return zip;
  };
})();
