/* حذف نام نویسنده از متادیتای PDF و DOCX برای داوری دوسوکور، و گزارش جاهایی از متن که نام هنوز دیده می‌شود. */
(function () {
  "use strict";
  var $ = PT.$, cur = null;
  function norm(s) { return String(s).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\u200e\s]+/g, " ").toLowerCase(); }
  function names() { return $("names").value.split(/[\n,،؛;]+/).map(function (s) { return norm(s).trim(); }).filter(function (s) { return s.length > 2; }); }

  // متن یکسان‌شده همراه جای هر حرف در متن اصلی
  function mapped(s) {
    var n = "", at = [];
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (/[\u064B-\u0652\u0640]/.test(c)) continue;
      if (/[\u200c\u200f\u200e\s]/.test(c)) { if (n && n[n.length - 1] !== " ") { n += " "; at.push(i); } continue; }
      var l = c.replace(/[يى]/, "ی").replace("ك", "ک").toLowerCase();
      n += l.length === 1 ? l : c; at.push(i);
    }
    return { n: n, at: at };
  }
  // فقط کلمه‌ی کامل جایگزین می‌شود تا «علی» درون «تعالی» دست نخورد
  function ranges(text, wanted) {
    var m = mapped(text), letter = /[\p{L}\p{N}]/u, out = [];
    wanted.forEach(function (w) {
      var key = mapped(w).n.trim(), i = m.n.indexOf(key);
      while (key && i >= 0) {
        var end = i + key.length;
        if (!letter.test(m.n[i - 1] || "") && !letter.test(m.n[end] || "")) out.push([m.at[i], m.at[end - 1] + 1]);
        i = m.n.indexOf(key, i + 1);
      }
    });
    out.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    return out.reduce(function (acc, r) { var last = acc[acc.length - 1]; if (last && r[0] < last[1]) last[1] = Math.max(last[1], r[1]); else acc.push(r); return acc; }, []);
  }
  // نام ممکن است میان چند تکه‌ی متن (run) شکسته باشد
  function replaceIn(p, wanted) {
    var ts = FL.all(p, "t"), texts = ts.map(function (t) { return t.textContent; }), full = texts.join(""), found = ranges(full, wanted);
    for (var r = found.length - 1; r >= 0; r--) {
      var from = found[r][0], to = found[r][1], tag = /[\u0600-\u06FF]/.test(full.slice(from, to)) ? "[حذف شد]" : "[removed]", pos = 0;
      for (var i = 0; i < ts.length; i++) {
        var len = texts[i].length, a = Math.max(from - pos, 0), b = Math.min(to - pos, len);
        if (a < b) {
          var cur = ts[i].textContent;
          ts[i].textContent = cur.slice(0, a) + (pos + a === from ? tag : "") + cur.slice(b);
          ts[i].setAttribute("xml:space", "preserve");
        }
        pos += len;
      }
    }
    return found.length;
  }
  // متادیتای عکس (دوربین، نویسنده، مکان) حذف می‌شود؛ جهت چرخش عکس حفظ می‌شود
  function stripJpeg(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    var keep = [b.subarray(0, 2)], i = 2, removed = false;
    while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
      var len = (b[i + 2] << 8) | b[i + 3], seg = b.subarray(i, i + 2 + len), id = b[i + 1];
      if (id === 0xe1 || id === 0xed || id === 0xfe) {
        var o = id === 0xe1 ? orientation(seg) : 0;
        // اگر خودِ همین بخشِ کمینه باشد تغییری حساب نمی‌شود
        if (o > 1) { var min = exif(o); keep.push(min); if (min.length !== seg.length) removed = true; } else removed = true;
      } else keep.push(seg);
      i += 2 + len;
    }
    keep.push(b.subarray(i));
    if (!removed) return null;
    var out = new Uint8Array(keep.reduce(function (s, x) { return s + x.length; }, 0)), at = 0;
    keep.forEach(function (x) { out.set(x, at); at += x.length; });
    return out;
  }
  function orientation(seg) {
    if (String.fromCharCode.apply(null, seg.subarray(4, 8)) !== "Exif") return 0;
    var v = new DataView(seg.buffer, seg.byteOffset + 10, seg.length - 10), le = v.getUint16(0) === 0x4949;
    try {
      var ifd = v.getUint32(4, le), n = v.getUint16(ifd, le);
      for (var k = 0; k < n; k++) if (v.getUint16(ifd + 2 + k * 12, le) === 0x112) return v.getUint16(ifd + 10 + k * 12, le);
    } catch (e) { return 0; }
    return 0;
  }
  function exif(o) {
    return new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
  }
  PT.logic = { ranges: ranges, replaceIn: replaceIn, stripJpeg: stripJpeg };

  async function cleanDocx(file, wanted, replace) {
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
    var pics = 0, media = Object.keys(zip.files).filter(function (n) { return /^word\/media\/.*\.jpe?g$/i.test(n); });
    for (var m = 0; m < media.length; m++) {
      var clean = stripJpeg(await zip.file(media[m]).async("uint8array"));
      if (clean) { zip.file(media[m], clean); pics++; }
    }
    if (pics) done.push("متادیتای " + PT.fa(pics) + " عکس (نویسنده، دوربین، مکان)");
    var story = Object.keys(zip.files).filter(function (n) { return /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(n); });
    if (replace && wanted.length) {
      var count = 0;
      for (var s = 0; s < story.length; s++) await FL.edit(zip, story[s], function (d) {
        var n = 0; FL.all(d, "p").forEach(function (p) { n += replaceIn(p, wanted); }); count += n; return n > 0;
      });
      // پیوند ایمیل یا صفحه‌ی شخصی هم نام را لو می‌دهد
      var rels = Object.keys(zip.files).filter(function (n) { return /^word\/_rels\/.*\.rels$/.test(n); });
      for (var q = 0; q < rels.length; q++) await FL.edit(zip, rels[q], function (d) {
        var hit = false;
        Array.from(d.getElementsByTagName("Relationship")).forEach(function (r) {
          var t = r.getAttribute("Target"), plain = t; try { plain = decodeURIComponent(t); } catch (e) {}
          if (r.getAttribute("TargetMode") === "External" && wanted.some(function (w) { return norm(plain).indexOf(w) >= 0; })) { r.setAttribute("Target", "https://example.com/"); hit = true; }
        });
        return hit;
      });
      if (count) done.push(PT.fa(count) + " مورد نام در متن با «[حذف شد]» جایگزین شد");
    }
    var mails = new Set();
    for (var k = 0; k < story.length; k++) {
      var d = FL.parse(await zip.file(story[k]).async("string"));
      var where = /document/.test(story[k]) ? "متن اصلی" : /header/.test(story[k]) ? "سرصفحه" : /footer/.test(story[k]) ? "پاصفحه" : /comments/.test(story[k]) ? "کامنت‌ها" : "پانویس";
      FL.all(d, "p").forEach(function (p) {
        var t = FL.all(p, "t").map(function (x) { return x.textContent; }).join("");
        (t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).forEach(function (x) { mails.add(x); });
        var n = norm(t); wanted.forEach(function (w) { if (n.indexOf(w) >= 0) found.push(where + ": «" + t.trim().slice(0, 90) + "»"); });
      });
    }
    var warn = mails.size ? ["ایمیل هنوز در متن هست: " + Array.from(mails).slice(0, 5).join("، ")] : [];
    return { blob: await FL.save(zip), name: FL.fileName(file, "-anonymous"), done: done, found: found, warn: warn };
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
      var wanted = names(), r = /\.docx$/i.test(cur.name) ? await cleanDocx(cur, wanted, $("replace").checked) : await cleanPdf(cur, wanted);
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
