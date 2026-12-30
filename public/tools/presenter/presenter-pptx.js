/* ساخت فایل PPTX و DOCX ساده در مرورگر (بدون کتابخانه‌ی خارجی): ZIP بدون فشرده‌سازی، تم رنگی، چیدمان‌های «عنوان»، «عنوان و محتوا» و «خالی»، و شکل‌های قابل‌ویرایش. */
(function () {
  "use strict";
  var enc = new TextEncoder(), CRC = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
  function crc(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  // files: [[name, text]] → Uint8Array
  function zip(files) {
    var parts = [], cd = [], off = 0;
    function head(len) { var a = new Uint8Array(len), v = new DataView(a.buffer); return { a: a, s: function (p, x) { v.setUint16(p, x, true); }, l: function (p, x) { v.setUint32(p, x, true); } }; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), sum = crc(data), h = head(30), d = head(46);
      h.l(0, 0x04034b50); h.s(4, 20); h.s(6, 0x800); h.s(12, 33); h.l(14, sum); h.l(18, data.length); h.l(22, data.length); h.s(26, name.length);
      d.l(0, 0x02014b50); d.s(4, 20); d.s(6, 20); d.s(8, 0x800); d.s(14, 33); d.l(16, sum); d.l(20, data.length); d.l(24, data.length); d.s(28, name.length); d.l(42, off);
      parts.push(h.a, name, data); cd.push(d.a, name); off += 30 + name.length + data.length;
    });
    var size = cd.reduce(function (s, x) { return s + x.length; }, 0), e = head(22);
    e.l(0, 0x06054b50); e.s(8, files.length); e.s(10, files.length); e.l(12, size); e.l(16, off);
    var all = parts.concat(cd, [e.a]), out = new Uint8Array(off + size + 22), p = 0;
    all.forEach(function (x) { out.set(x, p); p += x.length; });
    return out;
  }
  var X = function (s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  var REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", CT = "application/vnd.openxmlformats-officedocument.";
  function rels(list) { return XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(function (x, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + x[0] + '" Target="' + x[1] + '"/>'; }).join("") + "</Relationships>"; }
  // رنگ: "accent1" (رنگ تم) یا "#RRGGBB"
  function clr(c) { return c.charAt(0) === "#" ? '<a:srgbClr val="' + c.slice(1).toUpperCase() + '"/>' : '<a:schemeClr val="' + c + '"/>'; }
  var TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
  // o: {x,y,w,h (EMU), geom, fill, line, lineW, text: [{t, size(pt), color, bold}], align, anchor}
  function shape(o, id) {
    var paras = (o.text || []).map(function (t) {
      var rtl = /[\u0590-\u08ff]/.test(t.t), al = o.align || "ctr";
      return '<a:p><a:pPr algn="' + al + '" rtl="' + (rtl ? 1 : 0) + '"/><a:r><a:rPr lang="' + (rtl ? "fa-IR" : "en-US") + '" sz="' + Math.round(t.size * 100) + '" b="' + (t.bold ? 1 : 0) + '" dirty="0"><a:solidFill>' + clr(t.color || "tx1") + "</a:solidFill></a:rPr><a:t>" + X(t.t) + "</a:t></a:r></a:p>";
    }).join("") || "<a:p/>";
    return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="Shape ' + id + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + Math.round(o.x) + '" y="' + Math.round(o.y) + '"/><a:ext cx="' + Math.round(o.w) + '" cy="' + Math.round(o.h) + '"/></a:xfrm><a:prstGeom prst="' + (o.geom || "rect") + '"><a:avLst/></a:prstGeom>' +
      (o.fill ? "<a:solidFill>" + clr(o.fill) + "</a:solidFill>" : "<a:noFill/>") + (o.line ? '<a:ln w="' + Math.round((o.lineW || 1.5) * 12700) + '"><a:solidFill>' + clr(o.line) + "</a:solidFill></a:ln>" : "<a:ln><a:noFill/></a:ln>") +
      '</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="54000" rIns="54000" tIns="36000" bIns="36000" anchor="' + (o.anchor || "ctr") + '"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + paras + "</p:txBody></p:sp>";
  }
  function ph(id, type, idx, x, y, w, h, hint) {
    return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + type + " " + id + '"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph' + (type === "body" ? "" : ' type="' + type + '"') + (idx ? ' idx="' + idx + '"' : "") + "/></p:nvPr></p:nvSpPr><p:spPr>" +
      (x === null ? "" : '<a:xfrm><a:off x="' + Math.round(x) + '" y="' + Math.round(y) + '"/><a:ext cx="' + Math.round(w) + '" cy="' + Math.round(h) + '"/></a:xfrm>') +
      '</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="fa-IR"/><a:t>' + X(hint) + "</a:t></a:r></a:p></p:txBody></p:sp>";
  }
  var DEF = { dk1: "#111827", lt1: "#FFFFFF", dk2: "#1F2937", lt2: "#F3F4F6", accent1: "#2563EB", accent2: "#EA580C", accent3: "#16A34A", accent4: "#9333EA", accent5: "#0891B2", accent6: "#CA8A04" };
  function theme(colors, font) {
    var names = ["dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"], three = function (s) { return s + s + s; };
    var f = '<a:latin typeface="' + X(font) + '"/><a:ea typeface=""/><a:cs typeface="' + X(font) + '"/>';
    return XML + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PPTSaz"><a:themeElements><a:clrScheme name="PPTSaz">' +
      names.map(function (k) { return "<a:" + k + ">" + clr(colors[k] || DEF[k]) + "</a:" + k + ">"; }).join("") + "<a:hlink>" + clr(colors.accent1 || DEF.accent1) + "</a:hlink><a:folHlink>" + clr(colors.accent4 || DEF.accent4) + "</a:folHlink></a:clrScheme>" +
      '<a:fontScheme name="PPTSaz"><a:majorFont>' + f + "</a:majorFont><a:minorFont>" + f + '</a:minorFont></a:fontScheme><a:fmtScheme name="PPTSaz"><a:fillStyleLst>' + three('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>') + "</a:fillStyleLst><a:lnStyleLst>" + three('<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>') + "</a:lnStyleLst><a:effectStyleLst>" + three("<a:effectStyle><a:effectLst/></a:effectStyle>") + "</a:effectStyleLst><a:bgFillStyleLst>" + three('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>') + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>";
  }
  // o: {w, h (EMU), colors, font, slides: [{layout: 1|2|3, shapes: [...], title, body}]} → Uint8Array
  function build(o) {
    var W = Math.round(o.w || 12192000), H = Math.round(o.h || 6858000), slides = o.slides && o.slides.length ? o.slides : [{ layout: 1 }];
    var m = Math.min(W, H) * .07, cw = W - 2 * m, sc = Math.sqrt(W * H / (12192000 * 6858000));
    var sz = function (v) { return Math.round(Math.max(8, v * sc)) * 100; };
    var lv = function (s, al) { return '<a:lvl1pPr algn="' + al + '" rtl="1"><a:defRPr sz="' + s + '"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl1pPr>'; };
    var master = XML + "<p:sldMaster " + NS + '><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' + TREE + ph(2, "title", 0, m, m, cw, H * .18, "عنوان") + ph(3, "body", 1, m, m + H * .2, cw, H - 2 * m - H * .2, "متن") +
      '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/><p:sldLayoutId id="2147483651" r:id="rId3"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>' + lv(sz(36), "r") + "</p:titleStyle><p:bodyStyle>" + lv(sz(22), "r") + "</p:bodyStyle><p:otherStyle>" + lv(sz(18), "r") + "</p:otherStyle></p:txStyles></p:sldMaster>";
    var layouts = [
      ["title", "اسلاید عنوان", ph(2, "ctrTitle", 0, m, H * .25, cw, H * .3, "عنوان ارائه") + ph(3, "subTitle", 1, m, H * .58, cw, H * .2, "نام ارائه‌دهنده")],
      ["obj", "عنوان و محتوا", ph(2, "title", 0, null, 0, 0, 0, "عنوان") + ph(3, "body", 1, null, 0, 0, 0, "متن")],
      ["blank", "خالی", ""],
    ];
    var files = [], types = ['<Override PartName="/ppt/presentation.xml" ContentType="' + CT + 'presentationml.presentation.main+xml"/>', '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="' + CT + 'presentationml.slideMaster+xml"/>', '<Override PartName="/ppt/theme/theme1.xml" ContentType="' + CT + 'theme+xml"/>'];
    layouts.forEach(function (l, i) {
      var name = "slideLayout" + (i + 1) + ".xml";
      types.push('<Override PartName="/ppt/slideLayouts/' + name + '" ContentType="' + CT + 'presentationml.slideLayout+xml"/>');
      files.push(["ppt/slideLayouts/" + name, XML + "<p:sldLayout " + NS + ' type="' + l[0] + '"><p:cSld name="' + l[1] + '"><p:spTree>' + TREE + l[2] + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>"]);
      files.push(["ppt/slideLayouts/_rels/" + name + ".rels", rels([["slideMaster", "../slideMasters/slideMaster1.xml"]])]);
    });
    slides.forEach(function (s, i) {
      var name = "slide" + (i + 1) + ".xml", lay = s.layout || 3, id = 2, body = "";
      if (s.title !== undefined) body += ph(id++, lay === 1 ? "ctrTitle" : "title", 0, null, 0, 0, 0, s.title);
      if (s.body !== undefined) body += ph(id++, lay === 1 ? "subTitle" : "body", 1, null, 0, 0, 0, s.body);
      (s.shapes || []).forEach(function (x) { body += shape(x, id++); });
      types.push('<Override PartName="/ppt/slides/' + name + '" ContentType="' + CT + 'presentationml.slide+xml"/>');
      files.push(["ppt/slides/" + name, XML + "<p:sld " + NS + "><p:cSld><p:spTree>" + TREE + body + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>"]);
      files.push(["ppt/slides/_rels/" + name + ".rels", rels([["slideLayout", "../slideLayouts/slideLayout" + lay + ".xml"]])]);
    });
    var pres = XML + "<p:presentation " + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + slides.map(function (s, i) { return '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 3) + '"/>'; }).join("") + '</p:sldIdLst><p:sldSz cx="' + W + '" cy="' + H + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
    files.push(["ppt/presentation.xml", pres]);
    files.push(["ppt/_rels/presentation.xml.rels", rels([["slideMaster", "slideMasters/slideMaster1.xml"], ["theme", "theme/theme1.xml"]].concat(slides.map(function (s, i) { return ["slide", "slides/slide" + (i + 1) + ".xml"]; })))]);
    files.push(["ppt/slideMasters/slideMaster1.xml", master]);
    files.push(["ppt/slideMasters/_rels/slideMaster1.xml.rels", rels([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["slideLayout", "../slideLayouts/slideLayout2.xml"], ["slideLayout", "../slideLayouts/slideLayout3.xml"], ["theme", "../theme/theme1.xml"]])]);
    files.push(["ppt/theme/theme1.xml", theme(o.colors || {}, o.font || "Tahoma")]);
    files.unshift(["[Content_Types].xml", XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + types.join("") + "</Types>"], ["_rels/.rels", rels([["officeDocument", "ppt/presentation.xml"]])]);
    return zip(files);
  }
  // paras: [{runs: [{t, i, b}], rtl, hang, center}] → Uint8Array (DOCX)
  function docx(paras) {
    var W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    var body = paras.map(function (p) {
      return "<w:p><w:pPr>" + (p.rtl ? "<w:bidi/>" : "") + '<w:spacing w:line="360" w:lineRule="auto" w:after="120"/>' + (p.hang ? '<w:ind w:' + (p.rtl ? "right" : "left") + '="720" w:hanging="720"/>' : "") + (p.center ? '<w:jc w:val="center"/>' : "") + "</w:pPr>" + p.runs.map(function (r) {
        return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + (r.b ? "<w:b/><w:bCs/>" : "") + (r.i ? "<w:i/><w:iCs/>" : "") + '<w:sz w:val="24"/><w:szCs w:val="' + (p.rtl ? 28 : 24) + '"/>' + (p.rtl && /[\u0600-\u06ff]/.test(r.t) ? "<w:rtl/>" : "") + '</w:rPr><w:t xml:space="preserve">' + X(r.t) + "</w:t></w:r>";
      }).join("") + "</w:p>";
    }).join("");
    return zip([
      ["[Content_Types].xml", XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + CT + 'wordprocessingml.document.main+xml"/></Types>'],
      ["_rels/.rels", rels([["officeDocument", "word/document.xml"]])],
      ["word/document.xml", XML + "<w:document " + W + "><w:body>" + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>'],
    ]);
  }
  function save(name, bytes) {
    var type = /pptx$/.test(name) ? CT + "presentationml.presentation" : CT + "wordprocessingml.document";
    PX.download(name, bytes, type);
    PX.msg("فایل آماده‌ی دانلود شد ✓", "ok");
  }
  PX.office = { zip: zip, pptx: build, docx: docx, save: save };
})();
