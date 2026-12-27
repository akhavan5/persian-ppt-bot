/* هسته‌ی ابزارهای نمودار و جدول: خواندن CSV، روشنایی و طرح‌های سیاه‌وسفید، جدول سه‌خطی (Word، LaTeX، Markdown).
   روی PX (persian-core) و PT (pdf-core) سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var CH = (window.CH = {});

  /* ---------- داده ---------- */
  // CSV/TSV با نقل‌قول؛ جداکننده از سطر اول حدس زده می‌شود
  CH.parse = function (text, delim) {
    text = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    if (!delim) {
      var first = (text.split("\n").filter(function (l) { return l.trim(); })[0] || "").replace(/"[^"]*"/g, "");
      delim = ["\t", ";", ",", "،", "|"].filter(function (d) { return first.indexOf(d) >= 0; })[0] || ",";
    }
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell.trim()) { q = true; cell = ""; }
      else if (c === delim) { row.push(cell.trim()); cell = ""; }
      else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    row.push(cell.trim()); rows.push(row);
    rows = rows.filter(function (r) { return r.some(function (x) { return x !== ""; }); });
    var k = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    rows.forEach(function (r) { while (r.length < k) r.push(""); });
    return rows;
  };
  CH.num = function (s) {
    s = PX.en(String(s)).replace(/٫/g, ".").replace(/٬/g, "").replace(/−/g, "-").replace(/[\u200e\u200f%٪\s]/g, "");
    return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
  };
  CH.esc = function (s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };

  /* ---------- سیاه‌وسفید ---------- */
  function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  CH.hex = function (s) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s).trim()); if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1]; return "#" + h.toLowerCase();
  };
  // روشنایی ادراکی CIE L* (۰ سیاه، ۱۰۰ سفید)
  CH.lstar = function (hex) {
    var n = parseInt(hex.slice(1), 16), y = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return y <= 0.008856 ? 903.3 * y : 116 * Math.cbrt(y) - 16;
  };
  CH.gray = function (L) {
    var y = L > 8 ? Math.pow((L + 16) / 116, 3) : L / 903.3;
    var v = Math.round(255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055));
    var h = (v < 16 ? "0" : "") + v.toString(16); return "#" + h + h + h;
  };
  CH.grays = function (n) { var out = []; for (var i = 0; i < n; i++) out.push(CH.gray(n === 1 ? 40 : 20 + (72 * i) / (n - 1))); return out; };
  CH.COLORS = ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00", "#f0e442", "#444444"];
  CH.PATTERNS = ["ساده", "هاشور مورب", "نقطه‌چین", "خط افقی", "شطرنجی", "هاشور وارونه", "خط عمودی", "مشبک"];
  CH.DASHES = ["", "9 5", "2 4", "12 4 2 4", "5 3", "16 6", "2 2", "8 3 2 3 2 3"];
  // الگوی پرکننده‌ی شماره‌ی i روی رنگ زمینه
  CH.pattern = function (id, i, fill) {
    var k = i % CH.PATTERNS.length, ink = CH.lstar(fill) < 50 ? "#fff" : "#000", s = 'stroke="' + ink + '" stroke-width="1.6" fill="none"';
    var art = ["", '<path d="M-2 2L2 -2M0 10L10 0M8 12L12 8" ' + s + "/>", '<circle cx="5" cy="5" r="1.8" fill="' + ink + '"/>', '<path d="M0 5H10" ' + s + "/>",
      '<path d="M0 0H5V5H0ZM5 5H10V10H5Z" fill="' + ink + '" fill-opacity=".55"/>', '<path d="M-2 8L2 12M0 0L10 10M8 -2L12 2" ' + s + "/>", '<path d="M5 0V10" ' + s + "/>", '<path d="M0 5H10M5 0V10" ' + s + "/>"][k];
    return '<pattern id="' + id + '" patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill="' + fill + '"/>' + art + "</pattern>";
  };

  /* ---------- فایل ---------- */
  CH.save = function (name, blob) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  CH.png = function (name, svg, w, h, scale) {
    var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    return new Promise(function (res, rej) { img.onload = res; img.onerror = rej; img.src = url; })
      .then(function () { return new Promise(function (r) { setTimeout(r, 120); }); })
      .then(function () {
        var c = document.createElement("canvas"); c.width = w * scale; c.height = h * scale;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        return PT.canvasBlob(c, "image/png");
      })
      .then(function (b) { URL.revokeObjectURL(url); CH.save(name, b); PX.msg("تصویر PNG آماده شد ✓", "ok"); }, function () { URL.revokeObjectURL(url); PX.msg("ساخت PNG در این مرورگر ناموفق بود؛ SVG را دانلود کن.", "err"); });
  };

  /* ---------- جدول ---------- */
  var FA = /[\u0600-\u06FF]/;
  // o: {header, caption, note, fa, decimals}
  CH.table = function (rows, o) {
    var d = o.decimals === "" || o.decimals == null ? null : Number(o.decimals);
    var out = rows.map(function (r, i) {
      return r.map(function (c) {
        if (o.header && i === 0) return o.fa ? PX.fa(c) : c;
        var n = CH.num(c), pct = /[%٪]/.test(c);
        if (n !== null && d !== null) c = n.toFixed(d) + (pct ? "%" : "");
        if (o.fa && n !== null) c = PX.fa(c).replace(".", "٫").replace("-", "\u200e−").replace("%", "٪");
        return c;
      });
    });
    return { head: o.header ? out[0] || [] : null, rows: o.header ? out.slice(1) : out, caption: o.caption || "", note: o.note || "" };
  };
  CH.html = function (t, inline) {
    var st = function (s) { return inline ? ' style="' + s + '"' : ""; };
    var cell = function (tag, c, i, extra) { return "<" + tag + st("padding:4px 10px;text-align:" + (i ? "center" : "right") + ";" + (extra || "")) + ">" + CH.esc(c) + "</" + tag + ">"; };
    var n = t.rows.length;
    return (t.caption ? '<p class="cap" dir="auto"' + st("font-weight:bold") + ">" + CH.esc(t.caption) + "</p>" : "") + '<table dir="rtl"' + st("border-collapse:collapse;width:100%") + ">" +
      (t.head ? "<thead><tr>" + t.head.map(function (c, i) { return cell("th", c, i, "border-top:2px solid #000;border-bottom:1px solid #000"); }).join("") + "</tr></thead>" : "") + "<tbody>" +
      t.rows.map(function (r, k) { return "<tr>" + r.map(function (c, i) { return cell("td", c, i, (k === n - 1 ? "border-bottom:2px solid #000;" : "") + (!t.head && !k ? "border-top:2px solid #000" : "")); }).join("") + "</tr>"; }).join("") +
      "</tbody></table>" + (t.note ? '<p class="fnote" dir="auto">' + CH.esc(t.note) + "</p>" : "");
  };
  CH.latex = function (t, o) {
    var esc = function (s) { return String(s).replace(/\u200e/g, "").replace(/[\\{}$&#^_%~]/g, function (c) { return c === "\\" ? "\\textbackslash{}" : c === "^" ? "\\textasciicircum{}" : c === "~" ? "\\textasciitilde{}" : "\\" + c; }).replace(/−/g, "$-$").replace(/٪/g, "\\%").replace(/\n/g, " "); };
    var k = (t.head || t.rows[0] || []).length, grid = o && o.grid, spec = [];
    for (var i = 0; i < k; i++) spec.push(i ? "c" : "r");
    var line = function (r) { return "    " + r.map(esc).join(" & ") + " \\\\"; };
    var body = t.rows.map(line);
    if (grid) body = body.map(function (l) { return l + "\n    \\hline"; });
    return ["% " + (grid ? "\\usepackage{array}" : "\\usepackage{booktabs}") + " — برای متن فارسی: XeLaTeX و بسته‌ی xepersian (آخرین بسته)", "\\begin{table}[htbp]", "  \\centering", t.caption ? "  \\caption{" + esc(t.caption) + "}" : "",
      "  \\begin{tabular}{" + (grid ? "|" + spec.join("|") + "|" : spec.join("")) + "}", grid ? "    \\hline" : "    \\toprule",
      t.head ? line(t.head) + "\n    " + (grid ? "\\hline" : "\\midrule") : ""].concat(body, [grid ? "" : "    \\bottomrule", "  \\end{tabular}", t.note ? "  \\par\\smallskip{\\footnotesize " + esc(t.note) + "}" : "", "\\end{table}"]).filter(Boolean).join("\n");
  };
  CH.markdown = function (t) {
    var esc = function (s) { return String(s).replace(/\u200e/g, "").replace(/\|/g, "\\|").replace(/\n/g, "<br>"); };
    var k = (t.head || t.rows[0] || []).length, head = t.head || new Array(k).fill(" ");
    var line = function (r) { return "| " + r.map(esc).join(" | ") + " |"; };
    var sep = [];
    for (var i = 0; i < k; i++) sep.push(t.rows.length && t.rows.every(function (r) { return r[i] === "" || CH.num(r[i]) !== null; }) ? ":---:" : "---");
    return (t.caption ? "**" + t.caption + "**\n\n" : "") + [line(head), "| " + sep.join(" | ") + " |"].concat(t.rows.map(line)).join("\n") + (t.note ? "\n\n" + t.note : "");
  };
  function run(text, o) {
    var fa = FA.test(text), size = o.size || 22;
    return '<w:p><w:pPr>' + (o.keep ? "<w:keepNext/>" : "") + (o.rtl ? "<w:bidi/>" : "") + '<w:spacing w:after="' + (o.after || 0) + '"/>' + (o.center ? '<w:jc w:val="center"/>' : "") + "</w:pPr><w:r><w:rPr>" +
      '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + (o.bold ? "<w:b/><w:bCs/>" : "") + (fa ? "<w:rtl/>" : "") + '<w:sz w:val="' + size + '"/><w:szCs w:val="' + (size + 2) + '"/></w:rPr><w:t xml:space="preserve">' + CH.esc(text) + "</w:t></w:r></w:p>";
  }
  CH.documentXml = function (t, o) {
    var k = (t.head || t.rows[0] || []).length, width = 9638, w = Math.floor(width / k), grid = o && o.grid;
    var edge = function (s, on, sz) { return "<w:" + s + (on ? ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="000000"/>' : ' w:val="nil"/>'); };
    var borders = [["top", 12], ["left", 4], ["bottom", 12], ["right", 4], ["insideH", 4], ["insideV", 4]].map(function (b) { return edge(b[0], grid || b[0] === "top" || b[0] === "bottom", b[1]); }).join("");
    var row = function (r, header) {
      return "<w:tr>" + (header ? "<w:trPr><w:tblHeader/></w:trPr>" : "") + r.map(function (c, i) {
        return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (header ? "<w:tcBorders>" + edge("bottom", true, 6) + "</w:tcBorders>" : "") + "</w:tcPr>" + run(c, { rtl: true, center: i > 0, bold: header }) + "</w:tc>";
      }).join("") + "</w:tr>";
    };
    var cols = ""; for (var i = 0; i < k; i++) cols += '<w:gridCol w:w="' + w + '"/>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      (t.caption ? run(t.caption, { rtl: true, bold: true, size: 24, after: 120, keep: true }) : "") +
      '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + width + '" w:type="dxa"/><w:tblBorders>' + borders + "</w:tblBorders></w:tblPr><w:tblGrid>" + cols + "</w:tblGrid>" +
      (t.head ? row(t.head, true) : "") + t.rows.map(function (r) { return row(r, false); }).join("") + "</w:tbl>" + run(t.note || "", { rtl: true, size: 20 }) +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
  };
  CH.docx = function (name, t, o) {
    return PT.zip().then(function (Z) {
      var z = new Z();
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file("word/document.xml", CH.documentXml(t, o));
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { CH.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };
  CH.copyHtml = function (html, text) {
    if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })])
      .then(function () { PX.msg("جدول کپی شد ✓", "ok"); }, function () { PX.copy(text); });
    else PX.copy(text);
  };
})();
