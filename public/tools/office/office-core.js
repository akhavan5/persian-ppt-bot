/* هسته‌ی مشترک ابزارهای فایل آفیس (/tools/office/*): خواندن و ویرایش PPTX، DOCX و XLSX که در اصل ZIP حاوی XML هستند.
   روی pdf-core.js (PT) و image-core.js (IT) سوار است و JSZip را از /jszip.min.js (همان کتابخانه‌ی سایت) بارگذاری می‌کند.
   همه‌چیز در مرورگر کاربر اجرا می‌شود؛ فایل به هیچ سروری فرستاده نمی‌شود. */
(function () {
  "use strict";
  var PT = window.PT, IT = window.IT, OT = (window.OT = {});
  var NS = { a: "http://schemas.openxmlformats.org/drawingml/2006/main", p: "http://schemas.openxmlformats.org/presentationml/2006/main", r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships" };
  OT.NS = NS;
  OT.sleep = IT.sleep;

  /* ---------- فهرست فایل‌ها ---------- */
  // o: {list, info, multiple, icon, noun, accept: RegExp, bad, onChange(items)}
  OT.files = function (o) {
    var items = [];
    function sync() {
      var ul = PT.$(o.list); ul.textContent = "";
      items.forEach(function (f, i) {
        var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": "حذف", text: "✕" });
        x.onclick = function () { items.splice(i, 1); sync(); if (o.onChange) o.onChange(items); };
        ul.appendChild(PT.el("li", { "class": "fitem" }, [PT.el("span", { "class": "num", text: PT.fa(i + 1) }), PT.el("span", { "class": "ic", "aria-hidden": "true", text: o.icon || "📄" }),
          PT.el("span", { "class": "nm", text: f.name, title: f.name }), PT.el("span", { "class": "muted", text: PT.bytes(f.size) }), x]));
      });
      PT.runOff(!items.length);
      if (o.info) PT.$(o.info).textContent = items.length > 1 ? PT.fa(items.length) + " " + (o.noun || "فایل") + " انتخاب شده است." : "";
    }
    PT.drop({
      zone: "drop", input: "file", pick: "pick", multiple: !!o.multiple, accept: o.accept, bad: o.bad,
      onFiles: function (files) { items = o.multiple ? items.concat(files) : files.slice(0, 1); sync(); if (o.onChange) o.onChange(items); },
    });
    return { items: function () { return items; }, sync: sync, clear: function () { items = []; sync(); PT.msg(""); var out = PT.$("out"); if (out) out.textContent = ""; if (o.onChange) o.onChange(items); } };
  };

  /* ---------- باز کردن بسته‌ی OOXML ---------- */
  OT.open = async function (file) {
    var buf = await PT.readBuf(file), u = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (u[0] === 0xd0 && u[1] === 0xcf) throw new Error("«" + file.name + "» یا فرمت قدیمی (ppt/doc/xls) است یا با رمز محافظت شده؛ آن را در آفیس با «Save As» به فرمت جدید (pptx/docx/xlsx) و بدون رمز ذخیره کن.");
    var Z = await PT.zip(), zip;
    try { zip = await Z.loadAsync(buf); } catch (e) { throw new Error("«" + file.name + "» را نتوانستم باز کنم؛ فایل خراب است یا فرمت آفیس نیست."); }
    if (!zip.file("[Content_Types].xml")) throw new Error("«" + file.name + "» فایل آفیس معتبر (OOXML) نیست.");
    // بسته‌ی OPC ورودی «پوشه» ندارد؛ از ساخته‌شدن خودکار ورودی‌های پوشه هنگام افزودن فایل جلوگیری می‌کنیم
    var write = zip.file;
    zip.file = function (a, b, c) { return typeof a === "string" && arguments.length >= 2 ? write.call(zip, a, b, Object.assign({ createFolders: false }, c || {})) : write.apply(zip, arguments); };
    return zip;
  };
  OT.text = async function (zip, path) { var f = zip.file(path); return f ? await f.async("string") : null; };
  OT.dom = async function (zip, path) {
    var s = await OT.text(zip, path); if (s == null) return null;
    var d = new DOMParser().parseFromString(s.replace(/^\uFEFF/, ""), "application/xml");
    return d.getElementsByTagName("parsererror").length ? null : d;
  };
  OT.dir = function (p) { var i = p.lastIndexOf("/"); return i < 0 ? "" : p.slice(0, i); };
  OT.resolve = function (base, target) { // base: مسیر بخشی که رابطه در آن است
    if (/^[a-z]+:/i.test(target)) return null;
    var parts = target.charAt(0) === "/" ? [] : OT.dir(base).split("/").filter(Boolean);
    target.replace(/^\//, "").split("/").forEach(function (s) { if (s === "..") parts.pop(); else if (s && s !== ".") parts.push(s); });
    return parts.join("/");
  };
  OT.relsPath = function (part) { return OT.dir(part) + (OT.dir(part) ? "/" : "") + "_rels/" + part.slice(part.lastIndexOf("/") + 1) + ".rels"; };
  // رابطه‌های یک بخش: [{id, type, target(مسیر کامل داخل zip), external}]
  OT.rels = async function (zip, part) {
    var d = await OT.dom(zip, OT.relsPath(part)), out = []; if (!d) return out;
    [].forEach.call(d.getElementsByTagName("Relationship"), function (r) {
      var t = r.getAttribute("Target") || "", ext = r.getAttribute("TargetMode") === "External";
      out.push({ id: r.getAttribute("Id"), type: (r.getAttribute("Type") || "").replace(/^.*\//, ""), target: ext ? null : OT.resolve(part, t), external: ext });
    });
    return out;
  };
  var num = function (s) { var m = /(\d+)\.xml$/.exec(s); return m ? +m[1] : 0; };
  // اسلایدها به ترتیب واقعی نمایش (نه ترتیب نام فایل)
  OT.slides = async function (zip) {
    var pres = await OT.dom(zip, "ppt/presentation.xml"), out = [];
    if (!pres) throw new Error("این فایل ساختار PPTX ندارد (ppt/presentation.xml پیدا نشد).");
    var rels = await OT.rels(zip, "ppt/presentation.xml"), map = {}; rels.forEach(function (r) { map[r.id] = r.target; });
    [].forEach.call(pres.getElementsByTagNameNS(NS.p, "sldId"), function (s) { var t = map[s.getAttributeNS(NS.r, "id")]; if (t && zip.file(t)) out.push({ path: t }); });
    if (!out.length) Object.keys(zip.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); }).sort(function (a, b) { return num(a) - num(b); }).forEach(function (n) { out.push({ path: n }); });
    out.forEach(function (s, i) { s.num = i + 1; });
    return out;
  };

  /* ---------- متن اسلاید ---------- */
  var SKIP = { sldNum: 1, dt: 1, ftr: 1, hdr: 1 };
  function child(n, ln) { for (var c = n.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ln) return c; return null; }
  function phOf(sp) { var nv = child(sp, "nvSpPr"); if (!nv) return null; var p = nv.getElementsByTagNameNS(NS.p, "ph")[0]; return p ? (p.getAttribute("type") || "body") : null; }
  function paraText(p) {
    var s = "";
    for (var c = p.firstElementChild; c; c = c.nextElementSibling) {
      if (c.localName === "r" || c.localName === "fld") { var t = child(c, "t"); if (t) s += t.textContent; }
      else if (c.localName === "br") s += "\n";
    }
    return s;
  }
  function paras(txb, lines) {
    for (var c = txb.firstElementChild; c; c = c.nextElementSibling) if (c.localName === "p") {
      var t = paraText(c); if (!t.trim()) continue;
      var pr = child(c, "pPr"); lines.push({ t: t, lvl: pr && pr.getAttribute("lvl") ? +pr.getAttribute("lvl") : 0 });
    }
  }
  function table(tbl, lines) {
    [].forEach.call(tbl.getElementsByTagNameNS(NS.a, "tr"), function (tr) {
      var cells = [];
      for (var c = tr.firstElementChild; c; c = c.nextElementSibling) if (c.localName === "tc") {
        var tx = child(c, "txBody"), l = []; if (tx) paras(tx, l); cells.push(l.map(function (x) { return x.t.replace(/\n/g, " "); }).join(" "));
      }
      if (cells.some(function (x) { return x.trim(); })) lines.push({ t: cells.join(" | "), lvl: 0, row: true });
    });
  }
  // mode: "slide" (همه‌ی متن‌ها جز شماره/پاورقی) یا "notes" (فقط متن یادداشت)
  function walk(node, out, mode) {
    for (var c = node.firstElementChild; c; c = c.nextElementSibling) {
      var ln = c.localName;
      if (ln === "sp") {
        var ph = phOf(c), tx = child(c, "txBody"); if (!tx) continue;
        if (mode === "notes") { if (ph === "body") paras(tx, out.lines); continue; }
        if (ph && SKIP[ph]) continue;
        if (ph === "title" || ph === "ctrTitle") { var l = []; paras(tx, l); if (l.length) out.title += (out.title ? " " : "") + l.map(function (x) { return x.t.replace(/\n/g, " "); }).join(" "); }
        else paras(tx, out.lines);
      } else if (ln === "grpSp" || ln === "Choice") walk(c, out, mode);
      else if (ln === "AlternateContent") { var ch = child(c, "Choice") || child(c, "Fallback"); if (ch) walk(ch, out, mode); }
      else if (ln === "graphicFrame" && mode !== "notes") { var t = c.getElementsByTagNameNS(NS.a, "tbl")[0]; if (t) table(t, out.lines); }
    }
  }
  // خروجی: [{num, title, lines:[{t,lvl}], notes:[{t,lvl}], hidden}]
  OT.slideTexts = async function (zip, withNotes, progress) {
    var slides = await OT.slides(zip), res = [];
    for (var i = 0; i < slides.length; i++) {
      var d = await OT.dom(zip, slides[i].path), o = { num: i + 1, title: "", lines: [], notes: [], hidden: false };
      if (d) {
        o.hidden = d.documentElement.getAttribute("show") === "0";
        var tree = d.getElementsByTagNameNS(NS.p, "spTree")[0]; if (tree) walk(tree, o, "slide");
        if (withNotes) {
          var rel = (await OT.rels(zip, slides[i].path)).filter(function (r) { return r.type === "notesSlide"; })[0];
          if (rel && rel.target) { var nd = await OT.dom(zip, rel.target), nt = nd && nd.getElementsByTagNameNS(NS.p, "spTree")[0]; if (nt) { var tmp = { lines: [] }; walk(nt, tmp, "notes"); o.notes = tmp.lines; } }
        }
      }
      res.push(o); if (progress && i % 5 === 0) { progress(i, slides.length); await OT.sleep(); }
    }
    return res;
  };

  /* ---------- شمارش ---------- */
  OT.words = function (s) { return (String(s).match(/[^\s]+/g) || []).filter(function (w) { return /[\p{L}\p{N}]/u.test(w); }).length; };
  OT.joined = function (lines) { return lines.map(function (l) { return l.t; }).join("\n"); };

  /* ---------- خروجی متن ---------- */
  OT.csv = function (rows) {
    return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
  };
  OT.saveText = function (text, name, bom) { IT.save(new Blob([bom ? "\uFEFF" + text : text], { type: "text/plain;charset=utf-8" }), name); };
  OT.dlZip = async function (zip, name, level) {
    return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: level || 6 }, mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
  };

  /* ---------- ویرایش بسته (بدون DOM تا قالب‌بندی اصلی دست‌نخورده بماند) ---------- */
  OT.xmlHead = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  OT.attr = function (tag, name) { var m = new RegExp("\\b" + name + '="([^"]*)"').exec(tag); return m ? m[1] : null; };
  OT.unxml = function (s) { return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&"); };
  OT.tagVal = function (xml, qname) { var m = new RegExp("<" + qname + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + qname + ">").exec(xml || ""); return m ? OT.unxml(m[1]).trim() : ""; };
  // محتوای یک تگ را عوض می‌کند (اگر نباشد چیزی اضافه نمی‌کند)
  OT.setTag = function (xml, qname, val) {
    var re = new RegExp("<" + qname + "((?:\\s[^>]*?)?)(?:/>|>[\\s\\S]*?</" + qname + ">)");
    return xml.replace(re, function (m, at) { return val === "" ? "<" + qname + at + "/>" : "<" + qname + at + ">" + val + "</" + qname + ">"; });
  };
  // حذف کامل یک بخش (فایل + رابطه‌ها + Override در Content_Types)
  OT.removePart = async function (zip, part) {
    if (!zip.file(part)) return false;
    zip.remove(part); var rp = OT.relsPath(part); if (zip.file(rp)) zip.remove(rp);
    var ct = await OT.text(zip, "[Content_Types].xml");
    if (ct) zip.file("[Content_Types].xml", ct.replace(/<Override\b[^>]*\/>/g, function (m) { return OT.attr(m, "PartName") === "/" + part ? "" : m; }));
    var names = Object.keys(zip.files).filter(function (n) { return /\.rels$/.test(n); });
    for (var i = 0; i < names.length; i++) {
      var x = await OT.text(zip, names[i]); if (x == null) continue;
      var owner = names[i] === "_rels/.rels" ? "" : names[i].replace(/_rels\/([^/]+)\.rels$/, "$1"), n = x.replace(/<Relationship\b[^>]*\/>/g, function (m) {
        var t = OT.attr(m, "Target"); return t && OT.attr(m, "TargetMode") !== "External" && OT.resolve(owner === "" ? "x" : owner, t) === part ? "" : m;
      });
      if (n !== x) zip.file(names[i], n);
    }
    return true;
  };

  /* ---------- JPEG: حذف EXIF بدون بازسازی (کپی فشرده‌ی منطق ابزار حذف متادیتای عکس) ---------- */
  var str = function (u, a, b) { var s = ""; for (var i = a; i < b && i < u.length; i++) s += String.fromCharCode(u[i]); return s; };
  OT.jpegGps = function (u) {
    if (u[0] !== 0xff || u[1] !== 0xd8) return false;
    var i = 2;
    while (i + 4 < u.length && u[i] === 0xff) {
      var m = u[i + 1], len = (u[i + 2] << 8) | u[i + 3]; if (m === 0xda) break;
      if (m === 0xe1 && str(u, i + 4, i + 8) === "Exif") {
        var t = i + 10, le = u[t] === 0x49, g16 = function (o) { return le ? u[o] | (u[o + 1] << 8) : (u[o] << 8) | u[o + 1]; }, g32 = function (o) { return le ? (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0 : ((u[o] << 24) | (u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]) >>> 0; };
        var p = t + g32(t + 4), n = g16(p); for (var k = 0; k < n; k++) { var e = p + 2 + k * 12; if (e + 12 > u.length) break; if (g16(e) === 0x8825) return true; } return false;
      }
      i += 2 + len;
    }
    return false;
  };
  OT.stripJpeg = function (u) {
    var out = [u.subarray(0, 2)], i = 2, n = u.length, orient = PT.jpegOrient(u), ins = false;
    function cat(parts) { var t = 0; parts.forEach(function (a) { t += a.length; }); var o = new Uint8Array(t), p = 0; parts.forEach(function (a) { o.set(a, p); p += a.length; }); return o; }
    var exif = orient > 1 ? new Uint8Array([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orient, 0, 0, 0, 0, 0, 0]) : null;
    while (i + 1 < n) {
      if (u[i] !== 0xff) { i++; continue; }
      var m = u[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd9) { out.push(u.subarray(i, i + 2)); break; }
      if (m === 0x00 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { out.push(u.subarray(i, i + 2)); i += 2; continue; }
      var len = (u[i + 2] << 8) | u[i + 3], e = Math.min(n, i + 2 + len), keep = true;
      if (m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe3 && m <= 0xec) || m === 0xef) keep = false;
      else if (m === 0xe2) keep = str(u, i + 4, i + 15) === "ICC_PROFILE";
      if (keep) out.push(u.subarray(i, e));
      if (m === 0xe0 && !ins) { ins = true; if (exif) out.push(exif); }
      i = e;
      if (m === 0xda) { var j = i; while (j < n - 1) { if (u[j] === 0xff) { var nm = u[j + 1]; if (nm !== 0 && !(nm >= 0xd0 && nm <= 0xd7) && nm !== 0xff) break; } j++; } out.push(u.subarray(i, j)); i = j; }
    }
    if (!ins && exif) out.splice(1, 0, exif);
    return cat(out);
  };
})();
