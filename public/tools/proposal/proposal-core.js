/* هسته‌ی مشترک ابزارهای پروپوزال: ساخت Word (.docx) راست‌به‌چپ، ویرایشگر ردیف‌ها و دانلود.
   روی PX (persian-core)، PT (pdf-core) و TX (thesis-core) سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var PR = (window.PR = {});

  /* ---------- Word ---------- */
  function xml(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function para(text, o) {
    o = o || {};
    var size = o.size || 26, b = o.bold ? "<w:b/><w:bCs/>" : "";
    return '<w:p><w:pPr>' + (o.style ? '<w:pStyle w:val="' + o.style + '"/>' : "") + (o.keep ? "<w:keepNext/>" : "") + '<w:bidi/><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 100 : o.after) + '"/><w:jc w:val="' + (o.align || "both") + '"/></w:pPr>' +
      '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + b + '<w:rtl/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/><w:lang w:bidi="fa-IR"/></w:rPr><w:t xml:space="preserve">' + xml(text) + "</w:t></w:r></w:p>";
  }
  // widths: نسبت پهنای ستون‌ها؛ خانه می‌تواند {t, fill} باشد (رنگ زمینه، مثلاً برای گانت)
  function table(head, rows, width, widths, size) {
    var sum = (widths || []).reduce(function (x, y) { return x + y; }, 0);
    var ws = head.map(function (_, i) { return Math.floor(widths ? width * widths[i] / sum : width / head.length); });
    function cell(t, h, i) {
      var fill = h ? "DCE6F5" : "";
      if (t && typeof t === "object") { fill = t.fill || fill; t = t.t || ""; }
      return '<w:tc><w:tcPr><w:tcW w:w="' + ws[i] + '" w:type="dxa"/>' + (fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>' : "") + "</w:tcPr>" +
        String(t).split("\n").map(function (l) { return para(l, { size: size || 22, bold: h, align: h ? "center" : "left", after: 0 }); }).join("") + "</w:tc>";
    }
    var border = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) { return "<w:" + s + ' w:val="single" w:sz="4" w:space="0" w:color="808080"/>'; }).join("");
    return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + width + '" w:type="dxa"/><w:tblBorders>' + border + "</w:tblBorders>" + (widths ? '<w:tblLayout w:type="fixed"/>' : "") + "</w:tblPr><w:tblGrid>" +
      ws.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + "</w:tblGrid>" +
      "<w:tr><w:trPr><w:tblHeader/></w:trPr>" + head.map(function (h, i) { return cell(h, true, i); }).join("") + "</w:tr>" +
      rows.map(function (r) { return "<w:tr>" + r.map(function (c, i) { return cell(c, false, i); }).join("") + "</w:tr>"; }).join("") + "</w:tbl>" + para("", { after: 0 });
  }
  // blocks: {title}|{h}|{p}|{table:{head,rows}}
  PR.documentXml = function (blocks, landscape) {
    var W = landscape ? 16838 : 11906, H = landscape ? 11906 : 16838, inner = W - 2268;
    var body = blocks.map(function (b) {
      if (b.title != null) return para(b.title, { size: 32, bold: true, align: "center", after: 240, style: "Title" });
      if (b.h != null) return para(b.h, { size: 28, bold: true, align: "left", before: 200, keep: true, style: "Heading1" });
      if (b.table) return table(b.table.head, b.table.rows, inner, b.table.widths, b.table.size);
      return String(b.p).split("\n").map(function (l) { return para(l); }).join("");
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="' + W + '" w:h="' + H + '"' + (landscape ? ' w:orient="landscape"' : "") + '/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>';
  };
  PR.save = function (name, blob) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  PR.docx = function (name, blocks, landscape) {
    return PT.zip().then(function (Z) {
      var z = new Z();
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
      // سبک سرتیتر تا فهرست خودکار و پیمایش Word کار کند
      var style = function (id, name, extra) { return '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/><w:qFormat/>' + extra + "</w:style>"; };
      z.file("word/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' + style("Heading1", "heading 1", '<w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr>') + style("Title", "Title", "") + "</w:styles>", { createFolders: false });
      z.file("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>', { createFolders: false });
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file("word/document.xml", PR.documentXml(blocks, landscape));
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { PR.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };

  /* ---------- گانت به‌صورت جدول قابل‌ویرایش Word ---------- */
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  // tasks: [{name,start,len}] ؛ o: {month: ۰..۱۱ یا -1, year, color}
  PR.ganttTable = function (tasks, o) {
    var list = tasks.filter(function (t) { return t.name && t.len > 0 && t.start >= 1; });
    if (!list.length) return null;
    var total = Math.min(36, Math.ceil(list.reduce(function (a, t) { return Math.max(a, t.start - 1 + t.len); }, 0)));
    var fill = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color.slice(1).toUpperCase() : "2563EB", head = ["فعالیت"], widths = [total > 14 ? 5 : 3.5];
    for (var i = 0; i < total; i++) {
      var m = o.month + i;
      head.push(o.month >= 0 && total <= 14 ? MONTHS[m % 12] + "\n" + PX.fa(o.year + Math.floor(m / 12)) : PX.fa(i + 1));
      widths.push(1);
    }
    return { head: head, widths: widths, size: total > 9 ? 16 : 20, rows: list.map(function (t) {
      var row = [t.name];
      // ماهی که بخشی از آن کار انجام می‌شود پر می‌شود
      for (var i = 0; i < total; i++) row.push(i + 1 > t.start - 1 && i < t.start - 1 + t.len ? { fill: fill } : "");
      return row;
    }) };
  };

  /* ---------- SVG با قلم جاسازی‌شده ← فایل PNG ---------- */
  var fontCss = null;
  PR.font = function () {
    if (fontCss) return Promise.resolve(fontCss);
    return Promise.all(["Regular", "Bold"].map(function (n) {
      return fetch("/fonts/Vazirmatn-" + n + ".woff2").then(function (r) { if (!r.ok) throw new Error("فونت بارگذاری نشد."); return r.blob(); }).then(function (b) {
        return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(b); });
      }).then(function (u) { return "@font-face{font-family:GV;font-weight:" + (n === "Bold" ? 700 : 400) + ";src:url(" + u + ") format('woff2')}"; });
    })).then(function (a) { return (fontCss = a.join("")); });
  };
  PR.svgPng = function (svg) {
    return new Promise(function (ok, no) {
      var img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      img.onload = function () {
        // کمی صبر تا قلم جاسازی‌شده داخل تصویر آماده شود
        setTimeout(function () {
          var c = document.createElement("canvas"); c.width = img.naturalWidth * 2; c.height = img.naturalHeight * 2;
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
          c.toBlob(function (b) { b ? ok(b) : no(new Error("ساخت تصویر ناموفق بود.")); }, "image/png");
        }, 150);
      };
      img.onerror = function () { URL.revokeObjectURL(u); no(new Error("ساخت تصویر ناموفق بود.")); };
      img.src = u;
    });
  };

  /* ---------- ویرایشگر ردیف‌ها ---------- */
  // cols: {k, label, type: "text"|"area"|"select"|"num", options, wide, ph}
  PR.grid = function (boxId, cols, rows, onChange) {
    var box = PX.$(boxId);
    function blank() { var r = {}; cols.forEach(function (c) { r[c.k] = c.type === "select" ? c.options[0] : ""; }); return r; }
    function draw() {
      box.textContent = "";
      rows.forEach(function (row, i) {
        var cells = cols.map(function (c) {
          var id = boxId + "-" + c.k + "-" + i, f;
          if (c.type === "select") { f = PX.el("select", { id: id }); c.options.forEach(function (o) { f.appendChild(PX.el("option", { value: o, text: o })); }); }
          else if (c.type === "area") f = PX.el("textarea", { id: id, placeholder: c.ph || "" });
          else f = PX.el("input", { id: id, type: "text", autocomplete: "off", placeholder: c.ph || "" });
          if (c.type === "num") f.setAttribute("inputmode", "decimal");
          f.value = row[c.k];
          f.addEventListener(c.type === "select" ? "change" : "input", function () { row[c.k] = f.value; onChange(); });
          return PX.el("div", c.wide ? { "class": "wide" } : {}, [PX.el("label", { "for": id, text: c.label }), f]);
        });
        var del = TX.btn("✕ حذف", "حذف ردیف " + PX.fa(i + 1), function () { rows.splice(i, 1); draw(); onChange(); });
        del.classList.add("del");
        cells.push(PX.el("div", { "class": "del" }, [del]));
        box.appendChild(PX.el("div", { "class": "grow" }, cells));
      });
    }
    draw();
    return {
      add: function (r) { rows.push(r || blank()); draw(); onChange(); },
      set: function (next) { rows.length = 0; next.forEach(function (x) { rows.push(Object.assign(blank(), x)); }); draw(); onChange(); },
    };
  };
})();
