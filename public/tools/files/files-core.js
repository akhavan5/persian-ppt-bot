/* هسته‌ی ابزارهای فایل‌های پژوهشی: ویرایش XML فایل Word و پاک‌سازی شیءهای PDF.
   روی PT (pdf-core) سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var F = (window.FL = {});
  var W = (F.W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main");
  F.DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  /* ---------- DOCX ---------- */
  F.open = async function (file) {
    var Z = await PT.zip(), zip;
    try { zip = await Z.loadAsync(await PT.readBuf(file)); } catch (e) { throw new Error("این فایل DOCX معتبر نیست (فایل .doc قدیمی و فایل رمزدار پشتیبانی نمی‌شوند)."); }
    if (!zip.file("word/document.xml")) throw new Error("این فایل سند Word نیست.");
    return zip;
  };
  F.parse = function (text) {
    var d = new DOMParser().parseFromString(text, "application/xml");
    if (d.getElementsByTagName("parsererror").length) throw new Error("ساختار داخلی فایل خراب است.");
    return d;
  };
  F.text = function (d) { return new XMLSerializer().serializeToString(d); };
  // بخش‌هایی که متن دارند
  F.storyParts = function (zip) { return Object.keys(zip.files).filter(function (n) { return /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n); }); };
  F.edit = async function (zip, name, fn) {
    var f = zip.file(name); if (!f) return;
    var d = F.parse(await f.async("string"));
    if (fn(d) !== false) zip.file(name, F.text(d));
  };
  F.save = async function (zip) { return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: F.DOCX_MIME }); };
  F.all = function (root, name) { return Array.from(root.getElementsByTagNameNS(W, name)); };
  F.kid = function (e, name) { return Array.from(e.children).find(function (c) { return c.namespaceURI === W && c.localName === name; }) || null; };
  F.remove = function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); };
  F.unwrap = function (e) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); F.remove(e); };
  // فرزند را در جای درستِ ترتیب استاندارد می‌گذارد (Word به ترتیب حساس است)
  F.ensure = function (parent, name, order) {
    var e = F.kid(parent, name); if (e) return e;
    e = parent.ownerDocument.createElementNS(W, "w:" + name);
    var at = order.indexOf(name), next = Array.from(parent.children).find(function (c) { var i = order.indexOf(c.localName); return i > at; });
    parent.insertBefore(e, next || null); return e;
  };
  // حذف بخش‌ها از بسته همراه ارجاع‌هایشان
  F.dropParts = async function (zip, re) {
    var gone = Object.keys(zip.files).filter(function (n) { return re.test(n); });
    gone.forEach(function (n) { zip.remove(n); });
    var rels = Object.keys(zip.files).filter(function (n) { return /\.rels$/.test(n); });
    for (var i = 0; i < rels.length; i++) await F.edit(zip, rels[i], function (d) {
      var base = rels[i].replace(/_rels\/[^/]*\.rels$/, ""), hit = false;
      Array.from(d.getElementsByTagName("Relationship")).forEach(function (r) {
        if (r.getAttribute("TargetMode") === "External") return;
        var t = r.getAttribute("Target"), path = [];
        // مسیر نسبی (مثل ../customXml/item1.xml) به مسیر داخل بسته تبدیل می‌شود
        (t.charAt(0) === "/" ? t.slice(1) : base + t).split("/").forEach(function (x) { if (x === "..") path.pop(); else if (x !== ".") path.push(x); });
        path = path.join("/");
        if (re.test(path)) { F.remove(r); hit = true; }
      });
      return hit;
    });
    await F.edit(zip, "[Content_Types].xml", function (d) {
      Array.from(d.getElementsByTagName("Override")).forEach(function (o) { if (re.test(o.getAttribute("PartName").slice(1))) F.remove(o); });
    });
    return gone.length;
  };
  F.fileName = function (file, suffix) { return PT.fname(PT.base(file.name), "document") + suffix + ".docx"; };

  /* ---------- PDF ---------- */
  F.loadPdf = async function (buf) {
    var L = await PT.pdfLib();
    var d = await L.PDFDocument.load(buf, { updateMetadata: false, ignoreEncryption: true });
    if (d.isEncrypted) throw new Error("password");
    return d;
  };
  // شیءهای بی‌ارجاع (نسخه‌های قدیمی و متادیتای حذف‌شده) دور ریخته می‌شوند تا در فایل خروجی نمانند
  F.gc = function (doc) {
    var L = window.PDFLib, ctx = doc.context, seen = new Set(), stack = [ctx.trailerInfo.Root, ctx.trailerInfo.Info, ctx.trailerInfo.Encrypt];
    while (stack.length) {
      var o = stack.pop(); if (!o) continue;
      if (o instanceof L.PDFRef) { if (seen.has(o.tag)) continue; seen.add(o.tag); stack.push(ctx.lookup(o)); }
      else if (o instanceof L.PDFDict) o.entries().forEach(function (e) { stack.push(e[1]); });
      else if (o instanceof L.PDFArray) o.asArray().forEach(function (x) { stack.push(x); });
      else if (o.dict instanceof L.PDFDict) stack.push(o.dict);
    }
    ctx.enumerateIndirectObjects().forEach(function (p) { if (!seen.has(p[0].tag)) ctx.delete(p[0]); });
  };
})();
