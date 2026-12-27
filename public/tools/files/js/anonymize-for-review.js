/* حذف نام نویسنده از متادیتای PDF و DOCX برای داوری دوسوکور، و گزارش جاهایی از متن که نام هنوز دیده می‌شود. */
(function () {
  "use strict";
  var $ = PT.$, cur = null;
  function norm(s) { return String(s).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\u200e\s]+/g, " ").toLowerCase(); }
  function names() { return $("names").value.split(/[\n,،؛;]+/).map(function (s) { return norm(s).trim(); }).filter(function (s) { return s.length > 2; }); }

  async function cleanDocx(file, wanted) {
    var zip = await FL.open(file), done = [], found = [];
    var fields = ["creator", "lastModifiedBy", "title", "subject", "keywords", "description", "category", "contentStatus", "identifier"];
    await FL.edit(zip, "docProps/core.xml", function (d) {
      Array.from(d.getElementsByTagName("*")).forEach(function (e) { if (fields.indexOf(e.localName) >= 0 && e.textContent) { if (e.localName === "creator" || e.localName === "lastModifiedBy") done.push((e.localName === "creator" ? "نویسنده: " : "آخرین ویرایشگر: ") + e.textContent); e.textContent = ""; } });
    });
    await FL.edit(zip, "docProps/app.xml", function (d) {
      Array.from(d.getElementsByTagName("*")).forEach(function (e) { if (/^(Company|Manager|HyperlinkBase|Template)$/.test(e.localName) && e.textContent) { done.push(e.localName + ": " + e.textContent); e.textContent = ""; } });
    });
    var extra = await FL.dropParts(zip, /^(docProps\/(custom\.xml|thumbnail\..*)|word\/people\.xml|customXml\/.*)$/);
    if (extra) done.push("ویژگی‌های سفارشی، تصویر بندانگشتی و داده‌های پنهان");
    var authors = 0;
    var parts = Object.keys(zip.files).filter(function (n) { return /^word\/.*\.xml$/.test(n); });
    for (var i = 0; i < parts.length; i++) await FL.edit(zip, parts[i], function (d) {
      var hit = false;
      Array.from(d.getElementsByTagName("*")).forEach(function (e) {
        Array.from(e.attributes).forEach(function (a) {
          if (a.localName === "author") { a.value = "Author"; authors++; hit = true; }
          else if (a.localName === "initials") { a.value = "A"; hit = true; }
        });
      });
      // مسیر قالب پیوست‌شده معمولاً نام کاربر رایانه را دارد
      FL.all(d, "attachedTemplate").forEach(function (e) { FL.remove(e); hit = true; });
      return hit;
    });
    await FL.edit(zip, "word/_rels/settings.xml.rels", function (d) { Array.from(d.getElementsByTagName("Relationship")).forEach(function (r) { if (/attachedTemplate$/.test(r.getAttribute("Type"))) FL.remove(r); }); });
    if (authors) done.push("نام در " + PT.fa(authors) + " کامنت یا تغییر ردیابی‌شده");
    var story = Object.keys(zip.files).filter(function (n) { return /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(n); });
    for (var k = 0; k < story.length && wanted.length; k++) {
      var d = FL.parse(await zip.file(story[k]).async("string"));
      var where = /document/.test(story[k]) ? "متن اصلی" : /header/.test(story[k]) ? "سرصفحه" : /footer/.test(story[k]) ? "پاصفحه" : /comments/.test(story[k]) ? "کامنت‌ها" : "پانویس";
      FL.all(d, "p").forEach(function (p) {
        var t = FL.all(p, "t").map(function (x) { return x.textContent; }).join("");
        var n = norm(t); wanted.forEach(function (w) { if (n.indexOf(w) >= 0) found.push(where + ": «" + t.trim().slice(0, 90) + "»"); });
      });
    }
    return { blob: await FL.save(zip), name: FL.fileName(file, "-anonymous"), done: done, found: found };
  }

  async function cleanPdf(file, wanted) {
    var buf = await PT.readBuf(file), doc = await FL.loadPdf(buf), L = window.PDFLib, N = L.PDFName.of.bind(L.PDFName), ctx = doc.context, done = [], found = [];
    var info = ctx.trailerInfo.Info && ctx.lookup(ctx.trailerInfo.Info);
    if (info instanceof L.PDFDict) info.entries().forEach(function (e) {
      var v = ctx.lookup(e[1]), text = v && v.decodeText ? v.decodeText() : "";
      if (text && /Author|Creator|Title|Subject|Keywords|Company|Manager/.test(String(e[0]))) done.push(String(e[0]).slice(1) + ": " + text.slice(0, 80));
    });
    ctx.trailerInfo.Info = undefined;
    var annots = 0, xmp = false, attach = false;
    ctx.enumerateIndirectObjects().forEach(function (p) {
      var o = p[1], dict = o instanceof L.PDFDict ? o : o.dict instanceof L.PDFDict ? o.dict : null;
      if (!dict) return;
      ["Metadata", "PieceInfo"].forEach(function (k) { if (dict.has(N(k))) { dict.delete(N(k)); xmp = true; } });
      if (dict.has(N("EmbeddedFiles")) || String(dict.get(N("Subtype"))) === "/FileAttachment") attach = true;
    });
    // فیلد T در یادداشت‌ها نام نویسنده‌ی یادداشت است (در فیلدهای فرم، نام فیلد؛ دست نمی‌خورد)
    doc.getPages().forEach(function (pg) {
      var list = pg.node.Annots(); if (!list) return;
      for (var i = 0; i < list.size(); i++) {
        var a = ctx.lookup(list.get(i));
        if (a instanceof L.PDFDict && String(a.get(N("Subtype"))) !== "/Widget" && a.has(N("T"))) { a.delete(N("T")); annots++; }
      }
    });
    if (xmp) done.push("متادیتای XMP و داده‌های جانبی");
    if (annots) done.push("نام نویسنده‌ی " + PT.fa(annots) + " یادداشت");
    FL.gc(doc);
    var bytes = await doc.save({ useObjectStreams: true });
    if (wanted.length) {
      var js = await PT.openJs(buf);
      for (var i = 1; i <= js.numPages; i++) {
        PT.progress(i - 1, js.numPages, "بررسی متن صفحه " + PT.fa(i) + "…");
        var tc = await (await js.getPage(i)).getTextContent();
        var t = norm(tc.items.map(function (x) { return x.str + (x.hasEOL ? " " : ""); }).join("").normalize("NFKC"));
        wanted.forEach(function (w) { var back = Array.from(w).reverse().join(""); if (t.indexOf(w) >= 0 || t.indexOf(back) >= 0) found.push("صفحه‌ی " + PT.fa(i) + ": «" + w + "»"); });
        PT.tick();
      }
      js.destroy();
    }
    var warn = attach ? ["فایل پیوستِ جاسازی‌شده دارد؛ محتوای پیوست بررسی نمی‌شود."] : [];
    return { blob: PT.pdfBlob(bytes), name: PT.fname(PT.base(file.name), "file") + "-anonymous.pdf", done: done, found: found, warn: warn };
  }

  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /\.(pdf|docx)$|pdf|wordprocessingml/i, bad: "فقط فایل PDF یا DOCX قابل‌قبول است.",
    onFiles: function (files) {
      cur = files[0]; $("fname").textContent = cur.name + " — " + PT.bytes(cur.size);
      $("opts").hidden = false; PT.runOff(false); $("out").textContent = "";
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل را انتخاب کن.", "err");
    PT.run(async function () {
      var wanted = names(), r = /\.docx$/i.test(cur.name) ? await cleanDocx(cur, wanted) : await cleanPdf(cur, wanted);
      // نام فایل هم ممکن است هویت را لو بدهد
      if (wanted.some(function (w) { return norm(r.name).indexOf(w) >= 0; })) r.name = "anonymous" + r.name.slice(r.name.lastIndexOf("."));
      var box = PT.done([{ blob: r.blob, name: r.name }], "متادیتا پاک شد");
      function list(title, items, cls) { if (!items.length) return; box.appendChild(PT.el("p", { "class": cls || "muted" }, [PT.el("strong", { text: title })])); box.appendChild(PT.el("ul", { "class": "report" }, items.slice(0, 40).map(function (x) { return PT.el("li", { text: x, dir: "auto" }); }))); }
      list("پاک شد:", r.done);
      if (!r.done.length) box.appendChild(PT.el("p", { "class": "muted", text: "مشخصه‌ی نویسنده‌ای در متادیتا پیدا نشد." }));
      list("هشدار:", r.warn || [], "msg err");
      if (wanted.length) {
        list("این نام‌ها هنوز در متن دیده می‌شوند (خودکار حذف نمی‌شوند):", r.found, "msg err");
        if (!r.found.length) box.appendChild(PT.el("p", { "class": "muted", text: "در متنِ قابل‌خواندن، نام‌هایی که نوشتی پیدا نشد. عکس‌ها بررسی نمی‌شوند." }));
      }
    });
  });
  PT.runOff(true);
})();
