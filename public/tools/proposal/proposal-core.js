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
    return '<w:p><w:pPr>' + (o.keep ? "<w:keepNext/>" : "") + '<w:bidi/><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 100 : o.after) + '"/><w:jc w:val="' + (o.align || "both") + '"/></w:pPr>' +
      '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + b + '<w:rtl/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/><w:lang w:bidi="fa-IR"/></w:rPr><w:t xml:space="preserve">' + xml(text) + "</w:t></w:r></w:p>";
  }
  function table(head, rows, width) {
    var w = Math.floor(width / head.length);
    function cell(t, h) {
      return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (h ? '<w:shd w:val="clear" w:color="auto" w:fill="DCE6F5"/>' : "") + "</w:tcPr>" +
        String(t).split("\n").map(function (l) { return para(l, { size: 22, bold: h, align: h ? "center" : "left", after: 0 }); }).join("") + "</w:tc>";
    }
    var border = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function (s) { return "<w:" + s + ' w:val="single" w:sz="4" w:space="0" w:color="808080"/>'; }).join("");
    return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="' + width + '" w:type="dxa"/><w:tblBorders>' + border + "</w:tblBorders></w:tblPr><w:tblGrid>" +
      head.map(function () { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + "</w:tblGrid>" +
      "<w:tr><w:trPr><w:tblHeader/></w:trPr>" + head.map(function (h) { return cell(h, true); }).join("") + "</w:tr>" +
      rows.map(function (r) { return "<w:tr>" + r.map(function (c) { return cell(c, false); }).join("") + "</w:tr>"; }).join("") + "</w:tbl>" + para("", { after: 0 });
  }
  // blocks: {title}|{h}|{p}|{table:{head,rows}}
  PR.documentXml = function (blocks, landscape) {
    var W = landscape ? 16838 : 11906, H = landscape ? 11906 : 16838, inner = W - 2268;
    var body = blocks.map(function (b) {
      if (b.title != null) return para(b.title, { size: 32, bold: true, align: "center", after: 240 });
      if (b.h != null) return para(b.h, { size: 28, bold: true, align: "left", before: 200, keep: true });
      if (b.table) return table(b.table.head, b.table.rows, inner);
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
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file("word/document.xml", PR.documentXml(blocks, landscape));
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { PR.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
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
