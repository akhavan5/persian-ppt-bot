/* پاک کردن نام نویسنده و متادیتا از PPTX: نویسنده، آخرین ویرایشگر، شرکت، ویژگی‌های سفارشی، بندانگشتی، نام نویسندگان نظرها و EXIF/GPS عکس‌های داخل فایل.
   فایل با همان محتوا و قالب‌بندی ذخیره می‌شود؛ فقط داده‌های مشخص‌کننده برداشته می‌شود. */
(function () {
  var $ = PT.$, reports = {};
  var L = OT.files({ list: "list", info: "info", multiple: true, icon: "📊", noun: "فایل", accept: /\.pptx$/i, bad: "فقط فایل PPTX قابل‌قبول است (فایل قدیمی PPT را در پاورپوینت با Save As به PPTX تبدیل کن).",
    onChange: function (items) { $("rep").textContent = ""; items.forEach(function (f) { if (!reports[key(f)]) reports[key(f)] = inspect(f); }); showRep(items); } });
  var key = function (f) { return f.name + "|" + f.size + "|" + f.lastModified; };
  async function inspect(f) {
    try {
      var zip = await OT.open(f), core = (await OT.text(zip, "docProps/core.xml")) || "", app = (await OT.text(zip, "docProps/app.xml")) || "", names = [], gps = 0;
      var ca = (await OT.text(zip, "ppt/commentAuthors.xml")) || "", au = (await OT.text(zip, "ppt/authors.xml")) || "";
      (ca.match(/<(?:\w+:)?cmAuthor\b[^>]*>/g) || []).concat(au.match(/<(?:\w+:)?author\b[^>]*>/g) || []).forEach(function (t) { var n = OT.attr(t, "name"); if (n) names.push(OT.unxml(n)); });
      var media = Object.keys(zip.files).filter(function (n) { return /^ppt\/media\/[^/]+\.jpe?g$/i.test(n); });
      for (var i = 0; i < media.length; i++) if (OT.jpegGps(new Uint8Array(await zip.file(media[i]).async("uint8array")))) gps++;
      return { creator: OT.tagVal(core, "dc:creator"), last: OT.tagVal(core, "cp:lastModifiedBy"), company: OT.tagVal(app, "Company"), manager: OT.tagVal(app, "Manager"), title: OT.tagVal(core, "dc:title"), authors: names, gps: gps, custom: !!zip.file("docProps/custom.xml"), thumb: !!zip.file("docProps/thumbnail.jpeg") || !!zip.file("docProps/thumbnail.jpg"), notes: Object.keys(zip.files).filter(function (n) { return /^ppt\/notesSlides\/[^/]+\.xml$/.test(n); }).length, comments: Object.keys(zip.files).filter(function (n) { return /^ppt\/comments\//.test(n); }).length };
    } catch (e) { return { error: e.message }; }
  }
  async function showRep(items) {
    var box = $("rep"); box.textContent = ""; if (!items.length) return;
    var rows = [];
    for (var i = 0; i < items.length; i++) {
      var r = await reports[key(items[i])];
      rows.push(r.error ? [items[i].name, r.error, "", "", "", ""] : [items[i].name, r.creator || "—", r.last || "—", r.company || r.manager || "—", r.authors.length ? r.authors.join("، ") : "—", r.gps ? "⚠ " + PT.fa(r.gps) + " عکس" : "ندارد"]);
    }
    var t = PT.el("table", {}, [PT.el("thead", {}, [PT.el("tr", {}, ["فایل", "نویسنده", "آخرین ویرایشگر", "شرکت/مدیر", "نویسندگان نظرها", "GPS در عکس‌ها"].map(function (h) { return PT.el("th", { text: h }); }))]),
      PT.el("tbody", {}, rows.map(function (r) { return PT.el("tr", {}, r.map(function (c) { return PT.el("td", { text: c }); })); }))]);
    box.appendChild(PT.el("p", { "class": "muted", text: "اطلاعاتی که الان در فایل‌ها هست:" })); box.appendChild(PT.el("div", { "class": "tablewrap" }, [t]));
  }
  var cb = function (id) { return $(id).checked; };
  async function clean(f) {
    var zip = await OT.open(f), log = [], core = await OT.text(zip, "docProps/core.xml"), app = await OT.text(zip, "docProps/app.xml");
    if (core != null) {
      if (cb("o-names")) { core = OT.setTag(OT.setTag(core, "dc:creator", ""), "cp:lastModifiedBy", ""); }
      if (cb("o-info")) ["dc:title", "dc:subject", "cp:keywords", "dc:description", "cp:category", "cp:contentStatus"].forEach(function (t) { core = OT.setTag(core, t, ""); });
      if (cb("o-dates")) { var now = new Date().toISOString().replace(/\.\d+Z$/, "Z"); core = OT.setTag(OT.setTag(core, "dcterms:created", now), "dcterms:modified", now); }
      zip.file("docProps/core.xml", core);
    }
    if (app != null && cb("o-names")) { app = OT.setTag(OT.setTag(OT.setTag(app, "Company", ""), "Manager", ""), "TotalTime", "0"); zip.file("docProps/app.xml", app); }
    if (cb("o-extra")) {
      if (await OT.removePart(zip, "docProps/custom.xml")) log.push("ویژگی‌های سفارشی");
      for (var th of ["docProps/thumbnail.jpeg", "docProps/thumbnail.jpg", "docProps/thumbnail.png", "ppt/revisionInfo.xml"]) if (await OT.removePart(zip, th)) log.push(th.indexOf("thumb") > 0 ? "بندانگشتی" : "اطلاعات نسخه");
    }
    var names = Object.keys(zip.files);
    if (cb("o-delcm")) {
      var cm = names.filter(function (n) { return /^ppt\/(comments\/|commentAuthors\.xml$|authors\.xml$|people\.xml$)/.test(n) && !/\/$/.test(n); });
      for (var i = 0; i < cm.length; i++) await OT.removePart(zip, cm[i]); if (cm.length) log.push("نظرها");
    } else if (cb("o-cm")) {
      var k = 0;
      for (var p of ["ppt/commentAuthors.xml", "ppt/authors.xml"]) { var x = await OT.text(zip, p); if (x == null) continue;
        x = x.replace(/<(?:\w+:)?(?:cmAuthor|author)\b[^>]*>/g, function (t) { k++; var n = "Author " + k; t = t.replace(/\bname="[^"]*"/, 'name="' + n + '"').replace(/\binitials="[^"]*"/, 'initials="A"'); return t.replace(/\buserId="[^"]*"/, 'userId="' + n + '"').replace(/\bproviderId="[^"]*"/, 'providerId="None"'); });
        zip.file(p, x); }
      if (k) log.push("نام نویسندگان نظرها");
    }
    if (cb("o-delnotes")) { var ns = names.filter(function (n) { return /^ppt\/notesSlides\/[^/]+\.xml$/.test(n); }); for (var j = 0; j < ns.length; j++) await OT.removePart(zip, ns[j]); if (ns.length) log.push("یادداشت‌ها"); }
    if (cb("o-exif")) {
      var media = names.filter(function (n) { return /^ppt\/media\/[^/]+\.jpe?g$/i.test(n); }), g = 0;
      for (var m = 0; m < media.length; m++) { var u = new Uint8Array(await zip.file(media[m]).async("uint8array")), had = OT.jpegGps(u), o = OT.stripJpeg(u); if (o.length < u.length) { zip.file(media[m], o); if (had) g++; } PT.tick(); }
      if (g) log.push("GPS " + PT.fa(g) + " عکس");
    }
    var blob = await OT.dlZip(zip, f.name), back = await OT.open(new File([blob], f.name)), c2 = (await OT.text(back, "docProps/core.xml")) || "";
    var ok = !cb("o-names") || (!OT.tagVal(c2, "dc:creator") && !OT.tagVal(c2, "cp:lastModifiedBy"));
    return { blob: blob, log: log, ok: ok };
  }
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var out = [], rows = [], used = {};
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "پاک‌سازی " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…"); var f = items[i];
        try { var r = await clean(f); out.push({ blob: r.blob, name: IT.uniq(PT.base(f.name) + "-clean.pptx", used) }); rows.push([f.name, PT.bytes(f.size), PT.bytes(r.blob.size), (r.ok ? "✅ " : "⚠ ") + (r.log.join("، ") || "تغییر خاصی لازم نبود")]); }
        catch (e) { if (e && e.cancel) throw e; if (items.length === 1) throw e; rows.push([f.name, PT.bytes(f.size), "—", e.message]); }
        PT.tick(); await OT.sleep();
      }
      if (!out.length) { PT.msg("هیچ فایلی پردازش نشد.", "err"); return; }
      var box = await IT.deliver(out, PT.fa(out.length) + " فایل بدون متادیتا", "clean-pptx"); IT.table(box, ["فایل", "حجم قبل", "حجم بعد", "پاک‌شد"], rows);
    });
  });
  $("clear").addEventListener("click", L.clear);
})();
