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
  CH.raster = function (svg, w, h, scale) {
    var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    return new Promise(function (res, rej) { img.onload = res; img.onerror = rej; img.src = url; })
      .then(function () { return new Promise(function (r) { setTimeout(r, 120); }); })
      .then(function () {
        var c = document.createElement("canvas"); c.width = w * scale; c.height = h * scale;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        return PT.canvasBlob(c, "image/png");
      });
  };
  CH.png = function (name, svg, w, h, scale) {
    return CH.raster(svg, w, h, scale).then(function (b) { CH.save(name, b); PX.msg("تصویر PNG آماده شد ✓", "ok"); }, function () { PX.msg("ساخت PNG در این مرورگر ناموفق بود؛ SVG را دانلود کن.", "err"); });
  };

  /* ---------- خواندن Excel و CSV ---------- */
  CH.decode = function (buf) {
    // خروجی قدیمی اکسل فارسی گاهی windows-1256 است
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { return new TextDecoder("windows-1256").decode(buf); }
  };
  // فقط برگه‌ی اول؛ تاریخ‌ها به‌صورت عدد داخلی Excel می‌آیند
  CH.xlsxRows = function (buf) {
    var zip, docs = {};
    var tags = function (e, n) { return Array.prototype.slice.call(e.getElementsByTagNameNS("*", n)); };
    var xml = function (n) { var f = zip.file(n); return f ? f.async("string").then(function (s) { return new DOMParser().parseFromString(s, "application/xml"); }) : Promise.resolve(null); };
    return PT.zip().then(function (Z) { return Z.loadAsync(buf); }).then(function (z) {
      zip = z;
      return Promise.all(["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml"].map(xml));
    }).then(function (d) {
      docs = d;
      var path = "";
      if (d[0] && d[1] && tags(d[0], "sheet")[0]) {
        var rid = tags(d[0], "sheet")[0].getAttribute("r:id");
        tags(d[1], "Relationship").forEach(function (r) { if (r.getAttribute("Id") === rid) path = r.getAttribute("Target").replace(/^\/?(xl\/)?/, "xl/"); });
      }
      return xml(path || "xl/worksheets/sheet1.xml");
    }).then(function (sheet) {
      if (!sheet) throw new Error("برگه‌ای در فایل Excel پیدا نشد.");
      var strings = docs[2] ? tags(docs[2], "si").map(function (si) { return tags(si, "t").filter(function (t) { return t.parentNode.localName !== "rPh"; }).map(function (t) { return t.textContent; }).join(""); }) : [];
      return tags(sheet, "row").map(function (r) {
        var out = [];
        tags(r, "c").forEach(function (c) {
          var ref = (c.getAttribute("r") || "").replace(/\d+/g, ""), col = 0;
          for (var i = 0; i < ref.length; i++) col = col * 26 + ref.charCodeAt(i) - 64;
          var t = c.getAttribute("t"), v = tags(c, "v")[0], text = t === "inlineStr" ? tags(c, "t").map(function (x) { return x.textContent; }).join("") : v ? v.textContent : "";
          if (t === "s") text = strings[+text] || "";
          // خطای ممیز شناور Excel (مثل 3.1000000000000001)
          else if (!t && /\.\d{12,}/.test(text)) text = String(+(+text).toPrecision(12));
          out[col ? col - 1 : out.length] = text;
        });
        for (var k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = "";
        return out;
      });
    });
  };
  CH.fileRows = function (f) {
    if (f.size > 5e6) return Promise.reject(new Error("فایل بزرگ‌تر از ۵ مگابایت است."));
    if (/\.xls$/i.test(f.name)) return Promise.reject(new Error("فایل .xls قدیمی است؛ در Excel آن را با پسوند .xlsx ذخیره کن."));
    return PT.readBuf(f).then(function (buf) { return /\.xlsx$/i.test(f.name) ? CH.xlsxRows(buf) : CH.parse(CH.decode(buf)); });
  };
  var META = /^(timestamp|date|time|id|row|ردیف|شناسه|تاریخ|زمان|مهر زمانی|تاریخ و زمان|زمان ثبت|تاریخ ثبت)$/i;
  // تعیین پیش‌فرض ستون‌ها: kind = all | numeric | category
  CH.pick = function (names, data, kind) {
    var out = names.map(function (n, j) {
      var v = data.map(function (r) { return r[j]; }).filter(Boolean);
      if (!v.length || META.test(n) || v.every(function (x) { var k = CH.num(x); return k > 30000 && k < 60000 && k % 1; })) return false;
      if (kind === "numeric") return v.every(function (x) { return CH.num(x) !== null; });
      if (kind === "category") { var u = new Set(v).size; return u <= 12 && (u < v.length || v.length < 5); }
      return true;
    });
    return out.some(Boolean) ? out : names.map(function () { return true; });
  };
  // کادر انتخاب ستون: فایل ← متن جداشده با تب در textarea
  CH.filePicker = function (input, kind, after) {
    var target = PX.$(input.getAttribute("data-into")), box = PX.el("div", { "class": "colpick" }), state = null;
    input.parentNode.appendChild(box);
    var cell = function (s) { s = String(s == null ? "" : s).replace(/[\t\r\n]+/g, " ").trim(); return /[,;،|"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    function apply() {
      var cols = state.checks.map(function (c, j) { return c.checked ? j : -1; }).filter(function (j) { return j >= 0; });
      target.value = [state.names].concat(state.data).map(function (r) { return cols.map(function (j) { return cell(r[j]); }).join("\t"); }).join("\n");
      PX.fire(target);
      if (after) after();
    }
    function defaults() { var d = CH.pick(state.names, state.data, typeof kind === "function" ? kind() : kind); state.checks.forEach(function (c, j) { c.checked = d[j]; }); apply(); }
    input.addEventListener("change", function () {
      var f = input.files[0]; if (!f) return;
      box.textContent = ""; state = null;
      CH.fileRows(f).then(function (rows) {
        rows = rows.map(function (r) { return r.map(function (c) { return String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
        if (rows.length < 2) throw new Error("فایل باید سطر عنوان و دست‌کم یک سطر داده داشته باشد.");
        var k = Math.min(200, rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0));
        var names = [], data = rows.slice(1);
        for (var j = 0; j < k; j++) names.push(rows[0][j] || "ستون " + PX.fa(j + 1));
        state = { names: names, data: data, checks: names.map(function () { var c = PX.el("input", { type: "checkbox" }); c.addEventListener("change", apply); return c; }) };
        box.appendChild(PX.el("p", { "class": "muted", text: PX.fa(data.length) + " سطر خوانده شد. ستون‌های لازم را انتخاب کن:" }));
        box.appendChild(PX.el("div", { "class": "cols" }, names.map(function (n, j) { return PX.el("label", {}, [state.checks[j], PX.el("span", { text: n, dir: "auto" })]); })));
        PX.msg(""); defaults();
      }).catch(function (e) { PX.msg(/zip|central directory/i.test(e.message) ? "این فایل Excel سالم نیست." : e.message, "err"); }).then(function () { input.value = ""; });
    });
    return { reset: function () { if (state) defaults(); }, clear: function () { state = null; box.textContent = ""; } };
  };

  /* ---------- جدول ---------- */
  var FA = /[\u0600-\u06FF]/;
  // o: {header, caption, note, fa, decimals}
  CH.table = function (rows, o) {
    var d = o.decimals === "" || o.decimals == null ? null : Number(o.decimals);
    // ستونی که همه‌ی عددهایش صحیح است (مثل فراوانی) اعشار نمی‌گیرد
    var whole = (rows[0] || []).map(function (_, j) { return rows.slice(o.header ? 1 : 0).every(function (r) { var n = CH.num(r[j]); return n === null || (n % 1 === 0 && r[j].indexOf(".") < 0 && r[j].indexOf("٫") < 0); }); });
    var isP = (rows[0] || []).map(function (h) { return !!(o.header && o.pfix && /^(p|sig\.?( \(2-tailed\))?|p[\s-]*(value)?|مقدار p|سطح معناداری|معناداری|سطح معنی‌?داری|معنی‌?داری)$/i.test(String(h).trim())); });
    var out = rows.map(function (r, i) {
      return r.map(function (c, j) {
        if (o.header && i === 0) return o.fa ? PX.fa(c) : c;
        var n = CH.num(c), pct = /[%٪]/.test(c);
        if (isP[j] && n !== null && n >= 0 && n <= 1) {
          var p = n < 0.001 ? "0.001" : n.toFixed(3);
          if (o.fa) p = PX.fa(p).replace(".", "٫");
          return n < 0.001 ? "\u200e<" + p : p;
        }
        if (n !== null && d !== null && !whole[j]) c = n.toFixed(d) + (pct ? "%" : "");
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
  CH.tableXml = function (t, o) {
    var k = (t.head || t.rows[0] || []).length, width = 9638, w = Math.floor(width / k), grid = o && o.grid;
    var edge = function (s, on, sz) { return "<w:" + s + (on ? ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="000000"/>' : ' w:val="nil"/>'); };
    var borders = [["top", 12], ["left", 4], ["bottom", 12], ["right", 4], ["insideH", 4], ["insideV", 4]].map(function (b) { return edge(b[0], grid || b[0] === "top" || b[0] === "bottom", b[1]); }).join("");
    var row = function (r, header) {
      return "<w:tr>" + (header ? "<w:trPr><w:tblHeader/></w:trPr>" : "") + r.map(function (c, i) {
        return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (header ? "<w:tcBorders>" + edge("bottom", true, 6) + "</w:tcBorders>" : "") + "</w:tcPr>" + run(c, { rtl: true, center: i > 0, bold: header }) + "</w:tc>";
      }).join("") + "</w:tr>";
    };
    var cols = ""; for (var i = 0; i < k; i++) cols += '<w:gridCol w:w="' + w + '"/>';
    return (t.caption ? run(t.caption, { rtl: true, bold: true, size: 24, after: 120, keep: true }) : "") +
      '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + width + '" w:type="dxa"/><w:tblBorders>' + borders + "</w:tblBorders></w:tblPr><w:tblGrid>" + cols + "</w:tblGrid>" +
      (t.head ? row(t.head, true) : "") + t.rows.map(function (r) { return row(r, false); }).join("") + "</w:tbl>" + run(t.note || "", { rtl: true, size: 20 });
  };
  // شکل: عنوان زیر آن می‌آید (رسم رایج پایان‌نامه)
  function figureXml(f, i) {
    var cx = 5760000, cy = Math.round(cx * f.h / f.w);
    if (cy > 7560000) { cx = Math.round(cx * 7560000 / cy); cy = 7560000; }
    return '<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + (i + 1) + '" name="figure' + (i + 1) + '" descr="' + CH.esc(f.caption || "") + '"/>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="figure' + (i + 1) + '.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="img' + (i + 1) + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>' +
      (f.caption ? run(f.caption, { rtl: true, bold: true, center: true, size: 22, after: 240 }) : "");
  }
  // blocks: {table} | {p} | {figure: {png, w, h, caption}}
  CH.blocksXml = function (blocks, o) {
    var n = 0;
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>' +
      blocks.map(function (b) { return b.table ? CH.tableXml(b.table, o) : b.figure ? figureXml(b.figure, n++) : run(b.p, { rtl: true, size: 24, after: 160 }); }).join("") +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
  };
  CH.documentXml = function (t, o) { return CH.blocksXml([{ table: t }], o); };
  CH.docxBlocks = function (name, blocks, o) {
    return PT.zip().then(function (Z) {
      var z = new Z(), figs = blocks.filter(function (b) { return b.figure; });
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', { createFolders: false });
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>', { createFolders: false });
      z.file("word/document.xml", CH.blocksXml(blocks, o), { createFolders: false });
      if (figs.length) {
        z.file("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + figs.map(function (_, i) { return '<Relationship Id="img' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image' + (i + 1) + '.png"/>'; }).join("") + "</Relationships>", { createFolders: false });
        figs.forEach(function (b, i) { z.file("word/media/image" + (i + 1) + ".png", b.figure.png, { createFolders: false }); });
      }
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { CH.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };
  CH.docx = function (name, t, o) { return CH.docxBlocks(name, [{ table: t }], o); };
  CH.copyHtml = function (html, text) {
    if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })])
      .then(function () { PX.msg("جدول کپی شد ✓", "ok"); }, function () { PX.copy(text); });
    else PX.copy(text);
  };
})();
