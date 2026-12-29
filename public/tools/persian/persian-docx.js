/* کار با فایل Word برای ابزارهای متن فارسی: خواندن متن، جایگزینی با حفظ قالب، و ساخت Word از Markdown.
   به PT.zip و PT.readBuf (pdf-core) تکیه می‌کند؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var PD = (window.PD = {});
  var W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  var MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  var all = function (e, n) { return Array.from(e.getElementsByTagNameNS(W, n)); };
  function parse(s) {
    var d = new DOMParser().parseFromString(s, "application/xml");
    if (d.getElementsByTagName("parsererror").length) throw new Error("ساختار داخلی فایل خراب است.");
    return d;
  }
  PD.open = async function (file) {
    var Z = await PT.zip(), zip;
    try { zip = await Z.loadAsync(await PT.readBuf(file)); } catch (e) { throw new Error("این فایل DOCX معتبر نیست (فایل .doc قدیمی و رمزدار پشتیبانی نمی‌شود)."); }
    if (!zip.file("word/document.xml")) throw new Error("این فایل سند Word نیست.");
    return zip;
  };
  // تکه‌های متنِ خود پاراگراف (نه پاراگراف‌های تودرتوی کادر متن)
  function own(p) {
    return all(p, "t").filter(function (t) { var a = t.parentNode; while (a && a.localName !== "p") a = a.parentNode; return a === p; });
  }
  PD.text = async function (file) {
    var zip = await PD.open(file), d = parse(await zip.file("word/document.xml").async("string"));
    return all(d, "p").map(function (p) { return own(p).map(function (t) { return t.textContent; }).join(""); }).join("\n");
  };
  // edits: [{from, to, text}] به ترتیب صعودی؛ متن تازه در تکه‌ی آغازین می‌نشیند و قالب همان تکه را می‌گیرد
  function splice(ts, edits) {
    var texts = ts.map(function (t) { return t.textContent; });
    for (var k = edits.length - 1; k >= 0; k--) {
      var e = edits[k], pos = 0, placed = false;
      for (var i = 0; i < ts.length; i++) {
        var len = texts[i].length, a = Math.max(e.from - pos, 0), b = Math.min(e.to - pos, len);
        var here = !placed && e.from >= pos && (e.from < pos + len || (i === ts.length - 1 && e.from === pos + len));
        if (a < b || here) {
          var cur = ts[i].textContent;
          ts[i].textContent = cur.slice(0, a) + (here ? e.text : "") + cur.slice(Math.max(a, b));
          ts[i].setAttribute("xml:space", "preserve");
          if (here) placed = true;
        }
        pos += len;
      }
    }
  }
  // rules: [{re (با پرچم g), rep, groups: آیا $1 تفسیر شود}]
  PD.replace = async function (file, rules) {
    var zip = await PD.open(file), total = 0;
    var names = Object.keys(zip.files).filter(function (n) { return /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n); });
    for (var i = 0; i < names.length; i++) {
      var d = parse(await zip.file(names[i]).async("string")), changed = false;
      all(d, "p").forEach(function (p) {
        var ts = own(p); if (!ts.length) return;
        rules.forEach(function (r) {
          var full = ts.map(function (t) { return t.textContent; }).join(""), edits = [], m;
          r.re.lastIndex = 0;
          while ((m = r.re.exec(full))) {
            if (!m[0]) { r.re.lastIndex++; continue; }
            var text = r.groups ? r.rep.replace(/\$(\$|&|\d{1,2})/g, function (x, g) { return g === "$" ? "$" : g === "&" ? m[0] : m[+g] === undefined ? (+g < m.length ? "" : x) : m[+g]; }) : r.rep;
            edits.push({ from: m.index, to: m.index + m[0].length, text: text.replace(/[\r\n]+/g, " ") });
          }
          if (edits.length) { splice(ts, edits); total += edits.length; changed = true; }
        });
      });
      if (changed) zip.file(names[i], new XMLSerializer().serializeToString(d));
    }
    return { n: total, blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: MIME }) };
  };

  /* ---------- Markdown ← ساختار ← Word / HTML ---------- */
  var FA = /[\u0600-\u06FF]/;
  var esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  // تکه‌های درون‌خطی: [{t, b, i, code}]
  PD.inline = function (s) {
    var out = [], re = /(`+)([\s\S]+?)\1|\*\*\*([\s\S]+?)\*\*\*|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*(?=[^\s*])([^*\n]*?[^\s*])\*|!?\[([^\]]*)\]\(([^)\s]*)[^)]*\)/, m;
    function walk(str, f) {
      while (str && (m = re.exec(str))) {
        var x = m, rest = str.slice(x.index + x[0].length);
        if (x.index) push(str.slice(0, x.index), f);
        if (x[1]) push(x[2], { b: f.b, i: f.i, code: true });
        else if (x[3] !== undefined) walk(x[3], { b: true, i: true });
        else if (x[4] !== undefined || x[5] !== undefined) walk(x[4] !== undefined ? x[4] : x[5], { b: true, i: f.i });
        else if (x[6] !== undefined) walk(x[6], { b: f.b, i: true });
        else walk(x[7] && x[8] && x[7] !== x[8] ? x[7] + " (" + x[8] + ")" : x[7] || x[8], f);
        str = rest;
      }
      if (str) push(str, f);
    }
    function push(t, f) { out.push({ t: t.replace(/<br\s*\/?>/gi, " ").replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, "$1"), b: !!f.b, i: !!f.i, code: !!f.code }); }
    walk(String(s), {});
    return out;
  };
  // بلوک‌ها: {h, runs} | {p, runs} | {li, ordered, level, start} | {table: rows} | {code} | {quote}
  PD.blocks = function (md) {
    var lines = String(md).replace(/\r\n?/g, "\n").split("\n"), out = [], para = [], i, m;
    function flush() { if (para.length) out.push({ type: "p", runs: PD.inline(para.join(" ")) }); para = []; }
    var sep = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
    var cells = function (l) { return l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(function (c) { return PD.inline(c.trim()); }); };
    for (i = 0; i < lines.length; i++) {
      var l = lines[i];
      if ((m = l.match(/^\s*(`{3,}|~{3,})/))) {
        flush(); var code = [];
        for (i++; i < lines.length && lines[i].trim().indexOf(m[1]) !== 0; i++) code.push(lines[i]);
        out.push({ type: "code", lines: code });
      } else if (l.indexOf("|") >= 0 && i + 1 < lines.length && lines[i + 1].indexOf("|") >= 0 && sep.test(lines[i + 1])) {
        flush(); var rows = [cells(l)];
        for (i += 2; i < lines.length && lines[i].indexOf("|") >= 0 && lines[i].trim(); i++) rows.push(cells(lines[i]));
        i--; out.push({ type: "table", rows: rows });
      } else if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)(\s+#+)?\s*$/))) { flush(); out.push({ type: "h", level: Math.min(3, m[1].length), runs: PD.inline(m[2]) }); }
      else if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l)) flush();
      else if ((m = l.match(/^(\s*)(?:([-*+•])|([0-9۰-۹]{1,3})[.)])\s+(.*)$/))) {
        flush(); var num = m[3] ? Number(m[3].replace(/[۰-۹]/g, function (c) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(c); })) : 0;
        out.push({ type: "li", ordered: !!m[3], start: num, level: Math.min(2, Math.floor(m[1].replace(/\t/g, "  ").length / 2)), runs: PD.inline(m[4].replace(/^\[( |x|X)\]\s+/, function (x, c) { return c === " " ? "☐ " : "☑ "; })) });
      } else if ((m = l.match(/^\s*>\s?(.*)$/))) { flush(); out.push({ type: "quote", runs: PD.inline(m[1].replace(/^(>\s?)+/, "")) }); }
      else if (!l.trim()) flush();
      else para.push(l.trim());
    }
    flush();
    return out;
  };
  var rtlOf = function (runs) { var t = runs.map(function (r) { return r.t; }).join(""); return !t.trim() || FA.test(t); };
  function xRun(r, size, font) {
    var fa = FA.test(r.t);
    return '<w:r><w:rPr><w:rFonts w:ascii="' + (r.code ? "Consolas" : "Times New Roman") + '" w:hAnsi="' + (r.code ? "Consolas" : "Times New Roman") + '" w:cs="' + font + '"/>' + (r.b ? "<w:b/><w:bCs/>" : "") + (r.i ? "<w:i/><w:iCs/>" : "") +
      '<w:sz w:val="' + size + '"/><w:szCs w:val="' + (size + 2) + '"/>' + (fa ? "<w:rtl/>" : "") + '</w:rPr><w:t xml:space="preserve">' + esc(r.t) + "</w:t></w:r>";
  }
  PD.documentXml = function (blocks, font) {
    var lists = [], current = null;
    var para = function (runs, o) {
      var rtl = o.rtl === undefined ? rtlOf(runs) : o.rtl;
      return "<w:p><w:pPr>" + (o.style ? '<w:pStyle w:val="' + o.style + '"/>' : "") + (o.num ? '<w:numPr><w:ilvl w:val="' + o.level + '"/><w:numId w:val="' + o.num + '"/></w:numPr>' : "") + (rtl ? "<w:bidi/>" : "") +
        '<w:spacing w:after="' + (o.after == null ? 120 : o.after) + '"/>' + (o.indent ? '<w:ind w:start="567" w:end="567"/>' : "") + (o.center ? '<w:jc w:val="center"/>' : "") + "</w:pPr>" + runs.map(function (r) { return xRun(r, o.size || 24, font); }).join("") + "</w:p>";
    };
    var body = blocks.map(function (b) {
      if (b.type !== "li") current = null;
      if (b.type === "h") return para(b.runs.map(function (r) { return { t: r.t, b: true, i: r.i }; }), { style: "Heading" + b.level, size: [32, 28, 26][b.level - 1] });
      if (b.type === "li") {
        // هر فهرست شماره‌دار تازه از شماره‌ی خودش شروع می‌شود
        var id = 1;
        if (b.ordered) { if (current === null || (b.level === 0 && b.start === 1 && current.used)) { current = { id: lists.length + 2, start: b.start || 1, used: false }; lists.push(current); } current.used = true; id = current.id; }
        return para(b.runs, { num: id, level: b.level, after: 40 });
      }
      if (b.type === "quote") return para(b.runs, { indent: true });
      if (b.type === "code") return b.lines.map(function (l) { return para([{ t: l, code: true }], { rtl: false, after: 0, size: 20 }); }).join("") + "<w:p/>";
      if (b.type === "table") {
        var k = b.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0), w = Math.floor(9638 / k), rtl = rtlOf([].concat.apply([], b.rows[0]));
        var edges = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) { return "<w:" + s + ' w:val="single" w:sz="4" w:space="0" w:color="808080"/>'; }).join("");
        return "<w:tbl><w:tblPr>" + (rtl ? "<w:bidiVisual/>" : "") + '<w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>' + edges + "</w:tblBorders></w:tblPr><w:tblGrid>" + new Array(k + 1).join('<w:gridCol w:w="' + w + '"/>') + "</w:tblGrid>" +
          b.rows.map(function (r, i) {
            var out = "<w:tr>" + (i ? "" : "<w:trPr><w:tblHeader/></w:trPr>");
            for (var j = 0; j < k; j++) out += '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (i ? "" : '<w:shd w:val="clear" w:color="auto" w:fill="E7EEF8"/>') + "</w:tcPr>" + para((r[j] || []).map(function (x) { return { t: x.t, b: x.b || !i, i: x.i, code: x.code }; }), { rtl: rtl, after: 0, size: 22 }) + "</w:tc>";
            return out + "</w:tr>";
          }).join("") + "</w:tbl><w:p/>";
      }
      return para(b.runs, {});
    }).join("");
    return {
      lists: lists,
      xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="' + W + '"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>',
    };
  };
  function numberingXml(lists) {
    var level = function (i, fmt, text) { return '<w:lvl w:ilvl="' + i + '"><w:start w:val="1"/><w:numFmt w:val="' + fmt + '"/><w:lvlText w:val="' + text + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:start="' + (720 * (i + 1)) + '" w:hanging="360"/></w:pPr></w:lvl>'; };
    var abs = function (id, fmt) { return '<w:abstractNum w:abstractNumId="' + id + '">' + [0, 1, 2].map(function (i) { return fmt === "bullet" ? level(i, "bullet", ["•", "◦", "▪"][i]) : level(i, "decimal", "%" + (i + 1) + "."); }).join("") + "</w:abstractNum>"; };
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="' + W + '">' + abs(0, "bullet") + abs(1, "decimal") + '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' +
      lists.map(function (l) { return '<w:num w:numId="' + l.id + '"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="' + l.start + '"/></w:lvlOverride></w:num>'; }).join("") + "</w:numbering>";
  }
  PD.markdownDocx = function (md, font) { return PD.blocksDocx(PD.blocks(md), font); };
  PD.blocksDocx = async function (blocks, font) {
    var Z = await PT.zip(), z = new Z(), doc = PD.documentXml(blocks, font), o = { createFolders: false };
    var T = "application/vnd.openxmlformats-officedocument.wordprocessingml.";
    var R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
    var rels = function (list) { return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(function (x, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + x[0] + '" Target="' + x[1] + '"/>'; }).join("") + "</Relationships>"; };
    z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      [["document", "document.main"], ["styles", "styles"], ["numbering", "numbering"]].map(function (p) { return '<Override PartName="/word/' + p[0] + '.xml" ContentType="' + T + p[1] + '+xml"/>'; }).join("") + "</Types>", o);
    z.file("_rels/.rels", rels([["officeDocument", "word/document.xml"]]), o);
    z.file("word/_rels/document.xml.rels", rels([["styles", "styles.xml"], ["numbering", "numbering.xml"]]), o);
    z.file("word/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="' + W + '"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' + [1, 2, 3].map(function (n) { return '<w:style w:type="paragraph" w:styleId="Heading' + n + '"><w:name w:val="heading ' + n + '"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="' + (n - 1) + '"/></w:pPr></w:style>'; }).join("") + "</w:styles>", o);
    z.file("word/numbering.xml", numberingXml(doc.lists), o);
    z.file("word/document.xml", doc.xml, o);
    return z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: MIME });
  };
  // برای چسباندن مستقیم در Word و ایمیل
  PD.html = function (md) {
    var run = function (runs) { return runs.map(function (r) { var t = esc(r.t); if (r.code) t = "<code>" + t + "</code>"; if (r.b) t = "<b>" + t + "</b>"; if (r.i) t = "<i>" + t + "</i>"; return t; }).join(""); };
    var dir = function (runs) { return ' dir="' + (rtlOf(runs) ? "rtl" : "ltr") + '"'; };
    var out = "", stack = [];
    function close(n) { while (stack.length > n) out += "</li></" + stack.pop() + ">"; }
    PD.blocks(md).forEach(function (b) {
      if (b.type === "li") {
        var tag = b.ordered ? "ol" : "ul", depth = Math.min(b.level + 1, stack.length + 1);
        close(depth);
        if (stack.length === depth && stack[depth - 1] !== tag) close(depth - 1);
        if (stack.length === depth) out += "</li><li" + dir(b.runs) + ">" + run(b.runs);
        else { out += "<" + tag + dir(b.runs) + (b.ordered && b.start > 1 ? ' start="' + b.start + '"' : "") + "><li" + dir(b.runs) + ">" + run(b.runs); stack.push(tag); }
        return;
      }
      close(0);
      if (b.type === "h") out += "<h" + b.level + dir(b.runs) + ">" + run(b.runs) + "</h" + b.level + ">";
      else if (b.type === "quote") out += "<blockquote" + dir(b.runs) + ">" + run(b.runs) + "</blockquote>";
      else if (b.type === "code") out += '<pre dir="ltr">' + esc(b.lines.join("\n")) + "</pre>";
      else if (b.type === "table") out += '<table border="1" style="border-collapse:collapse"' + dir([].concat.apply([], b.rows[0])) + ">" + b.rows.map(function (r, i) { var c = i ? "td" : "th"; return "<tr>" + r.map(function (x) { return "<" + c + ">" + run(x) + "</" + c + ">"; }).join("") + "</tr>"; }).join("") + "</table>";
      else out += "<p" + dir(b.runs) + ">" + run(b.runs) + "</p>";
    });
    close(0);
    return out;
  };
  PD.save = function (name, blob) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
})();
